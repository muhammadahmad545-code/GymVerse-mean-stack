/** In-app notifications for the logged-in user. */
const express = require('express');
const { Notification } = require('../models/misc');
const { protect } = require('../middlewares/auth');
const { handle, paging, pageMeta, notFound, isId } = require('../utils/http');

const router = express.Router();
router.use(protect);

router.get(
  '/',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 15 });
    const filter = { user: req.user._id };
    const [items, total, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, read: false }),
    ]);
    res.json({ success: true, data: items, meta: { ...pageMeta(total, p), unread } });
  }),
);

router.get(
  '/unread-count',
  handle(async (req, res) => {
    res.json({ success: true, data: { unread: await Notification.countDocuments({ user: req.user._id, read: false }) } });
  }),
);

router.put(
  '/read-all',
  handle(async (req, res) => {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.json({ success: true });
  }),
);

router.put(
  '/:id/read',
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Notification');
    const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true }, { new: true });
    if (!n) throw notFound('Notification');
    res.json({ success: true, data: n });
  }),
);

module.exports = router;
