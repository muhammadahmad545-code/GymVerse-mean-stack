/**
 * Reads and checks the environment once, so the rest of the server uses plain values.
 */
require('dotenv').config();

const isTest = process.env.NODE_ENV === 'test';
const isProd = process.env.NODE_ENV === 'production';
// Only a machine that says it is for development or tests may use the built-in secrets.
const isLocal = isTest || process.env.NODE_ENV === 'development';

function secret() {
  const value = process.env.JWT_SECRET || (isLocal ? 'dev-only-secret-change-me' : '');
  if (!value) throw new Error('Missing JWT_SECRET. Set a long random value (or NODE_ENV=development on your own machine).');
  if (!isLocal && value.length < 32) throw new Error('JWT_SECRET must be at least 32 characters.');
  return value;
}

function required(name, fallback) {
  const value = process.env[name] || fallback;
  if (!value) throw new Error(`Missing environment variable ${name}. See server/.env.example.`);
  return value;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest,
  isProd,
  port: Number(process.env.PORT) || 3000,
  mongoUri: required('MONGODB_URI', isLocal ? 'mongodb://127.0.0.1:27017/gymverse' : undefined),
  jwtSecret: secret(),
  // How many proxies sit in front of the API (1 on most hosts). 0 means trust none, so nobody can fake their IP.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  // Demo accounts are shared by every visitor. Unless this is on (your own machine and tests), the demo admin
  // only looks, and demo members and trainers cannot put text or photos on the public site.
  demoWrites: isTest || process.env.DEMO_WRITES === 'on',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // Comma-separated list of sites allowed to call the API from a browser.
  // Render tells a service its own address, so it works there even before CLIENT_URL is set.
  clientUrls: (process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:4200')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'GymVerse <no-reply@gymverse.local>',
  },
  maxImageBytes: Number(process.env.MAX_IMAGE_BYTES) || 2 * 1024 * 1024,
  // Demo accounts can be used by anyone, so they cannot change their password, email or role.
  demoEmails: ['member@gymverse.demo', 'trainer@gymverse.demo', 'admin@gymverse.demo'],
};

module.exports = env;
