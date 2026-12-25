const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const jwt = require('jsonwebtoken');
const {
  User,
  MaterialListing,
  BuyerRequirement,
  AuditLog,
} = require('../models');
const { TOKEN_OPTIONS } = require('../config/auth');
const { MATERIAL_CATEGORIES } = require('../config/constants');
const { evaluateMatch, unitRatio } = require('../utils/materialMatching');
const { currentStatus } = require('../utils/requirementStatus');
const { requirementInput } = require('../utils/requirementInput');
const openFixture = require('../test-support/marketplaceAtlas');
const seed = require('../demo/requirements');
const cleanup = require('../demo/cleanup');

const request = {
  title: 'Copper sheet demand',
  materialName: 'Copper sheet',
  description: 'Clean reusable sheet stock for an evaluation fixture.',
  category: 'Metals and alloys',
  requiredQuantity: 200,
  unit: 'kg',
  acceptedModes: ['sale'],
  preferredGrade: 'C110',
  maxBudgetPerUnit: 100,
  preferredCondition: 'unused_offcut',
  preferredLocation: { city: 'Pune', state: 'Maharashtra' },
  shared: true,
};
const candidate = {
  title: 'Copper sheets',
  category: request.category,
  transactionMode: 'sale',
  condition: 'unused_offcut',
  unit: 'MT',
  availableQuantity: 0.5,
  minOrderQuantity: 0.1,
  pricePerUnit: 80000,
  materialGrade: 'C110',
  pickupLocation: { city: 'Pune', state: 'Maharashtra' },
  specifications: [],
};

const DECCAN_ID = new (require('mongoose').Types.ObjectId)().toHexString();
const DECCAN_NAME = 'Isolated demo business';

test('matching converts mass, compares budgets and normalizes omitted factors', () => {
  assert.equal(unitRatio('MT', 'kg'), 1000);
  assert.equal(unitRatio('kg', 'MT'), 0.001);
  assert.equal(unitRatio('Unit', 'kg'), null);
  assert.equal(evaluateMatch(request, candidate).score, 100);
  const moderate = evaluateMatch(
    {
      ...request,
      materialName: 'Copper strip',
      allowAlternativeLocations: true,
    },
    { ...candidate, pickupLocation: { city: 'Mumbai', state: 'Maharashtra' } },
  );
  assert.deepEqual(
    moderate.factors.map((row) => row.points),
    [28, 25, 20, 10, 5],
  );
  assert.equal(moderate.score, 88);
  const donation = evaluateMatch(
    {
      ...request,
      acceptedModes: ['donation'],
      maxBudgetPerUnit: null,
      preferredCondition: '',
      preferredGrade: '',
    },
    { ...candidate, transactionMode: 'donation' },
  );
  assert.equal(
    donation.factors.some((row) => row.key === 'budget'),
    false,
  );
  assert.equal(donation.score, 100);
});

test('matching rejects incompatible categories, units, terms, stock, grade, condition and location', () => {
  for (const change of [
    { category: 'Textiles' },
    { unit: 'Unit' },
    { transactionMode: 'exchange' },
    { availableQuantity: 0.19 },
    { minOrderQuantity: 0.21 },
    { pricePerUnit: 100001 },
    { materialGrade: 'C101' },
    { condition: 'other_clean' },
    { pickupLocation: { city: 'Mumbai', state: 'Maharashtra' } },
  ])
    assert.equal(evaluateMatch(request, { ...candidate, ...change }), null);
  assert.equal(
    currentStatus({ status: 'open', neededByDate: new Date('2001-01-01') }),
    'expired',
  );
  assert.throws(
    () => requirementInput({ ...request, requiredQuantity: -1 }),
    /positive/,
  );
  assert.throws(
    () => requirementInput({ ...request, acceptedModes: ['donation'] }),
    /sale/,
  );
  assert.throws(
    () => requirementInput({ ...request, unit: 'Unit', requiredQuantity: 2.5 }),
    /whole/,
  );
  assert.throws(
    () =>
      requirementInput({
        ...request,
        preferredLocation: { state: 'Maharashtra', address: 'private' },
      }),
    /unsupported field/,
  );
});

