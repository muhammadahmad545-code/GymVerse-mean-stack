const Payment = require('../src/models/Payment');
const Program = require('../src/models/Program');
const Enrollment = require('../src/models/Enrollment');
const ProgramRequest = require('../src/models/ProgramRequest');
const { Email, Notification } = require('../src/models/misc');
const { api, makeUser, makeAdmin, makeTrainer, programBody } = require('./helpers');

let admin;
let trainer;
beforeEach(async () => {
  admin = await makeAdmin();
  trainer = await makeTrainer();
});

async function publish(overrides = {}) {
  const body = programBody({ price: 2000, sessions: [{ week: 1, day: 1, title: 'Rows and hangs', focus: 'Three sets of eight', minutes: 40 }], ...overrides });
  const { body: made } = await api().post('/api/programs').set(trainer.auth).send(body);
  await api().put(`/api/programs/${made.data._id}/status`).set(trainer.auth).send({ status: 'published' });
  return made.data._id;
}

const enroll = (who, id) => api().post(`/api/programs/${id}/enroll`).set(who.auth);
const open = async (id, who) => (await (who ? api().get(`/api/programs/${id}`).set(who.auth) : api().get(`/api/programs/${id}`))).body.data;
const requests = async () => (await api().get('/api/admin/billing/programs').set(admin.auth)).body.data;
const record = (request, body = {}) => api().post(`/api/admin/billing/programs/${request}/payments`).set(admin.auth).send({ amount: 2000, method: 'cash', ...body });
const summary = async () => (await api().get('/api/admin/billing/summary').set(admin.auth)).body.data;
const voidIt = (id) => api().post(`/api/admin/billing/payments/${id}/void`).set(admin.auth);

