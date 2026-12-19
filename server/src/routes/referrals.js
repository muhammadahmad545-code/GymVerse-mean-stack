/**
 * Referrals: every member has a code; a friend who signs up with it gives both of them free
 * membership days (added when they next join or renew a membership).
 */
const express = require('express');
const env = require('../config/env');
const User = require('../models/User');
const { Referral } = require('../models/misc');
const { protect } = require('../middlewares/auth');
const { handle } = require('../utils/http');

const router = express.Router();

router.get(
  '/mine',
  protect,
  handle(async (req, res) => {
    const referrals = await Referral.find({ referrer: req.user._id }).sort({ createdAt: -1 }).populate('referred', 'name createdAt').lean();
    res.json({
      success: true,
      data: {
        code: req.user.referralCode,
        link: `${env.clientUrls[0]}/auth/register?ref=${req.user.referralCode}`,
        rewardDays: req.user.rewardDays,
        totalEarned: referrals.reduce((n, r) => n + r.rewardDays, 0),
        friends: referrals.map((r) => ({ name: r.referred?.name || 'A former member', joinedAt: r.createdAt, rewardDays: r.rewardDays })),
      },
    });
  }),
);

/** Lets the sign-up form show whose code was used, by first name only. */
router.get(
  '/check/:code',
  handle(async (req, res) => {
    const code = String(req.params.code || '').toUpperCase().slice(0, 16);
    const user = await User.findOne({ referralCode: code }).select('name').lean();
    res.json({ success: true, data: user ? { valid: true, firstName: user.name.split(' ')[0] } : { valid: false } });
  }),
);

module.exports = router;
