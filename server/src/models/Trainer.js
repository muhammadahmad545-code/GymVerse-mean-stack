const mongoose = require('mongoose');

const SPECIALTIES = ['strength', 'weight-loss', 'bodybuilding', 'cardio', 'yoga', 'crossfit', 'boxing', 'nutrition', 'rehabilitation', 'calisthenics'];

/** A trainer's public profile. One per user; it is visible only once an admin approves it. */
const trainerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    headline: { type: String, required: [true, 'A short headline is required.'], trim: true, maxlength: 90 },
    bio: { type: String, required: [true, 'Tell members about yourself.'], trim: true, minlength: 40, maxlength: 2000 },
    specialties: {
      type: [{ type: String, enum: SPECIALTIES }],
      validate: [(v) => v.length > 0 && v.length <= 5, 'Choose between 1 and 5 specialties.'],
    },
    experienceYears: { type: Number, required: true, min: 0, max: 60 },
    certifications: [{ type: String, trim: true, maxlength: 100 }],
    hourlyRate: { type: Number, min: 0, max: 100000, default: 0 },
    city: { type: String, trim: true, maxlength: 60 },
    availability: { type: String, trim: true, maxlength: 200 },
    photo: { type: mongoose.Schema.Types.ObjectId, ref: 'Image' },
    // YouTube videos only: they are free to host and play everywhere.
    videos: [
      {
        title: { type: String, required: true, trim: true, maxlength: 100 },
        youtubeId: { type: String, required: true, match: /^[\w-]{11}$/ },
      },
    ],
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended'], default: 'pending' },
    reviewNote: { type: String, trim: true, maxlength: 500 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    rating: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
  },
  { timestamps: true },
);

trainerSchema.index({ status: 1, 'rating.average': -1 });

const Trainer = mongoose.model('Trainer', trainerSchema);
Trainer.SPECIALTIES = SPECIALTIES;
module.exports = Trainer;
