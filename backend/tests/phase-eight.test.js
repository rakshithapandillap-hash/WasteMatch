const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const {
  User,
  MaterialListing,
  BuyerRequirement,
  Quotation,
  Transaction,
  AuditLog,
} = require('../models');
const { TOKEN_OPTIONS } = require('../config/auth');
const { makeOffer, validateQuantity } = require('../utils/quotationOffer');
const openFixture = require('../test-support/marketplaceAtlas');
const jwt = require('jsonwebtoken');

const enabled = process.env.WASTEMATCH_TEST_ATLAS === '1';
const base = {
  title: 'Copper QA sheets',
  category: 'Metals and alloys',
  transactionMode: 'sale',
  condition: 'unused_offcut',
  unit: 'MT',
  totalQuantity: 1,
  availableQuantity: 0.5,
  minOrderQuantity: 0.1,
  pricePerUnit: 80000,
  materialGrade: 'C110',
  isNonHazardousConfirmed: true,
  description: 'Clean reusable copper sheet stock from an isolated QA fixture.',
  pickupLocation: { city: 'Pune', state: 'Maharashtra', pinCode: '411001' },
  status: 'active',
};
let fixture, sale, exchange, donation, stranger, demand;
const path = '/api/quotations';
const terms = { quantity: 200.125, unit: 'kg', pricePerUnit: 80.01 };
before(async () => {
  if (!enabled) return;
  fixture = await openFixture();
  await Promise.all([
    Quotation.init(),
    AuditLog.init(),
    Transaction.init(),
    BuyerRequirement.init(),
  ]);
  [sale, exchange, donation] = await MaterialListing.create([
    { ...base, supplier: fixture.approved._id },
    {
      ...base,
      title: 'Copper exchange sheets',
      supplier: fixture.approved._id,
      transactionMode: 'exchange',
      pricePerUnit: 0,
      exchangePreferences: 'Comparable copper stock',
    },
    {
      ...base,
      title: 'Copper donation sheets',
      supplier: fixture.approved._id,
      transactionMode: 'donation',
      pricePerUnit: 0,
    },
  ]);
  stranger = await User.create({
    fullName: 'Stranger Fixture',
    email: 'stranger@example.test',
    phone: '9876543210',
    businessName: 'Stranger Fixture',
    passwordHash: 'unused-fixture-hash',
    reviewStatus: 'approved',
  });
  demand = await BuyerRequirement.create({
    buyer: fixture.other._id,
    title: 'Copper QA demand',
    materialName: 'Copper sheet',
    description: 'Clean reusable sheet stock for an evaluation fixture.',
    category: base.category,
    requiredQuantity: 200,
    unit: 'kg',
    acceptedModes: ['sale'],
    preferredLocation: { state: 'Maharashtra', city: 'Pune' },
  });
});
after(async () => {
  if (fixture) await fixture.close();
});

