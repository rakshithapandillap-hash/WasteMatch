const mongoose = require('mongoose');
const { otherBusinessContact } = require('../utils/businessContact');
const { currentStatus } = require('../utils/requirementStatus');
const Quotation = require('../models/Quotation');
const BuyerRequirement = require('../models/BuyerRequirement');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const AppError = require('../utils/AppError');
const { checkFields } = require('../utils/accountInput');
const { objectId, pagination } = require('../utils/materialInput');
const { unitRatio } = require('../utils/materialMatching');
const {
  QUOTATION_STATUSES,
  TRANSACTION_MODES,
} = require('../config/constants');
const {
  fields,
  eligibleListing,
  makeOffer,
  validateQuantity,
} = require('../utils/quotationOffer');

const open = ['pending', 'countered'];
const same = (a, b) => String(a) === String(b);
const participants = (id) => ({ $or: [{ buyer: id }, { supplier: id }] });
const businessNames = 'businessName';
const publicQuote = '-demoKey -activeKey -__v';

function visible(query) {
  return query.select(publicQuote).populate('buyer supplier', businessNames);
}

async function expire(scope) {
  const now = new Date();
  await Quotation.updateMany(
    {
      ...scope,
      status: { $in: open },
      currentOffer: { $exists: true },
      expiresAt: { $lte: now },
    },
    [
      {
        $set: {
          status: 'expired',
          activeKey: '$$REMOVE',
          updatedAt: now,
          negotiationHistory: {
            $concatArrays: [
              '$negotiationHistory',
              [
                {
                  $mergeObjects: [
                    '$currentOffer',
                    { action: 'expired', createdAt: '$expiresAt' },
                  ],
                },
              ],
            ],
          },
        },
      },
    ],
    { timestamps: false, updatePipeline: true },
  );
}

function result(response, data, status = 200) {
  response.status(status).json({ success: true, data });
}

async function getQuote(id, user) {
  const scope = { _id: objectId(id), ...participants(user) };
  await expire(scope);
  const quote = await Quotation.findOne(scope).lean();
  if (!quote) throw new AppError('Quotation not found', 404);
  return quote;
}

