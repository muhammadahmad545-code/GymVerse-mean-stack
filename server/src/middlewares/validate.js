/**
 * Request validation with express-validator. Each route lists its rules and ends with `validate`,
 * which answers 400 with every problem found, field by field.
 */
const { validationResult, matchedData } = require('express-validator');
const { badRequest } = require('../utils/http');

const GENERIC = '\u0000generic';

function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    // A field can fail several checks; show the route's friendly message rather than the library's
    // "Invalid value" (which comes from checks such as isString that have no message of their own).
    const errors = {};
    for (const e of result.array()) {
      const generic = e.msg === 'Invalid value';
      if (!errors[e.path] || (errors[e.path] === GENERIC && !generic)) errors[e.path] = generic ? GENERIC : e.msg;
    }
    for (const [field, msg] of Object.entries(errors)) {
      if (msg === GENERIC) errors[field] = req.body?.[field] === undefined && !field.includes('[') ? 'This field is required.' : 'This value is not valid.';
    }
    return next(badRequest('Please check the highlighted fields.', errors));
  }
  // Only the fields a route declared reach the handler: no surprise properties such as `role`.
  req.valid = matchedData(req, { locations: ['body'], includeOptionals: false });
  next();
}

module.exports = { validate };
