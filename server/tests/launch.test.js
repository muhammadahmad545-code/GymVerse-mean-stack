const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const Payment = require('../src/models/Payment');
const User = require('../src/models/User');
const { Image, Email } = require('../src/models/misc');
const MembershipPlan = require('../src/models/MembershipPlan');
const { endOfDay } = require('../src/utils/http');
const { backup } = require('../scripts/backup');
const { restore } = require('../scripts/restore');
const { serveSite } = require('../src/web');
const { api, makeUser, makeAdmin } = require('./helpers');

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gymverse-test-'));

describe('the website served by the API', () => {
  const site = () => {
    const dir = temp();
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><app-root></app-root>');
    fs.writeFileSync(path.join(dir, 'main-ABCD1234.js'), 'console.log(1)');
    const app = express();
    expect(serveSite(app, dir)).toBe(true);
    return app;
  };

  test('every page address gets the website, so reloading and email links work', async () => {
    const app = site();
    for (const url of ['/', '/programs', '/auth/reset-password/abc123', '/admin/members?view=payments']) {
      const res = await request(app).get(url);
      expect(res.status).toBe(200);
      expect(res.text).toContain('<app-root>');
    }
    const res = await request(app).get('/contact');
    expect(res.headers['content-security-policy']).toContain("frame-src 'self' https://www.youtube-nocookie.com https://www.openstreetmap.org");
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  test('files are cached, and a missing file or API address is not answered with the page', async () => {
    const app = site();
    expect((await request(app).get('/main-ABCD1234.js')).headers['cache-control']).toContain('immutable');
    expect((await request(app).get('/chunk-GONE0000.js')).status).toBe(404);
    expect((await request(app).get('/api/nothing')).status).toBe(404);
  });

  test('nothing is served when the website was never built', () => {
    expect(serveSite(express(), temp())).toBe(false);
  });
});

test('a backup can be put back into an empty database exactly as it was', async () => {
  const { user } = await makeUser();
  await Payment.create({ kind: 'program', user: user._id, memberName: user.name, planName: 'Barbell basics', amount: 2000, currency: 'PKR', method: 'cash' });
  await Image.create({ owner: user._id, contentType: 'image/png', size: 3, data: Buffer.from([1, 2, 3]) });
  const folder = temp();
  await backup(mongoose.connection.db, folder);

  await expect(restore(mongoose.connection.db, folder)).rejects.toThrow('already holds records');

  const copy = mongoose.connection.useDb(`${mongoose.connection.name}_copy`);
  await restore(copy.db, folder);
  const saved = await copy.db.collection('users').findOne({ _id: user._id });
  expect(saved.password).toBe((await User.findById(user._id).select('+password')).password);
  expect(saved.createdAt).toBeInstanceOf(Date);
  expect((await copy.db.collection('payments').findOne()).amount).toBe(2000);
  expect(Buffer.from((await copy.db.collection('images').findOne()).data.buffer)).toEqual(Buffer.from([1, 2, 3]));
  await copy.db.dropDatabase();
});

describe('things that matter once real people use it', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  const upload = (auth) => api().post('/api/images').set(auth).attach('image', png, 'a.png');

  test('a member keeps only the pictures that are in use, so nobody can fill the database', async () => {
    const member = await makeUser();
    const first = (await upload(member.auth)).body.data.id;
    await api().put('/api/auth/me').set(member.auth).send({ avatar: first });
    for (let i = 0; i < 5; i += 1) expect((await upload(member.auth)).status).toBe(201);
    expect(await Image.countDocuments({ owner: member.user._id })).toBe(2);
    expect(await Image.exists({ _id: first })).toBeTruthy();
  });

  test('a chosen end date is the same day in the gym and in the receipt', async () => {
    const { auth } = await makeAdmin();
    const member = await makeUser();
    const plan = await MembershipPlan.create({ name: 'Standard', monthlyPrice: 5000, yearlyPrice: 50000 });
    const day = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const res = await api().post(`/api/admin/billing/members/${member.user._id}/payments`).set(auth).send({ plan: plan._id, billing: 'monthly', amount: 5000, method: 'cash', until: day });
    const until = new Date(res.body.data.membership.renewsAt);
    // The gym is in Pakistan by default, five hours ahead of UTC.
    expect(until.toISOString()).toBe(`${day}T18:59:59.999Z`);
    expect(endOfDay('2026-03-29', 'Europe/London').toISOString()).toBe('2026-03-29T22:59:59.999Z');
    const receipt = await Email.findOne({ to: member.user.email, kind: 'membership' });
    expect(receipt.html).toContain(until.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'long', year: 'numeric' }));
  });

  test('a plan with payments is hidden, never deleted', async () => {
    const { auth } = await makeAdmin();
    const plan = await MembershipPlan.create({ name: 'Standard', monthlyPrice: 5000, yearlyPrice: 50000 });
    await Payment.create({ user: auth && (await makeUser()).user._id, memberName: 'A', plan: plan._id, planName: 'Standard', billing: 'monthly', amount: 1, currency: 'PKR', method: 'cash', from: new Date(), until: new Date() });
    await api().delete(`/api/memberships/${plan._id}`).set(auth);
    expect((await MembershipPlan.findById(plan._id)).active).toBe(false);
  });
});
