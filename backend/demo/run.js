const path = require('node:path');
const { readFileSync } = require('node:fs');
require('dotenv').config({
  path: path.join(__dirname, '../.env'),
  quiet: true,
});

const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { User } = require('../models');
const connectDB = require('../config/db');
const validateEnvironment = require('../config/environment');
const { requireStrongPassword } = require('../utils/accountInput');
const { PREFIX } = require('./marker');

async function grantDemoAccess(slug) {
  if (!/^[a-z]+$/.test(slug || ''))
    throw new Error('Use a demo business slug, such as avenpact.');
  const password = JSON.parse(readFileSync(0, 'utf8')).password;
  requireStrongPassword(password);
  const result = await User.updateOne(
    {
      demoKey: PREFIX + 'business:' + slug,
      role: 'business',
      isActive: true,
      email: slug + '@example.test',
    },
    { $set: { passwordHash: await bcrypt.hash(password, 12) } },
  );
  if (!result.matchedCount)
    throw new Error('Active seeded business not found.');
  console.info('Local demo access configured for ' + slug + '@example.test.');
}

async function main() {
  const [, , command, ...args] = process.argv;
  if (
    process.env.NODE_ENV !== 'development' ||
    args[0] !== '--development' ||
    ([
      'cleanup',
      'cleanup-deccan',
      'cleanup-requirements',
      'cleanup-quotations',
      'cleanup-transactions',
    ].includes(command) &&
      args[1] !== '--confirm')
  ) {
    console.error(
      'Demo commands require NODE_ENV=development and --development. Cleanup also requires --confirm.',
    );
    process.exitCode = 1;
    return;
  }
  try {
    validateEnvironment();
    await connectDB();
    if (command === 'seed')
      console.info(JSON.stringify(await require('./seed')()));
    else if (command === 'cleanup')
      console.info(JSON.stringify(await require('./cleanup')()));
    else if (command === 'seed-deccan')
      console.info(JSON.stringify(await require('./deccan').seedDeccan()));
    else if (command === 'cleanup-deccan')
      console.info(
        JSON.stringify(
          await require('./cleanup')(require('./deccan').deccanFilter),
        ),
      );
    else if (command === 'seed-requirements')
      console.info(JSON.stringify(await require('./requirements')()));
    else if (command === 'cleanup-requirements')
      console.info(
        JSON.stringify(
          await require('./cleanup')({
            $regex: /^wastematch-demo-v1:requirements:/,
          }),
        ),
      );
    else if (command === 'seed-quotations')
      console.info(
        JSON.stringify(await require('./quotations').seedQuotations()),
      );
    else if (command === 'cleanup-quotations')
      console.info(
        JSON.stringify(
          await require('./cleanup')({
            $regex: require('./quotations').marker,
          }),
        ),
      );
    else if (command === 'seed-transactions')
      console.info(
        JSON.stringify(await require('./transactions').seedTransactions()),
      );
    else if (command === 'cleanup-transactions')
      console.info(
        JSON.stringify(await require('./transactions').cleanupTransactions()),
      );
    else if (command === 'access') await grantDemoAccess(args[1]);
    else throw new Error('Unknown demo command.');
  } catch (error) {
    console.error(
      error.isOperational
        ? error.message
        : 'Demo command failed. No credentials were printed.',
    );
    if (error.code === 11000)
      console.error('A unique field conflicts with an existing record.');
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {
      process.exitCode = 1;
    });
  }
}

void main();
