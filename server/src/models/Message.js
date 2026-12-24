const mongoose = require('mongoose');

/**
 * A message sent through the site: either to the gym (contact form, read by admins)
 * or to one trainer (read by that trainer). Replies are kept in the thread.
 */
const messageSchema = new mongoose.Schema(
  {
    to: { type: String, enum: ['gym', 'trainer'], required: true },
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer' },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ['new', 'read', 'replied', 'archived'], default: 'new' },
    replies: [
      {
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        byName: String,
        body: { type: String, required: true, trim: true, maxlength: 3000 },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

messageSchema.index({ to: 1, status: 1, createdAt: -1 });
messageSchema.index({ trainer: 1, createdAt: -1 });
messageSchema.index({ from: 1, updatedAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
