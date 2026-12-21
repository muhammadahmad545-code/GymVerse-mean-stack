const mongoose = require('mongoose');

const LEVELS = ['beginner', 'intermediate', 'advanced'];
const GOALS = ['lose-weight', 'build-muscle', 'get-stronger', 'improve-endurance', 'stay-healthy'];

const exerciseSchema = new mongoose.Schema({
  day: { type: Number, required: true, min: 1, max: 7 },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  sets: { type: Number, required: true, min: 1, max: 20 },
  reps: { type: String, required: true, trim: true, maxlength: 20 }, // "8-12", "30 s", "to failure"
  restSeconds: { type: Number, min: 0, max: 600, default: 60 },
  notes: { type: String, trim: true, maxlength: 200 },
});

const mealSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 }, // Breakfast, Snack...
  time: { type: String, trim: true, maxlength: 10 }, // "08:00"
  foods: [{ type: String, trim: true, maxlength: 120 }],
  calories: { type: Number, required: true, min: 0, max: 5000 },
  protein: { type: Number, min: 0, max: 500, default: 0 },
  carbs: { type: Number, min: 0, max: 800, default: 0 },
  fat: { type: Number, min: 0, max: 400, default: 0 },
});

const base = {
  trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer', required: true },
  title: { type: String, required: true, trim: true, maxlength: 90 },
  summary: { type: String, required: true, trim: true, maxlength: 300 },
  goal: { type: String, enum: GOALS, required: true },
  level: { type: String, enum: LEVELS, required: true },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  savedCount: { type: Number, default: 0 },
};

/** A weekly exercise plan: which exercises on which day, with sets, reps and rest. */
const ExercisePlan = mongoose.model(
  'ExercisePlan',
  new mongoose.Schema(
    {
      ...base,
      daysPerWeek: { type: Number, required: true, min: 1, max: 7 },
      exercises: {
        type: [exerciseSchema],
        validate: [(v) => v.length > 0, 'Add at least one exercise.'],
      },
    },
    { timestamps: true },
  ),
);

/** A daily diet plan: meals with calories and macros. Totals are worked out from the meals. */
const dietSchema = new mongoose.Schema(
  {
    ...base,
    diet: { type: String, enum: ['any', 'vegetarian', 'vegan', 'halal', 'keto', 'high-protein'], default: 'any' },
    meals: {
      type: [mealSchema],
      validate: [(v) => v.length > 0, 'Add at least one meal.'],
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } },
);
dietSchema.virtual('totals').get(function totals() {
  return (this.meals || []).reduce(
    (t, m) => ({ calories: t.calories + m.calories, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
});
const DietPlan = mongoose.model('DietPlan', dietSchema);

for (const Model of [ExercisePlan, DietPlan]) {
  Model.schema.index({ status: 1, createdAt: -1 });
  Model.schema.index({ trainer: 1, createdAt: -1 });
}

module.exports = { ExercisePlan, DietPlan, LEVELS, GOALS };
