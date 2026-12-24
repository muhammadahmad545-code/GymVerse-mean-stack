/**
 * Exercise plans and diet plans share the same routes: browse, view, a trainer's own plans,
 * write, publish, delete, and save a plan to your account.
 */
const express = require('express');
const { body } = require('express-validator');
const { ExercisePlan, DietPlan, LEVELS, GOALS } = require('../models/Plan');
const Trainer = require('../models/Trainer');
const User = require('../models/User');
const { protect, optionalAuth, allow, keepPublic } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { handle, paging, pageMeta, searchRegex, pickSort, notFound, forbidden, isId } = require('../utils/http');

const TRAINER_POPULATE = { path: 'trainer', select: 'user headline photo', populate: { path: 'user', select: 'name avatar' } };
const DIETS = ['any', 'vegetarian', 'vegan', 'halal', 'keto', 'high-protein'];

const commonRules = (optional) => {
  const f = (chain) => (optional ? chain.optional() : chain);
  return [
    f(body('title')).isString().trim().isLength({ min: 5, max: 90 }).withMessage('Write a title of 5 to 90 characters.'),
    f(body('summary')).isString().trim().isLength({ min: 20, max: 300 }).withMessage('Write a summary of 20 to 300 characters.'),
    f(body('goal')).isIn(GOALS).withMessage('Choose a goal.'),
    f(body('level')).isIn(LEVELS).withMessage('Choose a level.'),
  ];
};

const exerciseRules = (optional) => {
  const f = (chain) => (optional ? chain.optional() : chain);
  return [
    ...commonRules(optional),
    f(body('daysPerWeek')).isInt({ min: 1, max: 7 }).toInt().withMessage('Choose 1 to 7 days a week.'),
    f(body('exercises')).isArray({ min: 1, max: 80 }).withMessage('Add 1 to 80 exercises.'),
    body('exercises.*.day').isInt({ min: 1, max: 7 }).toInt().withMessage('Each exercise needs a day (1 to 7).'),
    body('exercises.*.name').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Each exercise needs a name.'),
    body('exercises.*.sets').isInt({ min: 1, max: 20 }).toInt().withMessage('Sets must be 1 to 20.'),
    body('exercises.*.reps').isString().trim().isLength({ min: 1, max: 20 }).withMessage('Write the reps, for example 8-12.'),
    body('exercises.*.restSeconds').optional().isInt({ min: 0, max: 600 }).toInt(),
    body('exercises.*.notes').optional().isString().trim().isLength({ max: 200 }),
  ];
};

const dietRules = (optional) => {
  const f = (chain) => (optional ? chain.optional() : chain);
  return [
    ...commonRules(optional),
    body('diet').optional().isIn(DIETS).withMessage('Choose a diet type.'),
    f(body('meals')).isArray({ min: 1, max: 10 }).withMessage('Add 1 to 10 meals.'),
    body('meals.*.name').isString().trim().isLength({ min: 2, max: 60 }).withMessage('Each meal needs a name.'),
    body('meals.*.time').optional({ values: 'falsy' }).matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Use a time like 08:30.'),
    body('meals.*.foods').optional().isArray({ max: 15 }),
    body('meals.*.foods.*').isString().trim().isLength({ min: 1, max: 120 }),
    body('meals.*.calories').isInt({ min: 0, max: 5000 }).toInt().withMessage('Calories must be 0 to 5000.'),
    body('meals.*.protein').optional().isInt({ min: 0, max: 500 }).toInt(),
    body('meals.*.carbs').optional().isInt({ min: 0, max: 800 }).toInt(),
    body('meals.*.fat').optional().isInt({ min: 0, max: 400 }).toInt(),
  ];
};

