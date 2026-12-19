const User = require('../src/models/User');
const { Email, Referral } = require('../src/models/misc');
const { api, makeUser } = require('./helpers');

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

  test('a referral code gives both people free days and notifies the referrer', async () => {
    const { user: friend } = await makeUser();
    const res = await api().post('/api/auth/register').send({ name: 'New Friend', email: 'friend@test.dev', password: 'Password1', referralCode: friend.referralCode.toLowerCase() });
    expect(res.status).toBe(201);
    expect(res.body.data.user.rewardDays).toBe(14);
    expect((await User.findById(friend._id)).rewardDays).toBe(14);
    expect(await Referral.countDocuments({ referrer: friend._id })).toBe(1);

    const bad = await api().post('/api/auth/register').send({ name: 'Other', email: 'other@test.dev', password: 'Password1', referralCode: 'NOPE1234' });
    expect(bad.status).toBe(400);
    expect(bad.body.errors.referralCode).toBeTruthy();
  });

  test('logs in, and locks the account after five wrong passwords', async () => {
    await makeUser({ email: 'lock@test.dev' });
    const ok = await api().post('/api/auth/login').send({ email: 'LOCK@test.dev', password: 'Password1' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();

    for (let i = 0; i < 5; i += 1) {
      const wrong = await api().post('/api/auth/login').send({ email: 'lock@test.dev', password: 'Wrong1234' });
      expect(wrong.status).toBe(401);
    }
    const locked = await api().post('/api/auth/login').send({ email: 'lock@test.dev', password: 'Password1' });
    expect(locked.status).toBe(403);
    expect(locked.body.message).toMatch(/locked/);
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
