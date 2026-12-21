const User = require('../src/models/User');
const Trainer = require('../src/models/Trainer');
const Program = require('../src/models/Program');
const { Email, Notification } = require('../src/models/misc');
const { api, makeUser, makeAdmin, makeTrainer, programBody } = require('./helpers');

const application = {
  headline: 'Yoga and mobility for desk workers',
  bio: 'Certified yoga teacher helping people who sit all day move without pain, eight years of classes.',
  specialties: ['yoga', 'rehabilitation'],
  experienceYears: 8,
  certifications: ['RYT 500'],
  hourlyRate: 3000,
};

describe('trainer applications', () => {
  test('a member applies, an admin approves, and the member becomes a trainer', async () => {
    const { auth, user } = await makeUser();
    const { auth: adminAuth } = await makeAdmin();

    const apply = await api().post('/api/trainers/apply').set(auth).send(application);
    expect(apply.status).toBe(201);
    expect(apply.body.data.status).toBe('pending');
    expect((await api().post('/api/trainers/apply').set(auth).send(application)).status).toBe(409);

    // Not public until approved.
    expect((await api().get(`/api/trainers/${apply.body.data._id}`)).status).toBe(404);
    expect((await api().get('/api/trainers')).body.data).toHaveLength(0);

    const queue = await api().get('/api/admin/trainers?status=pending').set(adminAuth);
    expect(queue.body.data).toHaveLength(1);

    const ok = await api().put(`/api/admin/trainers/${apply.body.data._id}/status`).set(adminAuth).send({ status: 'approved' });
    expect(ok.status).toBe(200);
    expect((await User.findById(user._id)).role).toBe('trainer');
    expect(await Email.countDocuments({ to: user.email, kind: 'approval' })).toBe(1);
    expect(await Notification.countDocuments({ user: user._id })).toBe(1);

    const list = await api().get('/api/trainers');
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].user.name).toBe(user.name);
  });

  test('a rejection needs a reason, and the applicant can apply again', async () => {
    const { auth } = await makeUser();
    const { auth: adminAuth } = await makeAdmin();
    const { body } = await api().post('/api/trainers/apply').set(auth).send(application);
    expect((await api().put(`/api/admin/trainers/${body.data._id}/status`).set(adminAuth).send({ status: 'rejected' })).status).toBe(400);
    expect((await api().put(`/api/admin/trainers/${body.data._id}/status`).set(adminAuth).send({ status: 'rejected', note: 'Please add your certificate.' })).status).toBe(200);
    const again = await api().post('/api/trainers/apply').set(auth).send({ ...application, certifications: ['RYT 500', 'First aid'] });
    expect(again.status).toBe(201);
    expect(again.body.data.status).toBe('pending');
  });

  test('only admins review applications', async () => {
    const { trainer } = await makeTrainer({}, 'pending');
    const { auth } = await makeUser();
    expect((await api().put(`/api/admin/trainers/${trainer._id}/status`).set(auth).send({ status: 'approved' })).status).toBe(403);
  });

  test('the directory filters by specialty and search text', async () => {
    await makeTrainer({ specialties: ['yoga'], headline: 'Gentle yoga' });
    await makeTrainer({ specialties: ['boxing'], headline: 'Boxing fundamentals', city: 'Lahore' });
    expect((await api().get('/api/trainers?specialty=boxing')).body.data).toHaveLength(1);
    expect((await api().get('/api/trainers?q=lahore')).body.data).toHaveLength(1);
    expect((await api().get('/api/trainers?q=(((')).status).toBe(200);
  });

  test('trainers add YouTube videos by link', async () => {
    const { auth } = await makeTrainer();
    const add = await api().post('/api/trainers/me/videos').set(auth).send({ title: 'Squat basics', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
    expect(add.status).toBe(201);
    expect(add.body.data[0].youtubeId).toBe('dQw4w9WgXcQ');
    expect((await api().post('/api/trainers/me/videos').set(auth).send({ title: 'Bad', url: 'https://vimeo.com/1' })).status).toBe(400);
  });

  test('members review a trainer once (a second review updates it) but not themselves', async () => {
    const t = await makeTrainer();
    const stranger = await makeUser({ emailVerified: true });
    const unverified = await makeUser();
    expect((await api().post(`/api/trainers/${t.trainer._id}/reviews`).set(stranger.auth).send({ rating: 1 })).status).toBe(403);
    expect((await api().post(`/api/trainers/${t.trainer._id}/reviews`).set(unverified.auth).send({ rating: 1 })).status).toBe(403);
    const { auth } = await makeUser({ emailVerified: true });
    await api().post(`/api/trainers/${t.trainer._id}/messages`).set(auth).send({ subject: 'Question', body: 'Do you train beginners on weekends?' });
    await api().post(`/api/trainers/${t.trainer._id}/reviews`).set(auth).send({ rating: 4, comment: 'Great sessions' });
    const again = await api().post(`/api/trainers/${t.trainer._id}/reviews`).set(auth).send({ rating: 2 });
    expect(again.body.data.rating).toEqual({ average: 2, count: 1 });
    expect((await api().post(`/api/trainers/${t.trainer._id}/reviews`).set(t.auth).send({ rating: 5 })).status).toBe(403);
    const reviews = await api().get(`/api/trainers/${t.trainer._id}/reviews`);
    expect(reviews.body.data).toHaveLength(1);
  });

  test('members message a trainer, the trainer replies, and the member sees the reply', async () => {
    const t = await makeTrainer();
    const m = await makeUser();
    const sent = await api().post(`/api/trainers/${t.trainer._id}/messages`).set(m.auth).send({ subject: 'Knee pain', body: 'Can I join your program with a weak knee?' });
    expect(sent.status).toBe(201);
    const inbox = await api().get('/api/messages/inbox').set(t.auth);
    expect(inbox.body.data).toHaveLength(1);
    expect(inbox.body.meta.unread).toBe(1);
    await api().post(`/api/messages/${sent.body.data._id}/reply`).set(t.auth).send({ body: 'Yes, we will start with low-impact work.' });
    const mine = await api().get('/api/messages/sent').set(m.auth);
    expect(mine.body.data[0].replies[0].body).toMatch(/low-impact/);
    expect(mine.body.data[0].status).toBe('replied');
    // Someone else cannot read it.
    const other = await makeUser();
    expect((await api().get(`/api/messages/${sent.body.data._id}`).set(other.auth)).status).toBe(404);
  });
});