async function call(route, user, body) {
  const headers = { Origin: fixture.origin };
  if (user)
    headers.Cookie =
      'wastematch_session=' +
      jwt.sign({}, process.env.JWT_SECRET, {
        ...TOKEN_OPTIONS,
        subject: user.id,
        expiresIn: '5m',
      });
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(fixture.url + route, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body && JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
}

test('quotation offers convert mass and round exact minor units with no price for donations', async () => {
  const now = new Date();
  const offer = await makeOffer(terms, base, 'buyer', 'buyer', now);
  assert.equal(offer.totalPaise, 1601200);
  assert.equal(offer.pricePaise, 8001);
  assert.throws(() => validateQuantity(99, 'kg', base), /minimum/);
  assert.throws(() => validateQuantity(501, 'kg', base), /availability/);
  assert.throws(() => validateQuantity(1, 'Unit', base), /compatible/);
  await assert.rejects(
    makeOffer(
      terms,
      { ...base, transactionMode: 'donation' },
      'buyer',
      'buyer',
      now,
    ),
    /sale/,
  );
  await assert.rejects(
    makeOffer(
      { quantity: 1, unit: 'kg' },
      { ...base, transactionMode: 'exchange', minOrderQuantity: 0 },
      'buyer',
      'buyer',
      now,
    ),
    /exchange terms/,
  );
});

test(
  'Atlas quotation authorization, filters, lifecycle and concurrent acceptance',
  { skip: !enabled },
  async () => {
    const request = { listingId: sale.id, ...terms };
    assert.equal((await call(path, null)).status, 401);
    assert.equal((await call(path, fixture.pending, request)).status, 403);
    assert.equal((await call(path, fixture.inactive, request)).status, 403);
    assert.equal((await call(path, fixture.approved, request)).status, 400);
    assert.equal(
      (await call(path, stranger, { ...request, requirementId: demand.id }))
        .status,
      400,
    );
    assert.equal(
      (await call(path, fixture.other, { ...request, totalPaise: 1 })).status,
      400,
    );
    const created = await call(path, fixture.other, {
      ...request,
      requirementId: demand.id,
    });
    assert.equal(created.status, 201, created.json.message);
    const quote = created.json.data;
    const endpoint = path + '/' + quote._id;
    assert.equal(quote.currentOffer.totalPaise, 1601200);
    assert.equal(quote.supplier.businessName, fixture.approved.businessName);
    assert.deepEqual(Object.keys(quote.supplier).sort(), [
      '_id',
      'businessName',
    ]);
    assert.equal((await call(path, fixture.other, request)).status, 409);
    assert.equal((await call(endpoint, stranger)).status, 404);
    assert.equal(
      (await call(endpoint + '/accept', fixture.other, { revision: 1 })).status,
      403,
    );
    assert.equal(
      (await call(endpoint + '/cancel', fixture.approved, { revision: 1 }))
        .status,
      403,
    );
    const listing = await call(
      path +
        '?direction=received&status=pending&type=sale&q=Copper&sort=oldest&limit=1',
      fixture.approved,
    );
    assert.equal(listing.json.pagination.total, 1);
    assert.equal(listing.json.data[0]._id, quote._id);
    assert.equal(
      (await call(path + '?private=true', fixture.approved)).status,
      400,
    );
    const counter = await call(endpoint + '/counteroffer', fixture.approved, {
      ...terms,
      revision: 1,
      pricePerUnit: 81,
    });
    assert.equal(counter.status, 200, counter.json.message);
    assert.equal(counter.json.data.negotiationHistory[0].pricePaise, 8001);
    assert.equal(
      (await call(endpoint + '/accept', fixture.other, { revision: 1 })).status,
      409,
    );
    await MaterialListing.updateOne(
      { _id: sale._id },
      { availableQuantity: 0.15 },
    );
    assert.equal(
      (await call(endpoint + '/accept', fixture.other, { revision: 2 })).status,
      400,
    );
    await MaterialListing.updateOne(
      { _id: sale._id },
      { availableQuantity: 0.5 },
    );
    const responses = await Promise.all(
      Array.from({ length: 2 }, () =>
        call(endpoint + '/accept', fixture.other, { revision: 2 }),
      ),
    );
    assert.deepEqual(
      responses.map(({ status }) => status).sort(),
      [200, 409],
      JSON.stringify(responses.map(({ json }) => json.message)),
    );
    const stored = await Quotation.findById(quote._id).lean();
    assert.equal(stored.acceptedTerms.pricePaise, 8100);
    assert.equal(stored.status, 'accepted');
    assert.deepEqual(
      stored.negotiationHistory.map(({ action }) => action),
      ['requested', 'countered', 'accepted'],
    );
    assert.equal(
      await AuditLog.countDocuments({
        entityType: 'Quotation',
        entityId: quote._id,
      }),
      1,
    );
    assert.equal(await Transaction.countDocuments({ quotation: quote._id }), 0);
    assert.equal(
      (await MaterialListing.findById(sale._id)).availableQuantity,
      0.5,
    );
    assert.equal((await BuyerRequirement.findById(demand._id)).status, 'open');
    assert.equal(
      (await call(endpoint + '/cancel', fixture.other, { revision: 3 })).status,
      409,
    );
    const summary = await call(path + '/summary', fixture.other);
    assert.equal(summary.json.data.accepted, 1);
    assert.equal(summary.json.data.sent, 1);
  },
);

test(
  'Atlas exchange and donation terms support rejection, cancellation and expiry',
  { skip: !enabled },
  async () => {
    for (const [listing, extra, action, actor, state] of [
      [
        exchange,
        { exchangeTerms: 'Comparable sorted offcuts' },
        'reject',
        fixture.approved,
        'rejected',
      ],
      [
        donation,
        { collectionTerms: 'Collection before 3 p.m.' },
        'cancel',
        fixture.other,
        'withdrawn',
      ],
    ]) {
      const created = await call(path, fixture.other, {
        listingId: listing.id,
        quantity: 200,
        unit: 'kg',
        ...extra,
      });
      assert.equal(created.status, 201, created.json.message);
      assert.equal(created.json.data.currentOffer.pricePaise, undefined);
      const changed = await call(
        path + '/' + created.json.data._id + '/' + action,
        actor,
        { revision: 1 },
      );
      assert.equal(changed.json.data.status, state);
    }
    const { json } = await call(path, fixture.other, {
      listingId: donation.id,
      quantity: 200,
      unit: 'kg',
    });
    await Quotation.updateOne(
      { _id: json.data._id },
      { expiresAt: new Date(0) },
    );
    const expired = await call(path + '/' + json.data._id, fixture.approved);
    assert.equal(expired.json.data.status, 'expired');
    assert.equal(expired.json.data.negotiationHistory.at(-1).action, 'expired');
    assert.equal(
      (
        await call(path + '/' + json.data._id + '/accept', fixture.approved, {
          revision: 1,
        })
      ).status,
      409,
    );
  },
);

test(
  'Atlas demo quotation seeding is idempotent and cleanup preserves real records',
  { skip: !enabled },
  async () => {
    const { seedQuotations, marker } = require('../demo/quotations');
    const cleanup = require('../demo/cleanup');
    const demoUsers = await User.insertMany(
      Array.from({ length: 8 }, (_, i) => ({
        fullName: 'Demo Fixture',
        email: 'demo-quote-' + i + '@example.test',
        phone: '9876543210',
        businessName: 'Demo Fixture ' + i,
        passwordHash: 'unused-fixture-hash',
        reviewStatus: 'approved',
        demoKey: 'wastematch-demo-v1:business:quote-qa-' + i,
      })),
    );
    const catalog = [fixture.other, ...demoUsers].flatMap((owner) =>
      ['sale', 'exchange', 'donation'].map((mode) => ({
        ...base,
        supplier: owner._id,
        transactionMode: mode,
        pricePerUnit: mode === 'sale' ? 80000 : 0,
        exchangePreferences: mode === 'exchange' ? 'Comparable stock' : '',
      })),
    );
    await MaterialListing.insertMany(catalog);
    const options = {
      deccanId: fixture.other._id,
      deccanName: fixture.other.businessName,
    };
    const first = await seedQuotations(options);
    assert.equal(first.created, 60);
    assert.equal(first.deccan.sent, 10);
    assert.equal(first.deccan.received, 10);
    assert.equal((await seedQuotations(options)).created, 0);
    assert.equal(
      await Quotation.countDocuments({ demoKey: { $regex: marker } }),
      60,
    );
    const original = await Quotation.countDocuments({ isDemo: false });
    const removed = await cleanup({ $regex: marker });
    assert.equal(removed.quotationsRemoved, 60);
    assert.equal(await Quotation.countDocuments({ isDemo: false }), original);
    assert.equal(await MaterialListing.countDocuments({ _id: sale._id }), 1);
  },
);
