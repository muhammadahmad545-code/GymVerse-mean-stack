/**
 * Image upload and download. Images live in the database; each one is served with a long cache
 * time because its id never points to different bytes.
 */
const express = require('express');
const { Image } = require('../models/misc');
const { protect } = require('../middlewares/auth');
const { singleImage } = require('../middlewares/upload');
const { handle, notFound, forbidden, isId } = require('../utils/http');

const router = express.Router();

router.post(
  '/',
  protect,
  singleImage,
  handle(async (req, res) => {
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
