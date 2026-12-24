/**
 * Fills a database with GymVerse's starting content. Safe to run again: it only adds what is
 * missing, so it never overwrites changes made on the site.
 *
 *   npm run seed            uses MONGODB_URI from .env
 *   npm run seed -- --reset empties the database first: never use on real data. A database that is not
 *                           on this computer also needs --yes.
 */
const crypto = require('crypto');
const mongoose = require('mongoose');
const env = require('../src/config/env');
const User = require('../src/models/User');
const Trainer = require('../src/models/Trainer');
const Program = require('../src/models/Program');
const Enrollment = require('../src/models/Enrollment');
const ProgramRequest = require('../src/models/ProgramRequest');
const Review = require('../src/models/Review');
const MembershipPlan = require('../src/models/MembershipPlan');
const Payment = require('../src/models/Payment');
const Message = require('../src/models/Message');
const Post = require('../src/models/Post');
const { ExercisePlan, DietPlan } = require('../src/models/Plan');
const { Subscriber, Referral, Notification } = require('../src/models/misc');
const data = require('./seed-data');

// The demo password is public on purpose (it is shown on the login page). Demo accounts cannot
// change their password, email or role, and admins cannot suspend or delete them.
const DEMO_PASSWORD = 'GymVerse123';

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const daysAgo = (n) => new Date(Date.now() - n * 86400000);

/** Most sample members have paid; one is waiting to pay, one ends in two days and one has ended. */
function sampleMembership(i, plan) {
  const billing = i % 2 ? 'yearly' : 'monthly';
  if (i === 5) return { plan, billing, status: 'pending' };
  const renewsAt = i === 4 ? daysAgo(5) : i === 2 ? daysAgo(-2) : daysAgo(-20 - i);
  return { plan, billing, status: 'active', startedAt: daysAgo(40 + i * 7), renewsAt };
}

/** Writes the payment behind each paid sample membership, once. */
async function samplePayments(people, plans, admin) {
  const byId = new Map(Object.values(plans).map((p) => [String(p._id), p]));
  for (const [i, person] of people.entries()) {
    const { plan: planId, billing, status, renewsAt } = person.membership || {};
    const plan = byId.get(String(planId));
    if (status !== 'active' || !plan || (await Payment.exists({ user: person._id }))) continue;
    const from = new Date(renewsAt.getTime() - (billing === 'yearly' ? 365 : 30) * 86400000);
    const created = daysAgo(i + 1);
    await Payment.create({
      user: person._id,
      memberName: person.name,
      plan: plan._id,
      planName: plan.name,
      billing,
      amount: billing === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice,
      currency: plan.currency,
      method: i % 3 === 2 ? 'bank' : 'cash',
      from,
      until: renewsAt,
      recordedBy: admin._id,
      createdAt: created,
      updatedAt: created,
    });
  }
}

async function upsertUser(fields) {
  const existing = await User.findOne({ email: fields.email });
  if (existing) return existing;
  // Only the three demo accounts are open to visitors. Every other sample person gets a password nobody knows.
  const password = env.demoEmails.includes(fields.email) ? DEMO_PASSWORD : `${crypto.randomBytes(24).toString('base64url')}a1`;
  return User.create({ password, emailVerified: true, ...fields });
}

