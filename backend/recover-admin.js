const path = require('node:path');
const { readFileSync } = require('node:fs');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
const connectDB = require('./config/db');
const validateEnvironment = require('./config/environment');
const { recoverAdmin, listAdmins } = require('./utils/rotateAdmin');

async function main() {
  try {
    const mode = process.argv[2];
    if (mode !== '--list' && mode !== '--recover') {
      throw new Error('Invalid maintenance command');
    }
    validateEnvironment();
    await connectDB();
    if (mode === '--list') {
      const admins = await listAdmins();
      if (!admins.length) console.info('No administrator accounts found.');
      for (const { email, role, isActive } of admins) {
        console.info(JSON.stringify({ email, role, isActive }));
      }
      if (!admins.some((admin) => admin.isActive)) process.exitCode = 1;
      return;
    }
    const { targetEmail, confirmation, newPassword } = JSON.parse(
      readFileSync(0, 'utf8'),
    );
    await recoverAdmin({ targetEmail, confirmation, newPassword });
    console.info(
      'Administrator credentials recovered and previous sessions revoked.',
    );
  } catch (error) {
    console.error(
      error.isOperational
        ? error.message
        : error.code === 11000
          ? 'The requested email is already assigned. No account was changed.'
          : 'Administrator recovery failed. Check the local configuration.',
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {
      process.exitCode = 1;
    });
  }
}

void main();
