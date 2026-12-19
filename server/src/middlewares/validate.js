/**
 * Request validation with express-validator. Each route lists its rules and ends with `validate`,
 * which answers 400 with every problem found, field by field.
 */
const { validationResult, matchedData } = require('express-validator');
const { badRequest } = require('../utils/http');

function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = {};
    for (const e of result.array({ onlyFirstError: true })) errors[e.path] = e.msg;
    return next(badRequest('Please check the highlighted fields.', errors));
  }
  // Only the fields a route declared reach the handler: no surprise properties such as `role`.
  req.valid = matchedData(req, { locations: ['body'], includeOptionals: false });
  next();
}

module.exports = { validate };
