const assert = require('node:assert/strict');
const { once } = require('node:events');
const { after, before, test } = require('node:test');
const express = require('express');
const mongoose = require('mongoose');

const {
  MATERIAL_CATEGORIES,
  BUSINESS_REVIEW_STATUSES,
  USER_ROLES,
} = require('../config/constants');
const {
  User,
  MaterialListing,
  BuyerRequirement,
  SavedMaterial,
  Quotation,
  Transaction,
  Review,
  AuditLog,
} = require('../models');
const AppError = require('../utils/AppError');
const errorHandler = require('../middleware/errorHandler');

function newObjectId() {
  return new mongoose.Types.ObjectId();
}

test('constants define expected roles, review statuses, and six material categories', () => {
  assert.deepEqual(USER_ROLES, ['business', 'admin']);
  assert.deepEqual(BUSINESS_REVIEW_STATUSES, [
    'pending',
    'approved',
    'changes_requested',
    'rejected',
  ]);
  assert.equal(MATERIAL_CATEGORIES.length, 6);
});

test('User schema validates business profile fields and excludes passwordHash from serialization', async () => {
  const user = new User({
    fullName: 'Asha Kulkarni',
    email: 'asha@apexpune.example',
    passwordHash: '$2b$10$hashedpasswordplaceholder',
    phone: '+91 9822011223',
    role: 'business',
    businessName: 'Apex Precision Fabrication Pvt. Ltd.',
    businessType: 'fabricator',
    industryCategory: 'Sheet Metal Fabrication',
    gstin: '27AABCA1234D1Z5',
    businessAddress: 'Plot 42, Bhosari MIDC',
    state: 'Maharashtra',
    city: 'Pune',
    pinCode: '411026',
    businessPreference: 'both',
    preferredCategories: ['Metals and alloys', 'Wood and pallets'],
    businessDescription: 'Precision laser cutting and metal enclosures.',
  });

  await user.validate();

  assert.equal(user.reviewStatus, 'pending');
  assert.equal(user.isActive, true);
  assert.equal(User.schema.path('passwordHash').options.select, false);

  const json = user.toJSON();
  assert.equal(json.passwordHash, undefined);
  assert.equal(json.businessName, 'Apex Precision Fabrication Pvt. Ltd.');
});

test('User schema rejects invalid role, GSTIN, PIN code, and missing business name', async () => {
  const invalidRoleUser = new User({
    fullName: 'Test User',
    email: 'bad@example.com',
    passwordHash: 'hash',
    phone: '9876543210',
    role: 'superadmin',
    businessName: 'Test Co',
  });
  await assert.rejects(() => invalidRoleUser.validate(), /Account role/);

  const invalidDetailsUser = new User({
    fullName: 'Test User',
    email: 'bad2@example.com',
    passwordHash: 'hash',
    phone: '9876543210',
    role: 'business',
    gstin: 'INVALIDGST',
    pinCode: '01234',
  });
  await assert.rejects(
    () => invalidDetailsUser.validate(),
    (error) => {
      assert.ok(error.errors.businessName);
      assert.ok(error.errors.gstin);
      assert.ok(error.errors.pinCode);
      return true;
    },
  );
});

test('MaterialListing validates non-hazardous confirmation, quantities, and donation pricing', async () => {
  const supplierId = newObjectId();

  const donationListing = new MaterialListing({
    supplier: supplierId,
    title: 'Heat-Treated Euro Pallets',
    category: 'Wood and pallets',
    description: 'Clean heat-treated 1200x800 pallets from inbound logistics.',
    condition: 'reusable_grade_a',
    transactionMode: 'donation',
    unit: 'Unit',
    totalQuantity: 180,
    availableQuantity: 180,
    minOrderQuantity: 10,
    pickupLocation: {
      city: 'Ahmedabad',
      state: 'Gujarat',
    },
    isNonHazardousConfirmed: true,
  });

  await donationListing.validate();
  assert.equal(donationListing.pricePerUnit, 0);

  const hazardousListing = new MaterialListing({
    supplier: supplierId,
    title: 'Unconfirmed Solvent Drums',
    category: 'Other safe materials',
    description: 'Unverified industrial containers awaiting disposal.',
    condition: 'other_clean',
    transactionMode: 'sale',
    unit: 'Litre',
    totalQuantity: 50,
    availableQuantity: 60,
    minOrderQuantity: 5,
    pricePerUnit: 0,
    pickupLocation: {
      city: 'Pune',
      state: 'Maharashtra',
    },
    isNonHazardousConfirmed: false,
  });

  await assert.rejects(
    () => hazardousListing.validate(),
    (error) => {
      assert.ok(error.errors.isNonHazardousConfirmed);
      assert.ok(error.errors.availableQuantity);
      assert.ok(error.errors.pricePerUnit);
      return true;
    },
  );
});

