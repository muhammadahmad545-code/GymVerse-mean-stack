/**
 * Gallery: approved photos for everyone. Trainers add photos that an admin approves;
 * admins' photos go up straight away.
 */
const express = require('express');
const { body } = require('express-validator');
const { GalleryPhoto, Image, GALLERY_CATEGORIES } = require('../models/misc');
const { protect, allow } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { notify, notifyAdmins } = require('../services/notify');
const { handle, paging, pageMeta, notFound, forbidden, isId } = require('../utils/http');

const router = express.Router();

router.get('/categories', (req, res) => res.json({ success: true, data: GALLERY_CATEGORIES }));

router.get(
  '/',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 24, max: 60 });
    const filter = { status: 'approved' };
    if (GALLERY_CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    const [items, total] = await Promise.all([
      GalleryPhoto.find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).populate('uploadedBy', 'name').lean(),
      GalleryPhoto.countDocuments(filter),
    ]);
    res.json({ success: true, data: items, meta: pageMeta(total, p) });
  }),
);

router.get(
  '/mine',
  protect,
  allow('trainer', 'admin'),
  handle(async (req, res) => {
    res.json({ success: true, data: await GalleryPhoto.find({ uploadedBy: req.user._id }).sort({ createdAt: -1 }).limit(500).lean() });
  }),
);

/** Admin review list. */
router.get(
  '/review',
  protect,
  allow('admin'),
  handle(async (req, res) => {
    const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : 'pending';
    res.json({ success: true, data: await GalleryPhoto.find({ status }).sort({ createdAt: -1 }).limit(500).populate('uploadedBy', 'name role').lean() });
  }),
);

router.post(
  '/',
  protect,
  allow('trainer', 'admin'),
  body('image').custom(isId).withMessage('Upload a photo first.'),
  body('caption').isString().trim().isLength({ min: 3, max: 140 }).withMessage('Write a caption of 3 to 140 characters.'),
  body('category').isIn(GALLERY_CATEGORIES).withMessage('Choose a category.'),
  validate,
  handle(async (req, res) => {
    const image = await Image.findById(req.valid.image).select('owner');
    if (!image) throw notFound('Image');
    if (String(image.owner) !== String(req.user._id)) throw forbidden('You can only add photos you uploaded.');
    const isAdmin = req.user.role === 'admin';
    const photo = await GalleryPhoto.create({ ...req.valid, uploadedBy: req.user._id, status: isAdmin ? 'approved' : 'pending' });
    if (!isAdmin) await notifyAdmins('Gallery photo to review', `${req.user.name}: ${photo.caption}`, '/admin/gallery');
    res.status(201).json({ success: true, data: photo });
  }),
);

router.put(
  '/:id/status',
  protect,
  allow('admin'),
  body('status').isIn(['approved', 'rejected']).withMessage('Choose approved or rejected.'),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Photo');
    const photo = await GalleryPhoto.findByIdAndUpdate(req.params.id, { status: req.valid.status }, { returnDocument: 'after' });
    if (!photo) throw notFound('Photo');
    await notify(photo.uploadedBy, req.valid.status === 'approved' ? 'Your photo is in the gallery' : 'Your photo was not approved', photo.caption, '/gallery');
    res.json({ success: true, data: photo });
  }),
);

router.delete(
  '/:id',
  protect,
  allow('trainer', 'admin'),
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Photo');
    const photo = await GalleryPhoto.findById(req.params.id);
    if (!photo) throw notFound('Photo');
    if (req.user.role !== 'admin' && String(photo.uploadedBy) !== String(req.user._id)) throw forbidden();
    await Promise.all([photo.deleteOne(), Image.deleteOne({ _id: photo.image })]);
    res.json({ success: true });
  }),
);

module.exports = router;
