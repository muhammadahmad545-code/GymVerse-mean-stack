/**
 * Accounts: sign up (with an optional referral code), log in, demo logins, profile,
 * password change and reset, email check and favourites.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { body, param } = require('express-validator');
const env = require('../config/env');
const User = require('../models/User');
const Program = require('../models/Program');
const Trainer = require('../models/Trainer');
const { Referral } = require('../models/misc');
const { protect, signToken, notDemo } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { sendEmail, layout } = require('../services/email');
const { notify } = require('../services/notify');
const { handle, badRequest, unauthorized, forbidden, notFound, isId, ownImage } = require('../utils/http');

const bcrypt = require('bcryptjs');
// A real bcrypt hash of a random string, used when an email has no account.
const DUMMY_HASH = '$2a$12$oTmHW0cq5oJcN8/IAIe5ZuY6dzHSeg6b1XubS6iPNrnzse5y.a0zy';
const MAX_REFERRAL_REWARDS = 20;
// An admin's review notes about a trainer are private.
const PUBLIC_TRAINER = '-reviewNote -reviewedBy';

const router = express.Router();
const REFERRAL_REWARD_DAYS = 14;
const clientUrl = () => env.clientUrls[0];

// Slows down password guessing and email spam: 20 tries per 15 minutes per address.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please wait a few minutes and try again.' },
});

const password = (field = 'password') =>
  body(field)
    .isString()
    .isLength({ min: 8, max: 100 })
    .withMessage('Use at least 8 characters.')
    .matches(/[A-Za-z]/)
    .withMessage('Use at least one letter.')
    .matches(/\d/)
    .withMessage('Use at least one number.');

async function sendVerifyEmail(user) {
  const raw = user.createVerifyToken();
  await user.save({ validateModifiedOnly: true });
  const url = `${clientUrl()}/auth/verify-email/${raw}`;
  await sendEmail({
    to: user.email,
    subject: 'Confirm your GymVerse email',
    kind: 'verify',
    html: layout(`Welcome, ${user.name}`, ['Please confirm this is your email address.'], { label: 'Confirm email', url }),
  });
}

/** Gives both people their free days once a referred friend confirms their email. Capped per referrer. */
async function rewardReferral(user) {
  const referral = await Referral.findOneAndUpdate({ referred: user._id, rewardDays: 0 }, { rewardDays: REFERRAL_REWARD_DAYS }, { returnDocument: 'after' });
  if (!referral) return;
  const earned = await Referral.countDocuments({ referrer: referral.referrer, rewardDays: { $gt: 0 } });
  await User.updateOne({ _id: user._id }, { $inc: { rewardDays: REFERRAL_REWARD_DAYS } });
  if (earned <= MAX_REFERRAL_REWARDS) {
    await User.updateOne({ _id: referral.referrer }, { $inc: { rewardDays: REFERRAL_REWARD_DAYS } });
    await notify(referral.referrer, `${user.name} joined with your code`, `You both earned ${REFERRAL_REWARD_DAYS} free membership days.`, '/dashboard/referrals');
  }
}

const session = (user) => ({ token: signToken(user), user: user.toPublic() });

router.post(
  '/register',
  authLimiter,
  body('name').isString().trim().isLength({ min: 2, max: 60 }).withMessage('Enter your name (2 to 60 characters).'),
  body('email').isString().withMessage('Enter a valid email address.').isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  password(),
  body('goal').optional().isIn(User.GOALS).withMessage('Choose a goal from the list.'),
  body('referralCode').optional({ values: 'falsy' }).isString().trim().toUpperCase().isLength({ max: 16 }),
  validate,
  handle(async (req, res) => {
    const { name, email, goal, referralCode } = req.valid;
    if (await User.exists({ email })) throw badRequest('Please check the highlighted fields.', { email: 'An account with this email already exists.' });

    let referrer = null;
    if (referralCode) {
      referrer = await User.findOne({ referralCode });
      if (!referrer) throw badRequest('Please check the highlighted fields.', { referralCode: 'This referral code does not exist.' });
    }

    // Everyone starts as a member. Trainers apply from their dashboard and an admin approves them.
    const user = await User.create({ name, email, password: req.body.password, goal, referredBy: referrer?._id });

    // The free days are given once the friend confirms their email, so fake sign-ups earn nothing.
    if (referrer) await Referral.create({ referrer: referrer._id, referred: user._id, rewardDays: 0 });

    await sendVerifyEmail(user);
    res.status(201).json({ success: true, data: session(user) });
  }),
);

