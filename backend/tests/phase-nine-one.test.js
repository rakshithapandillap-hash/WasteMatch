const { test } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const {
  MaterialListing,
  Quotation,
  Transaction,
  Review,
  AuditLog,
} = require('../models');
const { TOKEN_OPTIONS } = require('../config/auth');
const openFixture = require('../test-support/marketplaceAtlas');

test(
  'Atlas simple requests use listed prices, protect contact details and reserve both exchange listings',
  { skip: process.env.WASTEMATCH_TEST_ATLAS !== '1' },
  async () => {
    const fixture = await openFixture();
    try {
      await Promise.all([
        Quotation.init(),
        Transaction.init(),
        Review.init(),
        AuditLog.init(),
      ]);
      const supplier = fixture.approved;
      const buyer = fixture.other;
      const base = {
        title: 'Copper sample listing',
        category: 'Metals and alloys',
        condition: 'unused_offcut',
        transactionMode: 'sale',
        unit: 'kg',
        totalQuantity: 1000,
        availableQuantity: 1000,
        minOrderQuantity: 100,
        pricePerUnit: 17.25,
        description: 'Clean material for isolated Phase 9.1 tests',
        pickupLocation: { city: 'Pune', state: 'Maharashtra' },
        isNonHazardousConfirmed: true,
        supplier: supplier._id,
      };
      const [sale, exchange, donation, offered] = await MaterialListing.create([
        base,
        {
          ...base,
          transactionMode: 'exchange',
          pricePerUnit: 0,
          exchangePreferences: 'Copper stock',
        },
        { ...base, transactionMode: 'donation', pricePerUnit: 0 },
        { ...base, supplier: buyer._id },
      ]);
      async function request(
        route,
        user,
        input,
        method = input ? 'POST' : 'GET',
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
        if (input) headers['Content-Type'] = 'application/json';
        const result = await fetch(fixture.url + route, {
          method,
          headers,
          body: input && JSON.stringify(input),
        });
        return { status: result.status, json: await result.json() };
      }
      async function expect(route, user, input, status = 200, method) {
        const result = await request(route, user, input, method);
        assert.equal(result.status, status, result.json.message);
        return result.json.data;
      }
      const quotes = '/api/quotations';
      const simple = (listing) => ({
        simple: true,
        listingId: listing.id,
        quantity: 300,
        unit: 'kg',
      });
      const publicMaterial = '/api/materials/' + sale.id;
      const contact = publicMaterial + '/contact';
      assert.equal((await expect(publicMaterial)).ownerId, supplier.id);
      assert.equal((await expect(publicMaterial)).supplier.phone, undefined);
      await expect(contact, undefined, undefined, 401);
      await expect(contact, fixture.pending, undefined, 403);
      assert.equal(await expect(contact, buyer), null);
      await expect(
        '/api/customers/me',
        supplier,
        { showBusinessPhone: true },
        200,
        'PATCH',
      );
      assert.equal((await expect(contact, buyer)).phone, supplier.phone);
      await expect(
        '/api/customers/me',
        supplier,
        { showBusinessPhone: false },
        200,
        'PATCH',
      );
      await expect(quotes, buyer, simple(sale), 400);
      await expect(
        quotes,
        buyer,
        { ...simple(sale), paymentPreference: 'bank' },
        400,
      );
      await expect(
        quotes,
        supplier,
        { ...simple(sale), paymentPreference: 'cod' },
        400,
      );
      await expect(
        quotes,
        buyer,
        { ...simple(sale), quantity: 1001, paymentPreference: 'online' },
        400,
      );
      const purchase = await expect(
        quotes,
        buyer,
        { ...simple(sale), pricePerUnit: 0.01, paymentPreference: 'cod' },
        201,
      );
      assert.equal(purchase.currentOffer.pricePaise, 1725);
      assert.equal(purchase.currentOffer.totalPaise, 517500);
      assert.equal(purchase.negotiationHistory[0].paymentPreference, 'cod');
      await expect(
        quotes,
        buyer,
        { ...simple(sale), paymentPreference: 'cod' },
        409,
      );
      const purchasePath = quotes + '/' + purchase._id;
      assert.equal((await expect(purchasePath, buyer)).contact, null);
      await expect(purchasePath + '/accept', buyer, { revision: 1 }, 403);
      await expect(purchasePath + '/accept', supplier, { revision: 1 });
      assert.equal(
        (await expect(purchasePath, buyer)).contact.phone,
        supplier.phone,
      );
      assert.equal(
        (await expect(purchasePath, supplier)).contact.phone,
        buyer.phone,
      );
      const deal = await expect(
        '/api/transactions',
        buyer,
        { quotationId: purchase._id },
        201,
      );
      assert.equal(deal.agreedTerms.paymentPreference, 'cod');
      assert.equal(
        (await expect('/api/transactions/' + deal._id, buyer)).contact.phone,
        supplier.phone,
      );
      await expect(
        quotes,
        buyer,
        { ...simple(donation), paymentPreference: 'online' },
        400,
      );
      const gift = await expect(quotes, buyer, simple(donation), 201);
      assert.equal(gift.currentOffer.pricePaise, undefined);
      await expect(quotes + '/' + gift._id + '/accept', supplier, {
        revision: 1,
      });
      const giftDeal = await expect(
        '/api/transactions',
        buyer,
        { quotationId: gift._id },
        201,
      );
      assert.equal(giftDeal.agreedTerms.paymentPreference, undefined);
      await expect(quotes, buyer, simple(exchange), 400);
      await expect(
        quotes,
        buyer,
        {
          ...simple(exchange),
          offeredListingId: sale.id,
          offeredQuantity: 200,
        },
        400,
      );
      const swap = await expect(
        quotes,
        buyer,
        {
          ...simple(exchange),
          offeredListingId: offered.id,
          offeredQuantity: 200,
        },
        201,
      );
      const swapPath = quotes + '/' + swap._id;
      const counter = await expect(swapPath + '/counteroffer', supplier, {
        revision: 1,
        quantity: 250,
        unit: 'kg',
        offeredQuantity: 225,
      });
      assert.equal(String(counter.currentOffer.offeredListing), offered.id);
      assert.equal(counter.currentOffer.offeredQuantity, 225);
      await expect(swapPath + '/accept', buyer, { revision: 2 });
      const exchangeDeal = await expect(
        '/api/transactions',
        buyer,
        { quotationId: swap._id },
        201,
      );
      assert.equal(exchangeDeal.commitments.length, 2);
      const [source, reciprocal] = await Promise.all([
        MaterialListing.findById(exchange.id),
        MaterialListing.findById(offered.id),
      ]);
      assert.deepEqual(
        [
          source.availableQuantity,
          source.reservedQuantity,
          reciprocal.availableQuantity,
          reciprocal.reservedQuantity,
        ],
        [750, 250, 775, 225],
      );
    } finally {
      await fixture.close();
    }
  },
);
