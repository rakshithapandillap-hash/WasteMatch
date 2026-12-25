const assert = require('node:assert/strict');
const { URLSearchParams } = require('node:url');
const { before, after, test } = require('node:test');
const { Types } = require('mongoose');
const { User, MaterialListing, SavedMaterial, AuditLog } = require('../models');
const { publicQuery } = require('../utils/materialInput');
const publicPipeline = require('../utils/publicMaterials');
const configureMongoDns = require('../config/mongoDns');
const cleanup = require('../demo/cleanup');
const { seedDeccan, deccanLots, deccanFilter } = require('../demo/deccan');
const openMarketplaceFixture = require('../test-support/marketplaceAtlas');

const DECCAN_ID = new (require('mongoose').Types.ObjectId)().toHexString();
const DECCAN_NAME = 'Isolated demo business';

test('sort validation requires comparable units and keeps tracking harmless', () => {
  assert.deepEqual(publicQuery({ sort: 'oldest' }).sort, {
    createdAt: 1,
    _id: 1,
  });
  assert.deepEqual(publicQuery({ sort: 'updated' }).sort, {
    updatedAt: -1,
    _id: -1,
  });
  for (const sort of [
    'price-asc',
    'price-desc',
    'quantity-asc',
    'quantity-desc',
  ]) {
    assert.throws(() => publicQuery({ sort }), /Select a unit/);
  }
  assert.equal(
    publicQuery({ sort: 'price-asc', unit: 'kg', utm_source: 'test' }).filter
      .transactionMode,
    'sale',
  );
  assert.equal(
    publicQuery({ sort: 'quantity-desc', unit: 'kg', mode: 'exchange' }).filter
      .transactionMode,
    'exchange',
  );
  assert.throws(
    () => publicQuery({ sort: 'price-asc', unit: 'kg', mode: 'donation' }),
    /sale listings/,
  );
  assert.throws(
    () => publicQuery({ sort: 'newest', unknown: 'test' }),
    /unsupported field/,
  );
});

test('Deccan catalog is split across six months and categories with the requested statuses', async () => {
  const supplier = new Types.ObjectId(DECCAN_ID);
  const rows = deccanLots(new Date('2026-12-20T10:00:00Z'), supplier);
  assert.equal(rows.length, 18);
  assert.equal(rows.filter((row) => row.status === 'active').length, 15);
  assert.equal(
    rows.filter(
      (row) =>
        row.status === 'active' &&
        row.availableQuantity >= row.minOrderQuantity,
    ).length,
    12,
  );
  assert.equal(rows.filter((row) => row.status === 'withdrawn').length, 3);
  assert.equal(new Set(rows.map(({ category }) => category)).size, 6);
  assert.equal(
    new Set(rows.map(({ createdAt }) => createdAt.toISOString().slice(0, 7)))
      .size,
    6,
  );
  assert.equal(new Set(rows.map(({ demoKey }) => demoKey)).size, 18);
  assert.deepEqual(
    [...new Set(rows.map(({ transactionMode }) => transactionMode))].sort(),
    ['donation', 'exchange', 'sale'],
  );
  for (const row of rows) await new MaterialListing(row).validate();
});

test('the optional Node DNS override rejects invalid IPs and production use', () => {
  assert.doesNotThrow(() => configureMongoDns({ NODE_ENV: 'production' }));
  assert.throws(
    () =>
      configureMongoDns({
        NODE_ENV: 'production',
        MONGODB_DNS_SERVERS: '1.1.1.1',
      }),
    /development and test only/,
  );
  assert.throws(
    () =>
      configureMongoDns({
        NODE_ENV: 'development',
        MONGODB_DNS_SERVERS: 'invalid',
      }),
    /IP addresses/,
  );
});

const enabled = process.env.WASTEMATCH_TEST_ATLAS === '1';
let fixture;
let owner;
const stock = {
  title: 'Regression steel surplus',
  description: 'Clean reusable industrial steel surplus for testing.',
  category: 'Metals and alloys',
  condition: 'unused_offcut',
  transactionMode: 'sale',
  unit: 'kg',
  totalQuantity: 30,
  availableQuantity: 20,
  minOrderQuantity: 1,
  pricePerUnit: 10,
  pickupLocation: { city: 'Hyderabad', state: 'Telangana' },
  isNonHazardousConfirmed: true,
};

