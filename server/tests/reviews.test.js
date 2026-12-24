const Review = require('../src/models/Review');
const Trainer = require('../src/models/Trainer');
const { api, makeUser, makeAdmin, makeTrainer } = require('./helpers');

describe('removing reviews', () => {
  test('an admin deletes anyone\'s review and the rating follows; others cannot', async () => {
    const t = await makeTrainer();
    const member = await makeUser();
    const review = await Review.create({ user: member.user._id, targetType: 'Trainer', target: t.trainer._id, rating: 2, comment: 'Not true' });
    await Review.refreshRating('Trainer', t.trainer._id);
    const url = `/api/trainers/${t.trainer._id}/reviews/${review._id}`;

    await api().delete(url).expect(401);
    await api().delete(url).set(member.auth).expect(403);
    await api().delete(url).set(t.auth).expect(403);

    const admin = await makeAdmin();
    const res = await api().delete(url).set(admin.auth).expect(200);
    expect(res.body.data.rating).toEqual({ average: 0, count: 0 });
    expect((await Trainer.findById(t.trainer._id)).rating.count).toBe(0);
    await api().delete(url).set(admin.auth).expect(404);
    await api().delete(`/api/trainers/${t.trainer._id}/reviews/nonsense`).set(admin.auth).expect(404);
  });
});

describe('demo logins', () => {
  test('the site is told whether to offer them', async () => {
    expect((await api().get('/api/settings')).body.data.demoLogin).toBe(true);
    process.env.DEMO_LOGIN = 'off';
    try {
      expect((await api().get('/api/settings')).body.data.demoLogin).toBe(false);
    } finally {
      delete process.env.DEMO_LOGIN;
    }
  });
});
