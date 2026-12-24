/**
 * Admin: an overview with real numbers, users, trainer applications, programs and the email outbox.
 * Blog, gallery, memberships, messages and the newsletter have their admin routes in their own files.
 */
const express = require('express');
const { body } = require('express-validator');
const env = require('../config/env');
const User = require('../models/User');
const Trainer = require('../models/Trainer');
const Program = require('../models/Program');
const Enrollment = require('../models/Enrollment');
const ProgramRequest = require('../models/ProgramRequest');
const { openRequests } = require('../services/programs');
const Review = require('../models/Review');
const Message = require('../models/Message');
const Post = require('../models/Post');
const MembershipPlan = require('../models/MembershipPlan');
const Payment = require('../models/Payment');
const { running } = require('../services/membership');
const { ExercisePlan, DietPlan } = require('../models/Plan');
const { Email, GalleryPhoto, Subscriber, Notification, Referral, Image } = require('../models/misc');
const { protect, allow, isDemo, hideContact } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { sendEmail, layout } = require('../services/email');
const { notify } = require('../services/notify');
const { handle, paging, pageMeta, searchRegex, notFound, badRequest, forbidden, isId } = require('../utils/http');

const router = express.Router();
router.use(protect, allow('admin'));

/** New sign-ups per month for the last six months, oldest first, including empty months. */
async function signupsByMonth() {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  start.setMonth(start.getMonth() - 5);
  const rows = await User.aggregate([
    { $match: { createdAt: { $gte: start } } },
    { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, n: { $sum: 1 } } },
  ]);
  const months = [];
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
    const row = rows.find((r) => r._id.y === d.getFullYear() && r._id.m === d.getMonth() + 1);
    months.push({ month: d.toLocaleString('en-US', { month: 'short', year: 'numeric' }), count: row ? row.n : 0 });
  }
  return months;
}

router.get(
  '/overview',
  handle(async (req, res) => {
    const [members, trainers, admins, pendingTrainers, programs, publishedPrograms, enrollments, newMessages, pendingPosts, pendingPhotos, subscribers, plans, activeByPlan, recentUsers, waitingMembers, received, waitingPrograms] =
      await Promise.all([
        User.countDocuments({ role: 'member' }),
        User.countDocuments({ role: 'trainer' }),
        User.countDocuments({ role: 'admin' }),
        Trainer.countDocuments({ status: 'pending' }),
        Program.countDocuments(),
        Program.countDocuments({ status: 'published' }),
        Enrollment.countDocuments(),
        Message.countDocuments({ to: 'gym', status: 'new' }),
        Post.countDocuments({ status: 'pending' }),
        GalleryPhoto.countDocuments({ status: 'pending' }),
        Subscriber.countDocuments({ status: 'subscribed' }),
        MembershipPlan.find().lean(),
        User.aggregate([{ $match: running() }, { $group: { _id: { plan: '$membership.plan', billing: '$membership.billing' }, n: { $sum: 1 } } }]),
        User.find().sort({ createdAt: -1 }).limit(6).select('name email role createdAt').lean(),
        User.countDocuments({ $or: [{ 'membership.status': 'pending' }, { 'membership.next.plan': { $ne: null } }] }),
        Payment.receivedThisMonth(),
        openRequests().then((open) => ProgramRequest.countDocuments(open)),
      ]);

    // Expected income per month from memberships that are running now (yearly plans counted as 1/12).
    const planById = Object.fromEntries(plans.map((p) => [String(p._id), p]));
    let monthlyIncome = 0;
    let activeMemberships = 0;
    const membershipsByPlan = {};
    for (const row of activeByPlan) {
      const plan = planById[String(row._id.plan)];
      if (!plan) continue;
      activeMemberships += row.n;
      membershipsByPlan[plan.name] = (membershipsByPlan[plan.name] || 0) + row.n;
      monthlyIncome += row.n * (row._id.billing === 'yearly' ? plan.yearlyPrice / 12 : plan.monthlyPrice);
    }

    res.json({
      success: true,
      data: {
        counts: { members, trainers, admins, pendingTrainers, programs, publishedPrograms, enrollments, newMessages, pendingPosts, pendingPhotos, subscribers, activeMemberships, waitingPayments: waitingMembers + waitingPrograms },
        receivedThisMonth: received,
        monthlyIncome: Math.round(monthlyIncome),
        currency: plans[0]?.currency || 'PKR',
        membershipsByPlan,
        signupsByMonth: await signupsByMonth(),
        recentUsers: recentUsers.map((u) => hideContact(req, u)),
      },
    });
  }),
);

