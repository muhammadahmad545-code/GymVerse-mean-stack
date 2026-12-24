const User = require('../src/models/User');
const { Email, Referral } = require('../src/models/misc');
const MembershipPlan = require('../src/models/MembershipPlan');
const { api, makeUser, makeTrainer, makeAdmin } = require('./helpers');

describe('accounts', () => {
  test('signs up a member, stores a hashed password and sends a confirmation email', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Sara Khan', email: 'Sara@Example.com', password: 'StrongPass1', goal: 'build-muscle' });
    expect(res.status).toBe(201);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user).toMatchObject({ name: 'Sara Khan', email: 'sara@example.com', role: 'member', goal: 'build-muscle' });
    expect(res.body.data.user.password).toBeUndefined();

    const stored = await User.findOne({ email: 'sara@example.com' }).select('+password');
    expect(stored.password).not.toBe('StrongPass1');
    expect(await stored.checkPassword('StrongPass1')).toBe(true);
    expect(await Email.countDocuments({ to: 'sara@example.com', kind: 'verify' })).toBe(1);
  });

  test('ignores a role sent at sign-up: everyone starts as a member', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Sneaky', email: 'sneaky@test.dev', password: 'Password1', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('member');
  });

  test('rejects weak passwords, bad emails and duplicates field by field', async () => {
    const weak = await api().post('/api/auth/register').send({ name: 'A', email: 'nope', password: 'short' });
    expect(weak.status).toBe(400);
    expect(Object.keys(weak.body.errors).sort()).toEqual(['email', 'name', 'password']);

    await makeUser({ email: 'taken@test.dev' });
    const dup = await api().post('/api/auth/register').send({ name: 'Taken', email: 'taken@test.dev', password: 'Password1' });
    expect(dup.status).toBe(400);
    expect(dup.body.errors.email).toMatch(/already exists/);
  });

  test('a referral gives the friend days on confirming, and the inviter days once the friend pays', async () => {
    const { user: friend } = await makeUser();
    const res = await api().post('/api/auth/register').send({ name: 'New Friend', email: 'friend@test.dev', password: 'Password1', referralCode: friend.referralCode.toLowerCase() });
    expect(res.status).toBe(201);
    // Nothing is earned by a sign-up alone, so throwaway accounts are worthless.
    expect(res.body.data.user.rewardDays).toBe(0);
    expect((await User.findById(friend._id)).rewardDays).toBe(0);
    expect(await Referral.countDocuments({ referrer: friend._id })).toBe(1);

    const email = await Email.findOne({ to: 'friend@test.dev', kind: 'verify' });
    const token = email.html.match(/verify-email\/([a-f0-9]{64})/)[1];
    expect((await api().post(`/api/auth/verify-email/${token}`)).status).toBe(200);
    const joined = await User.findOne({ email: 'friend@test.dev' });
    expect(joined.rewardDays).toBe(14);
    // A confirmed but unpaid account earns the inviter nothing, so made-up addresses are worthless.
    expect((await User.findById(friend._id)).rewardDays).toBe(0);
    // Confirming twice does not pay twice.
    expect((await api().post(`/api/auth/verify-email/${token}`)).status).toBe(400);
    expect((await User.findById(joined._id)).rewardDays).toBe(14);

    const { auth } = await makeAdmin();
    const plan = await MembershipPlan.create({ name: 'Standard', monthlyPrice: 5000, yearlyPrice: 50000 });
    const pay = () => api().post(`/api/admin/billing/members/${joined._id}/payments`).set(auth).send({ plan: plan._id, billing: 'monthly', amount: 5000, method: 'cash' });
    expect((await pay()).status).toBe(201);
    expect((await User.findById(friend._id)).rewardDays).toBe(14);
    expect((await pay()).status).toBe(201);
    expect((await User.findById(friend._id)).rewardDays).toBe(14);

    const bad = await api().post('/api/auth/register').send({ name: 'Other', email: 'other@test.dev', password: 'Password1', referralCode: 'NOPE1234' });
    expect(bad.status).toBe(400);
    expect(bad.body.errors.referralCode).toBeTruthy();
  });

  test('logs in with any letter case, and slows down guessing after five wrong passwords', async () => {
    await makeUser({ email: 'lock@test.dev' });
    const ok = await api().post('/api/auth/login').send({ email: 'LOCK@test.dev', password: 'Password1' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();

    for (let i = 0; i < 4; i += 1) {
      expect((await api().post('/api/auth/login').send({ email: 'lock@test.dev', password: 'Wrong1234' })).status).toBe(401);
    }
    const fifth = await api().post('/api/auth/login').send({ email: 'lock@test.dev', password: 'Wrong1234' });
    expect(fifth.status).toBe(403);
    expect(fifth.body.message).toMatch(/Too many wrong passwords/);
    // Unknown emails get the same answer as a wrong password.
    expect((await api().post('/api/auth/login').send({ email: 'nobody@test.dev', password: 'Wrong1234' })).body.message).toBe('Wrong email or password.');
  });

  test('protected routes need a valid token', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
    const { auth } = await makeUser({ name: 'Me Myself' });
    const me = await api().get('/api/auth/me').set(auth);
    expect(me.status).toBe(200);
    expect(me.body.data.name).toBe('Me Myself');
  });

  test('suspended users are turned away', async () => {
    const { auth } = await makeUser({ status: 'suspended', email: 'gone@test.dev' });
    expect((await api().get('/api/auth/me').set(auth)).status).toBe(403);
    expect((await api().post('/api/auth/login').send({ email: 'gone@test.dev', password: 'Password1' })).status).toBe(403);
  });

  test('updates the profile but never the role or email', async () => {
    const { auth } = await makeUser();
    const res = await api().put('/api/auth/me').set(auth).send({ name: 'New Name', phone: '+92 300 1234567', role: 'admin', email: 'x@y.z' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'New Name', phone: '+92 300 1234567', role: 'member' });
    expect(res.body.data.email).not.toBe('x@y.z');
  });

  test('changes the password after checking the current one', async () => {
    const { auth, user } = await makeUser();
    const wrong = await api().put('/api/auth/password').set(auth).send({ currentPassword: 'Nope12345', newPassword: 'NewPass123' });
    expect(wrong.status).toBe(400);
    const ok = await api().put('/api/auth/password').set(auth).send({ currentPassword: 'Password1', newPassword: 'NewPass123' });
    expect(ok.status).toBe(200);
    const login = await api().post('/api/auth/login').send({ email: user.email, password: 'NewPass123' });
    expect(login.status).toBe(200);
  });

  test('password reset works once, through the emailed link, and does not reveal accounts', async () => {
    const { user } = await makeUser({ email: 'reset@test.dev' });
    const unknown = await api().post('/api/auth/forgot-password').send({ email: 'nobody@test.dev' });
    const known = await api().post('/api/auth/forgot-password').send({ email: 'reset@test.dev' });
    expect(unknown.status).toBe(200);
    expect(known.body.message).toBe(unknown.body.message);

    const email = await Email.findOne({ to: 'reset@test.dev', kind: 'reset' });
    const token = email.html.match(/reset-password\/([a-f0-9]{64})/)[1];
    const res = await api().post(`/api/auth/reset-password/${token}`).send({ password: 'Brand1New' });
    expect(res.status).toBe(200);
    expect((await api().post('/api/auth/login').send({ email: user.email, password: 'Brand1New' })).status).toBe(200);
    expect((await api().post(`/api/auth/reset-password/${token}`).send({ password: 'Again1234' })).status).toBe(400);
  });

  test('confirms the email address from the emailed link', async () => {
    await api().post('/api/auth/register').send({ name: 'Verify Me', email: 'verify@test.dev', password: 'Password1' });
    const email = await Email.findOne({ to: 'verify@test.dev', kind: 'verify' });
    const token = email.html.match(/verify-email\/([a-f0-9]{64})/)[1];
    expect((await api().post(`/api/auth/verify-email/${token}`)).status).toBe(200);
    expect((await User.findOne({ email: 'verify@test.dev' })).emailVerified).toBe(true);
  });

  test('demo login opens the shared demo account, which cannot change its password', async () => {
    await makeUser({ email: 'member@gymverse.demo', name: 'Demo Member' });
    const res = await api().post('/api/auth/demo').send({ role: 'member' });
    expect(res.status).toBe(200);
    const auth = { Authorization: `Bearer ${res.body.data.token}` };
    const change = await api().put('/api/auth/password').set(auth).send({ currentPassword: 'Password1', newPassword: 'Hacked123' });
    expect(change.status).toBe(403);
    expect((await api().post('/api/auth/demo').send({ role: 'superuser' })).status).toBe(400);
  });
});

