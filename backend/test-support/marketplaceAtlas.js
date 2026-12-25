const { randomBytes } = require('node:crypto');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs/promises');
const { once } = require('node:events');
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const configureMongoDns = require('../config/mongoDns');

async function openMarketplaceFixture(
  origin = 'http://localhost:5173',
  port = 0,
) {
  const database = 'wastematch_qa_p5_' + randomBytes(5).toString('hex');
  const config = dotenv.parse(
    await fs.readFile(path.resolve(__dirname, '../.env')),
  );
  const storage = await fs.mkdtemp(
    path.join(os.tmpdir(), 'wastematch-market-'),
  );
  Object.assign(process.env, {
    JWT_SECRET: randomBytes(32).toString('hex'),
    NODE_ENV: 'test',
    CLIENT_URL: origin,
    MATERIAL_UPLOAD_DIR: storage,
  });
  const { User, MaterialListing, SavedMaterial } = require('../models');
  try {
    configureMongoDns({ ...config, ...process.env });
    await mongoose.connect(config.MONGODB_URI, {
      dbName: database,
      serverSelectionTimeoutMS: 6000,
    });
    await Promise.all([
      User.init(),
      MaterialListing.init(),
      SavedMaterial.init(),
    ]);
    const password = randomBytes(20).toString('hex');
    const passwordHash = await bcrypt.hash(password, 4);
    const name = 'Phase 5 isolated QA business';
    async function account(email, reviewStatus, isActive = true) {
      return User.create({
        fullName: 'QA Fixture',
        email: email + '@example.test',
        phone: '9876543210',
        businessName: name + ' ' + email,
        passwordHash,
        reviewStatus,
        isActive,
        reviewNotes: 'Private QA review notes',
        gstin: '29ABCDE1234F1Z5',
      });
    }
    const approved = await account('supplier', 'approved');
    const pending = await account('pending', 'pending');
    const other = await account('other', 'approved');
    const inactive = await account('inactive', 'approved', false);
    const app = require('../app');
    const server = app.listen(port, '127.0.0.1');
    await once(server, 'listening');
    return {
      database,
      storage,
      server,
      password,
      approved,
      pending,
      other,
      inactive,
      origin,
      url: `http://127.0.0.1:${server.address().port}`,
      async close() {
        if (server.listening)
          await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
          });
        try {
          // This database name was randomly generated for this fixture only.
          if (mongoose.connection.name !== database)
            throw new Error('QA database scope mismatch');
          await mongoose.connection.dropDatabase();
        } finally {
          await mongoose.disconnect();
        }
      },
    };
  } catch (error) {
    if (
      mongoose.connection.readyState === 1 &&
      mongoose.connection.name === database
    )
      await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
    // Report only the driver error category and code; messages may contain connection details.
    const category = /^[a-zA-Z]+Error$/.test(error?.name || '')
      ? error.name
      : 'Error';
    const rawCode = error?.code ?? error?.cause?.code;
    const code =
      typeof rawCode === 'number' ||
      /^[A-Z][A-Z0-9_]{1,30}$/.test(rawCode || '')
        ? rawCode
        : 'unknown';
    throw new Error(
      'Could not start the isolated marketplace database (' +
        category +
        ', ' +
        code +
        ')',
    );
  }
}

module.exports = openMarketplaceFixture;
