/** Regression tests for the security and robustness problems found in the code audit. */
const bcrypt = require('bcryptjs');
const env = require('../src/config/env');
const User = require('../src/models/User');
const Trainer = require('../src/models/Trainer');
const Message = require('../src/models/Message');
const { seed, DEMO_PASSWORD } = require('../scripts/seed');
const { makeAdmin: promote } = require('../scripts/make-admin');
const { api, makeUser, makeAdmin, makeTrainer, programBody } = require('./helpers');

/** Runs a check the way the live site behaves, where the shared demo accounts may not change things. */
async function live(check) {
  env.demoWrites = false;
  try {
    await check();
  } finally {
    env.demoWrites = true;
  }
}

const PNG = Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001080600000001', 'hex');

describe('seed data', () => {
  test('only the three demo accounts get the public password', async () => {
    await seed({ log: () => {} });
    const users = await User.find().select('+password');
    expect(users.length).toBeGreaterThan(3);
    const open = [];
    for (const u of users) if (await bcrypt.compare(DEMO_PASSWORD, u.password)) open.push(u.email);
    expect(open.sort()).toEqual([...env.demoEmails].sort());
  }, 60000);
});

describe('email fields', () => {
  test('refuse a list of addresses, which would email all of them', async () => {
    const many = ['one@test.dev', 'two@test.dev'];
    expect((await api().post('/api/newsletter/subscribe').send({ email: many })).status).toBe(400);
    expect((await api().post('/api/auth/forgot-password').send({ email: many })).status).toBe(400);
    expect((await api().post('/api/auth/login').send({ email: many, password: 'Password1' })).status).toBe(400);
    expect((await api().post('/api/auth/register').send({ name: 'Two People', email: many, password: 'Password1' })).status).toBe(400);
    expect((await api().post('/api/messages/contact').send({ name: 'Sam', email: many, subject: 'Hours', body: 'When do you open on Sunday?' })).status).toBe(400);
  });
});

