/**
 * The rules of a membership. A member asks for a plan, pays at the front desk, and an admin records
 * the payment, which starts the time or adds to it. When the time is up the membership has ended.
 */
const User = require('../models/User');
const Payment = require('../models/Payment');
const Setting = require('../models/Setting');
const { rewardReferrer } = require('./referrals');
const env = require('../config/env');
const { sendEmail, layout } = require('./email');
const { notify } = require('./notify');
const { badRequest } = require('../utils/http');

const DAY = 24 * 60 * 60 * 1000;
const PERIOD_DAYS = { monthly: 30, yearly: 365 };
const REMIND_DAYS = 3;

/** 'none' | 'pending' (waiting to pay) | 'active' | 'expired' | 'cancelled'. */
function stateOf(membership, now = new Date()) {
  const status = membership?.status || 'none';
  if (status === 'active' && membership.renewsAt && membership.renewsAt <= now) return 'expired';
  return status;
}

/** Matches members whose paid time is running. */
const running = (now = new Date()) => ({ 'membership.status': 'active', $or: [{ 'membership.renewsAt': { $gt: now } }, { 'membership.renewsAt': null }] });

const plain = (membership) => (membership?.toObject ? membership.toObject() : { ...membership });

/** What the website needs to show a membership. `user` has its plans populated. */
function view(user) {
  const { remindedFor, endedNoticeFor, ...membership } = plain(user.membership);
  if (!membership.next?.plan) delete membership.next;
  return { ...membership, state: stateOf(user.membership), rewardDays: user.rewardDays };
}

const money = (amount, currency) => `${currency} ${amount.toLocaleString('en-US')}`;
/** A date the way people at the gym read it: in the gym's own time zone, not the server's. */
async function dayWriter() {
  const { timezone } = await Setting.site();
  return (date) => date.toLocaleDateString('en-GB', { timeZone: timezone, day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Records money taken for a plan. Paying again for the running plan adds time on the end; any other
 * plan starts today. `until` sets the end date by hand, for people who already paid before the site.
 */
async function recordPayment({ user, plan, billing, amount, method, note, until, admin }) {
  const now = new Date();
  const current = user.membership;
  const extends_ =
    stateOf(current, now) === 'active' && current.renewsAt && String(current.plan) === String(plan._id) && current.billing === billing;
  const from = extends_ ? current.renewsAt : now;
  const freeDays = until ? 0 : user.rewardDays;
  const end = until || new Date(from.getTime() + (PERIOD_DAYS[billing] + freeDays) * DAY);
  if (end <= from) throw badRequest('Please check the highlighted fields.', { until: 'Choose a date after the time already paid for.' });

  const before = plain(current);
  const membership = { plan: plan._id, billing, status: 'active', startedAt: extends_ ? current.startedAt : now, renewsAt: end };
  // Only if nobody changed the account in the meantime, so a double click cannot count twice.
  const saved = await User.updateOne({ _id: user._id, updatedAt: user.updatedAt }, { $set: { membership }, $inc: { rewardDays: -freeDays } });
  if (!saved.modifiedCount) throw badRequest('This account was just changed. Please try again.');

  const payment = await Payment.create({
    user: user._id,
    memberName: user.name,
    plan: plan._id,
    planName: plan.name,
    billing,
    amount,
    currency: plan.currency,
    method,
    note,
    from,
    until: end,
    freeDays,
    before,
    recordedBy: admin?._id,
  });
  if (amount > 0) await rewardReferrer(user);
  const day = await dayWriter();
  const lines = [
    `We received ${money(amount, plan.currency)} for your ${plan.name} membership (${billing}).`,
    ...(freeDays ? [`Your ${freeDays} free days from referrals were added.`] : []),
    `Your membership is valid until ${day(end)}.`,
  ];
  await sendEmail({ to: user.email, subject: 'Your GymVerse payment', kind: 'membership', html: layout('Payment received', lines) });
  await notify(user._id, 'Payment received', `Your ${plan.name} membership is valid until ${day(end)}.`, '/dashboard/membership');
  return payment;
}

/** Undoes the newest membership payment of a member. */
async function voidPayment(id) {
  const payment = await Payment.findById(id).select('+before');
  if (!payment || payment.kind === 'program' || payment.voidedAt) throw badRequest('This payment cannot be voided.');
  const latest = await Payment.findOne({ user: payment.user, kind: { $ne: 'program' }, voidedAt: null }).sort({ createdAt: -1, _id: -1 }).select('_id');
  if (String(latest._id) !== String(payment._id)) throw badRequest('Void the newer payment of this member first.');
  // Claim it first, so two clicks cannot give the free days back twice.
  const claimed = await Payment.updateOne({ _id: payment._id, voidedAt: null }, { voidedAt: new Date() });
  if (!claimed.modifiedCount) throw badRequest('This payment cannot be voided.');
  await User.updateOne({ _id: payment.user }, { $set: { membership: payment.before || { status: 'none' } }, $inc: { rewardDays: payment.freeDays } });
}

/** Stops a membership or a request for one. */
function end(user) {
  const state = stateOf(user.membership);
  if (state === 'pending') user.membership = { status: 'none' };
  else if (state === 'active') {
    user.membership.status = 'cancelled';
    user.membership.next = undefined;
  } else throw badRequest('There is no membership to cancel.');
}

/**
 * Tells members their time is about to end, and that it has ended. Each date is claimed before the
 * email goes out, so running this often never sends the same reminder twice.
 */
async function sendReminders(now = new Date()) {
  const soon = new Date(now.getTime() + REMIND_DAYS * DAY);
  const jobs = [
    { field: 'remindedFor', range: { $gt: now, $lte: soon }, title: 'Your membership ends soon', line: (d) => `Your GymVerse membership ends on ${day(d)}. Pay at the front desk to keep training.` },
    // Only recent ones: an old database should not email people who left months ago.
    { field: 'endedNoticeFor', range: { $lte: now, $gt: new Date(now.getTime() - 14 * DAY) }, title: 'Your membership has ended', line: (d) => `Your GymVerse membership ended on ${day(d)}. Pay at the front desk to renew it.` },
  ];
  let sent = 0;
  const day = await dayWriter();
  for (const job of jobs) {
    const due = await User.find({ 'membership.status': 'active', 'membership.renewsAt': job.range, email: { $nin: env.demoEmails } })
      .select('email membership')
      .lean();
    for (const u of due) {
      const date = u.membership.renewsAt;
      if (u.membership[job.field]?.getTime() === date.getTime()) continue;
      const claimed = await User.updateOne(
        { _id: u._id, 'membership.renewsAt': date, [`membership.${job.field}`]: { $ne: date } },
        { $set: { [`membership.${job.field}`]: date } },
      );
      if (!claimed.modifiedCount) continue;
      await sendEmail({ to: u.email, subject: job.title, kind: 'membership', html: layout(job.title, [job.line(date)]) });
      await notify(u._id, job.title, job.line(date), '/dashboard/membership');
      sent += 1;
    }
  }
  return sent;
}

module.exports = { DAY, stateOf, running, view, recordPayment, voidPayment, end, sendReminders };