describe('programs', () => {
  test('a trainer writes a draft, publishes it, and it appears in the catalogue', async () => {
    const t = await makeTrainer();
    const create = await api().post('/api/programs').set(t.auth).send(programBody());
    expect(create.status).toBe(201);
    expect(create.body.data.status).toBe('draft');
    expect((await api().get('/api/programs')).body.data).toHaveLength(0);
    expect((await api().get(`/api/programs/${create.body.data._id}`)).status).toBe(404);

    const pub = await api().put(`/api/programs/${create.body.data._id}/status`).set(t.auth).send({ status: 'published' });
    expect(pub.status).toBe(200);
    const list = await api().get('/api/programs');
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].trainer.user.name).toBe(t.user.name);
    expect(list.body.data[0].sessions).toBeUndefined();
  });

  test('only approved trainers write programs, and only their own', async () => {
    const pending = await makeTrainer({}, 'pending');
    const member = await makeUser();
    expect((await api().post('/api/programs').set(pending.auth).send(programBody())).status).toBe(403);
    expect((await api().post('/api/programs').set(member.auth).send(programBody())).status).toBe(403);

    const a = await makeTrainer();
    const b = await makeTrainer();
    const { body } = await api().post('/api/programs').set(a.auth).send(programBody());
    expect((await api().put(`/api/programs/${body.data._id}`).set(b.auth).send({ title: 'Stolen program title' })).status).toBe(403);
    expect((await api().delete(`/api/programs/${body.data._id}`).set(b.auth)).status).toBe(403);
  });

  test('checks the program fields and that sessions fit inside its weeks', async () => {
    const t = await makeTrainer();
    const bad = await api().post('/api/programs').set(t.auth).send({ title: 'x' });
    expect(bad.status).toBe(400);
    expect(bad.body.errors).toHaveProperty('summary');
    const outside = await api().post('/api/programs').set(t.auth).send(programBody({ weeks: 1, sessions: [{ week: 3, day: 1, title: 'Too late' }] }));
    expect(outside.status).toBe(400);
    const empty = await api().post('/api/programs').set(t.auth).send(programBody({ sessions: [] }));
    expect((await api().put(`/api/programs/${empty.body.data._id}/status`).set(t.auth).send({ status: 'published' })).status).toBe(400);
  });

  test('progress only counts sessions that still exist after the trainer edits the program', async () => {
    const t = await makeTrainer();
    const { body } = await api().post('/api/programs').set(t.auth).send(programBody());
    const id = body.data._id;
    await api().put(`/api/programs/${id}/status`).set(t.auth).send({ status: 'published' });
    const m = await makeUser();
    await api().post(`/api/programs/${id}/enroll`).set(m.auth);
    const [s1, s2] = body.data.sessions;
    await api().put(`/api/programs/${id}/sessions/${s1._id}`).set(m.auth).send({ done: true });
    await api().put(`/api/programs/${id}/sessions/${s2._id}`).set(m.auth).send({ done: true });
    // The trainer swaps the second session for a new one.
    const kept = { _id: s1._id, week: s1.week, day: s1.day, title: s1.title };
    const edit = await api().put(`/api/programs/${id}`).set(t.auth).send({ sessions: [kept, { week: 1, day: 3, title: 'Brand new session' }] });
    expect(edit.status).toBe(200);
    const enrolled = await api().get('/api/programs/enrolled').set(m.auth);
    expect(enrolled.body.data[0].progress).toMatchObject({ done: 1, total: 2, percent: 50 });
    expect(enrolled.body.data[0].progress.next.title).toBe('Brand new session');
  });

  test('members enroll, tick off sessions, finish the program and can then review it', async () => {
    const t = await makeTrainer();
    const { body } = await api().post('/api/programs').set(t.auth).send(programBody());
    const id = body.data._id;
    await api().put(`/api/programs/${id}/status`).set(t.auth).send({ status: 'published' });
    const m = await makeUser();

    expect((await api().post(`/api/programs/${id}/reviews`).set(m.auth).send({ rating: 5 })).status).toBe(403);
    expect((await api().post(`/api/programs/${id}/enroll`).set(m.auth)).status).toBe(201);
    expect((await api().post(`/api/programs/${id}/enroll`).set(m.auth)).status).toBe(200);
    expect((await Program.findById(id)).enrolledCount).toBe(1);
    expect((await api().post(`/api/programs/${id}/enroll`).set(t.auth)).status).toBe(400);

    const [s1, s2] = body.data.sessions;
    await api().put(`/api/programs/${id}/sessions/${s1._id}`).set(m.auth).send({ done: true });
    let enrolled = await api().get('/api/programs/enrolled').set(m.auth);
    expect(enrolled.body.data[0].progress).toMatchObject({ done: 1, total: 2, percent: 50 });
    expect(enrolled.body.data[0].progress.next.title).toBe(s2.title);

    const done = await api().put(`/api/programs/${id}/sessions/${s2._id}`).set(m.auth).send({ done: true });
    expect(done.body.data.status).toBe('completed');
    enrolled = await api().get('/api/programs/enrolled').set(m.auth);
    expect(enrolled.body.data[0].progress.percent).toBe(100);

    const review = await api().post(`/api/programs/${id}/reviews`).set(m.auth).send({ rating: 5, comment: 'Got my first pull-up!' });
    expect(review.status).toBe(201);
    const detail = await api().get(`/api/programs/${id}`).set(m.auth);
    expect(detail.body.data.rating).toEqual({ average: 5, count: 1 });
    expect(detail.body.data.enrollment.status).toBe('completed');

    expect((await api().delete(`/api/programs/${id}/enroll`).set(m.auth)).status).toBe(200);
    expect((await Program.findById(id)).enrolledCount).toBe(0);
  });

  test('searching, filtering and sorting only use allowed values', async () => {
    const t = await makeTrainer();
    for (const [title, level, price] of [
      ['Beginner strength basics', 'beginner', 0],
      ['Advanced powerlifting cycle', 'advanced', 5000],
    ]) {
      const { body } = await api().post('/api/programs').set(t.auth).send(programBody({ title, level, price }));
      await api().put(`/api/programs/${body.data._id}/status`).set(t.auth).send({ status: 'published' });
    }
    expect((await api().get('/api/programs?level=advanced')).body.data).toHaveLength(1);
    expect((await api().get('/api/programs?q=powerlifting')).body.data).toHaveLength(1);
    expect((await api().get('/api/programs?free=true')).body.data).toHaveLength(1);
    const sorted = await api().get('/api/programs?sort=price-desc');
    expect(sorted.body.data[0].price).toBe(5000);
    // An unknown sort or a query operator falls back safely.
    expect((await api().get('/api/programs?sort=password&level[$ne]=x')).status).toBe(200);
  });

  test('favourites keep published programs and trainers', async () => {
    const t = await makeTrainer();
    const { body } = await api().post('/api/programs').set(t.auth).send(programBody());
    await api().put(`/api/programs/${body.data._id}/status`).set(t.auth).send({ status: 'published' });
    const m = await makeUser();
    await api().post(`/api/auth/favorites/programs/${body.data._id}`).set(m.auth);
    await api().post(`/api/auth/favorites/trainers/${t.trainer._id}`).set(m.auth);
    const favs = await api().get('/api/auth/favorites').set(m.auth);
    expect(favs.body.data.programs).toHaveLength(1);
    expect(favs.body.data.trainers).toHaveLength(1);
    await api().delete(`/api/auth/favorites/programs/${body.data._id}`).set(m.auth);
    expect((await api().get('/api/auth/favorites').set(m.auth)).body.data.programs).toHaveLength(0);
  });

  test('suspending a trainer unpublishes their programs and makes them a member', async () => {
    const t = await makeTrainer();
    const { auth: adminAuth } = await makeAdmin();
    const { body } = await api().post('/api/programs').set(t.auth).send(programBody());
    await api().put(`/api/programs/${body.data._id}/status`).set(t.auth).send({ status: 'published' });
    await api().put(`/api/admin/trainers/${t.trainer._id}/status`).set(adminAuth).send({ status: 'suspended', note: 'Complaints' });
    expect((await Program.findById(body.data._id)).status).toBe('draft');
    expect((await User.findById(t.user._id)).role).toBe('member');
    expect((await Trainer.findById(t.trainer._id)).status).toBe('suspended');
    expect((await api().get('/api/programs')).body.data).toHaveLength(0);
  });
});

