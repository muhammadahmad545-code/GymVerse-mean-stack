const User = require('../src/models/User');
const Payment = require('../src/models/Payment');
const MembershipPlan = require('../src/models/MembershipPlan');
const { Email, Notification } = require('../src/models/misc');
const { sendReminders } = require('../src/services/membership');
const { api, makeUser, makeAdmin } = require('./helpers');

const DAY = 86400000;
const inDays = (n) => new Date(Date.now() + n * DAY);
const daysBetween = (from, to) => Math.round((new Date(to) - new Date(from)) / DAY);

let plan;
let premium;
let admin;
beforeEach(async () => {
  plan = await MembershipPlan.create({ name: 'Standard', monthlyPrice: 5000, yearlyPrice: 50000 });
  premium = await MembershipPlan.create({ name: 'Premium', monthlyPrice: 9000, yearlyPrice: 90000 });
  admin = await makeAdmin();
});

const join = (who, p = plan, billing = 'monthly') => api().post('/api/memberships/join').set(who.auth).send({ plan: p._id, billing });
const pay = (who, body = {}) =>
  api()
    .post(`/api/admin/billing/members/${who.user._id}/payments`)
    .set(admin.auth)
    .send({ plan: plan._id, billing: 'monthly', amount: 5000, method: 'cash', ...body });
const mine = async (who) => (await api().get('/api/memberships/mine').set(who.auth)).body.data;

describe('asking for a plan', () => {
  test('waits for payment, and tells the member and the owner', async () => {
    const member = await makeUser();
    const res = await join(member);
    expect(res.body.data).toMatchObject({ status: 'pending', state: 'pending' });
    expect(res.body.data.renewsAt).toBeUndefined();
    expect(await Email.countDocuments({ to: member.user.email, kind: 'membership' })).toBe(1);
    expect(await Notification.countDocuments({ user: admin.user._id, link: '/admin/members' })).toBe(1);
    expect((await join(member)).status).toBe(400);
    // Changing their mind before paying just replaces the request.
    expect((await join(member, premium)).body.data.plan.name).toBe('Premium');
    const cancel = await api().post('/api/memberships/cancel').set(member.auth);
    expect(cancel.body.data.status).toBe('none');
    expect((await api().post('/api/memberships/cancel').set(member.auth)).status).toBe(400);
  });
});

describe('recording payments', () => {
  test('a payment starts the time, adds free days once, and gives the member a receipt', async () => {
    const member = await makeUser({ rewardDays: 14 });
    await join(member);
    const res = await pay(member, { note: 'Paid at the desk' });
    expect(res.status).toBe(201);
    expect(res.body.data.membership.state).toBe('active');
    expect(daysBetween(Date.now(), res.body.data.membership.renewsAt)).toBe(44);
    const seen = await mine(member);
    expect(seen.payments).toHaveLength(1);
    expect(seen.payments[0]).toMatchObject({ planName: 'Standard', amount: 5000, method: 'cash' });
    expect(seen.payments[0].before).toBeUndefined();
    expect(seen.rewardDays).toBe(0);
    expect(await Notification.countDocuments({ user: member.user._id, title: 'Payment received' })).toBe(1);

    // Paying again for the same plan adds time on the end.
    const again = await pay(member);
    expect(daysBetween(Date.now(), again.body.data.membership.renewsAt)).toBe(74);
  });

  test('a switch waits beside the running plan, then starts when it is paid', async () => {
    const member = await makeUser();
    await pay(member);
    const asked = await join(member, premium, 'yearly');
    expect(asked.body.data).toMatchObject({ state: 'active', plan: { name: 'Standard' }, next: { billing: 'yearly', plan: { name: 'Premium' } } });
    expect((await join(member)).status).toBe(400);
    const paid = await pay(member, { plan: premium._id, billing: 'yearly', amount: 90000 });
    expect(paid.body.data.membership.plan.name).toBe('Premium');
    expect(paid.body.data.membership.next).toBeUndefined();
    expect(daysBetween(Date.now(), paid.body.data.membership.renewsAt)).toBe(365);
  });

  test('an end date can be set by hand, within reason', async () => {
    const member = await makeUser({ rewardDays: 14 });
    const until = inDays(100).toISOString().slice(0, 10);
    const res = await pay(member, { until });
    expect(res.body.data.membership.renewsAt.slice(0, 10)).toBe(until);
    // The free days are still there for later.
    expect(res.body.data.membership.rewardDays).toBe(14);
    expect((await pay(member, { until: inDays(-3).toISOString().slice(0, 10) })).status).toBe(400);
    expect((await pay(member, { until: inDays(2000).toISOString().slice(0, 10) })).status).toBe(400);
  });

  test('voiding the newest payment puts the membership back, and only the newest can be voided', async () => {
    const member = await makeUser({ rewardDays: 14 });
    await join(member);
    await pay(member);
    await pay(member);
    const list = (await api().get('/api/admin/billing/payments').set(admin.auth)).body.data;
    expect(list.map((p) => p.voidable)).toEqual([true, false]);
    const voidIt = (p) => api().post(`/api/admin/billing/payments/${p._id}/void`).set(admin.auth);
    expect((await voidIt(list[1])).status).toBe(400);
    expect((await voidIt(list[0])).status).toBe(200);
    expect(daysBetween(Date.now(), (await mine(member)).renewsAt)).toBe(44);
    expect((await voidIt(list[0])).status).toBe(400);
    expect((await voidIt(list[1])).status).toBe(200);
    const back = await mine(member);
    expect(back).toMatchObject({ state: 'pending', rewardDays: 14, payments: [] });
    // The records stay for the books, marked as void, and no longer count as income.
    expect(await Payment.countDocuments({ voidedAt: { $ne: null } })).toBe(2);
    expect(await Payment.receivedThisMonth()).toBe(0);
  });

  test('checks what is typed, and only admins can use the front desk', async () => {
    const member = await makeUser();
    for (const bad of [{ amount: -1 }, { amount: 'lots' }, { method: 'crypto' }, { billing: 'weekly' }, { plan: 'x' }, { until: 'soon' }]) {
      expect((await pay(member, bad)).status).toBe(400);
    }
    expect(await Payment.countDocuments()).toBe(0);
    for (const path of ['members', 'payments']) {
      expect((await api().get(`/api/admin/billing/${path}`).set(member.auth)).status).toBe(403);
      expect((await api().get(`/api/admin/billing/${path}`)).status).toBe(401);
    }
    expect((await api().post('/api/admin/billing/members').set(member.auth).send({ name: 'No One', email: 'no@test.dev' })).status).toBe(403);
  });
});

