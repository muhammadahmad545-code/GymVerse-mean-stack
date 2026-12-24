/**
 * Small helpers shared by every route: errors with a status code, async handlers,
 * paging and safe search text.
 */
const mongoose = require('mongoose');

class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

const badRequest = (message, errors) => new ApiError(400, message, errors);
const unauthorized = (message = 'Please log in to continue.') => new ApiError(401, message);
const forbidden = (message = 'You do not have permission to do that.') => new ApiError(403, message);
const notFound = (what = 'Item') => new ApiError(404, `${what} not found.`);
const conflict = (message) => new ApiError(409, message);

/** Lets a route be an async function: a rejected promise goes to the error handler. */
const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Reads ?page and ?limit safely: page >= 1, 1 <= limit <= max. */
function paging(query, { defaultLimit = 12, max = 50 } = {}) {
  // Capped so a huge page number cannot make the database skip millions of rows.
  const page = Math.min(1000, Math.max(1, parseInt(query.page, 10) || 1));
  const limit = Math.min(max, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

function pageMeta(total, { page, limit }) {
  return { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** Turns user text into a regular expression that matches it literally. */
function searchRegex(text) {
  const clean = String(text || '').trim().slice(0, 80);
  if (!clean) return null;
  return new RegExp(clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

/** Only accepts a sort key from an allow-list, so users cannot sort on hidden fields. */
function pickSort(value, allowed, fallback) {
  return Object.prototype.hasOwnProperty.call(allowed, value) ? allowed[value] : allowed[fallback];
}

const isId = (value) => mongoose.isValidObjectId(value) && String(new mongoose.Types.ObjectId(value)) === String(value);

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Escapes text placed inside an HTML email. */
function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/**
 * express-validator check for an uploaded image id: it must exist and belong to the person saving it
 * (admins may use any image). Stops broken pictures and borrowing someone else's photo.
 */
async function ownImage(value, { req }) {
  if (value === null) return true;
  if (!isId(value)) throw new Error('That image does not exist.');
  const { Image } = require('../models/misc');
  const image = await Image.findById(value).select('owner').lean();
  if (!image) throw new Error('That image does not exist. Please upload it again.');
  if (req.user?.role !== 'admin' && String(image.owner) !== String(req.user?._id)) throw new Error('Please upload your own image.');
  return true;
}

/** The last moment of a calendar day ("2026-03-31") in a time zone. */
function endOfDay(day, timeZone) {
  const wanted = Date.parse(`${day}T23:59:59.999Z`);
  // How far ahead of UTC that zone's clock is at a given moment.
  const ahead = (at) => {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(at));
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - Math.floor(at / 1000) * 1000;
  };
  return new Date(wanted - ahead(wanted - ahead(wanted)));
}

module.exports = {
  endOfDay,
  ownImage,
  ApiError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  handle,
  paging,
  pageMeta,
  searchRegex,
  pickSort,
  isId,
  slugify,
  escapeHtml,
};
