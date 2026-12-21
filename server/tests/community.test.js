const User = require('../src/models/User');
const MembershipPlan = require('../src/models/MembershipPlan');
const Post = require('../src/models/Post');
const { Email, Subscriber, Notification, GalleryPhoto, Image } = require('../src/models/misc');
const { api, makeUser, makeAdmin, makeTrainer } = require('./helpers');

// A real 1x1 PNG, so the upload check sees genuine image bytes.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

const postBody = {
  title: 'How to warm up before heavy squats',
  excerpt: 'A ten-minute routine that gets your hips, knees and ankles ready to lift.',
  body: 'Start with five minutes on the bike to raise your heart rate. Then move through hip circles, deep bodyweight squats and ankle rocks. Finish with two light sets with the empty bar before adding weight.',
  category: 'training',
  tags: ['squat', 'warm-up'],
};

describe('memberships', () => {
  test('a member joins a plan, referral days are added once, and an email confirms it', async () => {
    const plan = await MembershipPlan.create({ name: 'Standard', monthlyPrice: 5000, yearlyPrice: 50000, features: ['Gym floor'] });
    const { auth, user } = await makeUser({ rewardDays: 14 });
    const res = await api().post('/api/memberships/join').set(auth).send({ plan: plan._id, billing: 'monthly' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('active');
    expect(res.body.data.plan.name).toBe('Standard');
    const days = (new Date(res.body.data.renewsAt) - new Date(res.body.data.startedAt)) / 86400000;
    expect(Math.round(days)).toBe(44);
    expect((await User.findById(user._id)).rewardDays).toBe(0);
    expect(await Email.countDocuments({ to: user.email, kind: 'membership' })).toBe(1);

    // Joining the same plan again is refused, so nobody can pile up free time.
    expect((await api().post('/api/memberships/join').set(auth).send({ plan: plan._id, billing: 'monthly' })).status).toBe(400);
    // Switching to yearly starts one fresh year from today; it never adds to the days already left.
    const yearly = await api().post('/api/memberships/join').set(auth).send({ plan: plan._id, billing: 'yearly' });
    const yearDays = (new Date(yearly.body.data.renewsAt) - new Date(yearly.body.data.startedAt)) / 86400000;
    expect(Math.round(yearDays)).toBe(365);
    const again = await api().post('/api/memberships/join').set(auth).send({ plan: plan._id, billing: 'monthly' });
    expect(Math.round((new Date(again.body.data.renewsAt) - new Date(again.body.data.startedAt)) / 86400000)).toBe(30);

    const cancel = await api().post('/api/memberships/cancel').set(auth);
    expect(cancel.body.data.plan.name).toBe('Standard');
    expect(cancel.body.data.status).toBe('cancelled');
    expect((await api().post('/api/memberships/cancel').set(auth)).status).toBe(400);
  });

  test('admins manage plans; a plan in use is hidden instead of deleted', async () => {
    const { auth } = await makeAdmin();
    const member = await makeUser();
    const create = await api().post('/api/memberships').set(auth).send({ name: 'Premium', monthlyPrice: 9000, yearlyPrice: 90000, features: ['Personal trainer'] });
    expect(create.status).toBe(201);
    expect((await api().post('/api/memberships').set(member.auth).send({ name: 'Hack', monthlyPrice: 1, yearlyPrice: 1 })).status).toBe(403);
    await api().post('/api/memberships/join').set(member.auth).send({ plan: create.body.data._id, billing: 'yearly' });
    const all = await api().get('/api/memberships/all').set(auth);
    expect(all.body.data[0].activeMembers).toBe(1);
    const del = await api().delete(`/api/memberships/${create.body.data._id}`).set(auth);
    expect(del.body.data.active).toBe(false);
    expect((await api().get('/api/memberships')).body.data).toHaveLength(0);
  });
});

describe('contact form and admin inbox', () => {
  test('anyone sends a message; an admin reads it and replies by email', async () => {
    const { auth: adminAuth, user: admin } = await makeAdmin();
    const sent = await api().post('/api/messages/contact').send({ name: 'Ali', email: 'ali@test.dev', subject: 'Opening hours', body: 'Are you open on Sunday mornings?' });
    expect(sent.status).toBe(201);
    expect(await Notification.countDocuments({ user: admin._id })).toBe(1);

    const inbox = await api().get('/api/messages/inbox').set(adminAuth);
    expect(inbox.body.data).toHaveLength(1);
    const open = await api().get(`/api/messages/${sent.body.data.id}`).set(adminAuth);
    expect(open.body.data.status).toBe('read');
    await api().post(`/api/messages/${sent.body.data.id}/reply`).set(adminAuth).send({ body: 'Yes, from 8 to 12. <b>See you!</b>' });
    const email = await Email.findOne({ to: 'ali@test.dev', kind: 'reply' });
    expect(email.html).toContain('&lt;b&gt;See you!&lt;/b&gt;');
    expect(email.html).not.toContain('<b>See you!</b>');
  });

  test('members cannot read the gym inbox', async () => {
    const { auth } = await makeUser();
    expect((await api().get('/api/messages/inbox').set(auth)).status).toBe(403);
  });
});

describe('blog', () => {
  test("a trainer's post waits for an admin, then goes live; members like and comment", async () => {
    const t = await makeTrainer();
    const { auth: adminAuth } = await makeAdmin();
    const create = await api().post('/api/blog').set(t.auth).send(postBody);
    expect(create.status).toBe(201);
    expect(create.body.data.slug).toBe('how-to-warm-up-before-heavy-squats');
    await api().post(`/api/blog/${create.body.data._id}/publish`).set(t.auth);
    expect((await Post.findById(create.body.data._id)).status).toBe('pending');
    expect((await api().get('/api/blog')).body.data).toHaveLength(0);
    expect((await api().get(`/api/blog/${create.body.data.slug}`)).status).toBe(404);

    const queue = await api().get('/api/admin/posts').set(adminAuth);
    expect(queue.body.data).toHaveLength(1);
    await api().put(`/api/blog/${create.body.data._id}/review`).set(adminAuth).send({ decision: 'publish' });
    const list = await api().get('/api/blog?category=training');
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].body).toBeUndefined();

    const m = await makeUser();
    const like = await api().post(`/api/blog/${create.body.data._id}/like`).set(m.auth);
    expect(like.body.data).toEqual({ liked: true, likeCount: 1 });
    const comment = await api().post(`/api/blog/${create.body.data._id}/comments`).set(m.auth).send({ body: 'Very useful, thanks!' });
    expect(comment.body.data[0].user.name).toBe(m.user.name);

    const read = await api().get(`/api/blog/${create.body.data.slug}`).set(m.auth);
    expect(read.body.data).toMatchObject({ liked: true, likeCount: 1 });
    expect(read.body.data.comments).toHaveLength(1);

    // Another member cannot delete the comment; the author of the post can.
    const other = await makeUser();
    const cid = read.body.data.comments[0]._id;
    expect((await api().delete(`/api/blog/${create.body.data._id}/comments/${cid}`).set(other.auth)).status).toBe(403);
    expect((await api().delete(`/api/blog/${create.body.data._id}/comments/${cid}`).set(t.auth)).status).toBe(200);
  });

  test('slugs stay unique and members cannot write posts', async () => {
    const { auth } = await makeAdmin();
    const a = await api().post('/api/blog').set(auth).send(postBody);
    const b = await api().post('/api/blog').set(auth).send(postBody);
    expect(b.body.data.slug).toBe(`${a.body.data.slug}-2`);
    const m = await makeUser();
    expect((await api().post('/api/blog').set(m.auth).send(postBody)).status).toBe(403);
  });
});

