const mongoose = require('mongoose');

/** One member's rating of a trainer or a program. A member can review each target once. */
const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['Trainer', 'Program'], required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'targetType' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

reviewSchema.index({ user: 1, targetType: 1, target: 1 }, { unique: true });
reviewSchema.index({ targetType: 1, target: 1, createdAt: -1 });
// The home page reads the newest reviews on every visit.
reviewSchema.index({ createdAt: -1 });

/** Recomputes the average and count stored on the trainer or program. */
reviewSchema.statics.refreshRating = async function refreshRating(targetType, target) {
  const [stats] = await this.aggregate([
    { $match: { targetType, target: new mongoose.Types.ObjectId(String(target)) } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const rating = stats ? { average: Math.round(stats.average * 10) / 10, count: stats.count } : { average: 0, count: 0 };
  await mongoose.model(targetType).updateOne({ _id: target }, { rating });
  return rating;
};

module.exports = mongoose.model('Review', reviewSchema);
