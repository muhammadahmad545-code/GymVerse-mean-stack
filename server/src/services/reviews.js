/**
 * Review routes shared by trainers and programs: list, write or update your own, delete your own.
 * An admin can also delete anyone's review, for abusive or made-up ones.
 */
const { body } = require('express-validator');
const Review = require('../models/Review');
const { protect, allow } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { handle, paging, pageMeta, notFound, forbidden, isId } = require('../utils/http');

/**
 * @param router the router to add `/:id/reviews` routes to
 * @param targetType 'Trainer' or 'Program'
 * @param canReview async (req, target) => string|null : a reason the user cannot review, or null
 * @param afterReview async (req, target, review) => void
 */
function addReviewRoutes(router, { targetType, Model, visible, canReview, afterReview }) {
  const load = async (id) => {
    if (!isId(id)) throw notFound(targetType);
    const target = await Model.findById(id);
    if (!target || !visible(target)) throw notFound(targetType);
    return target;
  };

  router.get(
    '/:id/reviews',
    handle(async (req, res) => {
      const target = await load(req.params.id);
      const p = paging(req.query, { defaultLimit: 10 });
      const filter = { targetType, target: target._id };
      const [items, total] = await Promise.all([
        Review.find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).populate('user', 'name avatar').lean(),
        Review.countDocuments(filter),
      ]);
      res.json({ success: true, data: items, meta: pageMeta(total, p) });
    }),
  );

  // The signed-in person's own review, however many newer ones there are.
  router.get(
    '/:id/reviews/mine',
    protect,
    handle(async (req, res) => {
      const target = await load(req.params.id);
      res.json({ success: true, data: await Review.findOne({ user: req.user._id, targetType, target: target._id }).lean() });
    }),
  );

  router.post(
    '/:id/reviews',
    protect,
    body('rating').isInt({ min: 1, max: 5 }).toInt().withMessage('Choose 1 to 5 stars.'),
    body('comment').optional().isString().trim().isLength({ max: 1000 }).withMessage('Keep it under 1000 characters.'),
    validate,
    handle(async (req, res) => {
      const target = await load(req.params.id);
      const reason = await canReview(req, target);
      if (reason) throw forbidden(reason);
      const review = await Review.findOneAndUpdate(
        { user: req.user._id, targetType, target: target._id },
        { rating: req.valid.rating, comment: req.valid.comment || '' },
        { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
      );
      const rating = await Review.refreshRating(targetType, target._id);
      if (afterReview) await afterReview(req, target, review);
      res.status(201).json({ success: true, data: { review, rating } });
    }),
  );

  router.delete(
    '/:id/reviews/mine',
    protect,
    handle(async (req, res) => {
      const target = await load(req.params.id);
      await Review.deleteOne({ user: req.user._id, targetType, target: target._id });
      const rating = await Review.refreshRating(targetType, target._id);
      res.json({ success: true, data: { rating } });
    }),
  );

  // Declared after /mine, so "mine" is never taken for a review's id.
  router.delete(
    '/:id/reviews/:reviewId',
    protect,
    allow('admin'),
    handle(async (req, res) => {
      const target = await load(req.params.id);
      if (!isId(req.params.reviewId)) throw notFound('Review');
      const gone = await Review.findOneAndDelete({ _id: req.params.reviewId, targetType, target: target._id });
      if (!gone) throw notFound('Review');
      const rating = await Review.refreshRating(targetType, target._id);
      res.json({ success: true, data: { rating } });
    }),
  );
}

module.exports = { addReviewRoutes };
