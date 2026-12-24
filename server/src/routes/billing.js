/**
 * The front desk: who has paid, who owes, adding walk-in members and writing down payments.
 * Admins only.
 */
const crypto = require('crypto');
const express = require('express');
const { body } = require('express-validator');
const env = require('../config/env');
const User = require('../models/User');
const Payment = require('../models/Payment');
const MembershipPlan = require('../models/MembershipPlan');
const ProgramRequest = require('../models/ProgramRequest');
const Setting = require('../models/Setting');
const { protect, allow, isDemo, hideContact } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { sendEmail, layout } = require('../services/email');
const { DAY, running, view, recordPayment, voidPayment, end } = require('../services/membership');
const { gymCurrency, openRequests, recordProgramPayment, voidProgramPayment } = require('../services/programs');
const { handle, paging, pageMeta, searchRegex, notFound, badRequest, isId, endOfDay } = require('../utils/http');

const router = express.Router();
router.use(protect, allow('admin'));

const INVITE_DAYS = 7;
const PLANS = [
  { path: 'membership.plan', select: 'name currency monthlyPrice yearlyPrice' },
  { path: 'membership.next.plan', select: 'name currency monthlyPrice yearlyPrice' },
];

const WAITING = { $or: [{ 'membership.status': 'pending' }, { 'membership.next.plan': { $ne: null } }] };
const filters = (now) => ({
  waiting: WAITING,
  active: running(now),
  ending: { 'membership.status': 'active', 'membership.renewsAt': { $gt: now, $lte: new Date(now.getTime() + 7 * DAY) } },
  ended: { $or: [{ 'membership.status': 'cancelled' }, { 'membership.status': 'active', 'membership.renewsAt': { $lte: now } }] },
  // Admins run the gym; they only show up here if they also have a membership.
  all: { $or: [{ role: { $ne: 'admin' } }, { 'membership.status': { $ne: 'none' } }] },
});

const row = (req, user) =>
  hideContact(req, {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    membership: view(user),
  });

router.get(
  '/members',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 20, max: 100 });
    const by = filters(new Date());
    const filter = { $and: [by[req.query.filter] || by.all] };
    const re = searchRegex(req.query.q);
    // The shared demo admin searches by name only, like on the users page.
    if (re) filter.$and.push({ $or: isDemo(req.user) ? [{ name: re }] : [{ name: re }, { email: re }, { phone: re }] });
    const sort = req.query.filter === 'ending' ? { 'membership.renewsAt': 1 } : { updatedAt: -1 };
    const [users, total] = await Promise.all([User.find(filter).sort(sort).skip(p.skip).limit(p.limit).populate(PLANS), User.countDocuments(filter)]);
    res.json({ success: true, data: users.map((u) => row(req, u)), meta: pageMeta(total, p) });
  }),
);

/** The figures at the top of the front desk page. */
router.get(
  '/summary',
  handle(async (req, res) => {
    const by = filters(new Date());
    const [waiting, programs, active, ending, ended, received, currency] = await Promise.all([
      User.countDocuments(by.waiting),
      openRequests().then((open) => ProgramRequest.countDocuments(open)),
      User.countDocuments(by.active),
      User.countDocuments(by.ending),
      User.countDocuments(by.ended),
      Payment.receivedThisMonth(),
      gymCurrency(),
    ]);
    res.json({ success: true, data: { waiting: waiting + programs, active, ending, ended, received, currency } });
  }),
);

/**
 * Adds someone who walked in. They get an email with a link to choose their own password; the gym
 * never sees or sets one.
 */
router.post(
  '/members',
  body('name').isString().trim().isLength({ min: 2, max: 60 }).withMessage('Enter their name (2 to 60 characters).'),
  body('email').isString().withMessage('Enter a valid email address.').isEmail().withMessage('Enter a valid email address.').isLength({ max: 120 }).normalizeEmail({ gmail_remove_dots: false }),
  body('phone').optional({ values: 'falsy' }).isString().trim().isLength({ max: 30 }).withMessage('Keep the phone number under 30 characters.'),
  validate,
  handle(async (req, res) => {
    const { name, email, phone } = req.valid;
    if (await User.exists({ email })) throw badRequest('Please check the highlighted fields.', { email: 'An account with this email already exists. Find it under Everyone.' });
    const user = await User.create({ name, email, phone, password: `${crypto.randomBytes(24).toString('base64url')}a1` });
    const raw = user.createResetToken();
    user.resetPasswordExpires = new Date(Date.now() + INVITE_DAYS * DAY);
    await user.save({ validateModifiedOnly: true });
    const url = `${env.clientUrls[0]}/auth/reset-password/${raw}`;
    await sendEmail({
      to: email,
      subject: 'Your GymVerse account',
      kind: 'reset',
      html: layout(`Welcome, ${name}`, ['The gym made an account for you. Choose a password to see your membership and programs.', `The link works for ${INVITE_DAYS} days.`], { label: 'Choose a password', url }),
    });
    res.status(201).json({ success: true, data: row(req, user) });
  }),
);

