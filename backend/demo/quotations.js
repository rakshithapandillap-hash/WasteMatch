const mongoose = require('mongoose');
const {
  BuyerRequirement,
  MaterialListing,
  Quotation,
  User,
} = require('../models');
const publicPipeline = require('../utils/publicMaterials');
const { evaluateMatch, unitRatio } = require('../utils/materialMatching');
const { makeOffer } = require('../utils/quotationOffer');
const demoAccount = require('./demoAccount');
const { PREFIX } = require('./marker');

const marker = /^wastematch-demo-v1:quotations:/;
const states = [
  'pending',
  'countered',
  'accepted',
  'rejected',
  'withdrawn',
  'expired',
];
const modes = ['sale', 'exchange', 'donation'];
const day = 86400000;
const same = (a, b) => String(a) === String(b);

async function seedQuotations({ deccanId, deccanName } = demoAccount()) {
  return mongoose.connection.transaction(async (session) => {
    const eligible = {
      role: 'business',
      isActive: true,
      reviewStatus: 'approved',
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
      .session(session)
      .lean();
    if (!deccan || !businesses.length)
      throw new Error(
        'Approved demo businesses and the selected business are required',
      );
    const listings = await MaterialListing.aggregate([
      ...publicPipeline({}, { includeSupplierId: true }),
      { $sort: { _id: 1 } },
    ]).session(session);
    const requirements = await BuyerRequirement.find({
      status: 'open',
      demoKey: { $regex: /^wastematch-demo-v1:requirements:/ },
    })
      .session(session)
      .lean();
    const used = new Set(
      await Quotation.distinct('activeKey', {
        activeKey: { $exists: true },
      }).session(session),
    );
    const existing = new Set(
      await Quotation.distinct('demoKey', {
        demoKey: { $regex: marker },
      }).session(session),
    );
    const demoIds = new Set(businesses.map((item) => String(item._id)));
    const rows = [];
    for (let i = 0; i < 60; i++) {
      const demoKey = PREFIX + 'quotations:' + i;
      if (existing.has(demoKey)) continue;
      const sent = i < 10;
      const received = i >= 10 && i < 20;
      const status = states[i % states.length];
      const preferredMode = modes[i % modes.length];
      const open = ['pending', 'countered'].includes(status);
      const buyers = sent ? [deccan] : businesses;
      const candidates = listings.filter(
        (listing) =>
          (received || listing.transactionMode === preferredMode) &&
          (received
            ? same(listing.supplier._id, deccan._id)
            : demoIds.has(String(listing.supplier._id))),
      );
      let choice;
      for (let offset = 0; offset < buyers.length && !choice; offset++) {
        const buyer = buyers[(i + offset) % buyers.length];
        const available = candidates.filter(
          (listing) =>
            !same(buyer._id, listing.supplier._id) &&
            !used.has(buyer._id + ':' + listing._id),
        );
        if (!available.length) continue;
        const listing = available[i % available.length];
        choice = { buyer, listing };
        if (i % 2 === 0) {
          for (const requirement of requirements.filter((item) =>
            same(item.buyer, buyer._id),
          )) {
            const matched = available.find((material) =>
              evaluateMatch(requirement, material),
            );
            if (matched) {
              choice = { buyer, listing: matched, requirement };
              break;
            }
          }
        }
      }
      if (!choice)
        throw new Error(
          'Insufficient eligible inventory for demonstration quotations',
        );
      const { buyer, listing, requirement } = choice;
      const mode = listing.transactionMode;
      const supplier = listing.supplier._id;
      const id = new mongoose.Types.ObjectId();
      const activeKey = buyer._id + ':' + listing._id;
      if (open) used.add(activeKey);
      const createdAt = new Date(
        Date.now() - (status === 'expired' ? 14 : 1 + (i % 5)) * day,
      );
      const terms = {
        quantity:
          requirement?.requiredQuantity ||
          Math.min(
            listing.availableQuantity,
            Math.max(
              listing.minOrderQuantity,
              Math.min(10, listing.availableQuantity),
            ),
          ),
        unit: requirement?.unit || listing.unit,
        validDays: 7,
        note: 'Demonstration data · Please confirm the material condition and collection window.',
        collectionTerms:
          'Collection on a weekday during the supplier’s operating hours.',
      };
      if (mode === 'sale') {
        const ratio = unitRatio(listing.unit, terms.unit);
        terms.pricePerUnit = Math.max(
          0.01,
          Math.round((listing.pricePerUnit / ratio) * 100) / 100,
        );
      }
      if (mode === 'exchange')
        terms.exchangeTerms =
          'Proposed exchange for comparable sorted stock. Confirm grade and weight before collection.';
      const original = await makeOffer(
        terms,
        listing,
        buyer._id,
        'buyer',
        createdAt,
      );
      const later = new Date(+createdAt + 3600000);
      const countered = status === 'countered';
      const currentOffer = countered
        ? await makeOffer(
            {
              ...terms,
              note: 'Demonstration counteroffer · Collection after 2 p.m.',
            },
            listing,
            supplier,
            'supplier',
            later,
          )
        : original;
      const history = [{ ...original, action: 'requested', createdAt }];
      if (status !== 'pending')
        history.push({
          ...currentOffer,
          action: status,
          actor:
            status === 'withdrawn' || status === 'expired'
              ? buyer._id
              : supplier,
          actorRole:
            status === 'withdrawn' || status === 'expired'
              ? 'buyer'
              : 'supplier',
          createdAt: status === 'expired' ? original.expiresAt : later,
        });
      rows.push({
        _id: id,
        demoKey,
        isDemo: true,
        reference: 'WMQ-' + String(id).toUpperCase(),
        ...(open && { activeKey }),
        buyer: buyer._id,
        supplier,
        listing: listing._id,
        requirement: requirement?._id,
        requirementTitle: requirement?.title,
        transactionMode: mode,
        requestedQuantity: original.quantity,
        unit: original.unit,
        proposedPricePerUnit: original.pricePaise / 100 || 0,
        message: original.note,
        exchangeOfferDetails: original.exchangeOfferDetails,
        material: {
          title: listing.title,
          image: listing.images?.[0],
          city: listing.pickupLocation?.city,
        },
        status,
        currentOffer,
        expiresAt: currentOffer.expiresAt,
        revision: history.length,
        negotiationHistory: history,
        createdAt,
        updatedAt: history.at(-1).createdAt,
        ...(status === 'accepted' && {
          acceptedTerms: {
            ...original,
            acceptedBy: supplier,
            acceptedAt: later,
          },
        }),
      });
    }
    if (rows.length) await Quotation.insertMany(rows, { session });
    const generated = await Quotation.find({ demoKey: { $regex: marker } })
      .select('buyer supplier status transactionMode requirement')
      .session(session)
      .lean();
    const sent = generated.filter((item) => same(item.buyer, deccan._id));
    const received = generated.filter((item) =>
      same(item.supplier, deccan._id),
    );
    return {
      created: rows.length,
      total: generated.length,
      linked: generated.filter((item) => item.requirement).length,
      deccan: {
        sent: sent.length,
        received: received.length,
        accepted: [...sent, ...received].filter(
          (item) => item.status === 'accepted',
        ).length,
        actionable:
          sent.filter((item) => item.status === 'countered').length +
          received.filter((item) => item.status === 'pending').length,
      },
      states: Object.fromEntries(
        states.map((status) => [
          status,
          generated.filter((item) => item.status === status).length,
        ]),
      ),
      modes: Object.fromEntries(
        modes.map((mode) => [
          mode,
          generated.filter((item) => item.transactionMode === mode).length,
        ]),
      ),
    };
  });
}

module.exports = { seedQuotations, marker };
