/**
 * Messages: the public contact form (to the gym), each person's sent messages and the replies,
 * and the inbox for admins (gym messages) and trainers (messages to them).
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const env = require('../config/env');
const Message = require('../models/Message');
const Trainer = require('../models/Trainer');
const { protect, optionalAuth, allow } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { sendEmail, layout } = require('../services/email');
const { notify, notifyAdmins } = require('../services/notify');
const { handle, paging, pageMeta, notFound, forbidden, badRequest, isId } = require('../utils/http');

const router = express.Router();
const MAX_REPLIES = 100;
// Each reply can send an email.
const replyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 1000 : 30,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'You have sent a lot of replies. Please try again later.' },
});
const contactLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: env.isTest ? 1000 : 10, message: { success: false, message: 'You have sent a lot of messages. Please try again later.' } });

router.post(
  '/contact',
  contactLimiter,
  optionalAuth,
  body('name').isString().trim().isLength({ min: 2, max: 60 }).withMessage('Enter your name.'),
  body('email').isString().withMessage('Enter a valid email address.').isEmail().withMessage('Enter a valid email address.').isLength({ max: 120 }).withMessage('Use an email address under 120 characters.').normalizeEmail({ gmail_remove_dots: false }),
  body('subject').isString().trim().isLength({ min: 3, max: 120 }).withMessage('Write a subject of 3 to 120 characters.'),
  body('body').isString().trim().isLength({ min: 10, max: 3000 }).withMessage('Write 10 to 3000 characters.'),
  validate,
  handle(async (req, res) => {
    const message = await Message.create({ ...req.valid, to: 'gym', from: req.user?._id });
    await notifyAdmins('New contact message', `${message.name}: ${message.subject}`, '/admin/messages');
    res.status(201).json({ success: true, data: { id: message._id }, message: 'Thanks! We will reply by email within a day.' });
  }),
);

/** Which messages a user may read as the recipient: admins get the gym's, trainers their own. */
async function inboxFilter(user) {
  if (user.role === 'admin') return { to: 'gym' };
  const trainer = await Trainer.findOne({ user: user._id, status: 'approved' }).select('_id');
  if (!trainer) throw forbidden();
  return { to: 'trainer', trainer: trainer._id };
}

router.get(
  '/inbox',
  protect,
  allow('admin', 'trainer'),
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 20 });
    const filter = await inboxFilter(req.user);
    if (['new', 'read', 'replied', 'archived'].includes(req.query.status)) filter.status = req.query.status;
    else filter.status = { $ne: 'archived' };
    const [items, total, unread] = await Promise.all([
      Message.find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).lean(),
      Message.countDocuments(filter),
      Message.countDocuments({ ...(await inboxFilter(req.user)), status: 'new' }),
    ]);
    res.json({ success: true, data: items, meta: { ...pageMeta(total, p), unread } });
  }),
);

router.get(
  '/sent',
  protect,
  handle(async (req, res) => {
    const items = await Message.find({ from: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(200)
      .populate({ path: 'trainer', select: 'user', populate: { path: 'user', select: 'name' } })
      .lean();
    res.json({ success: true, data: items });
  }),
);

/** Loads a message the user may see, and says whether they are its recipient. */
async function loadMessage(req) {
  if (!isId(req.params.id)) throw notFound('Message');
  const message = await Message.findById(req.params.id);
  if (!message) throw notFound('Message');
  const isSender = message.from && String(message.from) === String(req.user._id);
  let isRecipient = false;
  if (message.to === 'gym') isRecipient = req.user.role === 'admin';
  else {
    // A suspended or rejected trainer can no longer read or answer members.
    const trainer = await Trainer.findOne({ user: req.user._id, status: 'approved' }).select('_id');
    isRecipient = Boolean(trainer && String(trainer._id) === String(message.trainer));
  }
  if (!isSender && !isRecipient) throw notFound('Message');
  return { message, isSender, isRecipient };
}

router.get(
  '/:id',
  protect,
  handle(async (req, res) => {
    const { message, isRecipient } = await loadMessage(req);
    if (isRecipient && message.status === 'new') {
      message.status = 'read';
      await message.save();
    }
    res.json({ success: true, data: message });
  }),
);

/**
 * Adds a reply to the thread. When the recipient replies, the sender is emailed (contact-form
 * senders may have no account) and, with an account, notified.
 */
router.post(
  '/:id/reply',
  protect,
  replyLimiter,
  body('body').isString().trim().isLength({ min: 2, max: 3000 }).withMessage('Write 2 to 3000 characters.'),
  validate,
  handle(async (req, res) => {
    const { message, isRecipient } = await loadMessage(req);
    if (message.replies.length >= MAX_REPLIES) throw badRequest('This conversation is full. Please start a new message.');
    message.replies.push({ by: req.user._id, byName: req.user.name, body: req.valid.body });
    if (isRecipient) {
      message.status = 'replied';
      await sendEmail({
        to: message.email,
        subject: `Re: ${message.subject}`,
        kind: 'reply',
        html: layout(`Re: ${message.subject}`, [`${req.user.name} replied:`, req.valid.body, `Your message: ${message.body}`]),
      });
      if (message.from) await notify(message.from, `${req.user.name} replied`, message.subject, '/dashboard/messages');
    } else {
      message.status = 'new';
      if (message.to === 'gym') await notifyAdmins('New reply', `${req.user.name}: ${message.subject}`, '/admin/messages');
      else {
        const trainer = await Trainer.findById(message.trainer).select('user');
        if (trainer) await notify(trainer.user, 'New reply', `${req.user.name}: ${message.subject}`, '/studio/inbox');
      }
    }
    await message.save();
    res.status(201).json({ success: true, data: message });
  }),
);

router.put(
  '/:id/status',
  protect,
  body('status').isIn(['new', 'read', 'replied', 'archived']).withMessage('Choose a status.'),
  validate,
  handle(async (req, res) => {
    const { message, isRecipient } = await loadMessage(req);
    if (!isRecipient) throw forbidden();
    message.status = req.valid.status;
    await message.save();
    res.json({ success: true, data: message });
  }),
);

router.delete(
  '/:id',
  protect,
  allow('admin'),
  handle(async (req, res) => {
    const { message } = await loadMessage(req);
    await message.deleteOne();
    res.json({ success: true });
  }),
);

module.exports = router;
