const { seed, DEMO_PASSWORD } = require('../scripts/seed');
const User = require('../src/models/User');
const { api } = require('./helpers');

const quiet = { log: () => {} };

describe('starting content', () => {
  test('loads, can run twice without duplicates, and the demo accounts work', async () => {
    await seed(quiet);
    const users = await User.countDocuments();
    await seed(quiet);
    expect(await User.countDocuments()).toBe(users);

    const stats = (await api().get('/api/stats')).body.data;
    expect(stats.trainers).toBe(5);
    expect(stats.members).toBe(await User.countDocuments({ role: 'member', status: 'active' }));
    expect(stats.members).toBeLessThan(users);
    expect(stats.programs).toBe(8);
    expect(stats.reviews).toBeGreaterThan(0);
    expect(stats.averageRating).toBeGreaterThan(3);

    for (const role of ['member', 'trainer', 'admin']) {
      const demo = await api().post('/api/auth/demo').send({ role });
      expect(demo.status).toBe(200);
      expect(demo.body.data.user.role).toBe(role);
    }
    const login = await api().post('/api/auth/login').send({ email: 'trainer@gymverse.demo', password: DEMO_PASSWORD });
    expect(login.status).toBe(200);

    const trainerAuth = { Authorization: `Bearer ${login.body.data.token}` };
    const dash = await api().get('/api/trainers/me/dashboard').set(trainerAuth);
    expect(dash.status).toBe(200);

    const member = await api().post('/api/auth/demo').send({ role: 'member' });
    const enrolled = await api().get('/api/programs/enrolled').set({ Authorization: `Bearer ${member.body.data.token}` });
    expect(enrolled.body.data.length).toBeGreaterThan(0);

    expect((await api().get('/api/blog')).body.data).toHaveLength(5);
    expect((await api().get('/api/diet-plans')).body.data).toHaveLength(3);
    expect((await api().get('/api/memberships')).body.data).toHaveLength(3);
  });
});
