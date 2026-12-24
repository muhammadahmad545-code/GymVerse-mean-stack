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
const DEMO_ADMIN_HIDDEN = /^\/api\/(admin\/outbox|messages\/(inbox|[0-9a-f]{24}))(\/|$)/;

// Everything a shared demo account may change. Anything not listed is refused, so a new route stays
// closed until someone decides it is safe for strangers to use.
const ID = '[0-9a-f]{24}';
const rule = (methods, pattern) => ({ methods: methods.split(' '), path: new RegExp(`^/api/${pattern.replaceAll(':id', ID)}$`) });
const DEMO_MEMBER_WRITES = [
  rule('POST DELETE', 'programs/:id/enroll'),
  rule('PUT', 'programs/:id/sessions/:id'),
  rule('POST DELETE', '(exercise|diet)-plans/:id/save'),
  rule('POST DELETE', 'auth/favorites/(programs|trainers)/:id'),
  rule('POST', 'blog/:id/like'),
  rule('POST', 'memberships/(join|cancel)'),
  rule('PUT', 'notifications/(read-all|:id/read)'),
];
// The demo trainer can try the studio on drafts; the handlers call `keepPublic` to protect anything already live.
const DEMO_TRAINER_WRITES = [
  ...DEMO_MEMBER_WRITES,
  rule('POST', '(programs|exercise-plans|diet-plans|blog)'),
  rule('PUT DELETE', '(programs|exercise-plans|diet-plans|blog)/:id'),
];

/** The path as Express routes it: ignoring capital letters and a closing slash. */
const routedPath = (req) => `${req.baseUrl}${req.path}`.toLowerCase().replace(/\/+$/, '');

/** Why a shared demo account may not do this, or null when it may. */
function demoBlock(req, user) {
  if (env.demoWrites || !isDemo(user)) return null;
  const path = routedPath(req);
  if (user.role === 'admin') {
    if (READS.has(req.method)) return DEMO_ADMIN_HIDDEN.test(path) ? 'The demo admin cannot open private emails and messages.' : null;
    return path.startsWith('/api/notifications/') ? null : 'The demo admin can look around but not change anything. Run your own copy to try admin actions.';
  }
  if (READS.has(req.method)) return null;
  const allowed = user.role === 'trainer' ? DEMO_TRAINER_WRITES : DEMO_MEMBER_WRITES;
  if (allowed.some((r) => r.methods.includes(req.method) && r.path.test(path))) return null;
  return 'Demo accounts are shared, so they cannot do this. Create a free account to try it.';
}

/** Stops a shared demo account from changing or removing content that visitors can already see. */
function keepPublic(req, item) {
  if (!env.demoWrites && isDemo(req.user) && item.status !== 'draft') {
    throw forbidden('Demo accounts are shared, so they can only change drafts. Create a free account to try this.');
  }
}

/** Hides most of an email address from the shared demo admin, e.g. sa***@gm***.com. */
function maskEmail(email = '') {
  const [name, domain = ''] = String(email).split('@');
  const [host, ...rest] = domain.split('.');
  return `${name.slice(0, 2)}***@${host.slice(0, 2)}***.${rest.join('.') || 'com'}`;
}

/** The shared demo admin sees real people's names but not how to contact them. */
function hideContact(req, person) {
  if (!isDemo(req.user) || isDemo(person)) return person;
  return { ...person, email: maskEmail(person.email), ...(person.phone ? { phone: '•••' } : {}) };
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

module.exports = { signToken, protect, optionalAuth, allow, notDemo, isDemo, maskEmail, hideContact, keepPublic };
