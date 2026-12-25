const mongoose = require('mongoose');
const {
  MaterialListing,
  Quotation,
  Transaction,
  Review,
  AuditLog,
  User,
} = require('../models');
const demoAccount = require('./demoAccount');
const { PREFIX } = require('./marker');
const { startFromQuotation } = require('../controllers/transactionController');
const { makeOffer } = require('../utils/quotationOffer');
const publicPipeline = require('../utils/publicMaterials');
const { stockChange } = require('../utils/transactionStock');

const prefix = PREFIX + 'transactions:';
const marker = /^wastematch-demo-v1:transactions:/;
const states = [
  'reserved',
  'pickup_scheduled',
  'ready',
  'in_transit',
  'completed',
  'completed',
  'cancelled',
  'completed',
];
const stages = [
  'reserved',
  'pickup_proposed',
  'pickup_scheduled',
  'ready',
  'in_transit',
  'completed',
];
const day = 86400000;
const same = (a, b) => String(a) === String(b);

function adequate(lot, amount, baseline) {
  return (
    lot.availableQuantity >= amount &&
    lot.availableQuantity - amount >=
      Math.max(lot.minOrderQuantity, baseline * 0.4)
  );
}

async function acceptedDemo(key, buyer, listing, session) {
  const id = new mongoose.Types.ObjectId();
  const supplier = listing.supplier._id;
  const requestedAt = new Date(Date.now() - 3 * day);
  const acceptedAt = new Date(+requestedAt + day);
  const offer = await makeOffer(
    {
      quantity: listing.minOrderQuantity,
      unit: listing.unit,
      note: 'Demonstration quotation for transaction workflow.',
      collectionTerms: 'Arrange a weekday collection window.',
      ...(listing.transactionMode === 'sale' && {
        pricePerUnit: Math.round(listing.pricePerUnit * 100) / 100,
      }),
      ...(listing.transactionMode === 'exchange' && {
        exchangeTerms:
          'Exchange for comparably graded industrial surplus by mutual agreement.',
      }),
    },
    listing,
    buyer,
    'buyer',
    requestedAt,
  );
  const [quote] = await Quotation.create(
    [
      {
        _id: id,
        demoKey: key,
        isDemo: true,
        reference: 'WMQ-' + String(id).toUpperCase(),
        buyer,
        supplier,
        listing: listing._id,
        transactionMode: listing.transactionMode,
        requestedQuantity: offer.quantity,
        unit: offer.unit,
        proposedPricePerUnit: offer.pricePaise / 100 || 0,
        exchangeOfferDetails: offer.exchangeOfferDetails,
        message: offer.note,
        expiresAt: offer.expiresAt,
        acceptedTerms: { ...offer, acceptedAt, acceptedBy: supplier },
        currentOffer: offer,
        negotiationHistory: [
          { ...offer, action: 'requested', createdAt: requestedAt },
          {
            ...offer,
            actor: supplier,
            actorRole: 'supplier',
            action: 'accepted',
            createdAt: acceptedAt,
          },
        ],
        status: 'accepted',
        revision: 2,
        createdAt: requestedAt,
        updatedAt: acceptedAt,
        material: {
          title: listing.title,
          image: listing.images?.[0],
          city: listing.pickupLocation?.city,
        },
      },
    ],
    { session },
  );
  return quote;
}

