/**
 * Training programs: browse and search, a trainer's own programs, writing and publishing them,
 * enrolling, ticking off sessions and reviews.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const env = require('../config/env');
const Program = require('../models/Program');
const Trainer = require('../models/Trainer');
const Enrollment = require('../models/Enrollment');
const ProgramRequest = require('../models/ProgramRequest');
const Payment = require('../models/Payment');
const User = require('../models/User');
const { protect, optionalAuth, allow, keepPublic } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { addReviewRoutes } = require('../services/reviews');
const { paidFor, openRequests, enroll, requestProgram } = require('../services/programs');
const { handle, paging, pageMeta, searchRegex, pickSort, notFound, badRequest, forbidden, isId, ownImage } = require('../utils/http');

const router = express.Router();
const TRAINER_POPULATE = { path: 'trainer', select: 'user headline photo rating', populate: { path: 'user', select: 'name avatar' } };

const programRules = (optional) => {
  const f = (chain) => (optional ? chain.optional() : chain);
  return [
    f(body('title')).isString().trim().isLength({ min: 5, max: 90 }).withMessage('Write a title of 5 to 90 characters.'),
    f(body('summary')).isString().trim().isLength({ min: 20, max: 200 }).withMessage('Write a summary of 20 to 200 characters.'),
    f(body('description')).isString().trim().isLength({ min: 50, max: 5000 }).withMessage('Write a description of 50 to 5000 characters.'),
    f(body('category')).isIn(Program.CATEGORIES).withMessage('Choose a category.'),
    f(body('level')).isIn(Program.LEVELS).withMessage('Choose a level.'),
    f(body('weeks')).isInt({ min: 1, max: 52 }).toInt().withMessage('Choose 1 to 52 weeks.'),
    f(body('sessionsPerWeek')).isInt({ min: 1, max: 7 }).toInt().withMessage('Choose 1 to 7 sessions a week.'),
    body('price').optional().isInt({ min: 0, max: 1000000 }).toInt().withMessage('Enter a price from 0 (free) upwards.'),
    body('cover').optional({ values: 'null' }).custom(ownImage),
    body('goals').optional().isArray({ max: 8 }).withMessage('Add up to 8 goals.'),
    body('goals.*').isString().trim().isLength({ min: 3, max: 120 }),
    body('equipment').optional().isArray({ max: 15 }).withMessage('List up to 15 pieces of equipment.'),
    body('equipment.*').isString().trim().isLength({ min: 2, max: 60 }),
    body('sessions').optional().isArray({ max: 364 }).withMessage('Too many sessions.'),
    body('sessions.*.week').isInt({ min: 1, max: 52 }).toInt(),
    body('sessions.*.day').isInt({ min: 1, max: 7 }).toInt(),
    body('sessions.*.title').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Each session needs a title.'),
    body('sessions.*.focus').optional().isString().trim().isLength({ max: 200 }),
    body('sessions.*.minutes').optional().isInt({ min: 5, max: 240 }).toInt(),
    body('sessions.*._id').optional().custom(isId),
  ];
};

// Asking for a paid program sends an email, so one account cannot do it over and over.
const enrollLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 1000 : 30,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'You have asked for many programs. Please try again in an hour.' },
});

/** Sessions must fit inside the program's length. */
function checkSessions(program) {
  const outside = program.sessions.find((s) => s.week > program.weeks);
  if (outside) throw badRequest(`"${outside.title}" is in week ${outside.week}, but the program has ${program.weeks} weeks.`);
}

async function myTrainer(req) {
  const trainer = await Trainer.findOne({ user: req.user._id, status: 'approved' });
  if (!trainer) throw forbidden('Only approved trainers can do this.');
  return trainer;
}

async function loadOwned(req) {
  if (!isId(req.params.id)) throw notFound('Program');
  const program = await Program.findById(req.params.id);
  if (!program) throw notFound('Program');
  if (req.user.role !== 'admin') {
    const trainer = await Trainer.findOne({ user: req.user._id });
    if (!trainer || String(program.trainer) !== String(trainer._id)) throw forbidden('This is not your program.');
  }
  return program;
}

router.get('/options', (req, res) => res.json({ success: true, data: { categories: Program.CATEGORIES, levels: Program.LEVELS } }));

