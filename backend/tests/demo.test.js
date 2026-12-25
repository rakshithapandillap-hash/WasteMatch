const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { businesses, listings } = require('../demo/dataset');
const { MATERIAL_CATEGORIES } = require('../config/constants');
const { MaterialListing } = require('../models');
const mongoose = require('mongoose');
const sharp = require('sharp');

test('demo catalog has validated listings, balanced material types and safe fictional accounts', async () => {
  const accounts = businesses();
  const lots = listings(new Date('2026-01-01T00:00:00.000Z'));
  assert.equal(accounts.length, 20);
  assert.equal(new Set(accounts.map((row) => row.email)).size, 20);
  assert.ok(
    accounts.every(
      (row) =>
        row.email.endsWith('@example.test') &&
        !row.gstin &&
        row.role === 'business',
    ),
  );
  assert.equal(
    accounts.filter((row) => row.reviewStatus === 'approved').length,
    16,
  );
  assert.equal(lots.length, 120);
  assert.deepEqual(
    Object.fromEntries(
      MATERIAL_CATEGORIES.map((category) => [
        category,
        lots.filter((row) => row.category === category).length,
      ]),
    ),
    Object.fromEntries(MATERIAL_CATEGORIES.map((category) => [category, 20])),
  );
  assert.deepEqual(
    ['sale', 'exchange', 'donation'].map(
      (type) => lots.filter((row) => row.transactionMode === type).length,
    ),
    [80, 25, 15],
  );
  const photos = new Set(
    lots.flatMap((row) => row.images.map(({ url }) => path.basename(url))),
  );
  assert.equal(photos.size, 42);
  for (const row of lots) {
    const lot = new MaterialListing({
      ...row,
      supplier: new mongoose.Types.ObjectId(),
    });
    await lot.validate();
  }
  for (const filename of photos) {
    const file = path.resolve(__dirname, '../demo/assets', filename);
    assert.ok(fs.statSync(file).size > 0);
    assert.equal((await sharp(file).metadata()).format, 'webp');
  }
});

test('seed and cleanup reject production before connecting to MongoDB', () => {
  const script = path.resolve(__dirname, '../demo/run.js');
  for (const command of ['seed', 'cleanup']) {
    const result = spawnSync(
      process.execPath,
      [script, command, '--development', '--confirm'],
      {
        env: {
          ...process.env,
          NODE_ENV: 'production',
          MONGODB_URI: 'must-not-be-used',
        },
        encoding: 'utf8',
        timeout: 15000,
      },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /require NODE_ENV=development/);
    assert.doesNotMatch(
      result.stdout + result.stderr,
      /must-not-be-used|MongoDB connected/,
    );
  }
});
