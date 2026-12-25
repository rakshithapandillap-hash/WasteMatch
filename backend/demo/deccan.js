const mongoose = require('mongoose');
const { User, MaterialListing, SavedMaterial } = require('../models');
const { listings } = require('./dataset');
const publicPipeline = require('../utils/publicMaterials');
const { PREFIX } = require('./marker');

const DECCAN_PREFIX = PREFIX + 'deccan:';
const deccanFilter = { $regex: /^wastematch-demo-v1:deccan:/ };

function deccanLots(now, supplier) {
  const examples = listings(now);
  return Array.from({ length: 18 }, (_, index) => {
    const category = Math.floor(index / 3);
    const slot = index % 3;
    const example = examples[category * 20 + slot];
    const fields = { ...example };
    delete fields.key;
    delete fields.supplierIndex;
    const transactionMode = [
      'sale',
      'exchange',
      category % 2 ? 'sale' : 'donation',
    ][slot];
    const creation = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth() - ((category + slot) % 6),
        1,
      ),
    );
    const [material] = fields.title.split(' · ');
    return {
      ...fields,
      supplier,
      demoKey: DECCAN_PREFIX + 'listing:' + index,
      title: material + ' · Demo lot ' + String(index + 1).padStart(2, '0'),
      description:
        fields.description.split(' Staged in ')[0] +
        ' Representative demonstration stock. Terms and availability are illustrative.',
      pickupLocation: { city: 'Hyderabad', state: 'Telangana' },
      transactionMode,
      pricePerUnit:
        transactionMode === 'sale'
          ? [116, 58, 425, 36, 59, 185][category] * (slot === 2 ? 2 : 1)
          : 0,
      exchangePreferences:
        transactionMode === 'exchange'
          ? 'Example exchange for compatible clean industrial surplus.'
          : '',
      status: slot === 2 && category % 2 === 0 ? 'withdrawn' : 'active',
      availableQuantity: slot === 2 ? 0 : fields.availableQuantity,
      createdAt: creation,
      updatedAt: creation,
    };
  });
}

const demoAccount = require('./demoAccount');
async function seedDeccan({ deccanId, deccanName } = demoAccount()) {
  return mongoose.connection.transaction(async (session) => {
    const owner = await User.findOne({
      _id: deccanId,
      businessName: deccanName,
      role: 'business',
      reviewStatus: 'approved',
      isActive: true,
      demoKey: { $exists: false },
    })
      .select('_id')
      .session(session)
      .lean();
    if (!owner)
      throw new Error(
        'The authorized demonstration business is missing or ineligible.',
      );

    const planned = deccanLots(new Date(), owner._id);
    const existing = await MaterialListing.collection
      .find(
        { demoKey: { $in: planned.map((row) => row.demoKey) } },
        { projection: { _id: 0, demoKey: 1, supplier: 1 }, session },
      )
      .toArray();
    if (existing.some((row) => !row.supplier.equals(owner._id)))
      throw new Error('Demo listing ownership conflict.');
    const keys = new Set(existing.map((row) => row.demoKey));
    const newLots = planned.filter((row) => !keys.has(row.demoKey));

    const saved = await SavedMaterial.collection
      .find(
        { user: owner._id },
        { projection: { _id: 0, demoKey: 1, listing: 1 }, session },
      )
      .toArray();
    const occupied = new Set(saved.map(({ listing }) => String(listing)));
    const saveKeys = new Set(saved.map(({ demoKey }) => demoKey));
    const missing = Array.from(
      { length: 10 },
      (_, index) => DECCAN_PREFIX + 'saved:' + index,
    ).filter((key) => !saveKeys.has(key));
    const candidates = missing.length
      ? await MaterialListing.aggregate([
          ...publicPipeline({
            supplier: { $ne: owner._id },
            _id: { $nin: saved.map(({ listing }) => listing) },
          }),
          { $sort: { category: 1, _id: 1 } },
          {
            $group: {
              _id: '$category',
              listings: { $firstN: { input: '$_id', n: 10 } },
            },
          },
          { $sort: { _id: 1 } },
        ]).session(session)
      : [];
    const newSaves = [];
    for (let i = 0; newSaves.length < missing.length && i < 10; i += 1) {
      for (const { listings: ids } of candidates) {
        if (newSaves.length === missing.length) break;
        const listing = ids[i];
        if (!listing || occupied.has(String(listing))) continue;
        occupied.add(String(listing));
        newSaves.push({
          user: owner._id,
          listing,
          demoKey: missing[newSaves.length],
        });
      }
    }
    if (newSaves.length !== missing.length)
      throw new Error('Not enough eligible listings from other suppliers.');
    await MaterialListing.insertMany(newLots, { session });
    await SavedMaterial.insertMany(newSaves, { session });
    return { listingsCreated: newLots.length, savesCreated: newSaves.length };
  });
}

module.exports = {
  seedDeccan,
  deccanLots,
  deccanFilter,
};
