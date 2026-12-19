/** Starts one in-memory MongoDB for the whole test run. */
const { MongoMemoryServer } = require('mongodb-memory-server');

module.exports = async () => {
  const mongo = await MongoMemoryServer.create();
  global.__MONGO__ = mongo;
  process.env.MONGODB_URI = mongo.getUri();
};
