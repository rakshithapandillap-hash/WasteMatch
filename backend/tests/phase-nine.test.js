const assert = require('node:assert/strict');
const { test } = require('node:test');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const {
  MaterialListing,
  Quotation,
  Transaction,
  Review,
  AuditLog,
} = require('../models');
const { TOKEN_OPTIONS } = require('../config/auth');
const { startFromQuotation } = require('../controllers/transactionController');
const { transition } = require('../utils/transactionLifecycle');
const openFixture = require('../test-support/marketplaceAtlas');

test('pickup proposals use IST and reject invalid calendar dates', () => {
  const row = { buyer: 'a', supplier: 'b', status: 'reserved', revision: 1 };
  const pickup = {
    date: '2030-01-02',
    start: '14:00',
    end: '15:00',
    address: 'Private QA dock',
    phone: '9876543210',
  };
  const now = new Date('2030-01-01');
  const changes = transition(
    row,
    'propose-pickup',
    { revision: 1, pickup },
    'b',
    now,
  );
  assert.equal(
    changes.pickupSchedule.scheduledDate.toISOString(),
    '2030-01-02T08:30:00.000Z',
  );
  assert.throws(
    () =>
      transition(
        row,
        'propose-pickup',
        { revision: 1, pickup: { ...pickup, date: '2030-02-30' } },
        'b',
        now,
      ),
    /future/,
  );
  assert.throws(
    () =>
      transition(
        { ...row, ...changes },
        'confirm-pickup',
        { revision: 1 },
        'b',
        now,
      ),
    /other participant/,
  );
});

