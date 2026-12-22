const { api, makeUser, makeAdmin } = require('./helpers');

const valid = {
  tagline: 'Strong people, friendly floor.',
  city: 'Karachi, Pakistan',
  area: 'Clifton Block 5, Karachi',
  hours: [
    { days: 'Every day', time: '7:00 am to 10:00 pm' },
  ],
  map: { lat: 24.8138, lng: 67.0299 },
};

describe('site settings', () => {
  test('anyone can read them, with sensible defaults before an admin saves', async () => {
    const res = await api().get('/api/settings');
    expect(res.status).toBe(200);
    expect(res.body.data.area).toBe('Gulberg III, Lahore');
    expect(res.body.data.hours.length).toBeGreaterThan(0);
    expect(res.body.data.map).toMatchObject({ lat: expect.any(Number), lng: expect.any(Number) });
    expect(res.body.data.updatedAt).toBeNull();
  });

  test('an admin saves them and everyone sees the change', async () => {
    const { auth } = await makeAdmin();
    const res = await api().put('/api/settings').set(auth).send({ ...valid, role: 'admin', key: 'other' });
    expect(res.status).toBe(200);
    const read = (await api().get('/api/settings')).body.data;
    expect(read).toMatchObject(valid);
    expect(read.key).toBeUndefined();
    expect(read.updatedAt).toEqual(expect.any(String));
  });

  test('members and visitors cannot change them', async () => {
    const { auth } = await makeUser();
    expect((await api().put('/api/settings').set(auth).send(valid)).status).toBe(403);
    expect((await api().put('/api/settings').send(valid)).status).toBe(401);
    expect((await api().get('/api/settings')).body.data.area).toBe('Gulberg III, Lahore');
  });

  test('bad values are refused field by field', async () => {
    const { auth } = await makeAdmin();
    const res = await api()
      .put('/api/settings')
      .set(auth)
      .send({ ...valid, tagline: 'x', hours: [], map: { lat: 200, lng: 'east' } });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors)).toEqual(expect.arrayContaining(['tagline', 'hours', 'map.lat', 'map.lng']));
    const row = await api().put('/api/settings').set(auth).send({ ...valid, hours: [{ days: 'Monday', time: '' }] });
    expect(row.status).toBe(400);
    expect(row.body.errors['hours[0].time']).toBeDefined();
  });

  test('the time zone is saved, kept when left out, and must be a real one', async () => {
    const { auth } = await makeAdmin();
    const put = (body) => api().put('/api/settings').set(auth).send(body);
    expect((await api().get('/api/settings')).body.data.timezone).toBe('Asia/Karachi');
    expect((await put({ ...valid, timezone: 'Asia/Dubai' })).body.data.timezone).toBe('Asia/Dubai');
    expect((await put(valid)).body.data.timezone).toBe('Asia/Dubai');
    const bad = await put({ ...valid, timezone: 'Moon/Crater' });
    expect(bad.status).toBe(400);
    expect(bad.body.errors.timezone).toBeDefined();
  });
});