async function progress(item, state, session) {
  const now = Date.now();
  const activePickup = ['pickup_scheduled', 'ready'].includes(state);
  const pickupStart = new Date(now + (activePickup ? day : -day));
  const start = now - 2 * day;
  const history = (
    state === 'cancelled'
      ? ['reserved', 'cancelled']
      : stages.slice(0, stages.indexOf(state) + 1)
  ).map((status, index) => ({
    status,
    actor: ['reserved', 'pickup_scheduled', 'completed', 'cancelled'].includes(
      status,
    )
      ? item.buyer
      : item.supplier,
    at: new Date(
      index === 3 && activePickup
        ? now - 30 * 60000
        : start + index * 6 * 3600000,
    ),
  }));
  const at = history.at(-1).at;
  const picked = [
    'pickup_scheduled',
    'ready',
    'in_transit',
    'completed',
  ].includes(state);
  const collected = ['in_transit', 'completed'].includes(state);
  const changes = {
    status: state,
    statusHistory: history,
    revision: history.length,
    inventoryReservedAt: history[0].at,
    ...(picked && {
      pickupSchedule: {
        scheduledDate: pickupStart,
        endAt: new Date(+pickupStart + 2 * 3600000),
        timeWindow: 'Two-hour demonstration window',
        address:
          'Demonstration collection area, ' +
          (item.material?.city || 'supplier site'),
        dockInstructions: 'Demonstration only. Do not arrange collection.',
        proposedBy: item.supplier,
        confirmedAt: history[2].at,
      },
    }),
    ...(collected && { handedOverAt: history[4].at }),
    ...(state === 'completed' && { completedAt: at, receivedAt: at }),
    ...(state === 'cancelled' && {
      cancelledAt: at,
      cancellationReason: 'Illustrative cancellation before material handover.',
    }),
  };
  if (state === 'completed' || state === 'cancelled')
    await stockChange(
      item.commitments,
      state === 'completed' ? 'complete' : 'release',
      session,
    );
  await Transaction.updateOne(
    { _id: item._id },
    { $set: changes },
    { session },
  );
  if (state === 'completed')
    await Review.insertMany(
      [
        {
          transaction: item._id,
          reviewer: item.buyer,
          reviewee: item.supplier,
          rating: 5,
          comment:
            'Demonstration feedback: The supplier provided clear collection instructions.',
          isDemo: true,
          demoKey: prefix + 'review:' + item._id + ':buyer',
        },
        {
          transaction: item._id,
          reviewer: item.supplier,
          reviewee: item.buyer,
          rating: 4,
          comment:
            'Demonstration feedback: Receipt was confirmed after checking the material.',
          isDemo: true,
          demoKey: prefix + 'review:' + item._id + ':supplier',
        },
      ],
      { session },
    );
}

