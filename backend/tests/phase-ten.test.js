const { test } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const {
  User,
  MaterialListing,
  BuyerRequirement,
  Quotation,
  Transaction,
  Review,
  AuditLog,
} = require('../models');
const { TOKEN_OPTIONS } = require('../config/auth');
const { cell } = require('../controllers/adminExport');
const openFixture = require('../test-support/marketplaceAtlas');

test('admin CSV quotes commas, quotes and line breaks and neutralizes formula prefixes', () => {
  assert.equal(cell('A,"B"\nC'), '"A,""B""\nC"');
  assert.equal(cell('  =1+1'), '"\'  =1+1"');
  assert.equal(cell('@SUM(A1)'), '"\'@SUM(A1)"');
  assert.equal(cell(-42), '"-42"');
});

test(
  'Atlas admin access, approval, moderation, stock safety, monitoring and streamed reports',
  { skip: process.env.WASTEMATCH_TEST_ATLAS !== '1' },
  async () => {
    const fixture = await openFixture();
    try {
      await Promise.all([
        BuyerRequirement.init(),
        Quotation.init(),
        Transaction.init(),
        Review.init(),
        AuditLog.init(),
      ]);
      const seller = fixture.approved,
        buyer = fixture.other,
        pending = fixture.pending;
      const { passwordHash } = await User.findById(seller.id).select(
        '+passwordHash',
      );
      const admin = await User.create({
        fullName: 'Isolated QA Admin',
        email: 'admin-phase10@example.test',
        businessName: 'Admin QA',
        phone: '9876543210',
        role: 'admin',
        passwordHash,
      });
      const { url, origin, password } = fixture;
      const session = 'wastematch_session=';
      async function call(
        path,
        {
          user,
          body,
          method = body ? 'POST' : 'GET',
          cookie,
          requestOrigin = origin,
        } = {},
      ) {
        const headers = { Origin: requestOrigin };
        if (cookie) headers.Cookie = cookie;
        else if (user)
          headers.Cookie =
            session +
            jwt.sign({}, process.env.JWT_SECRET, {
              ...TOKEN_OPTIONS,
              subject: user.id,
              expiresIn: '5m',
            });
        if (body) headers['Content-Type'] = 'application/json';
        const response = await fetch(url + path, {
          method,
          headers,
          body: body && JSON.stringify(body),
        });
        const data = response.headers.get('content-type')?.includes('json')
          ? await response.json()
          : await response.text();
        return { response, data };
      }
      async function expect(path, status, options) {
        const result = await call(path, options);
        assert.equal(result.response.status, status, result.data?.message);
        return result;
      }
      const login = await expect('/api/auth/login', 200, {
        body: { email: admin.email, password },
      });
      const cookie = login.response.headers.get('set-cookie').split(';')[0];
      const adminAuth = { cookie };
      const root = '/api/admin';
      await expect(root + '/overview', 401);
      await expect(root + '/overview', 403, { user: buyer });
      await expect(root + '/reports/businesses.csv', 403, { user: buyer });
      await expect(root + '/businesses?status=invalid', 400, adminAuth);
      await expect(root + '/businesses/' + admin.id, 404, adminAuth);
      const stats = await expect(root + '/overview', 200, adminAuth);
      assert.equal(stats.data.data.businesses, 4);
      assert.equal(stats.data.data.pending, 1);
      assert.equal(
        (
          await expect(
            root + '/businesses?status=pending&q=phase',
            200,
            adminAuth,
          )
        ).data.pagination.total,
        1,
      );
      for (const status of ['rejected', 'changes_requested', 'approved']) {
        const profile = await expect(
          '/api/customers/' + pending.id,
          200,
          adminAuth,
        );
        await expect('/api/customers/' + pending.id + '/review', 200, {
          ...adminAuth,
          method: 'PATCH',
          body: {
            status,
            notes: 'QA application review.',
            profileUpdatedAt: profile.data.data.updatedAt,
          },
        });
      }
      async function moderate(
        directory,
        id,
        action,
        expected = 200,
        opts = {},
      ) {
        const row = (
          await expect(root + '/' + directory + '/' + id, 200, adminAuth)
        ).data.data;
        return expect(
          root + '/' + directory + '/' + id + '/moderation',
          expected,
          {
            ...adminAuth,
            method: 'PATCH',
            body: {
              action,
              updatedAt: row.updatedAt,
              reason: 'Isolated moderation test reason.',
            },
            ...opts,
          },
        );
      }
      await moderate('businesses', seller.id, 'suspend', 403, {
        requestOrigin: 'http://untrusted.example.test',
      });
      await moderate('businesses', seller.id, 'suspend');
      await expect('/api/auth/me', 403, { user: seller });
      await moderate('businesses', fixture.inactive.id, 'reactivate', 409);
      await moderate('businesses', seller.id, 'reactivate');
      await expect('/api/auth/me', 200, { user: seller });
      const listing = await MaterialListing.create({
        supplier: seller._id,
        title: '=Formula test copper',
        description: 'Copper for isolated administrative tests',
        category: 'Metals and alloys',
        condition: 'unused_offcut',
        unit: 'kg',
        transactionMode: 'sale',
        pricePerUnit: 80,
        totalQuantity: 100,
        availableQuantity: 100,
        minOrderQuantity: 10,
        pickupLocation: {
          city: 'Pune',
          state: 'Maharashtra',
          address: 'Private warehouse',
        },
        isNonHazardousConfirmed: true,
      });
      const base = {
        buyer: buyer._id,
        title: 'Shareable copper demand',
        materialName: 'Copper sheet',
        description: 'Clean reusable sheet stock for isolated admin testing.',
        category: 'Metals and alloys',
        requiredQuantity: 20,
        unit: 'kg',
        acceptedModes: ['sale'],
        preferredLocation: { state: 'Maharashtra' },
      };
      const [shared, privateRow] = await BuyerRequirement.create([
        { ...base, shared: true },
        { ...base, title: 'Confidential title', shared: false },
      ]);
      assert.equal(
        (await expect(root + '/requirements?q=Confidential', 200, adminAuth))
          .data.pagination.total,
        0,
      );
      assert.equal(
        (await expect(root + '/requirements/' + privateRow.id, 200, adminAuth))
          .data.data.title,
        undefined,
      );
      await moderate('requirements', privateRow.id, 'withdraw', 409);
      await moderate('requirements', shared.id, 'withdraw');
      const quote = (
        await expect('/api/quotations', 201, {
          user: buyer,
          body: {
            listingId: listing.id,
            simple: true,
            quantity: 30,
            unit: 'kg',
            paymentPreference: 'cod',
          },
        })
      ).data.data;
      await expect('/api/quotations/' + quote._id + '/accept', 200, {
        user: seller,
        body: { revision: 1 },
      });
      const deal = (
        await expect('/api/transactions', 201, {
          user: buyer,
          body: { quotationId: quote._id },
        })
      ).data.data;
      assert.equal(
        (await expect(root + '/requests/' + quote._id, 200, adminAuth)).data
          .data.acceptedTerms.paymentPreference,
        'cod',
      );
      await expect(root + '/requests/' + quote._id + '/moderation', 400, {
        ...adminAuth,
        method: 'PATCH',
        body: {
          action: 'accept',
          reason: 'This must be denied.',
          updatedAt: new Date().toISOString(),
        },
      });
      assert.equal(
        (await expect(root + '/deals/' + deal._id, 200, adminAuth)).data.data
          .pickupSchedule?.address,
        undefined,
      );
      await moderate('materials', listing.id, 'withdraw');
      await expect('/api/transactions/' + deal._id + '/propose-pickup', 409, {
        user: seller,
        body: {
          revision: 1,
          pickup: {
            date: new Date(Date.now() + 3 * 86400000)
              .toISOString()
              .slice(0, 10),
            start: '14:00',
            end: '15:00',
            address: 'QA loading dock',
            phone: '9876543210',
          },
        },
      });
      await expect('/api/materials/' + listing.id, 404);
      let stock = await MaterialListing.findById(listing.id);
      assert.deepEqual(
        [stock.status, stock.availableQuantity, stock.reservedQuantity],
        ['withdrawn', 70, 30],
      );
      await expect('/api/transactions/' + deal._id + '/cancel', 200, {
        user: buyer,
        body: { revision: 1, reason: 'Listing removed by administrator.' },
      });
      stock = await MaterialListing.findById(listing.id);
      assert.deepEqual(
        [stock.status, stock.availableQuantity, stock.reservedQuantity],
        ['withdrawn', 100, 0],
      );
      const completed = await Transaction.create({
        ...(await Transaction.findById(deal._id).select('-_id -__v').lean()),
        quotation: new (require('mongoose').Types.ObjectId)(),
        reference: 'QA-COMPLETED',
        status: 'completed',
      });
      const review = await Review.create({
        transaction: completed._id,
        reviewer: buyer._id,
        reviewee: seller._id,
        rating: 4,
        comment: 'QA review content',
      });
      await moderate('reviews', review.id, 'hide');
      assert.equal(
        (
          await expect('/api/transactions/' + completed.id + '/reviews', 200, {
            user: buyer,
          })
        ).data.data.length,
        0,
      );
      const persisted = await Review.findById(review.id);
      assert.equal(persisted.rating, 4);
      assert.equal(persisted.comment, review.comment);
      await moderate('reviews', review.id, 'restore');
      assert.equal(
        (
          await expect('/api/transactions/' + completed.id + '/reviews', 200, {
            user: buyer,
          })
        ).data.data.length,
        1,
      );
      const logs = (
        await expect(root + '/audit?q=withdraw&limit=1', 200, adminAuth)
      ).data;
      assert.equal(logs.pagination.total, 2);
      assert.equal(logs.data.length, 1);
      assert.equal(logs.data[0].metadata, undefined);
      assert.ok(logs.data[0].actor.fullName);
      for (const directory of [
        'businesses',
        'materials',
        'requests',
        'deals',
      ]) {
        const report = await expect(
          root + '/reports/' + directory + '.csv',
          200,
          adminAuth,
        );
        assert.match(
          report.response.headers.get('content-disposition'),
          /attachment/,
        );
        assert.match(report.response.headers.get('content-type'), /text\/csv/);
        assert.doesNotMatch(
          report.data,
          /passwordHash|Private warehouse|admin-phase10@example.test/,
        );
        if (directory === 'materials')
          assert.match(report.data, /"'=Formula test copper"/);
      }
    } finally {
      await fixture.close();
    }
  },
);
