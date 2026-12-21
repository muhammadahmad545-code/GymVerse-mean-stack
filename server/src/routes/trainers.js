/**
 * Trainers: the public directory, applying to become a trainer, a trainer's own profile and
 * dashboard, YouTube videos, reviews and messages to a trainer.
 */
const express = require('express');
const { body } = require('express-validator');
const Trainer = require('../models/Trainer');
const Program = require('../models/Program');
const Enrollment = require('../models/Enrollment');
const Review = require('../models/Review');
const Message = require('../models/Message');
const { ExercisePlan, DietPlan } = require('../models/Plan');
const { protect, optionalAuth, allow, notDemo } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { addReviewRoutes } = require('../services/reviews');
const { notify, notifyAdmins } = require('../services/notify');
const { handle, paging, pageMeta, searchRegex, pickSort, notFound, badRequest, conflict, forbidden, isId, ownImage } = require('../utils/http');

const router = express.Router();
const USER_FIELDS = 'name avatar';

const profileRules = (optional) => {
  const f = (chain) => (optional ? chain.optional() : chain);
  return [
    f(body('headline')).isString().trim().isLength({ min: 5, max: 90 }).withMessage('Write a headline of 5 to 90 characters.'),
    f(body('bio')).isString().trim().isLength({ min: 40, max: 2000 }).withMessage('Write 40 to 2000 characters about yourself.'),
    f(body('specialties')).isArray({ min: 1, max: 5 }).withMessage('Choose between 1 and 5 specialties.').custom((v) => new Set(v).size === v.length).withMessage('Choose each specialty only once.'),
    body('specialties.*').isIn(Trainer.SPECIALTIES).withMessage('Choose specialties from the list.'),
    f(body('experienceYears')).isInt({ min: 0, max: 60 }).toInt().withMessage('Enter years of experience (0 to 60).'),
    body('certifications').optional().isArray({ max: 10 }).withMessage('Add up to 10 certifications.'),
    body('certifications.*').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Each certification needs 2 to 100 characters.'),
    body('hourlyRate').optional().isInt({ min: 0, max: 100000 }).toInt().withMessage('Enter a rate from 0 to 100,000.'),
    body('city').optional().isString().trim().isLength({ max: 60 }),
    body('availability').optional().isString().trim().isLength({ max: 200 }).withMessage('Keep it under 200 characters.'),
    body('photo').optional({ values: 'null' }).custom(ownImage),
  ];
};

router.get('/specialties', (req, res) => res.json({ success: true, data: Trainer.SPECIALTIES }));

/** The public directory: approved trainers only. */
router.get(
  '/',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 12 });
    const filter = { status: 'approved' };
    if (Trainer.SPECIALTIES.includes(req.query.specialty)) filter.specialties = req.query.specialty;
    const minRating = Number(req.query.minRating);
    if (minRating >= 1 && minRating <= 5) filter['rating.average'] = { $gte: minRating };
    const re = searchRegex(req.query.q);
    if (re) {
      const users = await require('../models/User').find({ name: re }).select('_id').lean();
      filter.$or = [{ headline: re }, { bio: re }, { city: re }, { user: { $in: users.map((u) => u._id) } }];
    }
    const sort = pickSort(req.query.sort, { rating: { 'rating.average': -1, 'rating.count': -1 }, experience: { experienceYears: -1 }, newest: { createdAt: -1 }, 'price-asc': { hourlyRate: 1 } }, 'rating');
    const [items, total] = await Promise.all([
      Trainer.find(filter).sort(sort).skip(p.skip).limit(p.limit).populate('user', USER_FIELDS).select('-reviewNote -reviewedBy').lean(),
      Trainer.countDocuments(filter),
    ]);
    res.json({ success: true, data: items, meta: pageMeta(total, p) });
  }),
);

/** The logged-in user's own trainer profile, whatever its status. */
router.get(
  '/me',
  protect,
  handle(async (req, res) => {
    const trainer = await Trainer.findOne({ user: req.user._id }).populate('user', USER_FIELDS);
    res.json({ success: true, data: trainer });
  }),
);

