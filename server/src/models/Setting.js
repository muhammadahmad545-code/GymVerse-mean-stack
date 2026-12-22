/**
 * The gym's own details (tagline, address, opening hours, map pin), kept as one document so an
 * admin can change them from the site instead of editing code.
 */
const mongoose = require('mongoose');

const DEFAULTS = {
  tagline: 'Train with people who know your name.',
  city: 'Lahore, Pakistan',
  area: 'Gulberg III, Lahore',
  hours: [
    { days: 'Monday to Saturday', time: '6:00 am to 11:00 pm' },
    { days: 'Sunday', time: '8:00 am to 2:00 pm' },
  ],
  map: { lat: 31.515, lng: 74.35 },
  timezone: 'Asia/Karachi',
};

const schema = new mongoose.Schema(
  {
    key: { type: String, default: 'site', unique: true },
    tagline: { type: String, trim: true, maxlength: 120, default: DEFAULTS.tagline },
    city: { type: String, trim: true, maxlength: 80, default: DEFAULTS.city },
    area: { type: String, trim: true, maxlength: 120, default: DEFAULTS.area },
    hours: {
      type: [{ _id: false, days: { type: String, trim: true, maxlength: 40 }, time: { type: String, trim: true, maxlength: 40 } }],
      default: () => DEFAULTS.hours.map((h) => ({ ...h })),
    },
    map: {
      lat: { type: Number, min: -90, max: 90, default: DEFAULTS.map.lat },
      lng: { type: Number, min: -180, max: 180, default: DEFAULTS.map.lng },
    },
    timezone: { type: String, trim: true, maxlength: 60, default: DEFAULTS.timezone },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

/** The site settings, created with the defaults the first time they are read. */
schema.statics.site = async function site() {
  // Nearly always it exists already: a plain read is cheaper than a write on every page view.
  const found = await this.findOne({ key: 'site' });
  if (found) return found;
  return this.findOneAndUpdate({ key: 'site' }, { $setOnInsert: { key: 'site' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
};

const Setting = mongoose.model('Setting', schema);
Setting.DEFAULTS = DEFAULTS;
module.exports = Setting;