async function seedTransactions({ deccanId, deccanName } = demoAccount()) {
  return mongoose.connection.transaction(async (session) => {
    const eligible = {
      role: 'business',
      reviewStatus: 'approved',
      isActive: true,
    };
    const deccan = await User.findOne({
      ...eligible,
      _id: deccanId,
      businessName: deccanName,
    })
      .session(session)
      .lean();
    const businesses = await User.find({
      ...eligible,
      demoKey: { $regex: /^wastematch-demo-v1:business:/ },
    })
      .sort('_id')
      .select('_id')
      .session(session)
      .lean();
    if (!deccan || !businesses.length)
      throw new Error(
        'The selected business and approved demo accounts are required',
      );
    const people = new Set([
      ...businesses.map((row) => String(row._id)),
      String(deccan._id),
    ]);
    const existing = await Transaction.find({ demoKey: { $regex: marker } })
      .select('+demoKey')
      .session(session)
      .lean();
    const seeded = new Set(existing.map((row) => row.demoKey));
    const quoteIds = new Set(
      (await Transaction.distinct('quotation').session(session)).map(String),
    );
    const accepted = await Quotation.find({
      status: 'accepted',
      demoKey: { $regex: /^wastematch-demo-v1:quotations:/ },
    })
      .sort('_id')
      .session(session)
      .lean();
    const lots = await MaterialListing.aggregate([
      ...publicPipeline(
        {
          demoKey: { $regex: /^wastematch-demo-v1:/ },
        },
        { includeSupplierId: true },
      ),
      { $sort: { _id: 1 } },
    ]).session(session);
    const known = new Map(
      lots.map((lot) => [String(lot._id), lot.availableQuantity]),
    );
    let created = 0;
    for (let i = 0; i < 27; i++) {
      const key = prefix + 'record:' + i;
      if (seeded.has(key)) continue;
      const involvingDeccan = i < 9;
      const mode = ['sale', 'exchange', 'donation'][i % 3];
      const current = await MaterialListing.aggregate(
        publicPipeline(
          { _id: { $in: lots.map((lot) => lot._id) } },
          { includeSupplierId: true },
        ),
      ).session(session);
      const candidates = current.filter(
        (lot) =>
          adequate(lot, lot.minOrderQuantity, known.get(String(lot._id))) &&
          people.has(String(lot.supplier._id)),
      );
      const buyerAccounts = i < 5 ? [deccan] : businesses;
      let quote = accepted.find((row) => {
        if (
          quoteIds.has(String(row._id)) ||
          row.transactionMode !== mode ||
          row.acceptedTerms?.offeredListing ||
          !people.has(String(row.buyer)) ||
          !people.has(String(row.supplier))
        )
          return false;
        if (
          i < 5
            ? !same(row.buyer, deccan._id)
            : involvingDeccan
              ? !same(row.supplier, deccan._id)
              : same(row.buyer, deccan._id) || same(row.supplier, deccan._id)
        )
          return false;
        const lot = candidates.find((item) => same(item._id, row.listing));
        if (!lot || row.acceptedTerms?.unit !== lot.unit) return false;
        return (
          row.acceptedTerms.quantity >= lot.minOrderQuantity &&
          adequate(lot, row.acceptedTerms.quantity, known.get(String(lot._id)))
        );
      });
      if (!quote) {
        const suitable = candidates.filter((lot) =>
          i < 5 || !involvingDeccan
            ? !same(lot.supplier._id, deccan._id)
            : same(lot.supplier._id, deccan._id),
        );
        const preferred = suitable.filter(
          (lot) => lot.transactionMode === mode,
        );
        const choices = preferred.length ? preferred : suitable;
        const listing = choices[i % choices.length];
        if (!listing) continue;
        const buyers = buyerAccounts.filter(
          (account) => !same(account._id, listing.supplier._id),
        );
        if (!buyers.length) continue;
        quote = await acceptedDemo(
          prefix + 'quote:' + i,
          buyers[i % buyers.length]._id,
          listing,
          session,
        );
      }
      const record = await startFromQuotation(quote, session, key);
      await progress(record, states[i % states.length], session);
      quoteIds.add(String(quote._id));
      created++;
    }
    const records = await Transaction.find({ demoKey: { $regex: marker } })
      .session(session)
      .lean();
    const entries = records.filter(
      (row) => same(row.buyer, deccan._id) || same(row.supplier, deccan._id),
    );
    return {
      created,
      total: records.length,
      addedQuotations: await Quotation.countDocuments({
        demoKey: { $regex: marker },
      }).session(session),
      reviews: await Review.countDocuments({
        demoKey: { $regex: marker },
      }).session(session),
      states: Object.fromEntries(
        [...new Set(states)].map((state) => [
          state,
          records.filter((row) => row.status === state).length,
        ]),
      ),
      modes: Object.fromEntries(
        ['sale', 'exchange', 'donation'].map((mode) => [
          mode,
          records.filter((row) => row.transactionMode === mode).length,
        ]),
      ),
      deccan: {
        total: entries.length,
        purchases: entries.filter((row) => same(row.buyer, deccan._id)).length,
        supplies: entries.filter((row) => same(row.supplier, deccan._id))
          .length,
        completed: entries.filter((row) => row.status === 'completed').length,
      },
    };
  });
}

async function cleanupTransactions() {
  return mongoose.connection.transaction(async (session) => {
    const rows = await Transaction.find({ demoKey: { $regex: marker } })
      .session(session)
      .lean();
    let removed = 0;
    for (const row of rows) {
      const audited = await AuditLog.exists({
        entityType: 'Transaction',
        entityId: row._id,
      }).session(session);
      const feedback = await Review.exists({
        transaction: row._id,
        demoKey: { $not: marker },
      }).session(session);
      if (audited || feedback) continue;
      if (row.status !== 'cancelled')
        await stockChange(
          row.commitments,
          row.status === 'completed' ? 'restore-transferred' : 'release',
          session,
        );
      await Review.deleteMany(
        { transaction: row._id, demoKey: { $regex: marker } },
        { session },
      );
      await Transaction.deleteOne(
        { _id: row._id, demoKey: { $regex: marker } },
        { session },
      );
      await Quotation.deleteOne(
        { _id: row.quotation, demoKey: { $regex: marker } },
        { session },
      );
      removed++;
    }
    return { removed, protected: rows.length - removed };
  });
}

module.exports = { seedTransactions, cleanupTransactions };