router.get(
  '/',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 12 });
    const filter = { status: 'published' };
    if (Program.CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    if (Program.LEVELS.includes(req.query.level)) filter.level = req.query.level;
    if (isId(req.query.trainer)) filter.trainer = req.query.trainer;
    if (req.query.free === 'true') filter.price = 0;
    const re = searchRegex(req.query.q);
    if (re) filter.$or = [{ title: re }, { summary: re }];
    const sort = pickSort(
      req.query.sort,
      { newest: { createdAt: -1 }, popular: { enrolledCount: -1, createdAt: -1 }, rating: { 'rating.average': -1, 'rating.count': -1 }, 'price-asc': { price: 1 }, 'price-desc': { price: -1 } },
      'popular',
    );
    const [items, total] = await Promise.all([
      Program.find(filter).sort(sort).skip(p.skip).limit(p.limit).select('-sessions -description').populate(TRAINER_POPULATE).lean(),
      Program.countDocuments(filter),
    ]);
    res.json({ success: true, data: items, meta: pageMeta(total, p) });
  }),
);

/** The trainer's own programs, drafts included. */
router.get(
  '/mine',
  protect,
  allow('trainer'),
  handle(async (req, res) => {
    const trainer = await myTrainer(req);
    const items = await Program.find({ trainer: trainer._id }).sort({ updatedAt: -1 }).select('-sessions -description').lean();
    res.json({ success: true, data: items });
  }),
);

/** The programs the member is following, with progress. */
router.get(
  '/enrolled',
  protect,
  handle(async (req, res) => {
    const enrollments = await Enrollment.find({ user: req.user._id })
      .sort({ updatedAt: -1 })
      .populate({ path: 'program', select: 'title summary weeks sessionsPerWeek cover sessions status level category trainer', populate: TRAINER_POPULATE })
      .lean();
    const data = enrollments
      .filter((e) => e.program)
      .map((e) => {
        const { sessions, ...program } = e.program;
        // Only count ticks on sessions that still exist: the trainer may have removed some since.
        const doneIds = new Set(e.completedSessions.map(String));
        const total = sessions.length;
        const done = sessions.filter((s) => doneIds.has(String(s._id))).length;
        const next = sessions.find((s) => !doneIds.has(String(s._id)));
        return { ...e, program, progress: { done, total, percent: total ? Math.round((done / total) * 100) : 0, next: next || null } };
      });
    res.json({ success: true, data });
  }),
);

/** Programs the member asked for and still has to pay for. */
router.get(
  '/waiting',
  protect,
  handle(async (req, res) => {
    const requests = await ProgramRequest.find({ user: req.user._id, ...(await openRequests()) })
      .sort({ createdAt: -1 })
      .populate('program', 'title price')
      .lean();
    res.json({ success: true, data: requests.map((r) => ({ _id: r._id, createdAt: r.createdAt, program: r.program })) });
  }),
);

router.get(
  '/:id',
  optionalAuth,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Program');
    const program = await Program.findById(req.params.id).populate(TRAINER_POPULATE).lean();
    if (!program) throw notFound('Program');
    let isOwner = false;
    if (req.user) {
      const trainer = await Trainer.findOne({ user: req.user._id }).select('_id').lean();
      isOwner = Boolean(trainer && String(trainer._id) === String(program.trainer._id));
    }
    const enrollment = req.user ? await Enrollment.findOne({ user: req.user._id, program: program._id }).lean() : null;
    const priced = program.price > 0;
    const paid = Boolean(req.user && (await paidFor(req.user._id, program._id)));
    // A program that was taken down stays open to whoever paid for it, and an unpublished one to
    // whoever had already started it.
    const stillTheirs = paid || (program.status === 'draft' && Boolean(enrollment));
    if (program.status !== 'published' && !isOwner && req.user?.role !== 'admin' && !stillTheirs) throw notFound('Program');
    // Without paying, a priced program shows its outline but not what to do in each session.
    const locked = priced && !enrollment && !paid && !isOwner && req.user?.role !== 'admin';
    const requested = Boolean(priced && !enrollment && !paid && req.user && (await ProgramRequest.exists({ user: req.user._id, program: program._id })));
    const sessions = locked ? program.sessions.map(({ focus, ...session }) => session) : program.sessions;
    res.json({ success: true, data: { ...program, sessions, isOwner, enrollment, locked, requested, paid } });
  }),
);

router.post(
  '/',
  protect,
  allow('trainer'),
  ...programRules(false),
  validate,
  handle(async (req, res) => {
    const trainer = await myTrainer(req);
    const program = new Program({ ...req.valid, trainer: trainer._id, status: 'draft' });
    checkSessions(program);
    await program.save();
    res.status(201).json({ success: true, data: program });
  }),
);

router.put(
  '/:id',
  protect,
  allow('trainer', 'admin'),
  ...programRules(true),
  validate,
  handle(async (req, res) => {
    const program = await loadOwned(req);
    keepPublic(req, program);
    Object.assign(program, req.valid);
    checkSessions(program);
    if (program.status === 'published' && program.sessions.length === 0) throw badRequest('A published program needs at least one session.');
    await program.save();
    res.json({ success: true, data: program });
  }),
);

