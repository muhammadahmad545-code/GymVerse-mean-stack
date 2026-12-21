const mongoose = require('mongoose');

/** A member following a program, with the sessions they have finished. */
const enrollmentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    program: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
    completedSessions: [{ type: mongoose.Schema.Types.ObjectId }],
    status: { type: String, enum: ['active', 'completed'], default: 'active' },
    completedAt: Date,
  },
  { timestamps: true },
);

enrollmentSchema.index({ user: 1, program: 1 }, { unique: true });
enrollmentSchema.index({ program: 1 });

module.exports = mongoose.model('Enrollment', enrollmentSchema);