describe('account safety', () => {
  test('a stranger cannot lock someone out: the right password still works after wrong guesses', async () => {
    await makeUser({ email: 'owner@test.dev', password: 'Owner1234' });
    for (let i = 0; i < 6; i++) await api().post('/api/auth/login').send({ email: 'owner@test.dev', password: 'wrong-guess1' });
    const wrong = await api().post('/api/auth/login').send({ email: 'owner@test.dev', password: 'wrong-guess1' });
    expect(wrong.status).toBe(403);
    const right = await api().post('/api/auth/login').send({ email: 'owner@test.dev', password: 'Owner1234' });
    expect(right.status).toBe(200);
  });

  test('changing the password signs out older sessions', async () => {
    const { auth } = await makeUser({ email: 'mover@test.dev', password: 'Mover1234' });
    await new Promise((r) => setTimeout(r, 1100));
    const res = await api().put('/api/auth/password').set(auth).send({ currentPassword: 'Mover1234', newPassword: 'Mover5678' });
    expect(res.status).toBe(200);
    expect((await api().get('/api/auth/me').set(auth)).status).toBe(401);
    expect((await api().get('/api/auth/me').set({ Authorization: `Bearer ${res.body.data.token}` })).status).toBe(200);
  });

  test('stored reset emails hide the link on a live site', async () => {
    const env = require('../src/config/env');
    const { sendEmail } = require('../src/services/email');
    env.isProd = true;
    try {
      await sendEmail({ to: 'x@test.dev', subject: 'Reset', kind: 'reset', html: `<a href="http://site/auth/reset-password/${'a'.repeat(64)}">Reset</a>` });
    } finally {
      env.isProd = false;
    }
    const stored = await Email.findOne({ to: 'x@test.dev' });
    expect(stored.html).not.toContain('a'.repeat(64));
    expect(stored.html).toContain('/auth/reset-password/[hidden]');
  });

  test('the shared demo admin can look but not change anything', async () => {
    const env = require('../src/config/env');
    const { auth } = await makeUser({ email: 'admin@gymverse.demo', role: 'admin' });
    env.demoWrites = false;
    try {
      expect((await api().get('/api/admin/users').set(auth)).status).toBe(200);
      const put = await api().put('/api/settings').set(auth).send({ tagline: 'Hacked' });
      expect(put.status).toBe(403);
      expect((await api().get('/api/admin/outbox').set(auth)).status).toBe(403);
      await makeUser({ email: 'private.person@example.com' });
      const users = await api().get('/api/admin/users').set(auth);
      expect(JSON.stringify(users.body.data)).not.toContain('private.person@example.com');
      expect(JSON.stringify(users.body.data)).toContain('pr***@ex***.com');
      // Searching by email cannot be used to find out who has an account.
      expect((await api().get('/api/admin/users?q=private.person%40example.com').set(auth)).body.data).toHaveLength(0);
    } finally {
      env.demoWrites = true;
    }
  });
});

