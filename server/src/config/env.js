/**
 * Reads and checks the environment once, so the rest of the server uses plain values.
 */
require('dotenv').config();

const isTest = process.env.NODE_ENV === 'test';
const isProd = process.env.NODE_ENV === 'production';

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
  mongoUri: required('MONGODB_URI', isProd ? undefined : 'mongodb://127.0.0.1:27017/gymverse'),
  jwtSecret: required('JWT_SECRET', isProd ? undefined : 'dev-only-secret-change-me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // Comma-separated list of sites allowed to call the API from a browser.
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:4200')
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