describe('members and expiry', () => {
  test('an ended membership stops counting and shows as ended', async () => {
    const gone = await makeUser({ membership: { plan: plan._id, billing: 'monthly', status: 'active', renewsAt: inDays(-1) } });
    const soon = await makeUser({ membership: { plan: plan._id, billing: 'monthly', status: 'active', renewsAt: inDays(2) } });
    await makeUser({ membership: { plan: plan._id, billing: 'monthly', status: 'pending' } });
    expect((await mine(gone)).state).toBe('expired');
    const overview = (await api().get('/api/admin/overview').set(admin.auth)).body.data;
    expect(overview.counts).toMatchObject({ activeMemberships: 1, waitingPayments: 1 });
    expect(overview.monthlyIncome).toBe(5000);

    const get = async (filter) => (await api().get('/api/admin/billing/members').query({ filter }).set(admin.auth)).body.data;
    const summary = (await api().get('/api/admin/billing/summary').set(admin.auth)).body.data;
    expect((await get('ended')).map((u) => u._id)).toEqual([String(gone.user._id)]);
    expect((await get('ending')).map((u) => u._id)).toEqual([String(soon.user._id)]);
    expect(await get('waiting')).toHaveLength(1);
    expect(summary).toMatchObject({ waiting: 1, active: 1, ending: 1, ended: 1, received: 0 });

    // An ended member asks again, and renewing after paying starts from today, not from the old date.
    expect((await join(gone)).body.data.state).toBe('pending');
    const paid = await pay(gone);
    expect(daysBetween(Date.now(), paid.body.data.membership.renewsAt)).toBe(30);
  });

  test('reminders go out once before the end and once after it', async () => {
    const member = await makeUser({ membership: { plan: plan._id, billing: 'monthly', status: 'active', renewsAt: inDays(2) } });
    await makeUser({ membership: { plan: plan._id, billing: 'monthly', status: 'active', renewsAt: inDays(20) } });
    await makeUser({ membership: { plan: plan._id, billing: 'monthly', status: 'active', renewsAt: inDays(-90) } });
    expect(await sendReminders()).toBe(1);
    expect(await sendReminders()).toBe(0);
    expect(await sendReminders(inDays(3))).toBe(1);
    expect(await sendReminders(inDays(3))).toBe(0);
    expect(await Email.countDocuments({ to: member.user.email })).toBe(2);
  });

  test('the owner adds a walk-in member, who sets their own password', async () => {
    const res = await api().post('/api/admin/billing/members').set(admin.auth).send({ name: 'Walk In', email: 'walk@test.dev', phone: '0300 1234567' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Walk In', role: 'member', membership: { state: 'none' } });
    expect((await api().post('/api/admin/billing/members').set(admin.auth).send({ name: 'Walk In', email: 'walk@test.dev' })).status).toBe(400);
    const email = await Email.findOne({ to: 'walk@test.dev' });
    const token = email.html.match(/reset-password\/([a-f0-9]{64})/)[1];
    const set = await api().post(`/api/auth/reset-password/${token}`).send({ password: 'Lifting123' });
    expect(set.status).toBe(200);
    const stored = await User.findOne({ email: 'walk@test.dev' });
    expect(stored.phone).toBe('0300 1234567');
  });

  test('the owner can stop a membership, and payments survive a deleted account', async () => {
    const member = await makeUser();
    await pay(member);
    const stop = await api().post(`/api/admin/billing/members/${member.user._id}/end`).set(admin.auth);
    expect(stop.body.data.membership.state).toBe('cancelled');
    await api().delete(`/api/admin/users/${member.user._id}`).set(admin.auth);
    expect(await Payment.countDocuments({ memberName: member.user.name })).toBe(1);
  });
});
