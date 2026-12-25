const mongoose = require('mongoose');
const { otherBusinessContact } = require('../utils/businessContact');
const {
  Transaction,
  Quotation,
  Review,
  User,
  AuditLog,
  MaterialListing,
} = require('../models');
const AppError = require('../utils/AppError');
const { checkFields } = require('../utils/accountInput');
const { objectId, pagination } = require('../utils/materialInput');
const {
  TRANSACTION_MODES,
  TRANSACTION_STATUSES,
} = require('../config/constants');
const { commitment, stockChange } = require('../utils/transactionStock');
const {
  allowedActions,
  transition,
  terminal,
} = require('../utils/transactionLifecycle');

const approved = { role: 'business', reviewStatus: 'approved', isActive: true };
const same = (left, right) => String(left) === String(right);
const scope = (id) => ({ $or: [{ buyer: id }, { supplier: id }] });
const safe = '-demoKey -__v';
const respond = (response, data, status = 200) =>
  response.status(status).json({ success: true, data });

async function find(id, actor, session) {
  const item = await Transaction.findOne({ _id: objectId(id), ...scope(actor) })
    .session(session || null)
    .select(safe)
    .lean();
  if (!item) throw new AppError('Transaction not found', 404);
  return item;
}

function view(id) {
  return Transaction.findById(id)
    .select(safe)
    .populate('buyer supplier', 'businessName')
    .lean();
}

async function audit(actor, action, id, session) {
  await AuditLog.create(
    [
      {
        actor,
        actorRole: 'business',
        action: 'transaction.' + action,
        entityType: 'Transaction',
        entityId: id,
        summary: 'Transaction ' + action,
      },
    ],
    { session },
  );
}

async function startFromQuotation(quote, session, demoKey) {
  const offer = quote.acceptedTerms;
  if (
    quote.status !== 'accepted' ||
    !offer?.acceptedAt ||
    !offer.acceptedBy ||
    ![quote.buyer, quote.supplier].some((id) => same(id, offer.actor)) ||
    ![quote.buyer, quote.supplier].some((id) => same(id, offer.acceptedBy)) ||
    same(offer.actor, offer.acceptedBy) ||
    same(quote.buyer, quote.supplier)
  )
    throw new AppError('Select a quotation with valid accepted terms', 409);
  if (
    (await User.countDocuments({
      ...approved,
      _id: { $in: [quote.buyer, quote.supplier] },
    }).session(session)) !== 2
  )
    throw new AppError('Both businesses must be active and approved', 409);
  const terms = quote.transactionMode;
  const sale = terms === 'sale';
  if (
    sale &&
    (![offer.pricePaise, offer.totalPaise].every(Number.isSafeInteger) ||
      offer.pricePaise < 1 ||
      offer.totalPaise < 1)
  )
    throw new AppError('The accepted sale terms are invalid', 409);
  if (terms === 'exchange' && !offer.exchangeOfferDetails)
    throw new AppError('The accepted exchange terms are missing', 409);
  const commitments = [
    await commitment(
      quote.listing,
      quote.supplier,
      offer.quantity,
      offer.unit,
      session,
      terms,
    ),
  ];
  if (offer.offeredListing) {
    if (terms !== 'exchange' || same(offer.offeredListing, quote.listing))
      throw new AppError(
        'Tracked exchange material must be a separate buyer-owned listing',
        409,
      );
    commitments.push(
      await commitment(
        offer.offeredListing,
        quote.buyer,
        offer.offeredQuantity,
        offer.offeredUnit,
        session,
      ),
    );
  }
  const id = new mongoose.Types.ObjectId();
  const now = new Date();
  await stockChange(commitments, 'reserve', session);
  const [created] = await Transaction.create(
    [
      {
        _id: id,
        reference: 'WMT-' + String(id).toUpperCase(),
        quotation: quote._id,
        quotationReference: quote.reference,
        listing: quote.listing,
        buyer: quote.buyer,
        supplier: quote.supplier,
        requirement: quote.requirement,
        material: quote.material,
        agreedTerms: offer,
        commitments,
        transactionMode: terms,
        reservedQuantity: offer.quantity,
        unit: offer.unit,
        agreedPricePerUnit: sale ? offer.pricePaise / 100 : 0,
        totalAmount: sale ? offer.totalPaise / 100 : 0,
        exchangeSummary: offer.exchangeOfferDetails,
        revision: 1,
        inventoryReservedAt: now,
        statusHistory: [{ status: 'reserved', actor: quote.buyer, at: now }],
        isDemo: Boolean(demoKey || quote.isDemo),
        ...(demoKey && { demoKey }),
      },
    ],
    { session },
  );
  return created;
}

