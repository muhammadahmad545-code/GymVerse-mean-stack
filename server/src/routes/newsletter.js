/**
 * Newsletter: anyone can subscribe; every email has a one-click unsubscribe link; admins write
 * issues that go to every subscriber.
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const env = require('../config/env');
const { Subscriber, Issue } = require('../models/misc');
const { protect, allow, isDemo, maskEmail } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { sendEmail, layout } = require('../services/email');
const { handle, paging, pageMeta, badRequest } = require('../utils/http');

const router = express.Router();
const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: env.isTest ? 1000 : 10, message: { success: false, message: 'Too many tries. Please try again later.' } });
const unsubscribeUrl = (email, token) => `${env.clientUrls[0]}/newsletter/unsubscribe?email=${encodeURIComponent(email)}&token=${token}`;

router.post(
  '/subscribe',
  limiter,
  body('email').isString().withMessage('Enter a valid email address.').isEmail().withMessage('Enter a valid email address.').normalizeEmail({ gmail_remove_dots: false }),
  body('source').optional().isString().trim().isLength({ max: 40 }),
  validate,
  handle(async (req, res) => {
    const { email, source } = req.valid;
    const existing = await Subscriber.findOne({ email }).select('+token');
    if (existing?.status === 'subscribed') return res.json({ success: true, message: 'You are already subscribed.' });
    const sub = existing || new Subscriber({ email, source });
    sub.status = 'subscribed';
    await sub.save();
    const fresh = await Subscriber.findById(sub._id).select('+token');
    await sendEmail({
      to: email,
      subject: 'You are subscribed to GymVerse news',
      kind: 'newsletter',
      html: layout('Thanks for subscribing', ['You will get training tips, new programs and gym news about twice a month.', `Changed your mind? Unsubscribe here: ${unsubscribeUrl(email, fresh.token)}`]),
    });
    res.status(201).json({ success: true, message: 'Subscribed! Check your inbox.' });
  }),
);

router.post(
  '/unsubscribe',
  body('email').isString().withMessage('Enter a valid email address.').isEmail().normalizeEmail({ gmail_remove_dots: false }),
  body('token').isHexadecimal().isLength({ min: 32, max: 32 }),
  validate,
  handle(async (req, res) => {
    const sub = await Subscriber.findOne({ email: req.valid.email }).select('+token');
    if (!sub || sub.token !== req.valid.token) throw badRequest('This unsubscribe link is not valid.');
    sub.status = 'unsubscribed';
    await sub.save();
    res.json({ success: true, message: 'You are unsubscribed. Sorry to see you go.' });
  }),
);

router.get(
  '/subscribers',
  protect,
  allow('admin'),
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 25, max: 100 });
    const filter = ['subscribed', 'unsubscribed'].includes(req.query.status) ? { status: req.query.status } : {};
    const [items, total, active] = await Promise.all([
      Subscriber.find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).lean(),
      Subscriber.countDocuments(filter),
      Subscriber.countDocuments({ status: 'subscribed' }),
    ]);
    const shown = isDemo(req.user) ? items.map((s) => ({ ...s, email: maskEmail(s.email), token: undefined })) : items;
    res.json({ success: true, data: shown, meta: { ...pageMeta(total, p), active } });
  }),
);

router.get(
  '/issues',
  protect,
  allow('admin'),
  handle(async (req, res) => {
    res.json({ success: true, data: await Issue.find().sort({ createdAt: -1 }).limit(100).populate('author', 'name').lean() });
  }),
);

/** Writes an issue and sends it to every subscriber, each with their own unsubscribe link. */
router.post(
  '/issues',
  protect,
  allow('admin'),
  body('subject').isString().trim().isLength({ min: 5, max: 120 }).withMessage('Write a subject of 5 to 120 characters.'),
  body('body').isString().trim().isLength({ min: 50, max: 10000 }).withMessage('Write at least 50 characters.'),
  validate,
  handle(async (req, res) => {
    const subscribers = await Subscriber.find({ status: 'subscribed' }).select('+token').lean();
    if (!subscribers.length) throw badRequest('There are no subscribers yet.');
    const paragraphs = req.valid.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const issue = await Issue.create({ ...req.valid, author: req.user._id, recipients: subscribers.length });
    // Sending can take minutes for a long list, longer than a host lets one request run, so the admin
    // gets an answer straight away and the emails go out in the background.
    const job = (async () => {
      for (const s of subscribers) {
        // One at a time keeps free SMTP accounts under their sending rate.
        // eslint-disable-next-line no-await-in-loop
        await sendEmail({
          to: s.email,
          subject: req.valid.subject,
          kind: 'newsletter',
          html: layout(req.valid.subject, [...paragraphs, `Unsubscribe: ${unsubscribeUrl(s.email, s.token)}`]),
        });
        // eslint-disable-next-line no-await-in-loop
        await Issue.updateOne({ _id: issue._id }, { $inc: { delivered: 1 } });
      }
      await Issue.updateOne({ _id: issue._id }, { sentAt: new Date() });
    })();
    if (env.isTest) await job;
    else job.catch((e) => console.error('Newsletter sending stopped:', e.message));
    res.status(201).json({ success: true, data: issue, message: `Sending to ${subscribers.length} subscribers. This can take a few minutes.` });
  }),
);

module.exports = router;