router.post(
  '/login',
  authLimiter,
  body('email').isString().withMessage('Enter a valid email address.').isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  body('password').isString().notEmpty().withMessage('Enter your password.'),
  validate,
  handle(async (req, res) => {
    // Turning demo logins off must also close the published demo password.
    if (process.env.DEMO_LOGIN === 'off' && env.demoEmails.includes(req.valid.email)) throw forbidden('Demo logins are turned off.');
    const user = await User.findOne({ email: req.valid.email }).select('+password +failedLogins +lockedUntil');
    // Compare against a dummy hash when there is no account, so the answer takes the same time either way.
    const ok = await bcrypt.compare(req.body.password, user?.password || DUMMY_HASH);
    if (!user || !ok) {
      // Wrong guesses are counted, but the real password still works: a stranger cannot lock someone out.
      if (user) await user.recordFailedLogin();
      if (user?.isLocked()) throw forbidden('Too many wrong passwords. Please wait 15 minutes or reset your password.');
      throw unauthorized('Wrong email or password.');
    }
    if (user.status === 'suspended') throw forbidden('Your account is suspended. Please contact the gym.');
    user.failedLogins = 0;
    user.lockedUntil = undefined;
    user.lastLoginAt = new Date();
    await user.save({ validateModifiedOnly: true });
    res.json({ success: true, data: session(user) });
  }),
);

/** One-click login to a shared demo account, so visitors can try every role. */
router.post(
  '/demo',
  authLimiter,
  body('role').isIn(['member', 'trainer', 'admin']).withMessage('Choose member, trainer or admin.'),
  validate,
  handle(async (req, res) => {
    if (process.env.DEMO_LOGIN === 'off') throw forbidden('Demo logins are turned off.');
    const user = await User.findOne({ email: `${req.valid.role}@gymverse.demo` });
    if (!user) throw notFound('Demo account');
    user.lastLoginAt = new Date();
    await user.save({ validateModifiedOnly: true });
    res.json({ success: true, data: session(user) });
  }),
);

router.get(
  '/me',
  protect,
  handle(async (req, res) => {
    const trainer = await Trainer.findOne({ user: req.user._id }).select('status').lean();
    res.json({ success: true, data: { ...req.user.toPublic(), trainerStatus: trainer?.status || null } });
  }),
);

router.put(
  '/me',
  protect,
  notDemo,
  body('name').optional().isString().trim().isLength({ min: 2, max: 60 }).withMessage('Enter your name (2 to 60 characters).'),
  body('phone').optional().isString().trim().isLength({ max: 30 }).matches(/^[+\d\s()-]*$/).withMessage('Use digits, spaces, +, ( ) and - only.')
    .custom((v) => v === '' || (v.match(/\d/g) || []).length >= 7).withMessage('Enter a full phone number (at least 7 digits).'),
  body('bio').optional().isString().trim().isLength({ max: 500 }).withMessage('Keep it under 500 characters.'),
  body('goal').optional().isIn(User.GOALS).withMessage('Choose a goal from the list.'),
  body('avatar').optional({ values: 'null' }).custom(ownImage),
  validate,
  handle(async (req, res) => {
    Object.assign(req.user, req.valid);
    await req.user.save();
    res.json({ success: true, data: req.user.toPublic() });
  }),
);

router.put(
  '/password',
  protect,
  notDemo,
  body('currentPassword').isString().notEmpty().withMessage('Enter your current password.'),
  password('newPassword'),
  validate,
  handle(async (req, res) => {
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.checkPassword(req.body.currentPassword))) {
      throw badRequest('Please check the highlighted fields.', { currentPassword: 'This is not your current password.' });
    }
    user.password = req.body.newPassword;
    await user.save();
    res.json({ success: true, data: session(user) });
  }),
);

