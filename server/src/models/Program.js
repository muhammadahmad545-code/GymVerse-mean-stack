const mongoose = require('mongoose');

const CATEGORIES = ['strength', 'weight-loss', 'muscle-gain', 'endurance', 'flexibility', 'hiit', 'beginner'];
const LEVELS = ['beginner', 'intermediate', 'advanced'];

const sessionSchema = new mongoose.Schema(
  {
    week: { type: Number, required: true, min: 1, max: 52 },
    day: { type: Number, required: true, min: 1, max: 7 },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    focus: { type: String, trim: true, maxlength: 200 },
    minutes: { type: Number, min: 5, max: 240, default: 45 },
  },
  { _id: true },
);

/** A multi-week training program written by an approved trainer. */
const programSchema = new mongoose.Schema(
  {
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer', required: true },
    title: { type: String, required: true, trim: true, maxlength: 90 },
    summary: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, enum: CATEGORIES, required: true },
    level: { type: String, enum: LEVELS, required: true },
    weeks: { type: Number, required: true, min: 1, max: 52 },
    sessionsPerWeek: { type: Number, required: true, min: 1, max: 7 },
    // Shown as a price; members pay the trainer or the gym in person. 0 means free.
    price: { type: Number, min: 0, max: 1000000, default: 0 },
    cover: { type: mongoose.Schema.Types.ObjectId, ref: 'Image' },
    goals: [{ type: String, trim: true, maxlength: 120 }],
    equipment: [{ type: String, trim: true, maxlength: 60 }],
    sessions: [sessionSchema],
    status: { type: String, enum: ['draft', 'published', 'hidden'], default: 'draft' },
    enrolledCount: { type: Number, default: 0 },
    rating: { average: { type: Number, default: 0 }, count: { type: Number, default: 0 } },
  },
  { timestamps: true },
);

programSchema.index({ status: 1, createdAt: -1 });
programSchema.index({ trainer: 1, createdAt: -1 });
programSchema.index({ title: 'text', summary: 'text', description: 'text' });

const Program = mongoose.model('Program', programSchema);
Program.CATEGORIES = CATEGORIES;
Program.LEVELS = LEVELS;
module.exports = Program;