test('shared demo members cannot put words on the public site', async () => {
  const env = require('../src/config/env');
  const t = await makeTrainer();
  const { auth } = await makeUser({ email: 'member@gymverse.demo', emailVerified: true });
  env.demoWrites = false;
  try {
    const sent = await api().post(`/api/trainers/${t.trainer._id}/messages`).set(auth).send({ subject: 'Hello there', body: 'Spam from a shared account' });
    expect(sent.status).toBe(403);
    expect((await api().post(`/api/trainers/${t.trainer._id}/reviews`).set(auth).send({ rating: 1 })).status).toBe(403);
    expect((await api().get('/api/auth/me').set(auth)).status).toBe(200);
  } finally {
    env.demoWrites = true;
  }
});

test('profile pictures must be real images the person uploaded', async () => {
  const { Image } = require('../src/models/misc');
  const a = await makeUser();
  const b = await makeUser();
  const theirs = await Image.create({ owner: b.user._id, contentType: 'image/png', size: 1, data: Buffer.from([1]) });
  const mine = await Image.create({ owner: a.user._id, contentType: 'image/png', size: 1, data: Buffer.from([1]) });
  expect((await api().put('/api/auth/me').set(a.auth).send({ avatar: 'a'.repeat(24) })).status).toBe(400);
  expect((await api().put('/api/auth/me').set(a.auth).send({ avatar: String(theirs._id) })).status).toBe(400);
  expect((await api().put('/api/auth/me').set(a.auth).send({ avatar: String(mine._id) })).status).toBe(200);
});
