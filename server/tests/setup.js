/** Each test file gets its own empty database on the shared in-memory server. */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.CLIENT_URL = 'http://localhost:4200';
const mongoose = require('mongoose');

beforeAll(async () => {
  const name = `t${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
  // Jest cannot run the driver's dynamic import('os'), so hand it the module directly.
  await mongoose.connect(process.env.MONGODB_URI, { dbName: name, runtimeAdapters: { os: require('os') } });
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});

// Every test starts with empty collections, so tests never depend on each other.
beforeEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