router.get(
  '/users',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 20, max: 100 });
    const filter = {};
    if (User.ROLES.includes(req.query.role)) filter.role = req.query.role;
    if (['active', 'suspended'].includes(req.query.status)) filter.status = req.query.status;
    const re = searchRegex(req.query.q);
    const demo = isDemo(req.user);
    // The shared demo admin searches by name only and sees masked contact details.
    if (re) filter.$or = demo ? [{ name: re }] : [{ name: re }, { email: re }];
    const [items, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).populate('membership.plan', 'name').lean(),
      User.countDocuments(filter),
    ]);
    const shown = items.map(({ password, ...u }) => hideContact(req, u));
    res.json({ success: true, data: shown, meta: pageMeta(total, p) });
  }),
);

function guardTarget(req, user) {
  if (String(user._id) === String(req.user._id)) throw badRequest('You cannot change or delete your own account here.');
  if (env.demoEmails.includes(user.email)) throw forbidden('Demo accounts are shared by every visitor and cannot be changed.');
}

/** Suspend or reactivate a user, or make someone an admin. */
router.put(
  '/users/:id',
  body('status').optional().isIn(['active', 'suspended']).withMessage('Choose active or suspended.'),
  body('role').optional().isIn(['member', 'admin']).withMessage('Trainers are made by approving their application.'),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('User');
    const user = await User.findById(req.params.id);
    if (!user) throw notFound('User');
    guardTarget(req, user);
    if (req.valid.role && user.role === 'trainer') throw badRequest('Suspend the trainer profile first, then change the role.');
    Object.assign(user, req.valid);
    await user.save();
    res.json({ success: true, data: user.toPublic() });
  }),
);

/** Deletes a user and everything that belongs only to them. */
router.delete(
  '/users/:id',
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('User');
    const user = await User.findById(req.params.id);
    if (!user) throw notFound('User');
    guardTarget(req, user);
    const trainer = await Trainer.findOne({ user: user._id });
    if (trainer) {
      const programIds = (await Program.find({ trainer: trainer._id }).select('_id').lean()).map((p) => p._id);
      if (await Payment.exists({ program: { $in: programIds }, kind: 'program', voidedAt: null })) {
        throw badRequest('Members have paid for this trainer\'s programs. Suspend the trainer instead: members keep access.');
      }
      await Promise.all([
        Enrollment.deleteMany({ program: { $in: programIds } }),
        ProgramRequest.deleteMany({ program: { $in: programIds } }),
        Review.deleteMany({ $or: [{ targetType: 'Program', target: { $in: programIds } }, { targetType: 'Trainer', target: trainer._id }] }),
        Program.deleteMany({ trainer: trainer._id }),
        ExercisePlan.deleteMany({ trainer: trainer._id }),
        DietPlan.deleteMany({ trainer: trainer._id }),
        Message.deleteMany({ trainer: trainer._id }),
        trainer.deleteOne(),
      ]);
    }
    const reviewTargets = await Review.find({ user: user._id }).select('targetType target').lean();
    // Keep the public counters honest: this person no longer follows programs or saves plans.
    const followed = await Enrollment.find({ user: user._id }).select('program').lean();
    await Promise.all([
      Program.updateMany({ _id: { $in: followed.map((e) => e.program) } }, { $inc: { enrolledCount: -1 } }),
      ExercisePlan.updateMany({ _id: { $in: user.savedExercisePlans || [] } }, { $inc: { savedCount: -1 } }),
      DietPlan.updateMany({ _id: { $in: user.savedDietPlans || [] } }, { $inc: { savedCount: -1 } }),
      Message.deleteMany({ from: user._id }),
    ]);
    await Promise.all([
      Enrollment.deleteMany({ user: user._id }),
      ProgramRequest.deleteMany({ user: user._id }),
      Review.deleteMany({ user: user._id }),
      Notification.deleteMany({ user: user._id }),
      Referral.deleteMany({ $or: [{ referrer: user._id }, { referred: user._id }] }),
      GalleryPhoto.deleteMany({ uploadedBy: user._id }),
      Image.deleteMany({ owner: user._id }),
      Post.deleteMany({ author: user._id }),
      Post.updateMany({}, { $pull: { likes: user._id, comments: { user: user._id } } }),
    ]);
    await Promise.all(reviewTargets.map((r) => Review.refreshRating(r.targetType, r.target)));
    await user.deleteOne();
    res.json({ success: true });
  }),
);