describe('newsletter and referrals', () => {
  test('subscribe, receive an issue, and unsubscribe with the link', async () => {
    const { auth } = await makeAdmin();
    expect((await api().post('/api/newsletter/subscribe').send({ email: 'Fan@Test.dev' })).status).toBe(201);
    expect((await api().post('/api/newsletter/subscribe').send({ email: 'fan@test.dev' })).body.message).toMatch(/already/);
    const issue = await api().post('/api/newsletter/issues').set(auth).send({ subject: 'December at GymVerse', body: 'New classes start next week.\n\nThe gym is open on the 25th from 8 to 2. Bring a friend for free.' });
    expect(issue.status).toBe(201);
    expect(issue.body.data.recipients).toBe(1);

    const email = await Email.findOne({ to: 'fan@test.dev', subject: 'December at GymVerse' });
    const token = email.html.match(/token=([a-f0-9]{32})/)[1];
    expect((await api().post('/api/newsletter/unsubscribe').send({ email: 'fan@test.dev', token: 'a'.repeat(32) })).status).toBe(400);
    expect((await api().post('/api/newsletter/unsubscribe').send({ email: 'fan@test.dev', token })).status).toBe(200);
    expect((await Subscriber.findOne({ email: 'fan@test.dev' })).status).toBe('unsubscribed');
  });

  test('the referral page lists friends who joined', async () => {
    const { auth, user } = await makeUser();
    await api().post('/api/auth/register').send({ name: 'Bilal Ahmed', email: 'bilal@test.dev', password: 'Password1', referralCode: user.referralCode });
    const email = await Email.findOne({ to: 'bilal@test.dev', kind: 'verify' });
    await api().post(`/api/auth/verify-email/${email.html.match(/verify-email\/([a-f0-9]{64})/)[1]}`);
    const mine = await api().get('/api/referrals/mine').set(auth);
    expect(mine.body.data).toMatchObject({ code: user.referralCode, rewardDays: 14, totalEarned: 14 });
    expect(mine.body.data.friends[0].name).toBe('Bilal Ahmed');
    expect(mine.body.data.link).toContain(`ref=${user.referralCode}`);
    expect((await api().get(`/api/referrals/check/${user.referralCode}`)).body.data).toEqual({ valid: true, firstName: 'User' });
    expect((await api().get('/api/referrals/check/NOPE')).body.data.valid).toBe(false);
  });
});

