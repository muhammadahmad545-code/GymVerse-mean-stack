/**
 * Starts GymVerse: connects to MongoDB, then listens for requests.
 */
const mongoose = require('mongoose');
const env = require('./config/env');
const app = require('./app');
const { emailEnabled } = require('./services/email');

/** Settings that fail quietly on a live server, so say so once at startup. */
function warnAboutSettings() {
  if (!env.isProd) return;
  if (!process.env.CLIENT_URL) console.warn('CLIENT_URL is not set: links in emails and browser access will point at http://localhost:4200.');
  if (!process.env.TRUST_PROXY) console.warn('TRUST_PROXY is not set: behind a proxy, every visitor shares one rate limit. Set it to 1 on most hosts.');
  if (!emailEnabled()) console.warn('SMTP is not set: emails are only stored, so people cannot confirm their email or reset a password.');
}

async function start() {
  warnAboutSettings();
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected (${mongoose.connection.name})`);
  const server = app.listen(env.port, () => console.log(`GymVerse API on http://localhost:${env.port}/api`));

  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

start().catch((err) => {
  console.error('GymVerse could not start:', err.message);
  process.exit(1);
});