/** A member applies to become a trainer. A rejected application can be sent again. */
router.post(
  '/apply',
  protect,
  ...profileRules(false),
  validate,
  handle(async (req, res) => {
    if (req.user.role === 'admin') throw badRequest('Admins cannot apply to be trainers.');
    const existing = await Trainer.findOne({ user: req.user._id });
    if (existing && existing.status !== 'rejected') throw conflict(existing.status === 'pending' ? 'Your application is already waiting for review.' : 'You already have a trainer profile.');
    const data = { ...req.valid, status: 'pending', reviewNote: undefined, reviewedAt: undefined, reviewedBy: undefined };
    const trainer = existing ? Object.assign(existing, data) : new Trainer({ ...data, user: req.user._id });
    await trainer.save();
    await notifyAdmins('New trainer application', `${req.user.name} applied to be a trainer.`, '/admin/trainers');
    res.status(201).json({ success: true, data: trainer });
  }),
);

router.put(
  '/me',
  protect,
  notDemo,
  ...profileRules(true),
  validate,
  handle(async (req, res) => {
    const trainer = await Trainer.findOne({ user: req.user._id });
    if (!trainer) throw notFound('Trainer profile');
    Object.assign(trainer, req.valid);
    await trainer.save();
    res.json({ success: true, data: trainer });
  }),
);

/** Accepts a full YouTube link or just the 11-character video id. */
function youtubeId(input) {
  const text = String(input || '').trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  const m = text.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

router.post(
  '/me/videos',
  protect,
  body('title').isString().trim().isLength({ min: 3, max: 100 }).withMessage('Give the video a title (3 to 100 characters).'),
  body('url').custom((v) => Boolean(youtubeId(v))).withMessage('Paste a YouTube link.'),
  validate,
  handle(async (req, res) => {
    const trainer = await Trainer.findOne({ user: req.user._id });
    if (!trainer) throw notFound('Trainer profile');
    if (trainer.videos.length >= 12) throw badRequest('You can show up to 12 videos.');
    trainer.videos.push({ title: req.valid.title, youtubeId: youtubeId(req.body.url) });
    await trainer.save();
    res.status(201).json({ success: true, data: trainer.videos });
  }),
);

router.delete(
  '/me/videos/:videoId',
  protect,
  handle(async (req, res) => {
    const trainer = await Trainer.findOne({ user: req.user._id });
    if (!trainer) throw notFound('Trainer profile');
    trainer.videos.pull({ _id: req.params.videoId });
    await trainer.save();
    res.json({ success: true, data: trainer.videos });
  }),
);

/** Numbers for the trainer dashboard, all from real records. */
router.get(
  '/me/dashboard',
  protect,
  allow('trainer'),
  handle(async (req, res) => {
    const trainer = await Trainer.findOne({ user: req.user._id });
    if (!trainer) throw notFound('Trainer profile');
    const programs = await Program.find({ trainer: trainer._id }).select('title status enrolledCount rating').lean();
    const programIds = programs.map((p) => p._id);
    const [students, unread, exercisePlans, dietPlans, recentReviews] = await Promise.all([
      Enrollment.distinct('user', { program: { $in: programIds } }),
      Message.countDocuments({ to: 'trainer', trainer: trainer._id, status: 'new' }),
      ExercisePlan.countDocuments({ trainer: trainer._id }),
      DietPlan.countDocuments({ trainer: trainer._id }),
      Review.find({ $or: [{ targetType: 'Trainer', target: trainer._id }, { targetType: 'Program', target: { $in: programIds } }] })
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('user', 'name')
        .lean(),
    ]);
    res.json({
      success: true,
      data: {
        trainer,
        programs,
        counts: {
          programs: programs.length,
          published: programs.filter((p) => p.status === 'published').length,
          enrollments: programs.reduce((n, p) => n + p.enrolledCount, 0),
          students: students.length,
          unreadMessages: unread,
          exercisePlans,
          dietPlans,
        },
        recentReviews,
      },
    });
  }),
);

/** A trainer's public page. Owners and admins can also see a profile that is not approved yet. */
router.get(
  '/:id',
  optionalAuth,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Trainer');
    const trainer = await Trainer.findById(req.params.id).populate('user', USER_FIELDS).lean();
    if (!trainer) throw notFound('Trainer');
    const isOwner = req.user && String(trainer.user._id) === String(req.user._id);
    if (trainer.status !== 'approved' && !isOwner && req.user?.role !== 'admin') throw notFound('Trainer');
    const [programs, exercisePlans, dietPlans] = await Promise.all([
      Program.find({ trainer: trainer._id, status: 'published' }).sort({ createdAt: -1 }).select('title summary category level weeks sessionsPerWeek price cover rating enrolledCount status').lean(),
      ExercisePlan.find({ trainer: trainer._id, status: 'published' }).select('title summary goal level daysPerWeek savedCount status').lean(),
      DietPlan.find({ trainer: trainer._id, status: 'published' }).select('title summary goal level diet meals savedCount status').lean(),
    ]);
    if (!isOwner && req.user?.role !== 'admin') {
      delete trainer.reviewNote;
      delete trainer.reviewedBy;
    }
    // Each item carries a short trainer record, the same shape the list endpoints return.
    const owner = { _id: trainer._id, user: trainer.user, headline: trainer.headline, rating: trainer.rating };
    const withTrainer = (list) => list.map((item) => ({ ...item, trainer: owner }));
    const diets = dietPlans.map(({ meals, ...plan }) => ({
      ...plan,
      totals: ['calories', 'protein', 'carbs', 'fat'].reduce((t, k) => ({ ...t, [k]: (meals || []).reduce((sum, m) => sum + (m[k] || 0), 0) }), {}),
    }));
    res.json({
      success: true,
      data: { ...trainer, programs: withTrainer(programs), exercisePlans: withTrainer(exercisePlans), dietPlans: withTrainer(diets) },
    });
  }),
);

