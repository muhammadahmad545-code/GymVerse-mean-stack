/**
 * Copies the whole database to files on this computer. Free database plans keep no backups, so run
 * this now and then (weekly is sensible):
 *
 *   MONGODB_URI="<the live address>" npm run backup
 *
 * The copy goes to ~/gymverse-backups (or BACKUP_DIR), outside the project, because it holds members'
 * names, emails and payments. Keep it private. `npm run restore -- <folder>` puts it back.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const env = require('../src/config/env');

const { EJSON } = mongoose.mongo.BSON;

async function backup(db, folder) {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const counts = {};
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    if (name.startsWith('system.')) continue;
    const file = fs.openSync(path.join(folder, `${name}.jsonl`), 'w', 0o600);
    counts[name] = 0;
    // One document a line, so large collections (pictures) never sit in memory all at once.
    for await (const doc of db.collection(name).find()) {
      fs.writeSync(file, `${EJSON.stringify(doc, { relaxed: false })}\n`);
      counts[name] += 1;
    }
    fs.closeSync(file);
  }
  return counts;
}

module.exports = { backup };

if (require.main === module) {
  (async () => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const folder = path.join(process.env.BACKUP_DIR || path.join(os.homedir(), 'gymverse-backups'), stamp);
    await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
    const counts = await backup(mongoose.connection.db, folder);
    console.log(`Saved ${Object.values(counts).reduce((a, b) => a + b, 0)} records from "${mongoose.connection.name}" to ${folder}`);
    await mongoose.disconnect();
  })().catch(async (err) => {
    console.error(err.message);
    await mongoose.disconnect();
    process.exit(1);
  });
}