describe('images and gallery', () => {
  test('uploads a real image, serves it, and refuses files that are not images', async () => {
    const { auth } = await makeUser();
    const up = await api().post('/api/images').set(auth).attach('image', PNG, 'dot.png');
    expect(up.status).toBe(201);
    const get = await api().get(up.body.data.url);
    expect(get.status).toBe(200);
    expect(get.headers['content-type']).toBe('image/png');

    const fake = await api().post('/api/images').set(auth).attach('image', Buffer.from('<script>alert(1)</script>'), 'evil.png');
    expect(fake.status).toBe(400);
    const other = await makeUser();
    expect((await api().delete(up.body.data.url).set(other.auth)).status).toBe(403);
    expect((await api().delete(up.body.data.url).set(auth)).status).toBe(200);
  });

  test("a trainer's photo needs approval; an admin's goes up at once", async () => {
    const t = await makeTrainer();
    const { auth: adminAuth } = await makeAdmin();
    const img = await api().post('/api/images').set(t.auth).attach('image', PNG, 'gym.png');
    const add = await api().post('/api/gallery').set(t.auth).send({ image: img.body.data.id, caption: 'Our new squat racks', category: 'equipment' });
    expect(add.body.data.status).toBe('pending');
    expect((await api().get('/api/gallery')).body.data).toHaveLength(0);
    await api().put(`/api/gallery/${add.body.data._id}/status`).set(adminAuth).send({ status: 'approved' });
    expect((await api().get('/api/gallery?category=equipment')).body.data).toHaveLength(1);

    const adminImg = await api().post('/api/images').set(adminAuth).attach('image', PNG, 'floor.png');
    const adminAdd = await api().post('/api/gallery').set(adminAuth).send({ image: adminImg.body.data.id, caption: 'The main floor', category: 'facility' });
    expect(adminAdd.body.data.status).toBe('approved');

    // Nobody can post someone else's upload.
    expect((await api().post('/api/gallery').set(t.auth).send({ image: adminImg.body.data.id, caption: 'Not mine', category: 'facility' })).status).toBe(403);
    await api().delete(`/api/gallery/${adminAdd.body.data._id}`).set(adminAuth);
    expect(await GalleryPhoto.countDocuments()).toBe(1);
    expect(await Image.exists({ _id: adminImg.body.data.id })).toBeNull();
  });
});

describe('notifications', () => {
  test('lists, counts and marks notifications read, only for their owner', async () => {
    const { auth, user } = await makeUser();
    const other = await makeUser();
    await Notification.create([{ user: user._id, title: 'One' }, { user: user._id, title: 'Two' }]);
    const list = await api().get('/api/notifications').set(auth);
    expect(list.body.meta.unread).toBe(2);
    expect((await api().put(`/api/notifications/${list.body.data[0]._id}/read`).set(other.auth)).status).toBe(404);
    await api().put('/api/notifications/read-all').set(auth);
    expect((await api().get('/api/notifications/unread-count').set(auth)).body.data.unread).toBe(0);
  });
});
