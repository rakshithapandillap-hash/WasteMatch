const mongoose = require('mongoose');
const { BuyerRequirement, MaterialListing, User } = require('../models');
const {
  MATERIAL_CATEGORIES,
  TRANSACTION_MODES,
} = require('../config/constants');
const { PREFIX } = require('./marker');
const demoAccount = require('./demoAccount');
const publicPipeline = require('../utils/publicMaterials');

async function seedRequirements({ deccanId, deccanName } = demoAccount()) {
  return mongoose.connection.transaction(async (session) => {
    const eligible = {
      role: 'business',
      isActive: true,
      reviewStatus: 'approved',
    };
    const buyers = await User.find({
      ...eligible,
      demoKey: { $regex: /^wastematch-demo-v1:business:/ },
    })
      .select('_id')
      .sort({ _id: 1 })
      .session(session)
      .lean();
    const deccan = await User.findOne({
      ...eligible,
      _id: deccanId,
      businessName: deccanName,
      demoKey: { $exists: false },
    })
      .select('_id')
      .session(session)
      .lean();
    if (!buyers.length || !deccan)
      throw new Error(
        'Eligible demo accounts and the approved demonstration business are required.',
      );
    const plan = Array.from({ length: 70 }, (_, i) => ({
      buyer: i < 60 ? buyers[i % buyers.length]._id : deccan._id,
      scope: i < 60 ? 'businesses' : 'deccan',
      index: i < 60 ? i : i - 60,
    }));
    const keys = plan.map(
      ({ scope, index }) => PREFIX + 'requirements:' + scope + ':' + index,
    );
    const existing = await BuyerRequirement.collection
      .find(
        { demoKey: { $in: keys } },
        { projection: { demoKey: 1, buyer: 1 }, session },
      )
      .toArray();
    const byKey = new Map(
      existing.map((row) => [row.demoKey, String(row.buyer)]),
    );
    if (
      plan.some(
        ({ buyer }, index) =>
          byKey.has(keys[index]) && byKey.get(keys[index]) !== String(buyer),
      )
    )
      throw new Error('Demo requirement ownership conflict.');
    if (existing.length === plan.length)
      return { created: 0, businesses: 0, deccan: 0 };
    const lots = await MaterialListing.aggregate([
      ...publicPipeline({}, { includeSupplierId: true }),
      { $sort: { _id: 1 } },
    ]).session(session);
    const rows = plan.flatMap(({ buyer, index }, i) => {
      if (byKey.has(keys[i])) return [];
      const category = MATERIAL_CATEGORIES[index % MATERIAL_CATEGORIES.length];
      const mode =
        TRANSACTION_MODES[Math.floor(index / 2) % TRANSACTION_MODES.length];
      const selections = lots.filter(
        (row) =>
          row.category === category &&
          row.transactionMode === mode &&
          String(row.supplier._id) !== String(buyer),
      );
      const fallback = lots.filter(
        (row) =>
          row.category === category &&
          String(row.supplier._id) !== String(buyer),
      );
      const lot = (selections.length ? selections : fallback)[
        Math.floor(index / 6) % (selections.length || fallback.length)
      ];
      if (!lot) throw new Error('Public demo material coverage is incomplete.');
      const modified = index % 5;
      const createdAt = new Date(Date.now() - (index + 1) * 86400000);
      return [
        {
          buyer,
          demoKey: keys[i],
          title: 'Demo demand ' + (index + 1) + ' · ' + category,
          materialName:
            modified === 1
              ? 'Reusable secondary stock'
              : lot.title.split(' · ')[0].slice(0, 100),
          description:
            'Illustrative sourcing requirement for classroom and portfolio demonstrations. Confirm material specifications and handling independently.',
          category,
          requiredQuantity: modified === 2 ? 1e9 : lot.minOrderQuantity,
          unit: lot.unit,
          acceptedModes: [lot.transactionMode],
          maxBudgetPerUnit:
            lot.transactionMode === 'sale' ? lot.pricePerUnit : null,
          preferredCondition: modified === 0 ? lot.condition : '',
          preferredGrade: modified === 0 ? lot.materialGrade || '' : '',
          preferredLocation:
            modified === 1
              ? { city: 'Pune', state: 'Maharashtra' }
              : {
                  city: lot.pickupLocation.city,
                  state: lot.pickupLocation.state,
                },
          allowAlternativeLocations: modified === 1,
          shared: true,
          status:
            modified === 3 ? 'closed' : modified === 4 ? 'cancelled' : 'open',
          neededByDate:
            modified < 3 ? null : new Date(createdAt.getTime() + 86400000),
          createdAt,
          updatedAt: createdAt,
        },
      ];
    });
    await BuyerRequirement.insertMany(rows, { session });
    return {
      created: rows.length,
      businesses: rows.filter((row) => !row.buyer.equals(deccan._id)).length,
      deccan: rows.filter((row) => row.buyer.equals(deccan._id)).length,
    };
  });
}
module.exports = seedRequirements;