async function seed({ log = console.log } = {}) {
  for (const p of data.plans) {
    if (!(await MembershipPlan.exists({ name: p.name }))) await MembershipPlan.create(p);
  }
  const plans = Object.fromEntries((await MembershipPlan.find()).map((p) => [p.name, p]));

  const admin = await upsertUser(data.people.admin);
  const member = await upsertUser({
    ...data.people.member,
    membership: { plan: plans.Standard._id, billing: 'monthly', status: 'active', startedAt: daysAgo(20), renewsAt: daysAgo(-10) },
  });

  // Trainers: approved profiles linked to trainer accounts.
  const trainerByKey = {};
  const userByKey = { admin, member };
  for (const t of data.trainers) {
    const { key, name, email, ...profile } = t;
    const user = await upsertUser({ name, email, role: 'trainer' });
    userByKey[key] = user;
    let trainer = await Trainer.findOne({ user: user._id });
    if (!trainer) trainer = await Trainer.create({ ...profile, user: user._id, status: 'approved', reviewedBy: admin._id, reviewedAt: daysAgo(60) });
    trainerByKey[key] = trainer;
  }

  // A pending application, so the admin approval queue has something real to review.
  const applicant = await upsertUser({ name: 'Danish Ali', email: 'danish.ali@gymverse.demo', goal: 'get-stronger' });
  if (!(await Trainer.exists({ user: applicant._id }))) {
    await Trainer.create({
      user: applicant._id,
      headline: 'CrossFit coach focused on safe, scalable workouts',
      bio: 'Level 1 CrossFit trainer with four years of coaching group classes. I want to help GymVerse members train hard while keeping their form clean and their joints happy.',
      specialties: ['crossfit', 'cardio'],
      experienceYears: 4,
      certifications: ['CrossFit Level 1'],
      hourlyRate: 3000,
      city: 'Lahore',
      status: 'pending',
    });
  }

  const programByTitle = {};
  for (const p of data.programs) {
    const { trainer, ...fields } = p;
    let program = await Program.findOne({ title: fields.title });
    if (!program) program = await Program.create({ ...fields, trainer: trainerByKey[trainer]._id, status: 'published' });
    programByTitle[program.title] = program;
  }

  for (const p of data.exercisePlans) {
    const { trainer, ...fields } = p;
    if (!(await ExercisePlan.exists({ title: fields.title }))) await ExercisePlan.create({ ...fields, trainer: trainerByKey[trainer]._id, status: 'published' });
  }
  for (const p of data.dietPlans) {
    const { trainer, ...fields } = p;
    if (!(await DietPlan.exists({ title: fields.title }))) await DietPlan.create({ ...fields, trainer: trainerByKey[trainer]._id, status: 'published' });
  }

  for (const [i, p] of data.posts.entries()) {
    const { author, ...fields } = p;
    if (!(await Post.exists({ slug: slug(fields.title) }))) {
      await Post.create({ ...fields, author: userByKey[author]._id, slug: slug(fields.title), status: 'published', publishedAt: daysAgo(30 - i * 5) });
    }
  }

  // Member activity: a few members enrolled and reviewing, so ratings and counts are real.
  const members = [member];
  const memberNames = ['Fatima Noor', 'Ahmed Raza', 'Maryam Iqbal', 'Omar Farooq', 'Ayan Khan', 'Mehwish Butt'];
  for (const [i, name] of memberNames.entries()) {
    const email = `${slug(name).replace('-', '.')}@gymverse.demo`;
    const planName = ['Basic', 'Standard', 'Premium'][i % 3];
    members.push(
      await upsertUser({
        name,
        email,
        goal: ['lose-weight', 'build-muscle', 'stay-healthy'][i % 3],
        referredBy: i === 0 ? member._id : undefined,
        membership: sampleMembership(i, plans[planName]._id),
      }),
    );
  }
  if (!(await Referral.exists({ referred: members[1]._id }))) {
    await Referral.create({ referrer: member._id, referred: members[1]._id, rewardDays: 14 });
    await User.updateOne({ _id: member._id }, { $inc: { rewardDays: 14 } });
  }

  await samplePayments(members, plans, admin);

  const reviewsText = [
    [5, 'Clear plan, and I finally did my first pull-up in week seven.'],
    [5, 'Every session was explained well. Loved the weekly tests.'],
    [4, 'Hard but fair. I would like a little more variety in the later weeks.'],
    [5, 'Best coach I have trained with. Patient and very precise.'],
    [4, 'Great energy in every class, I always leave smiling.'],
  ];
  const enrollPlan = [
    ['Eight weeks to your first pull-up', [0, 1, 2]],
    ['Starting Strength: the first 12 weeks', [0, 3]],
    ['Fight Fit: six weeks of boxing conditioning', [2, 4]],
    ['Desk Reset: 30 days of mobility', [1, 5, 6]],
    ['Lean in 12: fat loss you can keep', [3, 4]],
  ];
  for (const [title, who] of enrollPlan) {
    const program = programByTitle[title];
    for (const [j, idx] of who.entries()) {
      const user = members[idx];
      if (await Enrollment.exists({ user: user._id, program: program._id })) continue;
      const doneCount = Math.min(program.sessions.length, 3 + j * 4);
      await Enrollment.create({ user: user._id, program: program._id, completedSessions: program.sessions.slice(0, doneCount).map((s) => s._id) });
      await Program.updateOne({ _id: program._id }, { $inc: { enrolledCount: 1 } });
      if (idx !== 0) {
        const [rating, comment] = reviewsText[(idx + j) % reviewsText.length];
        await Review.updateOne({ user: user._id, targetType: 'Program', target: program._id }, { rating, comment }, { upsert: true });
        await Review.updateOne({ user: user._id, targetType: 'Trainer', target: program.trainer }, { rating, comment }, { upsert: true });
      }
    }
  }
  // One member who asked for a paid program, so the front desk page has something to record.
  const wanted = programByTitle['Hypertrophy block: upper/lower split'];
  const asking = members[3];
  if (!(await Enrollment.exists({ user: asking._id, program: wanted._id }))) {
    await ProgramRequest.updateOne({ user: asking._id, program: wanted._id }, { $setOnInsert: { user: asking._id, program: wanted._id } }, { upsert: true });
  }

  for (const program of Object.values(programByTitle)) await Review.refreshRating('Program', program._id);
  for (const trainer of Object.values(trainerByKey)) await Review.refreshRating('Trainer', trainer._id);

  if (!(await Message.exists({ to: 'gym' }))) {
    await Message.create([
      { to: 'gym', name: 'Kashif Mehmood', email: 'kashif@example.com', subject: 'Ladies-only hours?', body: 'Hi, does the gym have ladies-only hours? My wife would like to join with me.', status: 'new' },
      { to: 'gym', name: 'Nida Shah', email: 'nida@example.com', subject: 'Student discount', body: 'Do you offer a discount for university students on the Standard plan?', status: 'new' },
      { to: 'trainer', trainer: trainerByKey.trainer._id, from: member._id, name: member.name, email: member.email, subject: 'Deadlift form check', body: 'My lower back gets tired after deadlifts. Could you check my form on Thursday?', status: 'new' },
    ]);
  }

  for (const email of ['reader.one@example.com', 'reader.two@example.com', member.email]) {
    if (!(await Subscriber.exists({ email }))) await Subscriber.create({ email, source: 'seed' });
  }

  if (!(await Notification.exists({ user: member._id }))) {
    await Notification.create([
      { user: member._id, title: 'Welcome to GymVerse', body: 'Pick a program and tick off your first session today.', link: '/programs' },
      { user: member._id, title: 'Fatima Noor joined with your code', body: 'You both earned 14 free membership days.', link: '/dashboard/referrals' },
    ]);
  }

  log(`Seeded: ${await User.countDocuments()} users, ${await Trainer.countDocuments()} trainers, ${await Program.countDocuments()} programs, ${await Post.countDocuments()} posts.`);
}

module.exports = { seed, DEMO_PASSWORD };

if (require.main === module) {
  (async () => {
    const reset = process.argv.includes('--reset');
    // Sample people and public demo passwords must never land in a real gym's database by accident.
    if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(env.mongoUri) && !process.argv.includes('--yes')) {
      throw new Error(`This database is not on this computer. ${reset ? '--reset would delete everything in it' : 'Seeding adds sample people and demo logins to it'}. Add --yes if you really mean it.`);
    }
    await mongoose.connect(env.mongoUri);
    if (reset) {
      await mongoose.connection.dropDatabase();
      console.log('Database emptied.');
    }
    await seed();
    await mongoose.disconnect();
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
