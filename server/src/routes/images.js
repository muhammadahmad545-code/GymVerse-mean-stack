/**
 * Image upload and download. Images live in the database; each one is served with a long cache
 * time because its id never points to different bytes.
 */
const express = require('express');
const { Image } = require('../models/misc');
const { protect } = require('../middlewares/auth');
const { singleImage } = require('../middlewares/upload');
const { handle, notFound, forbidden, badRequest, isId } = require('../utils/http');

const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const router = express.Router();

// Pictures live in the database, so one account cannot keep adding them for ever.
const MAX_IMAGES_PER_ACCOUNT = 200;

// Each account may upload a limited number of images an hour, so nobody can fill the database.
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.isTest ? 1000 : 30,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'You have uploaded a lot of images. Please try again in an hour.' },
});

router.post(
  '/',
  protect,
  uploadLimiter,
  singleImage,
  handle(async (req, res) => {
    if (req.user.role !== 'admin' && (await Image.countDocuments({ owner: req.user._id })) >= MAX_IMAGES_PER_ACCOUNT) {
      throw badRequest('This account has reached its picture limit. Please contact the gym.');
    }
    const image = await Image.create({
      owner: req.user._id,
      contentType: req.file.detectedType,
      size: req.file.size,
      data: req.file.buffer,
    });
    res.status(201).json({ success: true, data: { id: image._id, url: `/api/images/${image._id}` } });
  }),
);

router.get(
  '/:id',
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Image');
    const image = await Image.findById(req.params.id).select('+data contentType');
    if (!image) throw notFound('Image');
    res.set('Content-Type', image.contentType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('X-Content-Type-Options', 'nosniff');
    res.send(image.data);
  }),
);

/** Only the person who uploaded an image, or an admin, can delete it. */
router.delete(
  '/:id',
  protect,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Image');
    const image = await Image.findById(req.params.id);
    if (!image) throw notFound('Image');
    if (String(image.owner) !== String(req.user._id) && req.user.role !== 'admin') throw forbidden();
    await image.deleteOne();
    res.json({ success: true });
  }),
);

module.exports = router;
