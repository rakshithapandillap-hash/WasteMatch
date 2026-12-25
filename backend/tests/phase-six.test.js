const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const jwt = require('jsonwebtoken');
const { MaterialListing, SavedMaterial, AuditLog, User } = require('../models');
const { publicQuery } = require('../utils/materialInput');
const { TOKEN_OPTIONS } = require('../config/auth');
const openMarketplaceFixture = require('../test-support/marketplaceAtlas');

test('marketplace tracking parameters preserve supported filters without accepting invalid ones', () => {
  const filters = { q: 'steel', unit: 'kg', sort: 'price-asc', page: '2' };
  assert.deepEqual(
    publicQuery({
      ...filters,
      utm_source: 'newsletter',
      UTM_CAMPAIGN: ['demo', 'repeat'],
      fbclid: 'x',
      _gl: 'x',
    }),
    publicQuery(filters),
  );
  assert.throws(
    () => publicQuery({ ...filters, utm_source: 'x', bogus: '1' }),
    /unsupported field/,
  );
  assert.throws(
    () => publicQuery({ ...filters, unit: 'wrong', gclid: 'x' }),
    /Invalid unit/,
  );
});

const enabled = process.env.WASTEMATCH_TEST_ATLAS === '1';
let fixture;
let admin;

before(async () => {
  if (!enabled) return;
  fixture = await openMarketplaceFixture();
  admin = await User.create({
    fullName: 'Dashboard admin fixture',
    email: 'dashboard-admin@example.test',
    phone: '9876543210',
    role: 'admin',
    passwordHash: fixture.approved.passwordHash,
  });
  const fields = {
    title: 'Dashboard stock',
    category: 'Metals and alloys',
    description: 'Reusable stock for isolated dashboard verification.',
    condition: 'unused_offcut',
    transactionMode: 'sale',
    totalQuantity: 20,
    availableQuantity: 12,
    minOrderQuantity: 4,
    unit: 'kg',
    pricePerUnit: 35,
    isNonHazardousConfirmed: true,
    pickupLocation: {
      city: 'Pune',
      state: 'Maharashtra',
      address: 'Private shipping door',
    },
    moderationNotes: 'Internal private note',
  };
  const [sale] = await MaterialListing.insertMany([
    { ...fields, supplier: fixture.approved._id },
    { ...fields, supplier: fixture.approved._id, availableQuantity: 0 },
    {
      ...fields,
      supplier: fixture.approved._id,
      category: 'Textiles',
      transactionMode: 'donation',
      status: 'withdrawn',
    },
    {
      ...fields,
      supplier: fixture.pending._id,
      category: 'Wood and pallets',
      transactionMode: 'exchange',
    },
    { ...fields, supplier: fixture.inactive._id },
  ]);
  await SavedMaterial.create({ user: fixture.approved._id, listing: sale._id });
  await AuditLog.create({
    actor: admin._id,
    actorRole: 'admin',
    action: 'business_profile_reviewed',
    entityType: 'User',
    entityId: fixture.approved._id,
    summary: 'Private audit summary',
    metadata: { confidential: 'Never expose' },
  });
});

after(async () => {
  if (fixture) await fixture.close();
});

async function dashboard(user) {
  const headers = {};
  if (user) {
    headers.Cookie =
      'wastematch_session=' +
      jwt.sign({}, process.env.JWT_SECRET, {
        ...TOKEN_OPTIONS,
        subject: user.id,
        expiresIn: '5m',
      });
  }
  const response = await fetch(fixture.url + '/api/dashboard/summary', {
    headers,
  });
  return {
    status: response.status,
    cache: response.headers.get('cache-control'),
    body: await response.json(),
  };
}

test(
  'Atlas: dashboard denies anonymous, inactive and administrator access',
  { skip: !enabled },
  async () => {
    assert.equal((await dashboard()).status, 401);
    assert.equal((await dashboard(fixture.inactive)).status, 403);
    assert.equal((await dashboard(admin)).status, 403);
  },
);

test(
  'Atlas: approved dashboard aggregates only owned stock, saved entries and permitted activity',
  { skip: !enabled },
  async () => {
    const { status, cache, body } = await dashboard(fixture.approved);
    assert.equal(status, 200);
    assert.equal(cache, 'no-store');
    const {
      counts,
      categories,
      types,
      statuses,
      timeline,
      recent,
      activity,
      reviewStatus,
    } = body.data;
    assert.equal(reviewStatus, 'approved');
    assert.deepEqual(counts, {
      total: 3,
      available: 1,
      active: 2,
      withdrawn: 1,
      saved: 1,
    });
    assert.equal(
      categories.find(({ key }) => key === 'Metals and alloys').count,
      2,
    );
    assert.equal(types.find(({ key }) => key === 'donation').count, 1);
    assert.equal(statuses.find(({ key }) => key === 'withdrawn').count, 1);
    assert.equal(timeline.length, 6);
    assert.equal(timeline.at(-1).count, 3);
    assert.equal(recent.length, 3);
    assert.ok(activity.some(({ type }) => type === 'profile_reviewed'));
    assert.doesNotMatch(
      JSON.stringify(body),
      /passwordHash|Private shipping door|Internal private note|Private audit summary|confidential|reviewNotes|@example.test/,
    );
  },
);

test(
  'Atlas: pending and empty businesses receive independent, accurate summaries',
  { skip: !enabled },
  async () => {
    const pending = await dashboard(fixture.pending);
    assert.equal(pending.status, 200);
    assert.equal(pending.body.data.reviewStatus, 'pending');
    assert.deepEqual(pending.body.data.counts, {
      total: 1,
      available: 0,
      active: 1,
      withdrawn: 0,
      saved: 0,
    });
    assert.equal(
      pending.body.data.activity.some(
        ({ type }) => type === 'profile_reviewed',
      ),
      false,
    );
    const empty = await dashboard(fixture.other);
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.body.data.counts, {
      total: 0,
      available: 0,
      active: 0,
      withdrawn: 0,
      saved: 0,
    });
    assert.deepEqual(empty.body.data.recent, []);
    assert.ok(empty.body.data.timeline.every(({ count }) => count === 0));
  },
);
