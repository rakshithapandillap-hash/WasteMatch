const mongoose = require('mongoose');
const {
  User,
  MaterialListing,
  SavedMaterial,
  BuyerRequirement,
  Quotation,
  Transaction,
  Review,
  AuditLog,
} = require('../models');
const { demoFilter } = require('./marker');

async function referencedIds(sources, ids, session) {
  const protectedIds = new Set();
  for (const [Model, field, filter = {}] of sources) {
    const found = await Model.distinct(field, {
      ...filter,
      [field]: { $in: ids },
    }).session(session);
    for (const id of found) protectedIds.add(String(id));
  }
  return protectedIds;
}

async function cleanupDemoData(marker = demoFilter) {
  return mongoose.connection.transaction(async (session) => {
    const quotes = await Quotation.distinct('_id', { demoKey: marker }).session(
      session,
    );
    const protectedQuotes = await referencedIds(
      [
        [Transaction, 'quotation'],
        [AuditLog, 'entityId', { entityType: 'Quotation' }],
      ],
      quotes,
      session,
    );
    const deletedQuotes = await Quotation.deleteMany(
      {
        demoKey: marker,
        _id: { $in: quotes.filter((id) => !protectedQuotes.has(String(id))) },
      },
      { session },
    );
    const listings = await MaterialListing.distinct('_id', {
      demoKey: marker,
    }).session(session);
    const users = await User.distinct('_id', {
      demoKey: marker,
      role: 'business',
    }).session(session);
    const preservedListings = await referencedIds(
      [
        [SavedMaterial, 'listing', { demoKey: { $not: marker } }],
        [Quotation, 'listing'],
        [Quotation, 'currentOffer.offeredListing'],
        [Quotation, 'negotiationHistory.offeredListing'],
        [Transaction, 'listing'],
        [Transaction, 'commitments.listing'],
        [AuditLog, 'entityId', { entityType: 'MaterialListing' }],
      ],
      listings,
      session,
    );
    const removable = listings.filter(
      (id) => !preservedListings.has(String(id)),
    );
    const saves = await SavedMaterial.deleteMany(
      { demoKey: marker },
      { session },
    );
    const removed = await MaterialListing.deleteMany(
      { _id: { $in: removable }, demoKey: marker },
      { session },
    );
    const protectedRequirements = await Quotation.distinct('requirement', {
      requirement: { $exists: true },
    }).session(session);
    const requirements = await BuyerRequirement.deleteMany(
      { demoKey: marker, _id: { $nin: protectedRequirements } },
      { session },
    );
    const preservedUsers = await referencedIds(
      [
        [MaterialListing, 'supplier'],
        [SavedMaterial, 'user'],
        [BuyerRequirement, 'buyer'],
        [Quotation, 'buyer'],
        [Quotation, 'supplier'],
        [Transaction, 'buyer'],
        [Transaction, 'supplier'],
        [Review, 'reviewer'],
        [Review, 'reviewee'],
        [AuditLog, 'actor'],
        [AuditLog, 'entityId', { entityType: 'User' }],
      ],
      users,
      session,
    );
    const deletable = users.filter((id) => !preservedUsers.has(String(id)));
    const accounts = await User.deleteMany(
      { _id: { $in: deletable }, demoKey: marker, role: 'business' },
      { session },
    );
    return {
      savesRemoved: saves.deletedCount,
      ...(deletedQuotes.deletedCount && {
        quotationsRemoved: deletedQuotes.deletedCount,
      }),
      ...(requirements.deletedCount && {
        requirementsRemoved: requirements.deletedCount,
      }),
      listingsRemoved: removed.deletedCount,
      businessesRemoved: accounts.deletedCount,
      referencedListingsKept: preservedListings.size,
      referencedBusinessesKept: preservedUsers.size,
    };
  });
}

module.exports = cleanupDemoData;