test(
  'Atlas transaction lifecycle, overselling, rollback, privacy and reviews',
  { skip: process.env.WASTEMATCH_TEST_ATLAS !== '1' },
  async () => {
    const fixture = await openFixture();
    try {
      await Promise.all([
        Transaction.init(),
        Quotation.init(),
        Review.init(),
        AuditLog.init(),
      ]);
      const buyer = fixture.other,
        supplier = fixture.approved;
      const outsider = await require('../models/User').create({
        fullName: 'QA Outsider',
        email: 'tx-outsider@example.test',
        phone: '9876543210',
        businessName: 'Transaction Outsider',
        passwordHash: 'unused-fixture-hash',
        reviewStatus: 'approved',
      });
      const base = {
        title: 'Copper transaction QA',
        category: 'Metals and alloys',
        transactionMode: 'sale',
        condition: 'unused_offcut',
        totalQuantity: 1,
        availableQuantity: 1,
        minOrderQuantity: 0.1,
        unit: 'MT',
        pricePerUnit: 80000,
        isNonHazardousConfirmed: true,
        description: 'Test material for the isolated transaction fixture.',
        pickupLocation: { city: 'Pune', state: 'Maharashtra' },
      };
      const lot = await MaterialListing.create({
        ...base,
        supplier: supplier._id,
      });
      const back = await MaterialListing.create({
        ...base,
        supplier: buyer._id,
      });
      const exchange = await MaterialListing.create({
        ...base,
        supplier: supplier._id,
        transactionMode: 'exchange',
        exchangePreferences: 'Copper scrap',
        pricePerUnit: 0,
      });
      async function quote(listing, owner, quantity, changes = {}) {
        const { status = 'accepted', ...extra } = changes;
        return Quotation.create({
          listing: listing._id,
          buyer: owner._id,
          supplier: supplier._id,
          transactionMode: listing.transactionMode,
          reference: 'QA-' + new mongoose.Types.ObjectId(),
          material: { title: listing.title },
          requestedQuantity: quantity,
          unit: 'kg',
          proposedPricePerUnit: listing.transactionMode === 'sale' ? 80 : 0,
          status,
          acceptedTerms: {
            actor: owner._id,
            acceptedBy: supplier._id,
            acceptedAt: new Date(),
            quantity,
            unit: 'kg',
            ...(listing.transactionMode === 'sale' && {
              pricePaise: 8000,
              totalPaise: quantity * 8000,
            }),
            ...extra,
          },
        });
      }
      async function stock(id) {
        const {
          totalQuantity,
          availableQuantity,
          reservedQuantity,
          transferredQuantity,
        } = await MaterialListing.findById(id);
        return [
          totalQuantity,
          availableQuantity,
          reservedQuantity,
          transferredQuantity,
        ];
      }
      const path = '/api/transactions';
      async function request(
        route,
        user,
        body,
        method = body ? 'POST' : 'GET',
      ) {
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
          method,
          headers,
          body: body && JSON.stringify(body),
        });
        return {
          status: response.status,
          value: response.status === 204 ? null : await response.json(),
        };
      }
      async function expect(route, user, body, status = 200) {
        const result = await request(route, user, body);
        assert.equal(result.status, status, result.value?.message);
        return result.value;
      }
      const a = await quote(lot, buyer, 700);
      const b = await quote(lot, outsider, 700);
      const pending = await quote(lot, buyer, 300, { status: 'pending' });
      await expect(path, buyer, { quotationId: pending.id }, 409);
      await expect(path, supplier, { quotationId: a.id }, 403);
      await expect(path, fixture.pending, { quotationId: a.id }, 403);
      await expect(path, outsider, { quotationId: a.id }, 404);
      await expect(path, buyer, { quotationId: a.id, totalPaise: 5 }, 400);
      await MaterialListing.updateOne(
        { _id: lot.id },
        { $set: { pricePerUnit: 99999 } },
      );
      const results = await Promise.all([
        request(path, buyer, { quotationId: a.id }),
        request(path, outsider, { quotationId: b.id }),
      ]);
      assert.deepEqual(results.map((row) => row.status).sort(), [201, 409]);
      const index = results.findIndex((row) => row.status === 201);
      const winner = index === 0 ? buyer : outsider;
      const loser = index === 0 ? outsider : buyer;
      const record = results[index].value.data;
      const route = path + '/' + record._id;
      assert.equal(record.agreedTerms.totalPaise, 5600000);
      assert.deepEqual(await stock(lot.id), [1, 0.3, 0.7, 0]);
      assert.equal(
        (await expect('/api/materials/' + lot.id)).data.availableQuantity,
        0.3,
      );
      assert.equal(
        (
          await request(
            '/api/materials/' + lot.id,
            supplier,
            undefined,
            'DELETE',
          )
        ).status,
        409,
      );
      await expect(route + '/summary', loser, undefined, 404);
      assert.equal(
        (await expect(path, winner, { quotationId: record.quotation })).data
          ._id,
        record._id,
      );
      await expect(
        route + '/reviews',
        winner,
        { rating: 5, comment: 'Too early' },
        409,
      );
      const pickup = {
        date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        start: '14:00',
        end: '15:00',
        address: 'Private QA dock',
        phone: '9876543210',
      };
      await expect(route + '/ready', supplier, { revision: 1 }, 409);
      await expect(route + '/propose-pickup', supplier, {
        revision: 1,
        pickup,
      });
      await expect(route + '/propose-pickup', supplier, {
        revision: 2,
        pickup: { ...pickup, start: '13:00' },
      });
      await expect(route + '/confirm-pickup', winner, { revision: 2 }, 409);
      await expect(route + '/confirm-pickup', supplier, { revision: 3 }, 403);
      await expect(route + '/confirm-pickup', winner, { revision: 3 });
      assert.equal(
        (await expect(route + '/summary', winner)).data.pickupSchedule.address,
        pickup.address,
      );
      const list = await expect(
        path + '?direction=supplies&status=pickup_scheduled&upcoming=true',
        supplier,
      );
      assert.equal(list.pagination.total, 1);
      assert.equal(list.data[0].pickupSchedule, undefined);
      await expect(route + '/ready', supplier, { revision: 4 });
      await expect(route + '/collect', winner, { revision: 5 }, 403);
      await expect(route + '/collect', supplier, { revision: 5 });
      const terminal = await Promise.all([
        request(route + '/complete', winner, { revision: 6 }),
        request(route + '/complete', winner, { revision: 6 }),
        request(route + '/cancel', supplier, {
          revision: 6,
          reason: 'Cancellation after handover',
        }),
      ]);
      assert.deepEqual(
        terminal.map((row) => row.status).sort(),
        [200, 409, 409],
      );
      assert.deepEqual(await stock(lot.id), [0.3, 0.3, 0, 0.7]);
      assert.equal(
        await AuditLog.countDocuments({
          entityId: record._id,
          action: 'transaction.completed',
        }),
        1,
      );
      await expect(
        route + '/reviews',
        winner,
        { rating: 8, comment: 'Wrong rating' },
        400,
      );
      await expect(
        route + '/reviews',
        winner,
        { rating: 5, comment: 'Clear collection instructions' },
        201,
      );
      await expect(
        route + '/reviews',
        winner,
        { rating: 3, comment: 'Duplicate review' },
        409,
      );
      await expect(route + '/reviews', loser, undefined, 404);
      const feedback = await expect('/api/materials/' + lot.id + '/reviews');
      assert.equal(feedback.average, 5);
      assert.deepEqual(Object.keys(feedback.data[0]).sort(), [
        '_id',
        'comment',
        'createdAt',
        'isDemo',
        'rating',
      ]);
      assert.equal((await expect(path + '/summary', winner)).data.completed, 1);
      const exchangeQuote = await quote(exchange, buyer, 300, {
        exchangeOfferDetails: 'Copper exchange',
        offeredListing: back._id,
        offeredQuantity: 0.2,
        offeredUnit: 'MT',
      });
      await Quotation.updateOne(
        { _id: exchangeQuote._id },
        { isDemo: true },
        { overwriteImmutable: true },
      );
      await assert.rejects(
        mongoose.connection.transaction(async (session) => {
          await startFromQuotation(exchangeQuote, session);
          throw new Error('forced rollback');
        }),
        /forced rollback/,
      );
      assert.deepEqual(await stock(exchange.id), [1, 1, 0, 0]);
      assert.deepEqual(await stock(back.id), [1, 1, 0, 0]);
      const transaction = (
        await expect(path, buyer, { quotationId: exchangeQuote.id }, 201)
      ).data;
      assert.equal(transaction.commitments.length, 2);
      assert.equal(transaction.isDemo, true);
      assert.deepEqual(await stock(exchange.id), [1, 0.7, 0.3, 0]);
      assert.deepEqual(await stock(back.id), [1, 0.8, 0.2, 0]);
      const end = path + '/' + transaction._id + '/cancel';
      await expect(end, supplier, {
        revision: 1,
        reason: 'Collection is unavailable.',
      });
      await expect(
        end,
        supplier,
        { revision: 2, reason: 'Duplicate cancellation attempt.' },
        409,
      );
      assert.deepEqual(await stock(exchange.id), [1, 1, 0, 0]);
      assert.deepEqual(await stock(back.id), [1, 1, 0, 0]);
    } finally {
      await fixture.close();
    }
  },
);

