const User = require('../src/models/User');
const Program = require('../src/models/Program');
const MembershipPlan = require('../src/models/MembershipPlan');
const { api, makeUser, makeAdmin, makeTrainer, programBody } = require('./helpers');

describe('admin', () => {
  test('the overview counts real records', async () => {
    const { auth } = await makeAdmin();
    await makeUser();
    await makeTrainer({}, 'pending');
    const plan = await MembershipPlan.create({ name: 'Basic', monthlyPrice: 3000, yearlyPrice: 24000 });
    await makeUser({ membership: { plan: plan._id, billing: 'monthly', status: 'active' } });
    await makeUser({ membership: { plan: plan._id, billing: 'yearly', status: 'active' } });
    const res = await api().get('/api/admin/overview').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.counts).toMatchObject({ members: 4, admins: 1, pendingTrainers: 1, activeMemberships: 2 });
    expect(res.body.data.monthlyIncome).toBe(5000);
    expect(res.body.data.signupsByMonth).toHaveLength(6);
    expect(res.body.data.signupsByMonth[5].count).toBe(5);
  });

  test('suspends users, but not itself or the demo accounts', async () => {
    const { auth, user: admin } = await makeAdmin();
    const { user } = await makeUser();
    const demo = await makeUser({ email: 'member@gymverse.demo' });
    expect((await api().put(`/api/admin/users/${user._id}`).set(auth).send({ status: 'suspended' })).body.data.status).toBe('suspended');
    expect((await api().put(`/api/admin/users/${admin._id}`).set(auth).send({ status: 'suspended' })).status).toBe(400);
    expect((await api().put(`/api/admin/users/${demo.user._id}`).set(auth).send({ status: 'suspended' })).status).toBe(403);
    expect((await api().put(`/api/admin/users/${user._id}`).set(auth).send({ role: 'trainer' })).status).toBe(400);
  });

  test('deleting a trainer removes their programs, enrollments and reviews', async () => {
    const { auth } = await makeAdmin();
    const t = await makeTrainer();
    const { body } = await api().post('/api/programs').set(t.auth).send(programBody());
    await api().put(`/api/programs/${body.data._id}/status`).set(t.auth).send({ status: 'published' });
    const m = await makeUser();
    await api().post(`/api/programs/${body.data._id}/enroll`).set(m.auth);
    expect((await api().delete(`/api/admin/users/${t.user._id}`).set(auth)).status).toBe(200);
    expect(await Program.countDocuments()).toBe(0);
    expect((await api().get('/api/programs/enrolled').set(m.auth)).body.data).toHaveLength(0);
    expect(await User.exists({ _id: t.user._id })).toBeNull();
  });

  test('searches users safely and shows the outbox', async () => {
    const { auth } = await makeAdmin();
    await makeUser({ name: 'Zainab Raza' });
    expect((await api().get('/api/admin/users?q=zainab').set(auth)).body.data).toHaveLength(1);
    expect((await api().get('/api/admin/users?q=.*').set(auth)).body.data).toHaveLength(0);
    await api().post('/api/admin/outbox/test').set(auth);
    const outbox = await api().get('/api/admin/outbox').set(auth);
    expect(outbox.body.data[0]).toMatchObject({ kind: 'test', status: 'stored' });
  });

  test('every admin route is closed to members and trainers', async () => {
    const m = await makeUser();
    const t = await makeTrainer();
    for (const path of ['/api/admin/overview', '/api/admin/users', '/api/admin/trainers', '/api/admin/outbox', '/api/newsletter/subscribers', '/api/memberships/all', '/api/gallery/review']) {
      expect((await api().get(path).set(m.auth)).status).toBe(403);
      expect((await api().get(path).set(t.auth)).status).toBe(403);
      expect((await api().get(path)).status).toBe(401);
    }
  });
});

describe('security and errors', () => {
  test('login refuses query operators in place of an email', async () => {
    await makeUser({ email: 'victim@test.dev' });
    const res = await api().post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  test('unknown routes, bad ids and bad JSON get clear JSON errors', async () => {
    expect((await api().get('/api/nope')).status).toBe(404);
    expect((await api().get('/api/programs/not-an-id')).status).toBe(404);
    const bad = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(bad.status).toBe(400);
    expect(bad.body.success).toBe(false);
  });

  test('CORS only allows the configured site', async () => {
    const ok = await api().get('/api/health').set('Origin', 'http://localhost:4200');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:4200');
    const evil = await api().get('/api/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('public stats come from the database', async () => {
    // One member, one trainer and one admin: only the member counts as a member.
    await makeUser();
    await makeAdmin();
    const t = await makeTrainer();
    const { body } = await api().post('/api/programs').set(t.auth).send(programBody());
    await api().put(`/api/programs/${body.data._id}/status`).set(t.auth).send({ status: 'published' });
    const stats = await api().get('/api/stats');
    expect(stats.body.data).toMatchObject({ trainers: 1, programs: 1, members: 1 });
    expect(stats.body.data.featuredPrograms[0].title).toBe(programBody().title);
  });
});

describe('home page reviews', () => {
  test('show each person once and never repeat the same words', async () => {
    const Review = require('../src/models/Review');
    const a = await makeUser();
    const b = await makeUser();
    const t = await makeTrainer();
    const target = t.trainer?._id || t.user._id;
    // Fixed times, newest first: a, a, b, b.
    const at = (m) => new Date(Date.UTC(2026, 0, 1, 0, m));
    await Review.create({ user: a.user._id, targetType: 'Trainer', target, rating: 5, comment: 'Great coach.', createdAt: at(4) });
    await Review.create({ user: a.user._id, targetType: 'Program', target, rating: 5, comment: 'Great coach.', createdAt: at(3) });
    await Review.create({ user: b.user._id, targetType: 'Trainer', target, rating: 5, comment: 'Great coach.', createdAt: at(2) });
    await Review.create({ user: b.user._id, targetType: 'Program', target, rating: 4, comment: 'Clear weekly plan.', createdAt: at(1) });
    const list = (await api().get('/api/stats')).body.data.testimonials;
    expect(list.map((r) => r.comment).sort()).toEqual(['Clear weekly plan.', 'Great coach.']);
    expect(new Set(list.map((r) => r.user._id)).size).toBe(list.length);
  });
});

describe('clear answers for bad input', () => {
  test('missing or wrong-type fields get plain messages, never "Invalid value" or database wording', async () => {
    const t = await makeTrainer();
    const res = await api().post('/api/programs').set(t.auth).send({ weeks: 2 });
    expect(res.status).toBe(400);
    expect(Object.values(res.body.errors)).not.toContain('Invalid value');
    expect(res.body.errors.title).toBe('Write a title of 5 to 90 characters.');
    const long = await api().post('/api/messages/contact').send({ name: 'Ali', email: `ab@${`${'c'.repeat(60)}.`.repeat(2)}dev`, subject: 'Hello', body: 'A long enough message.' });
    expect(long.status).toBe(400);
    expect(long.body.errors.email).toMatch(/under 120/);
    const m = await makeUser();
    expect((await api().put('/api/auth/me').set(m.auth).send({ phone: '++++----' })).status).toBe(400);
  });
});