/** Publish, unpublish (draft) or, for admins, hide a program. */
router.put(
  '/:id/status',
  protect,
  allow('trainer', 'admin'),
  body('status').isIn(['draft', 'published', 'hidden']).withMessage('Choose draft, published or hidden.'),
  validate,
  handle(async (req, res) => {
    const program = await loadOwned(req);
    const { status } = req.valid;
    if (status === 'hidden' && req.user.role !== 'admin') throw forbidden('Only admins can hide a program.');
    if (program.status === 'hidden' && req.user.role !== 'admin') throw forbidden('An admin hid this program. Contact the gym to bring it back.');
    if (status === 'published' && program.sessions.length === 0) throw badRequest('Add at least one session before publishing.');
    program.status = status;
    await program.save();
    res.json({ success: true, data: program });
  }),
);

router.delete(
  '/:id',
  protect,
  allow('trainer', 'admin'),
  handle(async (req, res) => {
    const program = await loadOwned(req);
    keepPublic(req, program);
    if (await Payment.exists({ program: program._id, kind: 'program', voidedAt: null })) {
      throw badRequest('Members have paid for this program, so it cannot be deleted. Unpublish it instead: they keep access.');
    }
    await Promise.all([
      Enrollment.deleteMany({ program: program._id }),
      ProgramRequest.deleteMany({ program: program._id }),
      require('../models/Review').deleteMany({ targetType: 'Program', target: program._id }),
      User.updateMany({}, { $pull: { favoritePrograms: program._id } }),
    ]);
    await program.deleteOne();
    res.json({ success: true });
  }),
);

/** Starts a free program. For a priced one that is not paid yet, it writes down the request instead. */
router.post(
  '/:id/enroll',
  protect,
  enrollLimiter,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Program');
    const program = await Program.findOne({ _id: req.params.id, status: 'published' }).populate('trainer', 'user');
    if (!program) throw notFound('Program');
    if (String(program.trainer.user) === String(req.user._id)) throw badRequest('You cannot enroll in your own program.');
    const key = { user: req.user._id, program: program._id };
    const existing = await Enrollment.findOne(key);
    if (existing) return res.json({ success: true, data: existing });
    if (program.price > 0 && !(await paidFor(req.user._id, program._id))) {
      await requestProgram(req.user, program);
      return res.status(202).json({ success: true, data: { pending: true } });
    }
    const { enrollment } = await enroll(req.user, program);
    await ProgramRequest.deleteOne(key);
    res.status(201).json({ success: true, data: enrollment });
  }),
);

/** Leaves a program, or takes back a request that is not paid yet. */
router.delete(
  '/:id/enroll',
  protect,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Program');
    const key = { user: req.user._id, program: req.params.id };
    const removed = await Enrollment.findOneAndDelete(key);
    if (removed) await Program.updateOne({ _id: req.params.id, enrolledCount: { $gt: 0 } }, { $inc: { enrolledCount: -1 } });
    await ProgramRequest.deleteOne(key);
    res.json({ success: true });
  }),
);

/** Marks one session done or not done. Finishing the last one completes the program. */
router.put(
  '/:id/sessions/:sessionId',
  protect,
  body('done').isBoolean().toBoolean().withMessage('Say whether the session is done.'),
  validate,
  handle(async (req, res) => {
    const enrollment = await Enrollment.findOne({ user: req.user._id, program: req.params.id });
    if (!enrollment) throw notFound('Enrollment');
    const program = await Program.findById(req.params.id).select('sessions title');
    if (!program || !program.sessions.id(req.params.sessionId)) throw notFound('Session');
    if (req.valid.done) enrollment.completedSessions.addToSet(req.params.sessionId);
    else enrollment.completedSessions.pull(req.params.sessionId);
    // Drop ticks for sessions the trainer has since removed, then check whether every session is done.
    const current = new Set(program.sessions.map((s) => String(s._id)));
    enrollment.completedSessions = enrollment.completedSessions.filter((id) => current.has(String(id)));
    const finished = enrollment.completedSessions.length >= program.sessions.length;
    enrollment.status = finished ? 'completed' : 'active';
    enrollment.completedAt = finished ? enrollment.completedAt || new Date() : undefined;
    await enrollment.save();
    res.json({ success: true, data: enrollment });
  }),
);

addReviewRoutes(router, {
  targetType: 'Program',
  Model: Program,
  visible: (p) => p.status === 'published',
  canReview: async (req, program) => ((await Enrollment.exists({ user: req.user._id, program: program._id })) ? null : 'Enroll in this program before reviewing it.'),
});

module.exports = router;