addReviewRoutes(router, {
  targetType: 'Trainer',
  Model: Trainer,
  visible: (t) => t.status === 'approved',
  // Only people who really trained with or talked to the trainer can rate them, so ratings cannot be faked with throwaway accounts.
  canReview: async (req, trainer) => {
    if (String(trainer.user) === String(req.user._id)) return 'You cannot review yourself.';
    if (!req.user.emailVerified) return 'Please confirm your email before writing a review.';
    const programs = await Program.find({ trainer: trainer._id }).select('_id').lean();
    const [enrolled, messaged] = await Promise.all([
      programs.length ? Enrollment.exists({ user: req.user._id, program: { $in: programs.map((p) => p._id) } }) : null,
      Message.exists({ from: req.user._id, trainer: trainer._id }),
    ]);
    return enrolled || messaged ? null : 'Follow one of this trainer\'s programs or message them before writing a review.';
  },
  afterReview: (req, trainer, review) => notify(trainer.user, 'New review', `${req.user.name} gave you ${review.rating} stars.`, `/trainers/${trainer._id}`),
});

/** A logged-in member writes to a trainer. The trainer reads and replies in their dashboard. */
router.post(
  '/:id/messages',
  protect,
  body('subject').isString().trim().isLength({ min: 3, max: 120 }).withMessage('Write a subject of 3 to 120 characters.'),
  body('body').isString().trim().isLength({ min: 10, max: 3000 }).withMessage('Write 10 to 3000 characters.'),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Trainer');
    const trainer = await Trainer.findOne({ _id: req.params.id, status: 'approved' });
    if (!trainer) throw notFound('Trainer');
    if (String(trainer.user) === String(req.user._id)) throw forbidden('You cannot message yourself.');
    const message = await Message.create({
      to: 'trainer',
      trainer: trainer._id,
      from: req.user._id,
      name: req.user.name,
      email: req.user.email,
      subject: req.valid.subject,
      body: req.valid.body,
    });
    await notify(trainer.user, 'New message', `${req.user.name}: ${req.valid.subject}`, '/studio/inbox');
    res.status(201).json({ success: true, data: message });
  }),
);

module.exports = router;