/** Always answers the same way, so nobody can use it to find out who has an account. */
router.post(
  '/forgot-password',
  authLimiter,
  body('email').isString().withMessage('Enter a valid email address.').isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  validate,
  handle(async (req, res) => {
    const user = await User.findOne({ email: req.valid.email });
    if (user && !env.demoEmails.includes(user.email)) {
      const raw = user.createResetToken();
      await user.save({ validateModifiedOnly: true });
      const url = `${clientUrl()}/auth/reset-password/${raw}`;
      // Sent in the background, so the answer is not slower for an email that has an account.
      const sending = sendEmail({
        to: user.email,
        subject: 'Reset your GymVerse password',
        kind: 'reset',
        html: layout('Reset your password', ['Someone asked to reset the password for this account. The link works for one hour.', 'If it was not you, ignore this email: your password stays the same.'], { label: 'Choose a new password', url }),
      });
      if (env.isTest) await sending;
      else sending.catch((e) => console.error('Reset email not stored:', e.message));
    }
    res.json({ success: true, message: 'If that email has an account, a reset link is on its way.' });
  }),
);

router.post(
  '/reset-password/:token',
  authLimiter,
  param('token').isHexadecimal().isLength({ min: 64, max: 64 }).withMessage('This reset link is not valid.'),
  password(),
  validate,
  handle(async (req, res) => {
    const user = await User.findOne({
      resetPasswordToken: User.hashToken(req.params.token),
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires');
    if (!user) throw badRequest('This reset link has expired or was already used. Ask for a new one.');
    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    user.failedLogins = 0;
    user.lockedUntil = undefined;
    await user.save();
    res.json({ success: true, data: session(user) });
  }),
);

router.post(
  '/verify-email/:token',
  param('token').isHexadecimal().isLength({ min: 64, max: 64 }).withMessage('This link is not valid.'),
  validate,
  handle(async (req, res) => {
    const user = await User.findOne({
      emailVerifyToken: User.hashToken(req.params.token),
      $or: [{ emailVerifyExpires: { $gt: new Date() } }, { emailVerifyExpires: { $exists: false } }],
    }).select('+emailVerifyToken');
    if (!user) throw badRequest('This link has expired or was already used. Sign in and ask for a new one.');
    user.emailVerified = true;
    user.emailVerifyToken = undefined;
    user.emailVerifyExpires = undefined;
    await user.save({ validateModifiedOnly: true });
    await rewardReferral(user);
    res.json({ success: true, message: 'Your email is confirmed.' });
  }),
);

router.post(
  '/resend-verification',
  protect,
  authLimiter,
  handle(async (req, res) => {
    if (req.user.emailVerified) throw badRequest('Your email is already confirmed.');
    await sendVerifyEmail(req.user);
    res.json({ success: true, message: 'We sent a new confirmation link.' });
  }),
);

// Favourites: save programs and trainers to find them later.
const favorite = (kind, Model, field) => {
  router.post(
    `/favorites/${kind}/:id`,
    protect,
    handle(async (req, res) => {
      if (!isId(req.params.id) || !(await Model.exists({ _id: req.params.id }))) throw notFound(kind === 'programs' ? 'Program' : 'Trainer');
      await User.updateOne({ _id: req.user._id }, { $addToSet: { [field]: req.params.id } });
      const user = await User.findById(req.user._id);
      res.json({ success: true, data: user[field] });
    }),
  );
  router.delete(
    `/favorites/${kind}/:id`,
    protect,
    handle(async (req, res) => {
      await User.updateOne({ _id: req.user._id }, { $pull: { [field]: req.params.id } });
      const user = await User.findById(req.user._id);
      res.json({ success: true, data: user[field] });
    }),
  );
};
favorite('programs', Program, 'favoritePrograms');
favorite('trainers', Trainer, 'favoriteTrainers');

router.get(
  '/favorites',
  protect,
  handle(async (req, res) => {
    const user = await User.findById(req.user._id)
      .populate({ path: 'favoritePrograms', match: { status: 'published' }, select: '-sessions -description', populate: { path: 'trainer', select: PUBLIC_TRAINER, populate: { path: 'user', select: 'name' } } })
      .populate({ path: 'favoriteTrainers', select: PUBLIC_TRAINER, match: { status: 'approved' }, populate: { path: 'user', select: 'name avatar' } });
    res.json({ success: true, data: { programs: user.favoritePrograms, trainers: user.favoriteTrainers } });
  }),
);

module.exports = router;
