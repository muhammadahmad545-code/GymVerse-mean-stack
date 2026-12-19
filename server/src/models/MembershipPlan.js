const mongoose = require('mongoose');

/** A membership the gym offers. Admins manage these; members join one. */
const membershipPlanSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40, unique: true },
    tagline: { type: String, trim: true, maxlength: 120 },
    monthlyPrice: { type: Number, required: true, min: 0, max: 1000000 },
    // Price for a year paid at once; usually cheaper than 12 months.
    yearlyPrice: { type: Number, required: true, min: 0, max: 10000000 },
    currency: { type: String, default: 'PKR', maxlength: 3 },
    features: [{ type: String, trim: true, maxlength: 120 }],
    highlighted: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);

module.exports = mongoose.model('MembershipPlan', membershipPlanSchema);