describe('shared demo accounts on the live site', () => {
  test('a demo trainer cannot reach the public site or real people, however the address is typed', async () => {
    const t = await makeTrainer();
    await User.updateOne({ _id: t.user._id }, { email: 'trainer@gymverse.demo' });
    const made = await api().post('/api/programs').set(t.auth).send(programBody());
    const id = made.body.data._id;
    await api().put(`/api/programs/${id}/status`).set(t.auth).send({ status: 'published' }).expect(200);
    const message = await Message.create({ to: 'trainer', trainer: t.trainer._id, name: 'Real Person', email: 'real@test.dev', subject: 'Form check', body: 'Could you check my deadlift form?' });

    await live(async () => {
      for (const path of [`/api/programs/${id}/status/`, `/api/programs/${id}/Status`]) {
        expect((await api().put(path).set(t.auth).send({ status: 'published' })).status).toBe(403);
      }
      expect((await api().put(`/api/programs/${id}`).set(t.auth).send({ title: 'Buy cheap watches here' })).status).toBe(403);
      expect((await api().delete(`/api/programs/${id}`).set(t.auth)).status).toBe(403);
      expect((await api().post('/api/trainers/me/videos').set(t.auth).send({ title: 'Spam video', url: 'dQw4w9WgXcQ' })).status).toBe(403);
      expect((await api().post(`/api/messages/${message._id}/reply`).set(t.auth).send({ body: 'Send me money.' })).status).toBe(403);
      expect((await api().post('/api/images').set(t.auth).attach('image', PNG, 'dot.png')).status).toBe(403);
    });
  });

  test('a demo trainer can still try the studio with their own drafts', async () => {
    const t = await makeTrainer();
    await User.updateOne({ _id: t.user._id }, { email: 'trainer@gymverse.demo' });
    await live(async () => {
      const made = await api().post('/api/programs').set(t.auth).send(programBody());
      expect(made.status).toBe(201);
      expect((await api().put(`/api/programs/${made.body.data._id}`).set(t.auth).send({ title: 'A second draft title' })).status).toBe(200);
      expect((await api().delete(`/api/programs/${made.body.data._id}`).set(t.auth)).status).toBe(200);
    });
  });

  test('a demo member can still use the site but cannot write to real people', async () => {
    const t = await makeTrainer();
    const made = await api().post('/api/programs').set(t.auth).send(programBody());
    const id = made.body.data._id;
    await api().put(`/api/programs/${id}/status`).set(t.auth).send({ status: 'published' }).expect(200);
    const m = await makeUser({ email: 'member@gymverse.demo', emailVerified: true });

    await live(async () => {
      expect((await api().post(`/api/programs/${id}/enroll`).set(m.auth)).status).toBeLessThan(300);
      expect((await api().post(`/api/auth/favorites/programs/${id}`).set(m.auth)).status).toBe(200);
      expect((await api().put('/api/notifications/read-all').set(m.auth)).status).toBe(200);
      expect((await api().post(`/api/trainers/${t.trainer._id}/messages/`).set(m.auth).send({ subject: 'Hello', body: 'A message from a stranger.' })).status).toBe(403);
      expect((await api().post('/api/trainers/apply').set(m.auth).send({})).status).toBe(403);
    });
  });

  test('the demo admin cannot read private data by changing the letters in an address', async () => {
    const { auth } = await makeUser({ email: 'admin@gymverse.demo', role: 'admin' });
    const applicant = await makeTrainer({}, 'pending');
    await api().post('/api/messages/contact').send({ name: 'Private Person', email: 'private@test.dev', subject: 'My health', body: 'I have a knee injury to discuss.' }).expect(201);

    await live(async () => {
      for (const path of ['/api/admin/Outbox', '/api/admin/outbox/', '/api/Messages/inbox', '/api/messages/Inbox/', '/API/admin/outbox']) {
        expect([path, (await api().get(path).set(auth)).status]).toEqual([path, 403]);
      }
      const overview = await api().get('/api/admin/overview').set(auth).expect(200);
      expect(JSON.stringify(overview.body)).not.toContain(applicant.user.email);
      const queue = await api().get('/api/admin/trainers').set(auth).expect(200);
      expect(queue.body.data).toHaveLength(1);
      expect(JSON.stringify(queue.body)).not.toContain(applicant.user.email);
      const bell = await api().get('/api/notifications').set(auth).expect(200);
      expect(JSON.stringify(bell.body)).not.toMatch(/Private Person|My health/);
    });
  });

  test('turning demo logins off also closes the public password', async () => {
    await makeUser({ email: 'member@gymverse.demo' });
    process.env.DEMO_LOGIN = 'off';
    try {
      expect((await api().post('/api/auth/login').send({ email: 'member@gymverse.demo', password: 'Password1' })).status).toBe(403);
      expect((await api().post('/api/auth/demo').send({ role: 'member' })).status).toBe(403);
    } finally {
      delete process.env.DEMO_LOGIN;
    }
  });
});

describe('uploads and errors', () => {
  test('an upload may carry the picture and nothing else', async () => {
    const { auth } = await makeUser();
    const res = await api().post('/api/images').set(auth).field('note', 'x'.repeat(1000)).attach('image', PNG, 'dot.png');
    expect(res.status).toBe(400);
  });

  test('a user can only store so many pictures', async () => {
    const { Image } = require('../src/models/misc');
    // Members only ever keep the pictures in use; trainers, who keep many, have a limit.
    const { user, auth } = await makeTrainer();
    await Image.insertMany(Array.from({ length: 200 }, () => ({ owner: user._id, contentType: 'image/png', size: 1, data: Buffer.from([1]) })));
    const res = await api().post('/api/images').set(auth).attach('image', PNG, 'dot.png');
    expect(res.status).toBe(400);
    const admin = await makeAdmin();
    await Image.updateMany({}, { owner: admin.user._id });
    expect((await api().post('/api/images').set(admin.auth).attach('image', PNG, 'dot.png')).status).toBe(201);
  });

  test('a badly formed request is the sender’s mistake, not a server error', async () => {
    expect((await api().get('/api/programs/%E0%A4%A')).status).toBe(400);
    const { auth } = await makeUser();
    const broken = await api().post('/api/images').set(auth).set('Content-Type', 'multipart/form-data; boundary=xyz').send('--xyz\r\nContent-Disposition: form-data; name="image"; filename="a.png"\r\n\r\nabc');
    expect(broken.status).toBe(400);
  });
});