describe('exercise and diet plans', () => {
  const exercisePlan = {
    title: 'Three-day full body',
    summary: 'Squat, push and pull three days a week, built for steady strength gains.',
    goal: 'get-stronger',
    level: 'beginner',
    daysPerWeek: 3,
    exercises: [
      { day: 1, name: 'Goblet squat', sets: 3, reps: '8-12', restSeconds: 90 },
      { day: 1, name: 'Push-up', sets: 3, reps: 'to failure' },
    ],
  };
  const dietPlan = {
    title: 'High-protein Pakistani day',
    summary: 'Everyday desi meals arranged to reach 140 g of protein without supplements.',
    goal: 'build-muscle',
    level: 'intermediate',
    diet: 'halal',
    meals: [
      { name: 'Breakfast', time: '08:00', foods: ['3 eggs', '2 rotis'], calories: 550, protein: 30, carbs: 50, fat: 22 },
      { name: 'Lunch', time: '13:30', foods: ['Chicken karahi', 'Rice'], calories: 750, protein: 55, carbs: 70, fat: 25 },
    ],
  };

  test('a trainer publishes an exercise plan; members save it', async () => {
    const t = await makeTrainer();
    const create = await api().post('/api/exercise-plans').set(t.auth).send(exercisePlan);
    expect(create.status).toBe(201);
    expect((await api().get('/api/exercise-plans')).body.data).toHaveLength(0);
    await api().put(`/api/exercise-plans/${create.body.data._id}/status`).set(t.auth).send({ status: 'published' });
    const list = await api().get('/api/exercise-plans?goal=get-stronger');
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].trainer.user.name).toBe(t.user.name);

    const m = await makeUser();
    await api().post(`/api/exercise-plans/${create.body.data._id}/save`).set(m.auth);
    await api().post(`/api/exercise-plans/${create.body.data._id}/save`).set(m.auth);
    const saved = await api().get('/api/exercise-plans/saved').set(m.auth);
    expect(saved.body.data).toHaveLength(1);
    const detail = await api().get(`/api/exercise-plans/${create.body.data._id}`).set(m.auth);
    expect(detail.body.data).toMatchObject({ saved: true, savedCount: 1 });
  });

  test('a diet plan adds up its meals', async () => {
    const t = await makeTrainer();
    const create = await api().post('/api/diet-plans').set(t.auth).send(dietPlan);
    expect(create.status).toBe(201);
    expect(create.body.data.totals).toEqual({ calories: 1300, protein: 85, carbs: 120, fat: 47 });
    await api().put(`/api/diet-plans/${create.body.data._id}/status`).set(t.auth).send({ status: 'published' });
    expect((await api().get('/api/diet-plans?diet=halal')).body.data).toHaveLength(1);
    expect((await api().get('/api/diet-plans?diet=vegan')).body.data).toHaveLength(0);
  });

  test('plans are checked field by field', async () => {
    const t = await makeTrainer();
    const bad = await api().post('/api/diet-plans').set(t.auth).send({ ...dietPlan, meals: [{ name: 'X', time: '25:99', calories: -1 }] });
    expect(bad.status).toBe(400);
    const noEx = await api().post('/api/exercise-plans').set(t.auth).send({ ...exercisePlan, exercises: [] });
    expect(noEx.status).toBe(400);
  });
});