async function create(request, response) {
  const { body, user } = request;
  checkFields(
    body,
    ['listingId', 'requirementId', 'simple', ...fields],
    ['listingId'],
  );
  const listing = await eligibleListing(body.listingId);
  if (same(listing.supplier._id, user._id))
    throw new AppError('You cannot request your own material');
  let requirement;
  if (body.requirementId !== undefined) {
    requirement = await BuyerRequirement.findOne({
      _id: objectId(body.requirementId),
      buyer: user._id,
      status: 'open',
    }).lean();
    if (
      !requirement ||
      currentStatus(requirement) !== 'open' ||
      requirement.category !== listing.category ||
      !requirement.acceptedModes.includes(listing.transactionMode) ||
      unitRatio(requirement.unit, listing.unit) === null
    )
      throw new AppError('Choose a compatible open requirement you own');
  }
  if (Object.hasOwn(body, 'simple') && body.simple !== true)
    throw new AppError('Invalid request format');
  const terms = Object.fromEntries(
    fields
      .filter((key) => Object.hasOwn(body, key))
      .map((key) => [key, body[key]]),
  );
  if (body.simple && listing.transactionMode === 'sale') {
    if (!Object.hasOwn(terms, 'paymentPreference'))
      throw new AppError('Select a payment preference');
    if (terms.unit !== listing.unit)
      throw new AppError('Use the unit shown on the listing');
    terms.pricePerUnit = listing.pricePerUnit;
  }
  if (body.simple && listing.transactionMode === 'exchange') {
    if (!terms.offeredListingId)
      throw new AppError('Choose a material from your listings');
    terms.exchangeTerms = 'Material-for-material exchange';
  }
  const id = new mongoose.Types.ObjectId();
  const now = new Date();
  const offer = await makeOffer(terms, listing, user._id, 'buyer', now);
  const activeKey = user._id + ':' + listing._id;
  await expire({ activeKey });
  try {
    await Quotation.create({
      _id: id,
      reference: 'WMQ-' + String(id).toUpperCase(),
      activeKey,
      listing: listing._id,
      buyer: user._id,
      supplier: listing.supplier._id,
      requirement: requirement?._id,
      requirementTitle: requirement?.title,
      transactionMode: listing.transactionMode,
      material: {
        title: listing.title,
        image: listing.images?.[0],
        city: listing.pickupLocation?.city,
      },
      requestedQuantity: offer.quantity,
      unit: offer.unit,
      proposedPricePerUnit: offer.pricePaise / 100 || 0,
      exchangeOfferDetails: offer.exchangeOfferDetails,
      message: offer.note,
      currentOffer: offer,
      expiresAt: offer.expiresAt,
      revision: 1,
      negotiationHistory: [{ ...offer, action: 'requested', createdAt: now }],
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.activeKey)
      throw new AppError(
        'You already have an active quotation for this material',
        409,
      );
    throw error;
  }
  result(response, await visible(Quotation.findById(id)), 201);
}

async function list(request, response) {
  const { query, user } = request;
  checkFields(query, [
    'direction',
    'status',
    'type',
    'q',
    'sort',
    'page',
    'limit',
  ]);
  const { direction = 'all', status, type, q = '', sort = 'newest' } = query;
  if (
    !['all', 'sent', 'received'].includes(direction) ||
    (status !== undefined && !QUOTATION_STATUSES.includes(status)) ||
    (type !== undefined && !TRANSACTION_MODES.includes(type)) ||
    !['newest', 'oldest', 'updated'].includes(sort) ||
    typeof q !== 'string' ||
    q.length > 100
  )
    throw new AppError('Invalid quotation filters');
  const scope =
    direction === 'all'
      ? participants(user._id)
      : { [direction === 'sent' ? 'buyer' : 'supplier']: user._id };
  await expire(scope);
  const keyword = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const filter = {
    $and: [
      scope,
      {
        ...(status && { status }),
        ...(type && { transactionMode: type }),
        ...(keyword && {
          $or: ['reference', 'material.title'].map((field) => ({
            [field]: { $regex: keyword, $options: 'i' },
          })),
        }),
      },
    ],
  };
  const { page, limit } = pagination(query);
  const order = sort === 'oldest' ? 1 : -1;
  const [data, total] = await Promise.all([
    visible(Quotation.find(filter))
      .select('-negotiationHistory')
      .sort({
        [sort === 'updated' ? 'updatedAt' : 'createdAt']: order,
        _id: order,
      })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Quotation.countDocuments(filter),
  ]);
  response.json({ success: true, data, pagination: { page, limit, total } });
}

async function summary(request, response) {
  const id = request.user._id;
  const filter = participants(id);
  await expire(filter);
  const [
    sent,
    received,
    pendingResponses,
    activeNegotiations,
    accepted,
    newReceived,
    pendingSent,
    recent,
  ] = await Promise.all([
    Quotation.countDocuments({ buyer: id }),
    Quotation.countDocuments({ supplier: id }),
    Quotation.countDocuments({
      ...filter,
      status: { $in: open },
      'currentOffer.actor': { $ne: id },
    }),
    Quotation.countDocuments({ ...filter, status: 'countered' }),
    Quotation.countDocuments({ ...filter, status: 'accepted' }),
    Quotation.countDocuments({ supplier: id, status: 'pending' }),
    Quotation.countDocuments({ buyer: id, status: { $in: open } }),
    visible(Quotation.find(filter))
      .select('-negotiationHistory')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
  ]);
  result(response, {
    sent,
    received,
    pendingResponses,
    activeNegotiations,
    accepted,
    newReceived,
    pendingSent,
    recent,
  });
}

async function detail(request, response) {
  const quote = await getQuote(request.params.id, request.user._id);
  const data = await visible(Quotation.findById(quote._id)).lean();
  const contact =
    quote.status === 'accepted'
      ? await otherBusinessContact(quote, request.user._id)
      : null;
  result(response, { ...data, contact });
}

function act(action) {
  return async (request, response) => {
    const { body, user } = request;
    checkFields(
      body,
      ['revision', ...(action === 'counteroffer' ? fields : [])],
      ['revision'],
    );
    if (!Number.isSafeInteger(body.revision) || body.revision < 1)
      throw new AppError('Invalid offer revision');
    const quote = await getQuote(request.params.id, user._id);
    const role = same(quote.buyer, user._id) ? 'buyer' : 'supplier';
    if (
      !open.includes(quote.status) ||
      !quote.currentOffer ||
      quote.revision !== body.revision
    )
      throw new AppError(
        'This offer changed or is no longer open. Refresh the quotation.',
        409,
      );
    if (
      action === 'cancel'
        ? role !== 'buyer'
        : same(quote.currentOffer.actor, user._id)
    )
      throw new AppError(
        'Only the authorized participant may take this action',
        403,
      );
    const now = new Date();
    const status = {
      counteroffer: 'countered',
      accept: 'accepted',
      reject: 'rejected',
      cancel: 'withdrawn',
    }[action];
    let offer = quote.currentOffer;
    if (action === 'accept' || action === 'counteroffer') {
      const listing = await eligibleListing(quote.listing);
      const buyer = await User.exists({
        _id: quote.buyer,
        isActive: true,
        role: 'business',
        reviewStatus: 'approved',
      });
      if (
        !buyer ||
        !same(listing.supplier._id, quote.supplier) ||
        listing.transactionMode !== quote.transactionMode
      )
        throw new AppError(
          'The business or listing is no longer eligible',
          409,
        );
      if (action === 'counteroffer') {
        const terms = { ...body };
        delete terms.revision;
        const previous = quote.currentOffer;
        if (previous.paymentPreference)
          terms.paymentPreference = previous.paymentPreference;
        if (previous.offeredListing) {
          terms.offeredListingId = String(previous.offeredListing);
          terms.offeredQuantity ??= previous.offeredQuantity;
          terms.exchangeTerms ??= previous.exchangeOfferDetails;
        }
        offer = await makeOffer(
          terms,
          listing,
          user._id,
          role,
          now,
          quote.buyer,
        );
      } else {
        validateQuantity(offer.quantity, offer.unit, listing);
        if (offer.offeredListing) {
          const offered = await eligibleListing(offer.offeredListing);
          if (!same(offered.supplier._id, quote.buyer))
            throw new AppError('Offered material is no longer eligible', 409);
          validateQuantity(offer.offeredQuantity, offer.offeredUnit, offered);
        }
      }
    }
    const updated = await mongoose.connection.transaction(async (session) => {
      const changed = await visible(
        Quotation.findOneAndUpdate(
          {
            _id: quote._id,
            revision: body.revision,
            status: { $in: open },
            expiresAt: { $gt: new Date() },
          },
          {
            $set: {
              status,
              ...(action === 'counteroffer' && {
                currentOffer: offer,
                expiresAt: offer.expiresAt,
              }),
              ...(action === 'accept' && {
                acceptedTerms: {
                  ...offer,
                  acceptedAt: now,
                  acceptedBy: user._id,
                },
              }),
            },
            ...(action !== 'counteroffer' && { $unset: { activeKey: 1 } }),
            $inc: { revision: 1 },
            $push: {
              negotiationHistory: {
                ...offer,
                actor: user._id,
                actorRole: role,
                action: status,
                createdAt: now,
              },
            },
          },
          { returnDocument: 'after', runValidators: true, session },
        ),
      );
      if (changed && action !== 'counteroffer')
        await AuditLog.create(
          [
            {
              actor: user._id,
              actorRole: 'business',
              action: 'quotation.' + status,
              entityType: 'Quotation',
              entityId: quote._id,
              summary: 'Quotation ' + status,
              metadata: { revision: changed.revision },
            },
          ],
          { session },
        );
      return changed;
    });
    if (!updated)
      throw new AppError(
        'This offer changed or expired. Refresh the quotation.',
        409,
      );
    result(response, updated);
  };
}

module.exports = { create, list, summary, detail, act };
