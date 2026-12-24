const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const ROLES = ['member', 'trainer', 'admin'];
const GOALS = ['lose-weight', 'build-muscle', 'get-stronger', 'improve-endurance', 'stay-healthy', 'other'];
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required.'], trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 8, select: false },
    role: { type: String, enum: ROLES, default: 'member' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    avatar: { type: mongoose.Schema.Types.ObjectId, ref: 'Image' },
    phone: { type: String, trim: true, maxlength: 30 },
    bio: { type: String, trim: true, maxlength: 500 },
    goal: { type: String, enum: GOALS, default: 'stay-healthy' },
    membership: {
      plan: { type: mongoose.Schema.Types.ObjectId, ref: 'MembershipPlan' },
      billing: { type: String, enum: ['monthly', 'yearly'] },
      // 'pending' is waiting to be paid at the front desk. A passed `renewsAt` means it has ended.
      status: { type: String, enum: ['none', 'pending', 'active', 'cancelled'], default: 'none' },
      startedAt: Date,
      renewsAt: Date,
      // Another plan the member asked for while this one is still running.
      next: {
        plan: { type: mongoose.Schema.Types.ObjectId, ref: 'MembershipPlan' },
        billing: { type: String, enum: ['monthly', 'yearly'] },
      },
      // Which end date each reminder email was already sent for.
      remindedFor: Date,
      endedNoticeFor: Date,
    },
    favoritePrograms: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Program' }],
    favoriteTrainers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Trainer' }],
    savedExercisePlans: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ExercisePlan' }],
    savedDietPlans: [{ type: mongoose.Schema.Types.ObjectId, ref: 'DietPlan' }],
    referralCode: { type: String, unique: true, sparse: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Free membership days earned by inviting friends, used up when renewing.
    rewardDays: { type: Number, default: 0, min: 0 },
    emailVerified: { type: Boolean, default: false },
    emailVerifyToken: { type: String, select: false },
    emailVerifyExpires: { type: Date, select: false },
    passwordChangedAt: Date,
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    failedLogins: { type: Number, default: 0, select: false },
    lockedUntil: { type: Date, select: false },
    lastLoginAt: Date,
  },
  { timestamps: true },
);

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.pre('save', function giveReferralCode() {
  if (!this.referralCode) this.referralCode = crypto.randomBytes(4).toString('hex').toUpperCase();
});

userSchema.methods.checkPassword = function checkPassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.isLocked = function isLocked() {
  return Boolean(this.lockedUntil && this.lockedUntil > Date.now());
};

/** Counts a failed login; five in a row lock the account for 15 minutes. */
userSchema.methods.recordFailedLogin = async function recordFailedLogin() {
  this.failedLogins = (this.failedLogins || 0) + 1;
  if (this.failedLogins >= MAX_FAILED_LOGINS) {
    this.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
    this.failedLogins = 0;
  }
  await this.save({ validateModifiedOnly: true });
};

/** Creates a one-hour reset token: the raw value goes in the email, only its hash is stored. */
userSchema.methods.createResetToken = function createResetToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  this.resetPasswordToken = crypto.createHash('sha256').update(raw).digest('hex');
  this.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
  return raw;
};

userSchema.methods.createVerifyToken = function createVerifyToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  this.emailVerifyToken = crypto.createHash('sha256').update(raw).digest('hex');
  this.emailVerifyExpires = new Date(Date.now() + 48 * 60 * 60 * 1000);
  return raw;
};

userSchema.statics.hashToken = (raw) => crypto.createHash('sha256').update(String(raw)).digest('hex');

/** What the API shows about a user: never the password, tokens or lock state. */
userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    status: this.status,
    avatar: this.avatar || null,
    phone: this.phone || '',
    bio: this.bio || '',
    goal: this.goal,
    membership: this.membership,
    favoritePrograms: this.favoritePrograms,
    favoriteTrainers: this.favoriteTrainers,
    savedExercisePlans: this.savedExercisePlans,
    savedDietPlans: this.savedDietPlans,
    referralCode: this.referralCode,
    rewardDays: this.rewardDays,
    emailVerified: this.emailVerified,
    createdAt: this.createdAt,
  };
};

const User = mongoose.model('User', userSchema);
User.ROLES = ROLES;
User.GOALS = GOALS;
module.exports = User;
