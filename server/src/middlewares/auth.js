/**
 * Login checks. The client sends `Authorization: Bearer <token>`; there are no auth cookies,
 * so the API is not open to cross-site request forgery.
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { unauthorized, forbidden } = require('../utils/http');

const signToken = (user) => jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

async function userFromRequest(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.jwtSecret);
  } catch {
    throw unauthorized('Your session has expired. Please log in again.');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw unauthorized('Your account no longer exists.');
  if (user.status === 'suspended') throw forbidden('Your account is suspended. Please contact the gym.');
  return user;
}

/** Requires a logged-in user. */
const protect = (req, res, next) =>
  userFromRequest(req)
    .then((user) => {
      if (!user) throw unauthorized();
      req.user = user;
      next();
    })
    .catch(next);

/** Reads the user when a token is sent, but lets visitors through. */
const optionalAuth = (req, res, next) =>
  userFromRequest(req)
    .then((user) => {
      req.user = user || null;
      next();
    })
    .catch(() => {
      req.user = null;
      next();
    });

/** Requires one of the given roles; use after `protect`. */
const allow =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role) ? next() : next(forbidden());

/** Demo accounts are shared by every visitor, so their login details cannot be changed. */
const notDemo = (req, res, next) =>
  env.demoEmails.includes(req.user?.email) ? next(forbidden('Demo accounts cannot change their email or password.')) : next();

module.exports = { signToken, protect, optionalAuth, allow, notDemo };