before(async () => {
  if (!enabled) return;
  fixture = await openMarketplaceFixture();
  owner = await User.create({
    _id: new Types.ObjectId(DECCAN_ID),
    businessName: DECCAN_NAME,
    fullName: 'Isolated owner',
    email: 'deccan-isolated@example.test',
    phone: '9876543210',
    role: 'business',
    reviewStatus: 'approved',
    passwordHash: fixture.approved.passwordHash,
  });
  const sortRows = [
    [45, 15, 1, 3],
    [10, 20, 2, 4],
    [30, 8, 3, 1],
    [20, 4, 4, 2],
  ];
  await MaterialListing.insertMany(
    sortRows.map(([pricePerUnit, availableQuantity, day, update]) => ({
      ...stock,
      supplier: fixture.approved._id,
      pricePerUnit,
      availableQuantity,
      createdAt: new Date(Date.UTC(2025, 0, day)),
      updatedAt: new Date(Date.UTC(2025, 1, update)),
    })),
  );
  await MaterialListing.insertMany(
    Array.from({ length: 12 }, (_, index) => ({
      ...stock,
      title: 'Alternate stock item ' + index,
      supplier: fixture.other._id,
      pickupLocation: { city: 'Pune', state: 'Maharashtra' },
    })),
  );
  await MaterialListing.create({
    ...stock,
    supplier: owner._id,
    title: 'Existing owner material',
  });
  await MaterialListing.create({
    ...stock,
    supplier: fixture.approved._id,
    unit: 'MT',
    pricePerUnit: 1,
  });
});

after(async () => {
  if (fixture) await fixture.close();
});

test(
  'Atlas: all seven orders return actual values across filtered pages',
  { skip: !enabled },
  async () => {
    const expected = {
      newest: [20, 30, 10, 45],
      oldest: [45, 10, 30, 20],
      updated: [10, 45, 20, 30],
      'price-asc': [10, 20, 30, 45],
      'price-desc': [45, 30, 20, 10],
      'quantity-asc': [20, 30, 45, 10],
      'quantity-desc': [10, 45, 30, 20],
    };
    for (const [sort, values] of Object.entries(expected)) {
      const prices = [];
      for (const page of [1, 2]) {
        const params = new URLSearchParams({
          sort,
          page,
          limit: 2,
          q: 'regression',
          category: stock.category,
          location: 'Hyderabad',
          mode: 'sale',
          unit: 'kg',
          utm_campaign: 'tracking-regression',
        });
        const response = await fetch(fixture.url + '/api/materials?' + params);
        assert.equal(response.status, 200);
        const payload = await response.json();
        assert.equal(payload.pagination.total, 4);
        prices.push(...payload.data.map(({ pricePerUnit }) => pricePerUnit));
      }
      assert.deepEqual(prices, values, sort);
    }
  },
);

test(
  'Atlas: targeted seed is idempotent and scoped cleanup preserves other records',
  { skip: !enabled },
  async () => {
    const profileBefore = await User.findById(owner._id)
      .select('+passwordHash')
      .lean();
    const auditsBefore = await AuditLog.countDocuments({ entityId: owner._id });
    assert.deepEqual(
      await seedDeccan({ deccanId: DECCAN_ID, deccanName: DECCAN_NAME }),
      {
        listingsCreated: 18,
        savesCreated: 10,
      },
    );
    assert.deepEqual(
      await seedDeccan({ deccanId: DECCAN_ID, deccanName: DECCAN_NAME }),
      {
        listingsCreated: 0,
        savesCreated: 0,
      },
    );
    const seeded = await MaterialListing.find({
      supplier: owner._id,
      demoKey: deccanFilter,
    }).lean();
    const publicLots = await MaterialListing.aggregate(
      publicPipeline({ supplier: owner._id, demoKey: deccanFilter }),
    );
    assert.equal(seeded.length, 18);
    assert.equal(publicLots.length, 12);
    const saved = await SavedMaterial.find({
      user: owner._id,
      demoKey: deccanFilter,
    }).lean();
    const eligible = await MaterialListing.aggregate(
      publicPipeline({
        _id: { $in: saved.map(({ listing }) => listing) },
        supplier: { $ne: owner._id },
      }),
    );
    assert.equal(eligible.length, 10);
    assert.deepEqual(
      await User.findById(owner._id).select('+passwordHash').lean(),
      profileBefore,
    );
    assert.equal(
      await AuditLog.countDocuments({ entityId: owner._id }),
      auditsBefore,
    );
    assert.deepEqual(await cleanup(deccanFilter), {
      savesRemoved: 10,
      listingsRemoved: 18,
      businessesRemoved: 0,
      referencedListingsKept: 0,
      referencedBusinessesKept: 0,
    });
    assert.ok(
      await MaterialListing.exists({
        supplier: owner._id,
        title: 'Existing owner material',
      }),
    );
    assert.ok(await MaterialListing.exists({ supplier: fixture.other._id }));
    assert.ok(await User.exists({ _id: owner._id }));
  },
);