async function create(request, response) {
  checkFields(request.body, ['quotationId'], ['quotationId']);
  const buyer = request.user._id;
  const quote = await Quotation.findOne({
    _id: objectId(request.body.quotationId),
    ...scope(buyer),
  }).lean();
  if (!quote) throw new AppError('Quotation not found', 404);
  if (!same(quote.buyer, buyer))
    throw new AppError('Only the buyer can start a transaction', 403);
  const existing = await Transaction.findOne({ quotation: quote._id })
    .select('_id')
    .lean();
  if (existing) return respond(response, await view(existing._id));
  let id;
  try {
    id = await mongoose.connection.transaction(async (session) => {
      const concurrent = await Transaction.findOne({ quotation: quote._id })
        .select('_id')
        .session(session)
        .lean();
      if (concurrent) return concurrent._id;
      const created = await startFromQuotation(quote, session);
      await audit(buyer, 'reserved', created._id, session);
      return created._id;
    });
  } catch (error) {
    if (error.code !== 11000 || !error.keyPattern?.quotation) throw error;
    id = (await Transaction.findOne({ quotation: quote._id }).select('_id'))
      ._id;
  }
  return respond(response, await view(id), 201);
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
    'upcoming',
  ]);
  const {
    direction = 'all',
    status,
    type,
    q = '',
    sort = 'newest',
    upcoming,
  } = query;
  if (
    !['all', 'purchases', 'supplies'].includes(direction) ||
    (status && ![...TRANSACTION_STATUSES, 'active'].includes(status)) ||
    (type && !TRANSACTION_MODES.includes(type)) ||
    !['newest', 'oldest', 'updated'].includes(sort) ||
    typeof q !== 'string' ||
    q.length > 100 ||
    (upcoming !== undefined && upcoming !== 'true')
  )
    throw new AppError('Invalid transaction filters');
  const visibility =
    direction === 'all'
      ? scope(user._id)
      : { [direction === 'purchases' ? 'buyer' : 'supplier']: user._id };
  const keyword = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const filter = {
    $and: [
      visibility,
      {
        ...(status && {
          status: status === 'active' ? { $nin: terminal } : status,
        }),
        ...(type && { transactionMode: type }),
        ...(keyword && {
          $or: ['reference', 'quotationReference', 'material.title'].map(
            (field) => ({ [field]: new RegExp(keyword, 'i') }),
          ),
        }),
      },
      ...(upcoming
        ? [
            {
              status: { $in: ['pickup_scheduled', 'ready'] },
              'pickupSchedule.endAt': { $gte: new Date() },
            },
          ]
        : []),
    ],
  };
  const { page, limit } = pagination(query);
  const order = sort === 'oldest' ? 1 : -1;
  const [data, total] = await Promise.all([
    Transaction.find(filter)
      .select('reference material status transactionMode updatedAt isDemo')
      .sort({
        [sort === 'updated' ? 'updatedAt' : 'createdAt']: order,
        _id: order,
      })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Transaction.countDocuments(filter),
  ]);
  response.json({ success: true, data, pagination: { page, limit, total } });
}

async function detail(request, response) {
  const item = await find(request.params.id, request.user._id);
  respond(response, {
    ...(await view(item._id)),
    actions: allowedActions(item, request.user._id),
    contact: await otherBusinessContact(item, request.user._id),
  });
}

async function summary(request, response) {
  const user = request.user._id;
  const visible = scope(user);
  const active = { ...visible, status: { $nin: terminal } };
  const [
    activeCount,
    completed,
    upcoming,
    awaitingReceipt,
    reviews,
    recent,
    stock,
  ] = await Promise.all([
    Transaction.countDocuments(active),
    Transaction.countDocuments({ ...visible, status: 'completed' }),
    Transaction.countDocuments({
      ...visible,
      status: { $in: ['pickup_scheduled', 'ready'] },
      'pickupSchedule.endAt': { $gte: new Date() },
    }),
    Transaction.countDocuments({ buyer: user, status: 'in_transit' }),
    Review.countDocuments({ reviewee: user, isModeratedHidden: false }),
    Transaction.find(visible)
      .select('reference material status transactionMode isDemo')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
    Transaction.aggregate([
      { $match: active },
      { $unwind: '$commitments' },
      { $match: { 'commitments.owner': user } },
      {
        $group: {
          _id: '$commitments.unit',
          quantity: { $sum: '$commitments.quantity' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);
  respond(response, {
    active: activeCount,
    completed,
    upcoming,
    awaitingReceipt,
    reviews,
    recent,
    stock,
  });
}

function act(action) {
  return async (request, response) => {
    const actor = request.user._id;
    const id = await mongoose.connection.transaction(async (session) => {
      const item = await find(request.params.id, actor, session);
      const now = new Date();
      const changes = transition(item, action, request.body, actor, now);
      if (
        action !== 'cancel' &&
        action !== 'complete' &&
        (await User.countDocuments({
          ...approved,
          _id: { $in: [item.buyer, item.supplier] },
        }).session(session)) !== 2
      )
        throw new AppError(
          'Both businesses must be active and approved. Before handover you may cancel and release stock.',
          409,
        );
      if (
        action !== 'cancel' &&
        action !== 'complete' &&
        (await MaterialListing.exists({
          _id: { $in: item.commitments.map((entry) => entry.listing) },
          status: 'withdrawn',
          moderationNotes: { $type: 'string', $ne: '' },
        }).session(session))
      ) {
        throw new AppError(
          'A committed listing was withdrawn by the platform. You may cancel this deal before handover.',
          409,
        );
      }
      if (action === 'cancel' || action === 'complete')
        await stockChange(
          item.commitments,
          action === 'cancel' ? 'release' : 'complete',
          session,
        );
      const changed = await Transaction.updateOne(
        { _id: item._id, revision: item.revision },
        {
          $set: changes,
          $inc: { revision: 1 },
          $push: { statusHistory: { status: changes.status, actor, at: now } },
        },
        { session },
      );
      if (!changed.modifiedCount)
        throw new AppError('Transaction changed. Refresh and try again.', 409);
      await audit(actor, changes.status, item._id, session);
      return item._id;
    });
    respond(response, await view(id));
  };
}

async function forQuotation(request, response) {
  const quote = await Quotation.exists({
    _id: objectId(request.params.id),
    ...scope(request.user._id),
  });
  if (!quote) throw new AppError('Quotation not found', 404);
  const item = await Transaction.findOne({ quotation: quote._id })
    .select('reference status')
    .lean();
  respond(response, item);
}

module.exports = {
  create,
  list,
  detail,
  summary,
  act,
  find,
  forQuotation,
  startFromQuotation,
};
