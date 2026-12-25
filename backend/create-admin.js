const path = require('node:path');
const { readFileSync } = require('node:fs');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const validateEnvironment = require('./config/environment');
const User = require('./models/User');
const {
  normalizeEmail,
  requireStrongPassword,
} = require('./utils/accountInput');

async function main() {
  try {
    const { email, password, fullName, phone } = JSON.parse(
      readFileSync(0, 'utf8'),
    );
    const normalizedEmail = normalizeEmail(email);
    requireStrongPassword(password);
    validateEnvironment();
    await connectDB();
    if (await User.exists({ email: normalizedEmail })) {
      console.error(
        'An account already exists for that email. No account was changed.',
      );
      process.exitCode = 1;
      return;
    }
    await User.create({
      fullName,
      email: normalizedEmail,
      phone,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'admin',
    });
    console.info('Administrator account created.');
  } catch (error) {
    if (error.isOperational) console.error(error.message);
    else if (error.code === 11000)
      console.error('An account already exists for that email.');
    else
      console.error(
        'Could not create the administrator. Check the local configuration, name and phone format.',
      );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {
      process.exitCode = 1;
    });
  }
}

void main();
