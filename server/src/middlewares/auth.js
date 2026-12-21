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
  // A password change or reset signs out every older session.
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime() - 1000) {
    throw unauthorized('Your password was changed. Please log in again.');
  }
  return user;
}

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);
const isDemo = (user) => Boolean(user && env.demoEmails.includes(user.email));

// Private things the shared demo admin may not open: emails sent to people and messages written to the gym.
const DEMO_ADMIN_HIDDEN = /^\/api\/(admin\/outbox|messages\/(inbox|[0-9a-f]{24}))/;
// Things that would put a stranger's words or photos on the public site, or reach real trainers.
const DEMO_PUBLIC_WRITES = /\/(reviews|comments|status|publish|messages)$|^\/api\/gallery$/;

/** Why a shared demo account may not do this, or null when it may. */
function demoBlock(req, user) {
  if (env.demoWrites || !isDemo(user)) return null;
  const path = req.originalUrl.split('?')[0];
  if (user.role === 'admin') {
    if (READS.has(req.method)) return DEMO_ADMIN_HIDDEN.test(path) ? 'The demo admin cannot open private emails and messages.' : null;
    return path.startsWith('/api/notifications') ? null : 'The demo admin can look around but not change anything. Run your own copy to try admin actions.';
  }
  if (!READS.has(req.method) && DEMO_PUBLIC_WRITES.test(path)) return 'Demo accounts are shared, so they cannot post on the public site. Create a free account to do this.';
  return null;
}

/** Hides most of an email address from the shared demo admin, e.g. sa***@gm***.com. */
function maskEmail(email = '') {
  const [name, domain = ''] = String(email).split('@');
  const [host, ...rest] = domain.split('.');
  return `${name.slice(0, 2)}***@${host.slice(0, 2)}***.${rest.join('.') || 'com'}`;
}

/** Requires a logged-in user. */
const protect = (req, res, next) =>
  userFromRequest(req)
    .then((user) => {
      if (!user) throw unauthorized();
      const blocked = demoBlock(req, user);
      if (blocked) throw forbidden(blocked);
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
  env.demoEmails.includes(req.user?.email) ? next(forbidden('Demo accounts are shared, so their account details cannot be changed.')) : next();

module.exports = { signToken, protect, optionalAuth, allow, notDemo, isDemo, maskEmail };