function planRouter({ Model, rules, label, savedField, extraFilter }) {
  const router = express.Router();

  async function loadOwned(req) {
    if (!isId(req.params.id)) throw notFound(label);
    const plan = await Model.findById(req.params.id);
    if (!plan) throw notFound(label);
    if (req.user.role !== 'admin') {
      const trainer = await Trainer.findOne({ user: req.user._id });
      if (!trainer || String(plan.trainer) !== String(trainer._id)) throw forbidden(`This is not your ${label.toLowerCase()}.`);
    }
    return plan;
  }

  router.get(
    '/',
    handle(async (req, res) => {
      const p = paging(req.query, { defaultLimit: 12 });
      const filter = { status: 'published' };
      if (GOALS.includes(req.query.goal)) filter.goal = req.query.goal;
      if (LEVELS.includes(req.query.level)) filter.level = req.query.level;
      if (isId(req.query.trainer)) filter.trainer = req.query.trainer;
      if (extraFilter) extraFilter(req.query, filter);
      const re = searchRegex(req.query.q);
      if (re) filter.$or = [{ title: re }, { summary: re }];
      const sort = pickSort(req.query.sort, { newest: { createdAt: -1 }, popular: { savedCount: -1, createdAt: -1 } }, 'popular');
      const [items, total] = await Promise.all([
        Model.find(filter).sort(sort).skip(p.skip).limit(p.limit).populate(TRAINER_POPULATE),
        Model.countDocuments(filter),
      ]);
      res.json({ success: true, data: items, meta: pageMeta(total, p) });
    }),
  );

  router.get(
    '/mine',
    protect,
    allow('trainer'),
    handle(async (req, res) => {
      const trainer = await Trainer.findOne({ user: req.user._id });
      if (!trainer) throw notFound('Trainer profile');
      res.json({ success: true, data: await Model.find({ trainer: trainer._id }).sort({ updatedAt: -1 }) });
    }),
  );

  router.get(
    '/saved',
    protect,
    handle(async (req, res) => {
      const user = await User.findById(req.user._id).populate({ path: savedField, match: { status: 'published' }, populate: TRAINER_POPULATE });
      res.json({ success: true, data: user[savedField] });
    }),
  );

  router.get(
    '/:id',
    optionalAuth,
    handle(async (req, res) => {
      if (!isId(req.params.id)) throw notFound(label);
      const plan = await Model.findById(req.params.id).populate(TRAINER_POPULATE);
      if (!plan) throw notFound(label);
      const isOwner = Boolean(req.user && String(plan.trainer.user._id) === String(req.user._id));
      if (plan.status !== 'published' && !isOwner && req.user?.role !== 'admin') throw notFound(label);
      const saved = Boolean(req.user && req.user[savedField].some((id) => String(id) === String(plan._id)));
      res.json({ success: true, data: { ...plan.toJSON(), isOwner, saved } });
    }),
  );

  router.post(
    '/',
    protect,
    allow('trainer'),
    ...rules(false),
    validate,
    handle(async (req, res) => {
      const trainer = await Trainer.findOne({ user: req.user._id, status: 'approved' });
      if (!trainer) throw forbidden('Only approved trainers can do this.');
      const plan = await Model.create({ ...req.valid, trainer: trainer._id, status: 'draft' });
      res.status(201).json({ success: true, data: plan });
    }),
  );

  router.put(
    '/:id',
    protect,
    allow('trainer', 'admin'),
    ...rules(true),
    validate,
    handle(async (req, res) => {
      const plan = await loadOwned(req);
      keepPublic(req, plan);
      Object.assign(plan, req.valid);
      await plan.save();
      res.json({ success: true, data: plan });
    }),
  );

  router.put(
    '/:id/status',
    protect,
    allow('trainer', 'admin'),
    body('status').isIn(['draft', 'published']).withMessage('Choose draft or published.'),
    validate,
    handle(async (req, res) => {
      const plan = await loadOwned(req);
      plan.status = req.valid.status;
      await plan.save();
      res.json({ success: true, data: plan });
    }),
  );

  router.delete(
    '/:id',
    protect,
    allow('trainer', 'admin'),
    handle(async (req, res) => {
      const plan = await loadOwned(req);
      keepPublic(req, plan);
      await User.updateMany({}, { $pull: { [savedField]: plan._id } });
      await plan.deleteOne();
      res.json({ success: true });
    }),
  );

  router.post(
    '/:id/save',
    protect,
    handle(async (req, res) => {
      if (!isId(req.params.id)) throw notFound(label);
      const plan = await Model.findOne({ _id: req.params.id, status: 'published' });
      if (!plan) throw notFound(label);
      const result = await User.updateOne({ _id: req.user._id, [savedField]: { $ne: plan._id } }, { $push: { [savedField]: plan._id } });
      if (result.modifiedCount) await Model.updateOne({ _id: plan._id }, { $inc: { savedCount: 1 } });
      res.json({ success: true, data: { saved: true } });
    }),
  );

  router.delete(
    '/:id/save',
    protect,
    handle(async (req, res) => {
      const result = await User.updateOne({ _id: req.user._id, [savedField]: req.params.id }, { $pull: { [savedField]: req.params.id } });
      if (result.modifiedCount) await Model.updateOne({ _id: req.params.id, savedCount: { $gt: 0 } }, { $inc: { savedCount: -1 } });
      res.json({ success: true, data: { saved: false } });
    }),
  );

  return router;
}

module.exports = {
  exercise: planRouter({ Model: ExercisePlan, rules: exerciseRules, label: 'Exercise plan', savedField: 'savedExercisePlans' }),
  diet: planRouter({
    Model: DietPlan,
    rules: dietRules,
    label: 'Diet plan',
    savedField: 'savedDietPlans',
    extraFilter: (q, filter) => {
      if (DIETS.includes(q.diet) && q.diet !== 'any') filter.diet = q.diet;
    },
  }),
};
