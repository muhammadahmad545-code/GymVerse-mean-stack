/** Public numbers for the home and about pages, counted from the database. */
const express = require('express');
const User = require('../models/User');
const Trainer = require('../models/Trainer');
const Program = require('../models/Program');
const Enrollment = require('../models/Enrollment');
const Review = require('../models/Review');
const { handle } = require('../utils/http');

const router = express.Router();

/** Up to three reviews from different people with different words. */
function uniqueTestimonials(reviews) {
  const people = new Set();
  const words = new Set();
  const picked = [];
  for (const r of reviews) {
    const who = String(r.user?._id || '');
    const text = r.comment.trim().toLowerCase();
    if (!who || people.has(who) || words.has(text)) continue;
    people.add(who);
    words.add(text);
    picked.push(r);
    if (picked.length === 3) break;
  }
  return picked;
}

router.get(
  '/',
  handle(async (req, res) => {
    const [members, trainers, programs, enrollments, rating, featuredTrainers, featuredPrograms, testimonials] = await Promise.all([
      // Members only: trainers and admins are counted separately or not at all.
      User.countDocuments({ status: 'active', role: 'member' }),
      Trainer.countDocuments({ status: 'approved' }),
      Program.countDocuments({ status: 'published' }),
      Enrollment.countDocuments(),
      Review.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]),
      Trainer.find({ status: 'approved' }).sort({ 'rating.average': -1, 'rating.count': -1 }).limit(4).populate('user', 'name avatar').select('user headline specialties photo rating experienceYears').lean(),
      Program.find({ status: 'published' })
        .sort({ enrolledCount: -1 })
        .limit(3)
        .select('title summary category level weeks sessionsPerWeek price cover rating enrolledCount trainer')
        .populate({ path: 'trainer', select: 'user', populate: { path: 'user', select: 'name' } })
        .lean(),
      Review.find({ rating: { $gte: 4 }, comment: { $exists: true, $ne: '' } }).sort({ createdAt: -1 }).limit(30).populate('user', 'name avatar').lean(),
    ]);
    res.json({
      success: true,
      data: {
        members,
        trainers,
        programs,
        enrollments,
        averageRating: rating[0] ? Math.round(rating[0].avg * 10) / 10 : 0,
        reviews: rating[0]?.n || 0,
        featuredTrainers,
        featuredPrograms,
        // One quote per person and no repeated words, so the home page never shows the same review twice.
        testimonials: uniqueTestimonials(testimonials),
      },
    });
  }),
);

module.exports = router;
