const path = require('node:path');
const { readFileSync } = require('node:fs');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });
const connectDB = require('./config/db');
const validateEnvironment = require('./config/environment');
const rotateAdmin = require('./utils/rotateAdmin');

async function main() {
  try {
    const input = JSON.parse(readFileSync(0, 'utf8'));
    validateEnvironment();
    await connectDB();
    await rotateAdmin({ ...input, newEmail: 'admin@wastematch.example' });
    console.info(
      'Administrator credentials rotated and previous sessions revoked.',
    );
  } catch (error) {
    console.error(
      error.isOperational
        ? error.message
        : error.code === 11000
          ? 'The requested email is already assigned. No account was changed.'
          : 'Administrator rotation failed. Check the local configuration.',
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {
      process.exitCode = 1;
    });
  }
}

void main();
