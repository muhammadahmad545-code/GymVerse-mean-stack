/**
 * Makes an existing account an admin. The demo admin cannot change anything on a live site, so this is how
 * the gym owner gets a real admin: register on the site first, then run
 *
 *   npm run make-admin -- owner@example.com
 */
const mongoose = require('mongoose');
const env = require('../src/config/env');
const User = require('../src/models/User');

async function makeAdmin(email) {
  const address = String(email || '').trim().toLowerCase();
  if (!address) throw new Error('Give the email of a registered account: npm run make-admin -- owner@example.com');
  if (env.demoEmails.includes(address)) throw new Error('Demo accounts are shared by every visitor. Use your own account.');
  const user = await User.findOneAndUpdate({ email: address }, { role: 'admin' }, { returnDocument: 'after' });
  if (!user) throw new Error(`No account uses ${address}. Register on the site first.`);
  return user;
}

module.exports = { makeAdmin };

if (require.main === module) {
  (async () => {
    await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
    const user = await makeAdmin(process.argv[2]);
    console.log(`${user.name} <${user.email}> is now an admin. Sign out and in again to see the admin pages.`);
    await mongoose.disconnect();
  })().catch(async (err) => {
    console.error(err.message);
    await mongoose.disconnect();
    process.exit(1);
  });
}
