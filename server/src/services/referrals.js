/**
 * Free days for bringing a friend. The friend's days are theirs once they confirm their email (they are
 * only ever added to a payment). The person who invited them earns theirs when the friend first pays,
 * so made-up accounts earn nothing.
 */
const User = require('../models/User');
const { Referral } = require('../models/misc');
const { notify } = require('./notify');

const REWARD_DAYS = 14;
const MAX_REWARDS = 20;

async function welcomeFriend(user) {
  const referral = await Referral.findOneAndUpdate({ referred: user._id, welcomed: { $ne: true } }, { welcomed: true });
  if (referral) await User.updateOne({ _id: user._id }, { $inc: { rewardDays: REWARD_DAYS } });
}

async function rewardReferrer(user) {
  const referral = await Referral.findOne({ referred: user._id, rewardDays: 0 });
  if (!referral) return;
  if ((await Referral.countDocuments({ referrer: referral.referrer, rewardDays: { $gt: 0 } })) >= MAX_REWARDS) return;
  // Claimed in one step, so two payments at once cannot give the days twice.
  const claimed = await Referral.updateOne({ _id: referral._id, rewardDays: 0 }, { rewardDays: REWARD_DAYS });
  if (!claimed.modifiedCount) return;
  await User.updateOne({ _id: referral.referrer }, { $inc: { rewardDays: REWARD_DAYS } });
  await notify(referral.referrer, `${user.name} joined with your code`, `You earned ${REWARD_DAYS} free membership days.`, '/dashboard/referrals');
}

module.exports = { welcomeFriend, rewardReferrer };
