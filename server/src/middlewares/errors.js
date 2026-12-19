/**
 * Turns every error into the same JSON shape: { success: false, message, errors? }.
 */
const multer = require('multer');
const { ApiError } = require('../utils/http');
const env = require('../config/env');

function notFoundRoute(req, res) {
  res.status(404).json({ success: false, message: `No API route for ${req.method} ${req.originalUrl}.` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let message = 'Something went wrong on our side. Please try again.';
  let errors;

  if (err instanceof ApiError) {
    status = err.status;
    message = err.message;
    errors = err.errors;
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = 'Please check the highlighted fields.';
    errors = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
  } else if (err.name === 'CastError') {
    status = 404;
    message = 'Item not found.';
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    message = field === 'email' ? 'An account with this email already exists.' : `This ${field} is already taken.`;
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'That image is too large. The limit is 2 MB.' : 'That upload could not be read.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'The request body is not valid JSON.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'The request is too large.';
  }

  if (status >= 500 && !env.isTest) console.error(err);
  res.status(status).json({ success: false, message, ...(errors ? { errors } : {}) });
}

module.exports = { notFoundRoute, errorHandler };