const enabled = process.env.WASTEMATCH_TEST_ATLAS === '1';
let fixture, admin, demandId;
async function call(path, { user, method = 'GET', body, origin } = {}) {
  const headers = { Origin: origin || fixture.origin };
  if (user)
    headers.Cookie =
      'wastematch_session=' +
      jwt.sign({}, process.env.JWT_SECRET, {
        ...TOKEN_OPTIONS,
        subject: user.id,
        expiresIn: '5m',
      });
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(fixture.url + path, {
    method,
    headers,
    body: body && JSON.stringify(body),
  });
  return {
    status: response.status,
    body: response.status === 204 ? null : await response.json(),
  };
}
const hints = {
  totalQuantity: 1,
  isNonHazardousConfirmed: true,
  description: 'Clean reusable copper sheets from separated production stock.',
};
const endpoint = '/api/requirements';
before(async () => {
  if (!enabled) return;
  fixture = await openFixture();
  await BuyerRequirement.init();
  admin = await User.create({
    fullName: 'Requirement QA',
    email: 'req-admin@example.test',
    phone: '9876543210',
    role: 'admin',
    passwordHash: fixture.approved.passwordHash,
  });
  await MaterialListing.insertMany([
    { ...candidate, ...hints, supplier: fixture.other._id },
    {
      ...candidate,
      ...hints,
      supplier: fixture.other._id,
      pricePerUnit: 95000,
      pickupLocation: { city: 'Mumbai', state: 'Maharashtra' },
    },
    {
      ...candidate,
      ...hints,
      supplier: fixture.approved._id,
      title: 'Own copper sheets',
    },
    {
      ...candidate,
      ...hints,
      supplier: fixture.other._id,
      title: 'Withdrawn copper sheets',
      status: 'withdrawn',
    },
    {
      ...candidate,
      ...hints,
      supplier: fixture.other._id,
      title: 'Unavailable copper sheets',
      availableQuantity: 0,
    },
    {
      ...candidate,
      ...hints,
      supplier: fixture.pending._id,
      title: 'Unapproved copper sheets',
    },
    {
      ...candidate,
      ...hints,
      supplier: fixture.inactive._id,
      title: 'Inactive copper sheets',
    },
  ]);
});
after(async () => {
  if (fixture) await fixture.close();
});

