/**
 * Smaller models: images, the email outbox, notifications, newsletter subscribers and issues,
 * referrals and gallery photos.
 */
const mongoose = require('mongoose');
const crypto = require('crypto');

/** An uploaded image stored in the database itself, so free hosts that wipe their disk lose nothing. */
const Image = mongoose.model(
  'Image',
  new mongoose.Schema(
    {
      owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
      size: { type: Number, required: true },
      data: { type: Buffer, required: true, select: false },
    },
    { timestamps: true },
  ),
);

/**
 * Every email the site sends is kept here. With SMTP set up it is also delivered; without it
 * (a free demo with no email account) admins can still read it in the outbox.
 */
const Email = mongoose.model(
  'Email',
  new mongoose.Schema(
    {
      to: { type: String, required: true },
      subject: { type: String, required: true },
      html: { type: String, required: true },
      kind: { type: String, required: true }, // reset, verify, reply, newsletter, approval...
      status: { type: String, enum: ['sent', 'stored', 'failed'], required: true },
      error: String,
    },
    { timestamps: true },
  ),
);

/** An in-app notification shown under the bell. */
const Notification = mongoose.model(
  'Notification',
  new mongoose.Schema(
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      title: { type: String, required: true, maxlength: 120 },
      body: { type: String, maxlength: 300 },
      link: { type: String, maxlength: 200 },
      read: { type: Boolean, default: false },
    },
    { timestamps: true },
  ),
);

const subscriberSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    status: { type: String, enum: ['subscribed', 'unsubscribed'], default: 'subscribed' },
    token: { type: String, default: () => crypto.randomBytes(16).toString('hex'), select: false },
    source: { type: String, maxlength: 40, default: 'site' },
  },
  { timestamps: true },
);
const Subscriber = mongoose.model('Subscriber', subscriberSchema);

/** A newsletter issue written by an admin and sent to every subscriber. */
const Issue = mongoose.model(
  'Issue',
  new mongoose.Schema(
    {
      subject: { type: String, required: true, trim: true, maxlength: 120 },
      body: { type: String, required: true, trim: true, maxlength: 10000 },
      sentAt: Date,
      recipients: { type: Number, default: 0 },
      // How many have gone out so far; sending runs in the background after the admin presses Send.
      delivered: { type: Number, default: 0 },
      author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true },
  ),
);

/** A friend who joined with someone's referral code. Both sides earn free membership days. */
const Referral = mongoose.model(
  'Referral',
  new mongoose.Schema(
    {
      referrer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      referred: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
      // Days the inviter earned from this friend (0 until the friend first pays).
      rewardDays: { type: Number, required: true },
      // Whether the friend has had their own free days.
      welcomed: { type: Boolean, default: false },
    },
    { timestamps: true },
  ),
);

const GALLERY_CATEGORIES = ['facility', 'equipment', 'classes', 'events', 'transformations'];

/** A photo in the gym gallery. Trainers' photos wait for an admin; admins' go up straight away. */
const GalleryPhoto = mongoose.model(
  'GalleryPhoto',
  new mongoose.Schema(
    {
      image: { type: mongoose.Schema.Types.ObjectId, ref: 'Image', required: true },
      caption: { type: String, required: true, trim: true, maxlength: 140 },
      category: { type: String, enum: GALLERY_CATEGORIES, required: true },
      uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    },
    { timestamps: true },
  ),
);

// Indexes for the lists the site reads most, so they stay fast as data grows.
Notification.schema.index({ user: 1, createdAt: -1 });
Email.schema.index({ createdAt: -1 });
Image.schema.index({ owner: 1 });
GalleryPhoto.schema.index({ status: 1, createdAt: -1 });
GalleryPhoto.schema.index({ uploadedBy: 1, createdAt: -1 });
Referral.schema.index({ referrer: 1 });

module.exports = { Image, Email, Notification, Subscriber, Issue, Referral, GalleryPhoto, GALLERY_CATEGORIES };
