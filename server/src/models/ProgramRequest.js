const mongoose = require('mongoose');

/** A member who asked for a program with a price and has not paid for it yet. */
const programRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    program: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
    // Progress kept from before, if a payment was voided, so paying again brings it back.
    completedSessions: [{ type: mongoose.Schema.Types.ObjectId }],
    completedAt: Date,
  },
  { timestamps: true },
);

programRequestSchema.index({ user: 1, program: 1 }, { unique: true });
programRequestSchema.index({ program: 1 });

module.exports = mongoose.model('ProgramRequest', programRequestSchema);
