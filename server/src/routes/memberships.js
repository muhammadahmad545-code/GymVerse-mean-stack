/**
 * Memberships: the plans the gym offers, joining one, cancelling, and admins managing the plans.
 * There is no online payment: members pay at the front desk, so the site needs no paid service.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { body } = require('express-validator');
const MembershipPlan = require('../models/MembershipPlan');
const User = require('../models/User');
const { protect, allow } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { sendEmail, layout } = require('../services/email');
const { notify } = require('../services/notify');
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
const DAY = 24 * 60 * 60 * 1000;

router.get(
  '/',
  handle(async (req, res) => {
    const plans = await MembershipPlan.find({ active: true }).sort({ order: 1, monthlyPrice: 1 });
    res.json({ success: true, data: plans });
  }),
);

router.get(
  '/mine',
  protect,
  handle(async (req, res) => {
    const user = await User.findById(req.user._id).populate('membership.plan');
    res.json({ success: true, data: { ...user.membership.toObject(), rewardDays: user.rewardDays } });
  }),
);

/**
 * Joins (or switches to) a plan. Free days earned from referrals are added to the first period
 * and then used up.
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
    const now = new Date();
    const periodDays = req.valid.billing === 'yearly' ? 365 : 30;
    // Joining again cannot pile up free time: the same plan is refused, and a switch starts one
    // fresh period from today instead of adding to the days already left.
    const current = user.membership;
    const active = current?.status === 'active' && current.renewsAt > now;
    if (active && String(current.plan) === String(plan._id) && current.billing === req.valid.billing) {
      throw badRequest('You already have this membership.');
    }
    user.membership = {
      plan: plan._id,
      billing: req.valid.billing,
      status: 'active',
      startedAt: now,
      renewsAt: new Date(now.getTime() + (periodDays + user.rewardDays) * DAY),
    };
    const usedDays = user.rewardDays;
    user.rewardDays = 0;
    await user.save();

    const price = req.valid.billing === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice;
    const lines = [
      `You joined the ${plan.name} membership (${req.valid.billing}).`,
      `Please pay ${plan.currency} ${price.toLocaleString('en-US')} at the front desk on your first visit.`,
      ...(usedDays ? [`Your ${usedDays} free days from referrals were added.`] : []),
      `Your membership renews on ${user.membership.renewsAt.toDateString()}.`,
    ];
    await sendEmail({ to: user.email, subject: `Welcome to GymVerse ${plan.name}`, kind: 'membership', html: layout('Membership confirmed', lines) });
    await notify(user._id, `You joined ${plan.name}`, lines[1], '/dashboard/membership');
    const populated = await User.findById(user._id).populate('membership.plan');
    res.json({ success: true, data: populated.membership });
  }),
);

router.post(
  '/cancel',
  protect,
  handle(async (req, res) => {
    if (req.user.membership?.status !== 'active') throw badRequest('You do not have an active membership.');
    req.user.membership.status = 'cancelled';
    await req.user.save();
    const populated = await User.findById(req.user._id).populate('membership.plan');
    res.json({ success: true, data: populated.membership });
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
    const counts = await User.aggregate([{ $match: { 'membership.status': 'active' } }, { $group: { _id: '$membership.plan', n: { $sum: 1 } } }]);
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
    if (await User.exists({ 'membership.plan': plan._id })) {
      plan.active = false;
      await plan.save();
      return res.json({ success: true, data: plan, message: 'Members use this plan, so it was hidden instead of deleted.' });
    }
    await plan.deleteOne();
    res.json({ success: true });
  }),
);

module.exports = router;