test(
  'Atlas: approval and ownership protect requirement publishing and private matches',
  { skip: !enabled },
  async () => {
    for (const [user, status] of [
      [null, 401],
      [fixture.pending, 403],
      [fixture.inactive, 403],
      [admin, 403],
    ])
      assert.equal(
        (await call(endpoint, { user, method: 'POST', body: request })).status,
        status,
      );
    assert.equal(
      (
        await call(endpoint, {
          user: fixture.approved,
          method: 'POST',
          body: request,
          origin: 'http://localhost:9999',
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await call(endpoint, {
          user: fixture.approved,
          method: 'POST',
          body: { ...request, buyer: fixture.other.id },
        })
      ).status,
      400,
    );
    const created = await call(endpoint, {
      user: fixture.approved,
      method: 'POST',
      body: request,
    });
    assert.equal(created.status, 201, created.body?.message);
    demandId = created.body.data._id;
    assert.equal(
      (
        await call(endpoint + '/' + demandId + '/matches', {
          user: fixture.other,
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await call(endpoint + '/' + demandId, {
          user: fixture.other,
          method: 'PATCH',
          body: { title: 'Foreign edit' },
        })
      ).status,
      404,
    );
    const matches = await call(endpoint + '/' + demandId + '/matches', {
      user: fixture.approved,
    });
    assert.equal(matches.status, 200, matches.body?.message);
    assert.equal(matches.body.pagination.total, 1);
    assert.equal(matches.body.data[0].score, 100);
    const supply = await call(endpoint + '/' + demandId + '/supplier-matches', {
      user: fixture.other,
    });
    assert.equal(supply.body.pagination.total, 1);
    assert.doesNotMatch(
      JSON.stringify(supply.body),
      /reviewNotes|passwordHash|@example.test/,
    );
  },
);

test(
  'Atlas: shared discovery, deterministic ranking and requirement transitions',
  { skip: !enabled },
  async () => {
    const alternate = await call(endpoint + '/' + demandId, {
      user: fixture.approved,
      method: 'PATCH',
      body: { allowAlternativeLocations: true },
    });
    assert.equal(alternate.status, 200);
    const matches = await call(
      endpoint + '/' + demandId + '/matches?limit=1&page=1',
      { user: fixture.approved },
    );
    assert.equal(matches.body.pagination.total, 2);
    assert.ok(
      matches.body.data[0].score >
        (
          await call(endpoint + '/' + demandId + '/matches?limit=1&page=2', {
            user: fixture.approved,
          })
        ).body.data[0].score,
    );
    await call(endpoint, {
      user: fixture.approved,
      method: 'POST',
      body: { ...request, title: 'Private copper request', shared: false },
    });
    const feed = await call(
      endpoint +
        '?q=copper&category=Metals+and+alloys&location=Pune&mode=sale&sort=oldest&limit=1',
      { user: fixture.other },
    );
    assert.equal(feed.status, 200);
    assert.equal(feed.body.pagination.total, 1);
    assert.doesNotMatch(
      JSON.stringify(feed.body),
      /buyer|passwordHash|reviewNotes|@example.test/,
    );
    const closed = await call(endpoint + '/' + demandId, {
      user: fixture.approved,
      method: 'PATCH',
      body: { status: 'closed' },
    });
    assert.equal(closed.body.data.status, 'closed');
    assert.equal(
      (
        await call(endpoint + '/' + demandId + '/matches', {
          user: fixture.approved,
        })
      ).status,
      409,
    );
    assert.equal(
      (await call(endpoint + '/' + demandId, { user: fixture.other })).status,
      404,
    );
    assert.equal(
      (
        await call(endpoint + '/' + demandId, {
          user: fixture.approved,
          method: 'PATCH',
          body: { status: 'open' },
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await call(endpoint + '/' + demandId, {
          user: fixture.approved,
          method: 'DELETE',
        })
      ).status,
      204,
    );
    assert.equal(
      (
        await call(endpoint + '/' + demandId, {
          user: fixture.approved,
          method: 'PATCH',
          body: { status: 'open' },
        })
      ).status,
      409,
    );
    const expired = await BuyerRequirement.create({
      ...request,
      buyer: fixture.approved._id,
      neededByDate: new Date('2001-01-01'),
    });
    assert.equal(
      (
        await call(endpoint + '/' + expired.id + '/matches', {
          user: fixture.approved,
        })
      ).status,
      409,
    );
    const empty = await call(endpoint, {
      user: fixture.approved,
      method: 'POST',
      body: { ...request, requiredQuantity: 100000 },
    });
    assert.equal(
      (
        await call(endpoint + '/' + empty.body.data._id + '/matches', {
          user: fixture.approved,
        })
      ).body.pagination.total,
      0,
    );
  },
);

test(
  'Atlas: requirement demo commands preserve live records in isolated scoped cleanup',
  { skip: !enabled },
  async () => {
    const business = {
      fullName: 'Demo requirement fixture',
      phone: '9876543210',
      reviewStatus: 'approved',
      passwordHash: fixture.approved.passwordHash,
    };
    await User.create({
      ...business,
      email: 'requirements-seed@example.test',
      businessName: 'Demo fixture',
      demoKey: 'wastematch-demo-v1:business:fixture',
    });
    await User.create({
      ...business,
      _id: DECCAN_ID,
      email: 'requirements-deccan@example.test',
      businessName: DECCAN_NAME,
    });
    await MaterialListing.insertMany(
      MATERIAL_CATEGORIES.map((category) => ({
        ...candidate,
        ...hints,
        category,
        supplier: fixture.other._id,
      })),
    );
    const before = await BuyerRequirement.countDocuments();
    const audit = await AuditLog.countDocuments();
    assert.deepEqual(
      await seed({ deccanId: DECCAN_ID, deccanName: DECCAN_NAME }),
      { created: 70, businesses: 60, deccan: 10 },
    );
    assert.deepEqual(
      await seed({ deccanId: DECCAN_ID, deccanName: DECCAN_NAME }),
      { created: 0, businesses: 0, deccan: 0 },
    );
    const results = await cleanup({
      $regex: /^wastematch-demo-v1:requirements:/,
    });
    assert.equal(results.requirementsRemoved, 70);
    assert.equal(await BuyerRequirement.countDocuments(), before);
    assert.equal(await AuditLog.countDocuments(), audit);
    assert.ok(await User.exists({ _id: DECCAN_ID }));
  },
);
