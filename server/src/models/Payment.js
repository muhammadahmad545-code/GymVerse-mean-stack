const mongoose = require('mongoose');

/**
 * Money the gym took at the front desk, written down by an admin. Records are never removed, so the
 * income history stays true; a mistake is "voided", which also puts the membership back as it was.
 */
/** A membership payment covers a stretch of time; a program payment opens one program for good. */
function forMembership() {
  return this.kind !== 'program';
}

const paymentSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['membership', 'program'], default: 'membership' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Kept here too, so the books still make sense after an account is deleted.
    memberName: { type: String, required: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'MembershipPlan', required: forMembership },
    program: { type: mongoose.Schema.Types.ObjectId, ref: 'Program' },
    // What was paid for: the plan's name, or the program's title.
    planName: { type: String, required: true },
    billing: { type: String, enum: ['monthly', 'yearly'], required: forMembership },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },
    method: { type: String, enum: ['cash', 'card', 'bank', 'other'], required: true },
    note: { type: String, trim: true, maxlength: 200 },
    // The time a membership payment covers.
    from: { type: Date, required: forMembership },
    until: { type: Date, required: forMembership },
    freeDays: { type: Number, default: 0 },
    // The member's membership just before this payment, restored if it is voided.
    before: { type: mongoose.Schema.Types.Mixed, select: false },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    voidedAt: Date,
  },
  { timestamps: true },
);

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index({ createdAt: -1 });

paymentSchema.statics.METHODS = ['cash', 'card', 'bank', 'other'];

/** Everything taken since the first of this month. */
paymentSchema.statics.receivedThisMonth = async function receivedThisMonth(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const [row] = await this.aggregate([{ $match: { createdAt: { $gte: start }, voidedAt: null } }, { $group: { _id: null, total: { $sum: '$amount' } } }]);
  return row?.total || 0;
};

module.exports = mongoose.model('Payment', paymentSchema);
