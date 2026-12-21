/**
 * Runs GymVerse with a throwaway in-memory MongoDB, seeded with the starting content.
 * Nothing to install or sign up for: `npm run dev:memory`. Data is lost when it stops.
 */
process.env.NODE_ENV ||= 'development';
const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  const mongo = await MongoMemoryServer.create({ instance: { dbName: 'gymverse' } });
  process.env.MONGODB_URI = mongo.getUri('gymverse');
  const mongoose = require('mongoose');
  const { seed } = require('./seed');
  await mongoose.connect(process.env.MONGODB_URI);
  await seed();
  await mongoose.disconnect();
  require('../src/server');
  const stop = async () => {
    await mongo.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})();