describe('private details', () => {
  test('saved trainers do not include the admin review notes', async () => {
    const t = await makeTrainer({ reviewNote: 'Checked the certificates by phone.' });
    const made = await api().post('/api/programs').set(t.auth).send(programBody());
    await api().put(`/api/programs/${made.body.data._id}/status`).set(t.auth).send({ status: 'published' }).expect(200);
    const m = await makeUser();
    await api().post(`/api/auth/favorites/trainers/${t.trainer._id}`).set(m.auth).expect(200);
    await api().post(`/api/auth/favorites/programs/${made.body.data._id}`).set(m.auth).expect(200);
    const res = await api().get('/api/auth/favorites').set(m.auth).expect(200);
    expect(res.body.data.trainers).toHaveLength(1);
    expect(res.body.data.programs).toHaveLength(1);
    expect(JSON.stringify(res.body)).not.toMatch(/certificates by phone|reviewedBy/);
  });

  test('a suspended trainer can no longer read or answer member messages', async () => {
    const t = await makeTrainer();
    const message = await Message.create({ to: 'trainer', trainer: t.trainer._id, name: 'Member', email: 'member@test.dev', subject: 'Form check', body: 'Could you check my deadlift form?' });
    await Trainer.updateOne({ _id: t.trainer._id }, { status: 'suspended' });
    await User.updateOne({ _id: t.user._id }, { role: 'member' });
    expect((await api().get(`/api/messages/${message._id}`).set(t.auth)).status).toBe(404);
    expect((await api().post(`/api/messages/${message._id}/reply`).set(t.auth).send({ body: 'Still here.' })).status).toBe(404);
  });

  test('reset and confirm links are not written to the request log', () => {
    const app = require('../src/app');
    const line = app.logSafeUrl('/api/auth/reset-password/0123456789abcdef?x=1');
    expect(line).toBe('/api/auth/reset-password/[hidden]?x=1');
    expect(app.logSafeUrl('https://site.test/auth/Verify-Email/abc123')).toBe('https://site.test/auth/Verify-Email/[hidden]');
  });
});

describe('running the gym', () => {
  test('a registered account can be made an admin, a demo account cannot', async () => {
    const { user } = await makeUser({ email: 'owner@test.dev' });
    expect((await promote('Owner@Test.dev')).role).toBe('admin');
    expect((await User.findById(user._id)).role).toBe('admin');
    await expect(promote('admin@gymverse.demo')).rejects.toThrow('shared');
    await expect(promote('nobody@test.dev')).rejects.toThrow('No account');
  });
});

describe('reviews', () => {
  test('your own review can be read however many newer ones there are', async () => {
    const t = await makeTrainer();
    const Review = require('../src/models/Review');
    const m = await makeUser();
    await Review.create({ user: m.user._id, targetType: 'Trainer', target: t.trainer._id, rating: 2, comment: 'My old words.', createdAt: new Date(2000, 0, 1) });
    for (let i = 0; i < 6; i += 1) {
      const other = await makeUser();
      await Review.create({ user: other.user._id, targetType: 'Trainer', target: t.trainer._id, rating: 5 });
    }
    const list = await api().get(`/api/trainers/${t.trainer._id}/reviews?limit=5`).expect(200);
    expect(JSON.stringify(list.body.data)).not.toContain('My old words.');
    const mine = await api().get(`/api/trainers/${t.trainer._id}/reviews/mine`).set(m.auth).expect(200);
    expect(mine.body.data).toMatchObject({ rating: 2, comment: 'My old words.' });
    await api().get(`/api/trainers/${t.trainer._id}/reviews/mine`).expect(401);
  });
});