test('BuyerRequirement and SavedMaterial enforce valid quantities, modes, and uniqueness index', async () => {
  const buyerId = newObjectId();
  const requirement = new BuyerRequirement({
    buyer: buyerId,
    title: 'Monthly 304 Stainless Offcuts',
    category: 'Metals and alloys',
    description: 'Seeking clean 2mm 304 offcuts for bracket stamping.',
    requiredQuantity: 2.5,
    unit: 'MT',
    acceptedModes: ['sale', 'exchange'],
    preferredLocation: { state: 'Maharashtra', city: 'Pune' },
  });
  await requirement.validate();

  const badRequirement = new BuyerRequirement({
    buyer: buyerId,
    title: 'Invalid Requirement',
    category: 'Metals and alloys',
    description: 'Missing accepted modes and invalid quantity.',
    requiredQuantity: 0,
    unit: 'MT',
    acceptedModes: [],
    preferredLocation: { state: 'Maharashtra' },
  });
  await assert.rejects(() => badRequirement.validate());

  const indexes = SavedMaterial.schema.indexes();
  const uniquePair = indexes.find(
    ([fields, options]) =>
      fields.user === 1 && fields.listing === 1 && options.unique === true,
  );
  assert.ok(uniquePair);
});

test('Quotation and Transaction enforce negotiation, non-reservation, and self-trade guards', async () => {
  const buyerId = newObjectId();
  const supplierId = newObjectId();
  const listingId = newObjectId();

  const quote = new Quotation({
    listing: listingId,
    buyer: buyerId,
    supplier: supplierId,
    transactionMode: 'exchange',
    requestedQuantity: 1.5,
    unit: 'MT',
    proposedPricePerUnit: 0,
    exchangeOfferDetails: '1.2 MT 5052 Aluminium sheets',
    negotiationHistory: [
      {
        actor: buyerId,
        actorRole: 'buyer',
        action: 'requested',
        quantity: 1.5,
        exchangeOfferDetails: '1.2 MT 5052 Aluminium sheets',
      },
    ],
  });
  await quote.validate();
  assert.equal(quote.reservesInventory, false);

  const reservingQuote = new Quotation({
    listing: listingId,
    buyer: buyerId,
    supplier: supplierId,
    transactionMode: 'sale',
    requestedQuantity: 1.5,
    unit: 'MT',
    proposedPricePerUnit: 95000,
    reservesInventory: true,
  });
  await assert.rejects(() => reservingQuote.validate(), /must not reserve/);

  const selfQuote = new Quotation({
    listing: listingId,
    buyer: buyerId,
    supplier: buyerId,
    transactionMode: 'sale',
    requestedQuantity: 1,
    unit: 'MT',
    proposedPricePerUnit: 90000,
  });
  await assert.rejects(() => selfQuote.validate(), /same business account/);

  const donationTxn = new Transaction({
    quotation: quote._id,
    listing: listingId,
    buyer: buyerId,
    supplier: supplierId,
    transactionMode: 'donation',
    reservedQuantity: 10,
    unit: 'Unit',
    agreedPricePerUnit: 500,
    totalAmount: 5000,
  });
  await donationTxn.validate();
  assert.equal(donationTxn.agreedPricePerUnit, 0);
  assert.equal(donationTxn.totalAmount, 0);

  const txnIndexes = Transaction.schema.indexes();
  const uniqueQuotation = txnIndexes.find(
    ([fields, options]) => fields.quotation === 1 && options.unique === true,
  );
  assert.ok(uniqueQuotation);
});

