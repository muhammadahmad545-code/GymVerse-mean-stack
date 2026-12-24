/**
 * Puts a backup made by `npm run backup` into an empty database:
 *
 *   MONGODB_URI="<address of an empty database>" npm run restore -- <backup folder>
 *
 * It refuses a database that already holds anything, so it can never overwrite newer records.
 */
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const mongoose = require('mongoose');
const env = require('../src/config/env');

const { EJSON } = mongoose.mongo.BSON;

async function restore(db, folder) {
  const files = fs.readdirSync(folder).filter((f) => f.endsWith('.jsonl'));
  if (!files.length) throw new Error(`No backup files in ${folder}.`);
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    if (!name.startsWith('system.') && (await db.collection(name).estimatedDocumentCount())) {
      throw new Error(`This database already holds records ("${name}"). Restore into an empty one.`);
    }
  }
  const counts = {};
  for (const file of files) {
    const name = file.slice(0, -'.jsonl'.length);
    counts[name] = 0;
    let batch = [];
    const flush = async () => {
      if (batch.length) await db.collection(name).insertMany(batch);
      counts[name] += batch.length;
      batch = [];
    };
    for await (const line of readline.createInterface({ input: fs.createReadStream(path.join(folder, file)), crlfDelay: Infinity })) {
      if (!line) continue;
      batch.push(EJSON.parse(line, { relaxed: false }));
      if (batch.length === 20) await flush();
    }
    await flush();
  }
  return counts;
}

module.exports = { restore };

if (require.main === module) {
  (async () => {
    if (!process.argv[2]) throw new Error('Give the backup folder: npm run restore -- <folder>');
    await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
    const counts = await restore(mongoose.connection.db, path.resolve(process.argv[2]));
    console.log(`Restored ${Object.values(counts).reduce((a, b) => a + b, 0)} records into "${mongoose.connection.name}". Start the server once to rebuild the indexes.`);
    await mongoose.disconnect();
  })().catch(async (err) => {
    console.error(err.message);
    await mongoose.disconnect();
    process.exit(1);
  });
}