test(
  'Atlas demo transactions are idempotent and cleanup reconciles only tagged stock',
  { skip: process.env.WASTEMATCH_TEST_ATLAS !== '1' },
  async () => {
    const { User } = require('../models');
    const {
      seedTransactions,
      cleanupTransactions,
    } = require('../demo/transactions');
    const fixture = await openFixture();
    try {
      await Promise.all([
        Transaction.init(),
        Quotation.init(),
        Review.init(),
        AuditLog.init(),
      ]);
      const deccan = fixture.other;
      const businesses = await User.insertMany(
        Array.from({ length: 5 }, (_, index) => ({
          fullName: 'Transaction demo QA',
          email: 'tx-demo-' + index + '@example.test',
          phone: '9876543210',
          businessName: 'Transaction demo QA ' + index,
          passwordHash: 'unused-fixture-hash',
          reviewStatus: 'approved',
          demoKey: 'wastematch-demo-v1:business:transaction-qa-' + index,
        })),
      );
      const rows = await MaterialListing.insertMany(
        [deccan, ...businesses].flatMap((account, index) =>
          ['sale', 'exchange', 'donation'].map((mode) => ({
            title: 'QA ' + mode + ' copper lot',
            category: 'Metals and alloys',
            transactionMode: mode,
            condition: 'unused_offcut',
            totalQuantity: 1,
            availableQuantity: 1,
            minOrderQuantity: 0.1,
            unit: 'MT',
            pricePerUnit: mode === 'sale' ? 80000 : 0,
            isNonHazardousConfirmed: true,
            description:
              'Demonstration material for the isolated cleanup fixture.',
            exchangePreferences: mode === 'exchange' ? 'Comparable copper' : '',
            pickupLocation: { city: 'Pune', state: 'Maharashtra' },
            supplier: account._id,
            demoKey:
              'wastematch-demo-v1:listing:transaction-qa-' + index + '-' + mode,
          })),
        ),
      );
      const unrelated = await MaterialListing.create({
        ...rows[0].toObject(),
        _id: new mongoose.Types.ObjectId(),
        title: 'Unrelated real lot',
        demoKey: undefined,
      });
      const options = { deccanId: deccan._id, deccanName: deccan.businessName };
      const result = await seedTransactions(options);
      assert.equal(result.created, 27);
      assert.equal(result.reviews, 18);
      assert.equal(result.deccan.total, 9);
      assert.equal((await seedTransactions(options)).created, 0);
      assert.equal((await cleanupTransactions()).removed, 27);
      assert.equal(await Transaction.countDocuments(), 0);
      assert.equal(await Review.countDocuments(), 0);
      assert.equal(
        await MaterialListing.countDocuments({ _id: unrelated._id }),
        1,
      );
      for (const item of await MaterialListing.find({
        _id: { $in: rows.map((row) => row._id) },
      })) {
        assert.deepEqual(
          [
            item.totalQuantity,
            item.availableQuantity,
            item.reservedQuantity,
            item.transferredQuantity,
          ],
          [1, 1, 0, 0],
        );
      }
    } finally {
      await fixture.close();
    }
  },
);