describe('a program with a price', () => {
  test('stays locked until the payment is recorded', async () => {
    const id = await publish();
    const member = await makeUser();
    const guest = await open(id);
    expect(guest).toMatchObject({ locked: true, requested: false });
    expect(guest.sessions[0]).toMatchObject({ title: 'Rows and hangs' });
    expect(guest.sessions[0].focus).toBeUndefined();

    const asked = await enroll(member, id);
    expect(asked.status).toBe(202);
    expect(asked.body.data).toEqual({ pending: true });
    // Asking again does not send another email.
    await enroll(member, id);
    expect(await Email.countDocuments({ to: member.user.email })).toBe(1);
    expect(await Notification.countDocuments({ user: admin.user._id, title: 'Program payment to collect' })).toBe(1);
    expect(await Enrollment.countDocuments()).toBe(0);
    expect(await open(id, member)).toMatchObject({ locked: true, requested: true, enrollment: null });
    expect((await api().get('/api/programs/waiting').set(member.auth)).body.data).toMatchObject([{ program: { _id: id, price: 2000 } }]);
    expect((await summary()).waiting).toBe(1);
    expect((await api().get('/api/admin/overview').set(admin.auth)).body.data.counts.waitingPayments).toBe(1);

    const [request] = await requests();
    expect(request.user.email).toBe(member.user.email);
    expect((await record(request._id)).status).toBe(201);
    // A double click cannot count the money twice.
    expect((await record(request._id)).status).toBe(404);
    expect(await Payment.countDocuments()).toBe(1);
    const after = await open(id, member);
    expect(after).toMatchObject({ locked: false, requested: false, paid: true, enrolledCount: 1 });
    expect(after.enrollment).toBeTruthy();
    expect(after.sessions[0].focus).toBe('Three sets of eight');
    expect((await summary()).waiting).toBe(0);
    expect((await summary()).received).toBe(2000);
    expect((await api().get('/api/memberships/mine').set(member.auth)).body.data.payments).toMatchObject([{ kind: 'program', amount: 2000 }]);

    // Paid once: leaving and coming back costs nothing.
    await api().delete(`/api/programs/${id}/enroll`).set(member.auth);
    expect(await open(id, member)).toMatchObject({ locked: false, paid: true, enrollment: null });
    expect((await enroll(member, id)).status).toBe(201);
    expect(await Payment.countDocuments()).toBe(1);
  });

  test('voiding locks it again and paying again brings the progress back', async () => {
    const id = await publish();
    const member = await makeUser();
    await enroll(member, id);
    await record((await requests())[0]._id);
    const session = (await open(id, member)).sessions[0]._id;
    await api().put(`/api/programs/${id}/sessions/${session}`).set(member.auth).send({ done: true });

    const payment = await Payment.findOne();
    const listed = (await api().get('/api/admin/billing/payments').set(admin.auth)).body.data;
    expect(listed[0]).toMatchObject({ kind: 'program', voidable: true });
    expect((await voidIt(payment._id)).status).toBe(200);
    expect((await voidIt(payment._id)).status).toBe(400);
    expect(await open(id, member)).toMatchObject({ locked: true, requested: true, enrollment: null, enrolledCount: 0 });

    await record((await requests())[0]._id);
    const again = await open(id, member);
    expect(again.enrollment.completedSessions).toEqual([session]);
    expect(again.enrollment.status).toBe('completed');
    expect(again.enrolledCount).toBe(1);
  });

  test('a program payment does not get in the way of voiding a membership payment', async () => {
    const MembershipPlan = require('../src/models/MembershipPlan');
    const plan = await MembershipPlan.create({ name: 'Standard', monthlyPrice: 5000, yearlyPrice: 50000 });
    const id = await publish();
    const member = await makeUser();
    await api().post(`/api/admin/billing/members/${member.user._id}/payments`).set(admin.auth).send({ plan: plan._id, billing: 'monthly', amount: 5000, method: 'cash' });
    await enroll(member, id);
    await record((await requests())[0]._id);
    const membership = await Payment.findOne({ kind: 'membership' });
    const listed = (await api().get('/api/admin/billing/payments').set(admin.auth)).body.data;
    expect(listed.map((p) => p.voidable)).toEqual([true, true]);
    expect((await voidIt(membership._id)).status).toBe(200);
    expect((await open(id, member)).enrollment).toBeTruthy();
  });

  test('the member can take the request back, and so can the owner', async () => {
    const id = await publish();
    const member = await makeUser();
    await enroll(member, id);
    await api().delete(`/api/programs/${id}/enroll`).set(member.auth);
    expect(await requests()).toHaveLength(0);
    await enroll(member, id);
    const [request] = await requests();
    expect((await api().delete(`/api/admin/billing/programs/${request._id}`).set(member.auth)).status).toBe(403);
    expect((await api().delete(`/api/admin/billing/programs/${request._id}`).set(admin.auth)).status).toBe(200);
    expect((await open(id, member)).requested).toBe(false);
  });

  test('requests go when the program is taken down, made free or deleted', async () => {
    const id = await publish();
    const member = await makeUser();
    await enroll(member, id);
    await Program.updateOne({ _id: id }, { status: 'draft' });
    expect(await requests()).toHaveLength(0);
    // Now free: it opens straight away.
    await Program.updateOne({ _id: id }, { status: 'published', price: 0 });
    expect(await requests()).toHaveLength(0);
    expect((await enroll(member, id)).status).toBe(201);
    expect(await ProgramRequest.countDocuments()).toBe(0);

    const other = await publish({ title: 'Twelve weeks of barbell basics' });
    await enroll(member, other);
    await api().delete(`/api/programs/${other}`).set(trainer.auth);
    expect(await ProgramRequest.countDocuments()).toBe(0);
  });

  test('saved favourites do not give away the sessions', async () => {
    const id = await publish();
    const member = await makeUser();
    await api().post(`/api/auth/favorites/programs/${id}`).set(member.auth);
    const { body } = await api().get('/api/auth/favorites').set(member.auth);
    expect(body.data.programs).toHaveLength(1);
    expect(body.data.programs[0].sessions).toBeUndefined();
  });
});

describe('a program someone paid for', () => {
  async function bought() {
    const id = await publish();
    const member = await makeUser();
    await enroll(member, id);
    await record((await requests())[0]._id);
    return { id, member };
  }

  test('stays open to them after it is taken down, and cannot be deleted', async () => {
    const { id, member } = await bought();
    for (const status of ['draft', 'hidden']) {
      await Program.updateOne({ _id: id }, { status });
      expect((await open(id, member)).sessions[0].focus).toBe('Three sets of eight');
      expect((await api().get(`/api/programs/${id}`)).status).toBe(404);
      const stranger = await makeUser();
      expect((await api().get(`/api/programs/${id}`).set(stranger.auth)).status).toBe(404);
    }
    await Program.updateOne({ _id: id }, { status: 'published' });
    const refused = await api().delete(`/api/programs/${id}`).set(trainer.auth);
    expect(refused.status).toBe(400);
    expect((await api().delete(`/api/admin/users/${trainer.user._id}`).set(admin.auth)).status).toBe(400);
    expect(await Enrollment.countDocuments()).toBe(1);
    // Once the money is taken back, the program can go.
    await voidIt((await Payment.findOne())._id);
    expect((await api().delete(`/api/programs/${id}`).set(trainer.auth)).status).toBe(200);
  });
});
