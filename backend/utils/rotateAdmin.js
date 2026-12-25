const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { User, AuditLog } = require('../models');
const AppError = require('./AppError');
const {
  normalizeEmail,
  requireStrongPassword,
  validPassword,
} = require('./accountInput');

async function rotateAdmin({
  currentEmail,
  currentPassword,
  newEmail,
  newPassword,
}) {
  const email = normalizeEmail(currentEmail);
  const nextEmail = normalizeEmail(newEmail);
  requireStrongPassword(newPassword);
  if (!validPassword(currentPassword) || currentPassword === newPassword) {
    throw new AppError(
      'Provide the current password and choose a different new password.',
    );
  }
  const admin = await User.findOne({
    email,
    role: 'admin',
    isActive: true,
  }).select('+passwordHash +sessionVersion');
  if (!admin || !(await bcrypt.compare(currentPassword, admin.passwordHash))) {
    throw new AppError('Could not verify the active administrator.', 401);
  }
  await updateCredentials(admin, nextEmail, newPassword, 'rotated');
}

function listAdmins() {
  return User.find({ role: 'admin' }, 'email role isActive -_id')
    .sort({ email: 1 })
    .lean();
}

async function recoverAdmin({ targetEmail, confirmation, newPassword }) {
  if (typeof targetEmail !== 'string' || targetEmail !== confirmation) {
    throw new AppError('Administrator confirmation did not match.');
  }
  const email = normalizeEmail(targetEmail);
  requireStrongPassword(newPassword);
  const admin = await User.findOne({
    email,
    role: 'admin',
    isActive: true,
  }).select('+passwordHash');
  if (!admin)
    throw new AppError('No active administrator matches that email.', 404);
  await updateCredentials(
    admin,
    'admin@wastematch.example',
    newPassword,
    'recovered',
  );
}

async function updateCredentials(admin, nextEmail, newPassword, operation) {
  const hash = await bcrypt.hash(newPassword, 12);
  await mongoose.connection.transaction(async (session) => {
    const changed = await User.updateOne(
      {
        _id: admin._id,
        email: admin.email,
        role: 'admin',
        isActive: true,
        passwordHash: admin.passwordHash,
        __v: admin.__v ?? { $exists: false },
      },
      {
        $set: { email: nextEmail, passwordHash: hash },
        $inc: { sessionVersion: 1, __v: 1 },
      },
      { session, runValidators: true },
    );
    if (!changed.modifiedCount)
      throw new AppError(
        'Administrator changed. Restart credential maintenance.',
        409,
      );
    await AuditLog.create(
      [
        {
          actor: admin._id,
          actorRole: 'admin',
          action: `admin_credentials_${operation}`,
          entityType: 'User',
          entityId: admin._id,
          summary: `Administrator credentials ${operation} and previous sessions revoked`,
        },
      ],
      { session },
    );
  });
}

module.exports = rotateAdmin;
module.exports.recoverAdmin = recoverAdmin;
module.exports.listAdmins = listAdmins;