test('Review and AuditLog enforce rating bounds, uniqueness, and append-only timestamps', async () => {
  const reviewerId = newObjectId();
  const revieweeId = newObjectId();
  const txnId = newObjectId();

  const review = new Review({
    transaction: txnId,
    reviewer: reviewerId,
    reviewee: revieweeId,
    rating: 5,
    comment: 'Prompt pickup coordination and accurate material grade.',
  });
  await review.validate();

  const badReview = new Review({
    transaction: txnId,
    reviewer: reviewerId,
    reviewee: reviewerId,
    rating: 4.5,
  });
  await assert.rejects(
    () => badReview.validate(),
    (error) => {
      assert.ok(error.errors.reviewee);
      assert.ok(error.errors.rating);
      return true;
    },
  );

  const audit = new AuditLog({
    actor: reviewerId,
    actorRole: 'admin',
    action: 'BUSINESS_PROFILE_REVIEWED',
    entityType: 'User',
    entityId: revieweeId,
    summary: 'Approved business profile details after review.',
  });
  await audit.validate();
  assert.equal(AuditLog.schema.options.timestamps.updatedAt, false);
});

let testServer;
let testOrigin;

before(async () => {
  const app = express();
  app.get('/app-error', (_req, _res, next) => {
    next(new AppError('Listing is no longer available', 409));
  });
  app.get('/cast-error', (_req, _res, next) => {
    const err = new mongoose.Error.CastError('ObjectId', 'bad-id', '_id');
    next(err);
  });
  app.get('/validation-error', async (_req, _res, next) => {
    try {
      await new SavedMaterial({}).validate();
    } catch (error) {
      next(error);
    }
  });
  app.get('/duplicate-error', (_req, _res, next) => {
    const dupErr = new Error('E11000 duplicate key');
    dupErr.code = 11000;
    dupErr.keyPattern = { email: 1 };
    dupErr.keyValue = { email: 'private@example.com' };
    next(dupErr);
  });
  app.get('/unknown-error', (_req, _res, next) => {
    next(new Error('Internal secret detail'));
  });
  app.use(errorHandler);

  testServer = app.listen(0, '127.0.0.1');
  await once(testServer, 'listening');
  testOrigin = `http://127.0.0.1:${testServer.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    testServer.close((error) => (error ? reject(error) : resolve()));
  });
});

test('errorHandler returns sanitized JSON responses for AppError and Mongoose errors', async () => {
  const appErrRes = await fetch(`${testOrigin}/app-error`);
  assert.equal(appErrRes.status, 409);
  assert.deepEqual(await appErrRes.json(), {
    success: false,
    message: 'Listing is no longer available',
  });

  const castRes = await fetch(`${testOrigin}/cast-error`);
  assert.equal(castRes.status, 400);
  assert.deepEqual(await castRes.json(), {
    success: false,
    message: 'Invalid resource identifier',
  });

  const valRes = await fetch(`${testOrigin}/validation-error`);
  assert.equal(valRes.status, 400);
  const valBody = await valRes.json();
  assert.equal(valBody.success, false);
  assert.equal(valBody.message, 'Validation failed');
  assert.ok(Array.isArray(valBody.errors) && valBody.errors.length >= 2);

  const dupRes = await fetch(`${testOrigin}/duplicate-error`);
  assert.equal(dupRes.status, 409);
  const dupBody = await dupRes.json();
  assert.deepEqual(dupBody, {
    success: false,
    message: 'email already exists',
  });
  assert.equal(JSON.stringify(dupBody).includes('private@example.com'), false);

  const unknownRes = await fetch(`${testOrigin}/unknown-error`);
  assert.equal(unknownRes.status, 500);
  assert.deepEqual(await unknownRes.json(), {
    success: false,
    message: 'An unexpected error occurred',
  });
});
