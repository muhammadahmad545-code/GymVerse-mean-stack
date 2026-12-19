/** Shortcuts for tests: make users of each role and call the API as them. */
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Trainer = require('../src/models/Trainer');
const { signToken } = require('../src/middlewares/auth');

let n = 0;
const api = () => request(app);

async function makeUser(overrides = {}) {
  n += 1;
  const user = await User.create({ name: `User ${n}`, email: `user${n}@test.dev`, password: 'Password1', ...overrides });
  return { user, token: signToken(user), auth: { Authorization: `Bearer ${signToken(user)}` } };
}

const makeAdmin = (o) => makeUser({ role: 'admin', ...o });

async function makeTrainer(overrides = {}, status = 'approved') {
  const u = await makeUser({ role: status === 'approved' ? 'trainer' : 'member' });
  const trainer = await Trainer.create({
    user: u.user._id,
    headline: 'Strength coach for busy people',
    bio: 'I have coached strength and conditioning for ten years, from beginners to competitive lifters.',
    specialties: ['strength'],
    experienceYears: 10,
    status,
    ...overrides,
  });
  return { ...u, trainer };
}

const programBody = (o = {}) => ({
  title: 'Eight weeks to your first pull-up',
  summary: 'A simple plan that builds the back and grip strength for a strict pull-up.',
  description: 'Three sessions a week of rows, hangs, negatives and assisted pull-ups, with a test at the end of every second week.',
  category: 'strength',
  level: 'beginner',
  weeks: 8,
  sessionsPerWeek: 3,
  price: 0,
  sessions: [
    { week: 1, day: 1, title: 'Rows and hangs', minutes: 40 },
    { week: 1, day: 3, title: 'Negatives', minutes: 35 },
  ],
  ...o,
});

module.exports = { api, makeUser, makeAdmin, makeTrainer, programBody };
