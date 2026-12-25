/**
 * The Express app, without starting a server, so tests can call it directly.
 */
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const env = require('./config/env');
const { notFoundRoute, errorHandler } = require('./middlewares/errors');
const { emailEnabled } = require('./services/email');
const { serveSite } = require('./web');

/** Reset and confirm links are keys to an account, so they never go into the request log. */
const logSafeUrl = (url = '') => url.replace(/(\/(?:reset-password|verify-email)\/)[^/?#\s]+/gi, '$1[hidden]');
morgan.token('url', (req) => logSafeUrl(req.originalUrl || req.url));
morgan.token('referrer', (req) => logSafeUrl(req.headers.referer));

const app = express();
app.logSafeUrl = logSafeUrl;
app.set('trust proxy', env.trustProxy);
app.disable('x-powered-by');

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin(origin, callback) {
      // Requests with no origin come from tools like curl or from the same site.
      if (!origin || env.clientUrls.includes(origin.replace(/\/$/, ''))) return callback(null, true);
      callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }),
);
app.use(compression());
app.use(express.json({ limit: '200kb' }));
if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    // Everyone on the gym's Wi-Fi shares one address, so this must fit a busy gym, not one person.
    limit: env.isTest ? 100000 : 3000,
    // Pictures never change and are cached, so viewing a photo gallery does not use up the limit.
    skip: (req) => req.method === 'GET' && req.path.startsWith('/images/'),
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests. Please slow down and try again in a few minutes.' },
  }),
);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: { status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', email: emailEnabled() ? 'smtp' : 'outbox only' },
  });
});

// Public numbers and lists that are the same for every visitor can be kept for a minute by the
// browser or a CDN. Signed-in requests are never cached, and Vary keeps the two apart.
const SHORT_CACHE = /^\/api\/(stats|settings|programs\/options|trainers\/specialties|blog\/categories)\/?$/;
app.use((req, res, next) => {
  if (req.method === 'GET' && SHORT_CACHE.test(req.path) && !req.headers.authorization) {
    res.set('Cache-Control', 'public, max-age=60');
    res.vary('Authorization');
  }
  next();
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/images', require('./routes/images'));
app.use('/api/trainers', require('./routes/trainers'));
app.use('/api/programs', require('./routes/programs'));
app.use('/api/exercise-plans', require('./routes/plans').exercise);
app.use('/api/diet-plans', require('./routes/plans').diet);
app.use('/api/memberships', require('./routes/memberships'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/blog', require('./routes/blog'));
app.use('/api/newsletter', require('./routes/newsletter'));
app.use('/api/referrals', require('./routes/referrals'));
app.use('/api/gallery', require('./routes/gallery'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin/billing', require('./routes/billing'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/settings', require('./routes/settings'));

app.use('/api', notFoundRoute);
if (env.isProd) serveSite(app);
app.use(errorHandler);

module.exports = app;
