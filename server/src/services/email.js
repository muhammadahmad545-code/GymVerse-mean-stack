/**
 * Sends email through any SMTP account (a free Brevo or Gmail account works), and keeps a copy
 * of every message in the outbox. Without SMTP settings, messages are only stored, so the site
 * still works on a free host with no email account.
 */
const nodemailer = require('nodemailer');
const env = require('../config/env');
const { Email } = require('../models/misc');
const { escapeHtml } = require('../utils/http');

let transport;
function getTransport() {
  if (!env.smtp.host || !env.smtp.user) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
      // A mail server that does not answer must not leave someone staring at a spinner.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return transport;
}

/** Wraps paragraphs in a simple, readable email layout. `paragraphs` are plain text, escaped here. */
function layout(title, paragraphs, action) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;line-height:1.55">${escapeHtml(p)}</p>`).join('');
  const button = action
    ? `<p style="margin:22px 0"><a href="${escapeHtml(action.url)}" style="background:#dc2626;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(action.label)}</a></p><p style="font-size:12px;color:#6b7280">Or open this link: ${escapeHtml(action.url)}</p>`
    : '';
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#111827;max-width:560px;margin:auto;padding:24px"><h2 style="margin:0 0 18px">${escapeHtml(title)}</h2>${body}${button}<p style="margin-top:28px;font-size:12px;color:#6b7280">GymVerse</p></div>`;
}

/**
 * Sends (or stores) one email. Never throws: a failed send is recorded and the request goes on,
 * so a broken mail server cannot stop someone registering or resetting a password.
 */
async function sendEmail({ to, subject, html, kind }) {
  const t = getTransport();
  let status = 'stored';
  let error;
  if (t && !env.isTest) {
    try {
      await t.sendMail({ from: env.smtp.from, to, subject, html });
      status = 'sent';
    } catch (e) {
      status = 'failed';
      error = String(e.message || e).slice(0, 300);
    }
  }
  // Once a reset or confirm link has been sent (or on a live site), the stored copy hides it, so the
  // outbox and database backups never hold a working link to someone else's account.
  const secret = kind === 'reset' || kind === 'verify';
  const stored = secret && (status === 'sent' || env.isProd) ? html.replace(/\/auth\/(reset-password|verify-email)\/[a-f0-9]{64}/g, '/auth/$1/[hidden]') : html;
  return Email.create({ to, subject, html: stored, kind, status, error });
}

const emailEnabled = () => Boolean(getTransport());

module.exports = { sendEmail, layout, emailEnabled };