router.get(
  '/trainers',
  handle(async (req, res) => {
    const status = ['pending', 'approved', 'rejected', 'suspended'].includes(req.query.status) ? req.query.status : 'pending';
    const items = await Trainer.find({ status }).sort({ updatedAt: -1 }).limit(500).populate('user', 'name email avatar createdAt').lean();
    res.json({ success: true, data: items.map((t) => (t.user ? { ...t, user: hideContact(req, t.user) } : t)) });
  }),
);

/**
 * Approves, rejects or suspends a trainer. Approval makes the user a trainer; rejection or
 * suspension makes them a member again and hides their programs.
 */
router.put(
  '/trainers/:id/status',
  body('status').isIn(['approved', 'rejected', 'suspended']).withMessage('Choose approved, rejected or suspended.'),
  body('note').optional().isString().trim().isLength({ max: 500 }),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Trainer');
    const trainer = await Trainer.findById(req.params.id).populate('user');
    if (!trainer) throw notFound('Trainer');
    const { status, note } = req.valid;
    if (status === 'rejected' && !note) throw badRequest('Please check the highlighted fields.', { note: 'Tell the applicant why, so they can fix it.' });
    trainer.status = status;
    trainer.reviewNote = note || '';
    trainer.reviewedBy = req.user._id;
    trainer.reviewedAt = new Date();
    await trainer.save();

    const user = trainer.user;
    if (status === 'approved' && user.role !== 'admin') user.role = 'trainer';
    if (status !== 'approved' && user.role === 'trainer') {
      user.role = 'member';
      // Nothing they wrote stays on the public site while they are not an approved trainer.
      await Promise.all([
        Program.updateMany({ trainer: trainer._id, status: 'published' }, { status: 'draft' }),
        ExercisePlan.updateMany({ trainer: trainer._id, status: 'published' }, { status: 'draft' }),
        DietPlan.updateMany({ trainer: trainer._id, status: 'published' }, { status: 'draft' }),
        Post.updateMany({ author: user._id, status: 'published' }, { status: 'draft' }),
      ]);
    }
    await user.save();

    const text = {
      approved: ['Your trainer application was approved.', 'You can now publish programs, exercise and diet plans, and blog posts from your dashboard.'],
      rejected: ['Your trainer application was not approved this time.', `Reason: ${note}`, 'You can update your profile and apply again.'],
      suspended: ['Your trainer profile has been suspended.', ...(note ? [`Reason: ${note}`] : []), 'Please contact the gym.'],
    }[status];
    await sendEmail({ to: user.email, subject: `GymVerse trainer application: ${status}`, kind: 'approval', html: layout('Trainer application', text) });
    await notify(user._id, `Trainer application ${status}`, text[0], status === 'approved' ? '/studio' : '/become-a-trainer');
    res.json({ success: true, data: trainer });
  }),
);

router.get(
  '/programs',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 20, max: 100 });
    const filter = ['draft', 'published', 'hidden'].includes(req.query.status) ? { status: req.query.status } : {};
    const re = searchRegex(req.query.q);
    if (re) filter.title = re;
    const [items, total] = await Promise.all([
      Program.find(filter)
        .sort({ updatedAt: -1 })
        .skip(p.skip)
        .limit(p.limit)
        .select('-sessions -description')
        .populate({ path: 'trainer', select: 'user', populate: { path: 'user', select: 'name' } })
        .lean(),
      Program.countDocuments(filter),
    ]);
    res.json({ success: true, data: items, meta: pageMeta(total, p) });
  }),
);

router.get(
  '/posts',
  handle(async (req, res) => {
    const filter = ['draft', 'pending', 'published', 'rejected'].includes(req.query.status) ? { status: req.query.status } : { status: 'pending' };
    res.json({ success: true, data: await Post.find(filter).sort({ updatedAt: -1 }).limit(500).select('-comments').populate('author', 'name role').lean() });
  }),
);

/** Every email the site sent or stored: useful when no SMTP account is set up. */
router.get(
  '/outbox',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 20, max: 100 });
    const [items, total] = await Promise.all([Email.find().sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).lean(), Email.countDocuments()]);
    res.json({ success: true, data: items, meta: pageMeta(total, p) });
  }),
);

/** Sends a test email to the admin, to check the SMTP settings. */
router.post(
  '/outbox/test',
  handle(async (req, res) => {
    const email = await sendEmail({ to: req.user.email, subject: 'GymVerse test email', kind: 'test', html: layout('It works', ['Email from GymVerse is set up correctly.']) });
    res.json({ success: true, data: email });
  }),
);

module.exports = router;
