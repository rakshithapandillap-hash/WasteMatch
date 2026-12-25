const { randomBytes } = require('node:crypto');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { User, MaterialListing, SavedMaterial } = require('../models');
const { businesses, listings } = require('./dataset');
const { PREFIX } = require('./marker');

async function missingRows(Model, rows, session) {
  const known = await Model.collection
    .find(
      { demoKey: { $in: rows.map((row) => row.demoKey) } },
      { projection: { demoKey: 1 }, session },
    )
    .toArray();
  const ids = new Map(known.map((row) => [row.demoKey, row._id]));
  const missing = rows.filter((row) => !ids.has(row.demoKey));
  return { missing, ids };
}

async function seedDemoData() {
  const businessRows = businesses().map(({ slug, ...row }) => ({
    ...row,
    demoKey: PREFIX + 'business:' + slug,
  }));
  const listingRows = listings(new Date());
  // Distinct, random secrets are discarded after hashing. Demo access is opted into separately.
  const existing = await User.collection
    .find(
      { demoKey: { $in: businessRows.map((row) => row.demoKey) } },
      { projection: { _id: 0, demoKey: 1 } },
    )
    .toArray();
  const existingKeys = new Set(existing.map((row) => row.demoKey));
  const hashes = new Map();
  for (const row of businessRows) {
    if (!existingKeys.has(row.demoKey))
      hashes.set(
        row.demoKey,
        await bcrypt.hash(randomBytes(32).toString('hex'), 12),
      );
  }
  return mongoose.connection.transaction(async (session) => {
    const { missing: newBusinesses, ids: businessIds } = await missingRows(
      User,
      businessRows,
      session,
    );
    const users = await User.insertMany(
      newBusinesses.map((row) => ({
        ...row,
        passwordHash: hashes.get(row.demoKey),
      })),
      { session },
    );
    users.forEach((row) => businessIds.set(row.demoKey, row._id));

    const lots = listingRows.map(({ key, supplierIndex, ...fields }) => ({
      ...fields,
      supplier: businessIds.get(businessRows[supplierIndex].demoKey),
      demoKey: PREFIX + 'listing:' + key,
    }));
    const { missing: newListings, ids: listingIds } = await missingRows(
      MaterialListing,
      lots,
      session,
    );
    const created = await MaterialListing.insertMany(newListings, { session });
    created.forEach((row) => listingIds.set(row.demoKey, row._id));

    // Use current eligibility so reruns don't seed saves against listings edited to unavailable.
    const publicSuppliers = await User.find({
      _id: { $in: [...businessIds.values()] },
      role: 'business',
      isActive: true,
      reviewStatus: 'approved',
    })
      .select('_id')
      .session(session)
      .lean();
    const available = await MaterialListing.find({
      _id: { $in: [...listingIds.values()] },
      supplier: { $in: publicSuppliers.map((row) => row._id) },
      status: 'active',
      isNonHazardousConfirmed: true,
      availableQuantity: { $gt: 0 },
      $expr: { $gte: ['$availableQuantity', '$minOrderQuantity'] },
    })
      .select('_id supplier')
      .sort({ _id: 1 })
      .session(session)
      .lean();
    const existingSaves = await SavedMaterial.collection
      .find(
        { user: { $in: [...businessIds.values()] } },
        { projection: { _id: 0, user: 1, listing: 1, demoKey: 1 }, session },
      )
      .toArray();
    const occupied = new Set(
      existingSaves.map((entry) => `${entry.user}:${entry.listing}`),
    );
    const saveKeys = new Set(existingSaves.map((entry) => entry.demoKey));
    const newSaves = [];
    businessRows.forEach((business, index) => {
      const user = businessIds.get(business.demoKey);
      const choices = available.filter(
        (lot) => String(lot.supplier) !== String(user),
      );
      for (let slot = 0; slot < 2; slot++) {
        const demoKey = PREFIX + 'saved:' + index + ':' + slot;
        if (saveKeys.has(demoKey)) continue;
        const offset = (index * 7 + slot * 13) % choices.length;
        const rotated = [...choices.slice(offset), ...choices.slice(0, offset)];
        const lot = rotated.find(
          (choice) => !occupied.has(`${user}:${choice._id}`),
        );
        if (!lot) continue;
        occupied.add(`${user}:${lot._id}`);
        newSaves.push({ user, listing: lot._id, demoKey });
      }
    });
    await SavedMaterial.insertMany(newSaves, { session });
    return {
      businessesCreated: users.length,
      listingsCreated: created.length,
      savesCreated: newSaves.length,
    };
  });
}

module.exports = seedDemoData;
