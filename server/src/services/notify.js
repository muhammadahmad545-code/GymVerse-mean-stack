const { Notification } = require('../models/misc');
const User = require('../models/User');

/** Adds an in-app notification for one user. Never throws. */
async function notify(userId, title, body, link) {
  try {
    await Notification.create({ user: userId, title, body, link });
  } catch {
    // A notification is a nice-to-have; the action that caused it has already succeeded.
  }
}

/** Notifies every admin, for things waiting for review. */
async function notifyAdmins(title, body, link) {
  const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
  await Promise.all(admins.map((a) => notify(a._id, title, body, link)));
}

module.exports = { notify, notifyAdmins };