const loadMember = async (id) => {
  const user = isId(id) ? await User.findById(id) : null;
  if (!user) throw notFound('Member');
  return user;
};

router.post(
  '/members/:id/payments',
  body('plan').custom(isId).withMessage('Choose a plan.'),
  body('billing').isIn(['monthly', 'yearly']).withMessage('Choose monthly or yearly.'),
  body('amount').isInt({ min: 0, max: 10000000 }).toInt().withMessage('Enter the amount in whole numbers.'),
  body('method').isIn(Payment.METHODS).withMessage('Choose how they paid.'),
  body('note').optional({ values: 'falsy' }).isString().trim().isLength({ max: 200 }),
  body('until').optional({ values: 'falsy' }).isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage('Enter a date.'),
  validate,
  handle(async (req, res) => {
    const user = await loadMember(req.params.id);
    const plan = await MembershipPlan.findById(req.valid.plan);
    if (!plan) throw notFound('Membership plan');
    let { until } = req.valid;
    if (until) {
      // The member keeps the whole of the chosen day, as the gym's own calendar has it.
      until = endOfDay(until, (await Setting.site()).timezone);
      if (until <= new Date() || until > new Date(Date.now() + 800 * DAY)) {
        throw badRequest('Please check the highlighted fields.', { until: 'Choose a date in the next two years.' });
      }
    }
    await recordPayment({ ...req.valid, until, user, plan, admin: req.user });
    res.status(201).json({ success: true, data: row(req, await User.findById(user._id).populate(PLANS)) });
  }),
);

router.post(
  '/members/:id/end',
  handle(async (req, res) => {
    const user = await loadMember(req.params.id);
    end(user);
    await user.save();
    res.json({ success: true, data: row(req, await user.populate(PLANS)) });
  }),
);

/** Programs members asked for and still have to pay, oldest first. */
router.get(
  '/programs',
  handle(async (req, res) => {
    const requests = await ProgramRequest.find(await openRequests())
      .sort({ createdAt: 1 })
      .limit(100)
      .populate('user', 'name email phone')
      .populate('program', 'title price')
      .lean();
    const data = requests
      .filter((r) => r.user)
      .map((r) => ({ _id: r._id, createdAt: r.createdAt, program: r.program, user: hideContact(req, { ...r.user, phone: r.user.phone || '' }) }));
    res.json({ success: true, data });
  }),
);

router.post(
  '/programs/:id/payments',
  body('amount').isInt({ min: 0, max: 10000000 }).toInt().withMessage('Enter the amount in whole numbers.'),
  body('method').isIn(Payment.METHODS).withMessage('Choose how they paid.'),
  body('note').optional({ values: 'falsy' }).isString().trim().isLength({ max: 200 }),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Request');
    await recordProgramPayment({ ...req.valid, requestId: req.params.id, admin: req.user });
    res.status(201).json({ success: true });
  }),
);

router.delete(
  '/programs/:id',
  handle(async (req, res) => {
    if (!isId(req.params.id) || !(await ProgramRequest.findByIdAndDelete(req.params.id))) throw notFound('Request');
    res.json({ success: true });
  }),
);

router.get(
  '/payments',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 25, max: 100 });
    const [items, total] = await Promise.all([
      Payment.find().sort({ createdAt: -1, _id: -1 }).skip(p.skip).limit(p.limit).populate('recordedBy', 'name').lean(),
      Payment.countDocuments(),
    ]);
    // Only the newest membership payment of each member can be undone; a program payment always can.
    const latest = await Payment.aggregate([
      { $match: { user: { $in: items.map((i) => i.user) }, kind: { $ne: 'program' }, voidedAt: null } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $group: { _id: '$user', id: { $first: '$_id' } } },
    ]);
    const voidable = new Set(latest.map((l) => String(l.id)));
    res.json({ success: true, data: items.map((i) => ({ ...i, voidable: i.kind === 'program' ? !i.voidedAt : voidable.has(String(i._id)) })), meta: pageMeta(total, p) });
  }),
);

router.post(
  '/payments/:id/void',
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Payment');
    const isProgram = await Payment.exists({ _id: req.params.id, kind: 'program' });
    await (isProgram ? voidProgramPayment : voidPayment)(req.params.id);
    res.json({ success: true });
  }),
);

module.exports = router;
