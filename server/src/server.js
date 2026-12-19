/**
 * Starts GymVerse: connects to MongoDB, then listens for requests.
 */
const mongoose = require('mongoose');
const env = require('./config/env');
const app = require('./app');

async function start() {
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected (${mongoose.connection.name})`);
  const server = app.listen(env.port, () => console.log(`GymVerse API on http://localhost:${env.port}/api`));

  const stop = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

start().catch((err) => {
  console.error('GymVerse could not start:', err.message);
  process.exit(1);
});
