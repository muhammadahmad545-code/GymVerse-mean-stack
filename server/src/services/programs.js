/**
 * Getting into a program. A free one opens straight away. One with a price stays locked until the
 * member pays at the front desk and an admin records it.
 */
const User = require('../models/User');
const Program = require('../models/Program');
const Enrollment = require('../models/Enrollment');
const ProgramRequest = require('../models/ProgramRequest');
const Payment = require('../models/Payment');
const MembershipPlan = require('../models/MembershipPlan');
const { sendEmail, layout } = require('./email');
const { notify, notifyAdmins } = require('./notify');
const { rewardReferrer } = require('./referrals');
const { isDemo } = require('../middlewares/auth');
const { notFound, badRequest } = require('../utils/http');

/** The currency the gym charges in: the one its membership plans use. */
const gymCurrency = async () => (await MembershipPlan.findOne().select('currency').lean())?.currency || 'PKR';

const money = (amount, currency) => `${currency} ${amount.toLocaleString('en-US')}`;

const paidFor = async (userId, programId) => Boolean(await Payment.exists({ user: userId, program: programId, kind: 'program', voidedAt: null }));

/** Requests that can be paid now. A program that is no longer published, or no longer has a price, is left out. */
async function openRequests() {
  return { program: { $in: await Program.find({ status: 'published', price: { $gt: 0 } }).distinct('_id') } };
}

/** Starts a program for a member. `program.trainer.user` must be loaded. */
async function enroll(user, program, saved = {}) {
  const existing = await Enrollment.findOne({ user: user._id, program: program._id });
  if (existing) return { enrollment: existing, created: false };
  const enrollment = await Enrollment.create({
    user: user._id,
    program: program._id,
    completedSessions: saved.completedSessions || [],
    completedAt: saved.completedAt,
    status: saved.completedAt ? 'completed' : 'active',
  });
  await Program.updateOne({ _id: program._id }, { $inc: { enrolledCount: 1 } });
  await notify(program.trainer.user, 'New student', `${user.name} started "${program.title}".`, '/studio');
  return { enrollment, created: true };
}

/** Writes down that a member wants a program, and tells them what to pay. Asking twice changes nothing. */
async function requestProgram(user, program) {
  const { upsertedCount } = await ProgramRequest.updateOne(
    { user: user._id, program: program._id },
    { $setOnInsert: { user: user._id, program: program._id } },
    { upsert: true },
  );
  if (!upsertedCount) return;
  const price = money(program.price, await gymCurrency());
  const pay = `Please pay ${price} at the front desk.`;
  const lines = [`You asked for the "${program.title}" program.`, pay, 'It opens when we record your payment.'];
  await sendEmail({ to: user.email, subject: 'Your GymVerse program request', kind: 'membership', html: layout('One step left', lines) });
  await notify(user._id, 'Pay to open your program', `${program.title}: ${pay}`, `/programs/${program._id}`);
  if (!isDemo(user)) await notifyAdmins('Program payment to collect', `${user.name}: ${program.title}`, '/admin/members');
}

/** Records money taken for a program and opens it for the member. */
async function recordProgramPayment({ requestId, amount, method, note, admin }) {
  // Taking the request first means a double click cannot record the money twice.
  const request = await ProgramRequest.findOneAndDelete({ _id: requestId });
  if (!request) throw notFound('Request');
  const [user, program] = await Promise.all([User.findById(request.user), Program.findById(request.program).populate('trainer', 'user')]);
  if (!user || !program) throw notFound('Request');
  const currency = await gymCurrency();
  const payment = await Payment.create({
    kind: 'program',
    user: user._id,
    memberName: user.name,
    program: program._id,
    planName: program.title,
    amount,
    currency,
    method,
    note,
    recordedBy: admin?._id,
  });
  await enroll(user, program, request);
  if (amount > 0) await rewardReferrer(user);
  const lines = [`We received ${money(amount, currency)} for the "${program.title}" program.`, 'It is open for you now. Tick off each session as you finish it.'];
  await sendEmail({ to: user.email, subject: 'Your GymVerse payment', kind: 'membership', html: layout('Payment received', lines) });
  await notify(user._id, 'Payment received', `"${program.title}" is open for you.`, `/programs/${program._id}`);
  return payment;
}

/** Undoes a program payment: the program locks again and goes back to waiting. */
async function voidProgramPayment(id) {
  const payment = await Payment.findOneAndUpdate({ _id: id, kind: 'program', voidedAt: null }, { voidedAt: new Date() });
  if (!payment) throw badRequest('This payment cannot be voided.');
  const key = { user: payment.user, program: payment.program };
  const removed = await Enrollment.findOneAndDelete(key);
  if (!removed) return;
  await Program.updateOne({ _id: payment.program, enrolledCount: { $gt: 0 } }, { $inc: { enrolledCount: -1 } });
  await ProgramRequest.updateOne(key, { $set: { completedSessions: removed.completedSessions, completedAt: removed.completedAt } }, { upsert: true });
}

module.exports = { gymCurrency, paidFor, openRequests, enroll, requestProgram, recordProgramPayment, voidProgramPayment };
