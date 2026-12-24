/**
 * Memberships: the plans the gym offers, asking for one, cancelling, and admins managing the plans.
 * There is no online payment: members pay at the front desk (see billing.js), so the site needs no paid service.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { body } = require('express-validator');
const MembershipPlan = require('../models/MembershipPlan');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { protect, allow, isDemo } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { sendEmail, layout } = require('../services/email');
const { notify, notifyAdmins } = require('../services/notify');
const { stateOf, running, view, end } = require('../services/membership');
const { handle, notFound, badRequest, isId } = require('../utils/http');

const router = express.Router();

// Joining sends an email, so one account cannot do it over and over.
const joinLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 1000 : 10,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'You have changed your membership many times. Please try again in an hour.' },
});
router.get(
  '/',
  handle(async (req, res) => {
    const plans = await MembershipPlan.find({ active: true }).sort({ order: 1, monthlyPrice: 1 });
    res.json({ success: true, data: plans });
  }),
);

const PLANS = [{ path: 'membership.plan' }, { path: 'membership.next.plan' }];
const load = async (id) => view(await User.findById(id).populate(PLANS));

router.get(
  '/mine',
  protect,
  handle(async (req, res) => {
    const payments = await Payment.find({ user: req.user._id, voidedAt: null })
      .sort({ createdAt: -1 })
      .limit(24)
      .select('kind program planName billing amount currency method from until createdAt')
      .lean();
    res.json({ success: true, data: { ...(await load(req.user._id)), payments } });
  }),
);

/**
 * Asks for a plan. Nothing starts until an admin records the payment. Someone whose time is still
 * running keeps it, and the new plan waits beside it.
 */
router.post(
  '/join',
  protect,
  joinLimiter,
  body('plan').custom(isId).withMessage('Choose a plan.'),
  body('billing').isIn(['monthly', 'yearly']).withMessage('Choose monthly or yearly.'),
  validate,
  handle(async (req, res) => {
    const plan = await MembershipPlan.findOne({ _id: req.valid.plan, active: true });
    if (!plan) throw notFound('Membership plan');
    const user = req.user;
    const { billing } = req.valid;
    const current = user.membership;
    const state = stateOf(current);
    const same = (m) => String(m?.plan) === String(plan._id) && m?.billing === billing;
    if (state === 'active') {
      if (same(current)) throw badRequest('You already have this membership.');
      if (same(current.next)) throw badRequest('You already asked for this plan. Pay at the front desk to switch.');
      current.next = { plan: plan._id, billing };
    } else {
      if (state === 'pending' && same(current)) throw badRequest('You already asked for this plan. Pay at the front desk to start it.');
      user.membership = { plan: plan._id, billing, status: 'pending' };
    }
    await user.save();

    const price = billing === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const pay = `Please pay ${plan.currency} ${price.toLocaleString('en-US')} at the front desk.`;
    const lines = [
      `You asked for the ${plan.name} membership (${billing}).`,
      pay,
      state === 'active' ? 'Your current membership stays until then.' : 'Your membership starts when we record your payment.',
    ];
    await sendEmail({ to: user.email, subject: `Your GymVerse ${plan.name} request`, kind: 'membership', html: layout('One step left', lines) });
    await notify(user._id, `Pay to start ${plan.name}`, pay, '/dashboard/membership');
    if (!isDemo(user)) await notifyAdmins('Membership payment to collect', `${user.name}: ${plan.name} (${billing})`, '/admin/members');
    res.json({ success: true, data: await load(user._id) });
  }),
);

/** Takes back a request that is not paid yet, or else cancels the running membership. */
router.post(
  '/cancel',
  protect,
  handle(async (req, res) => {
    if (req.user.membership?.next?.plan) req.user.membership.next = undefined;
    else end(req.user);
    await req.user.save();
    res.json({ success: true, data: await load(req.user._id) });
  }),
);

// Admin: manage the plans.
const planRules = (optional) => {
  const f = (chain) => (optional ? chain.optional() : chain);
  return [
    f(body('name')).isString().trim().isLength({ min: 2, max: 40 }).withMessage('Name the plan (2 to 40 characters).'),
    body('tagline').optional().isString().trim().isLength({ max: 120 }),
    f(body('monthlyPrice')).isInt({ min: 0, max: 1000000 }).toInt().withMessage('Enter a monthly price.'),
    f(body('yearlyPrice')).isInt({ min: 0, max: 10000000 }).toInt().withMessage('Enter a yearly price.'),
    body('features').optional().isArray({ max: 12 }).withMessage('Add up to 12 features.'),
    body('features.*').isString().trim().isLength({ min: 2, max: 120 }),
    body('highlighted').optional().isBoolean().toBoolean(),
    body('active').optional().isBoolean().toBoolean(),
    body('order').optional().isInt({ min: 0, max: 100 }).toInt(),
  ];
};

router.get(
  '/all',
  protect,
  allow('admin'),
  handle(async (req, res) => {
    const plans = await MembershipPlan.find().sort({ order: 1, monthlyPrice: 1 }).lean();
    const counts = await User.aggregate([{ $match: running() }, { $group: { _id: '$membership.plan', n: { $sum: 1 } } }]);
    const byPlan = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
    res.json({ success: true, data: plans.map((p) => ({ ...p, activeMembers: byPlan[String(p._id)] || 0 })) });
  }),
);

router.post(
  '/',
  protect,
  allow('admin'),
  ...planRules(false),
  validate,
  handle(async (req, res) => {
    res.status(201).json({ success: true, data: await MembershipPlan.create(req.valid) });
  }),
);

router.put(
  '/:id',
  protect,
  allow('admin'),
  ...planRules(true),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Membership plan');
    const plan = await MembershipPlan.findByIdAndUpdate(req.params.id, req.valid, { returnDocument: 'after', runValidators: true });
    if (!plan) throw notFound('Membership plan');
    res.json({ success: true, data: plan });
  }),
);

/** A plan with members on it is retired (hidden) instead of deleted, so their membership stays valid. */
router.delete(
  '/:id',
  protect,
  allow('admin'),
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Membership plan');
    const plan = await MembershipPlan.findById(req.params.id);
    if (!plan) throw notFound('Membership plan');
    // A plan with payments stays too: voiding one can put a member back on it.
    if ((await User.exists({ $or: [{ 'membership.plan': plan._id }, { 'membership.next.plan': plan._id }] })) || (await Payment.exists({ plan: plan._id }))) {
      plan.active = false;
      await plan.save();
      return res.json({ success: true, data: plan, message: 'Members have used this plan, so it was hidden instead of deleted.' });
    }
    await plan.deleteOne();
    res.json({ success: true });
  }),
);

module.exports = router;
