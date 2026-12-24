/** The gym's details: anyone can read them, only admins can change them. */
const express = require('express');
const { body } = require('express-validator');
const Setting = require('../models/Setting');
const { GalleryPhoto } = require('../models/misc');
const { protect, allow } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { handle } = require('../utils/http');

/** True for a time zone name this server knows, such as Asia/Karachi. */
const isTimezone = (value) => {
  try {
    return !!new Intl.DateTimeFormat('en-US', { timeZone: value });
  } catch {
    return false;
  }
};

const router = express.Router();

const shape = (s) => ({ tagline: s.tagline, city: s.city, area: s.area, hours: s.hours, map: s.map, timezone: s.timezone, updatedAt: s.updatedBy ? s.updatedAt : null, demoLogin: process.env.DEMO_LOGIN !== 'off' });

router.get(
  '/',
  handle(async (req, res) => {
    // Whether the gallery has any photos, so the menu can leave out an empty page.
    const [site, hasGallery] = await Promise.all([Setting.site(), GalleryPhoto.exists({ status: 'approved' })]);
    res.json({ success: true, data: { ...shape(site), hasGallery: !!hasGallery } });
  }),
);

router.put(
  '/',
  protect,
  allow('admin'),
  body('tagline').isString().trim().isLength({ min: 5, max: 120 }).withMessage('Write a tagline of 5 to 120 characters.'),
  body('city').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Write the city in 2 to 80 characters.'),
  body('area').isString().trim().isLength({ min: 3, max: 120 }).withMessage('Write the address in 3 to 120 characters.'),
  body('hours').isArray({ min: 1, max: 7 }).withMessage('Add 1 to 7 rows of opening hours.'),
  body('hours.*.days').isString().trim().isLength({ min: 2, max: 40 }).withMessage('Write the days in 2 to 40 characters.'),
  body('hours.*.time').isString().trim().isLength({ min: 2, max: 40 }).withMessage('Write the times in 2 to 40 characters.'),
  body('map.lat').isFloat({ min: -90, max: 90 }).toFloat().withMessage('Latitude must be a number from -90 to 90.'),
  body('map.lng').isFloat({ min: -180, max: 180 }).toFloat().withMessage('Longitude must be a number from -180 to 180.'),
  body('timezone').optional().isString().trim().isLength({ min: 2, max: 60 }).bail().custom(isTimezone).withMessage('Choose a time zone from the list.'),
  validate,
  handle(async (req, res) => {
    const { tagline, city, area, hours, map, timezone } = req.valid;
    const doc = await Setting.site();
    Object.assign(doc, { tagline, city, area, map, updatedBy: req.user._id });
    doc.hours = hours.map((h) => ({ days: h.days, time: h.time }));
    if (timezone) doc.timezone = timezone;
    await doc.save();
    res.json({ success: true, data: shape(doc), message: 'Site settings saved.' });
  }),
);

module.exports = router;
