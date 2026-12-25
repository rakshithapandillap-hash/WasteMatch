const mongoose = require('mongoose');
const {
  User,
  MaterialListing,
  BuyerRequirement,
  Quotation,
  Transaction,
  Review,
  AuditLog,
} = require('../models');
const { pagination, objectId } = require('../utils/materialInput');
const { checkFields } = require('../utils/accountInput');
const {
  recordConfig,
  listFilter,
  selectRecords,
  present,
} = require('../utils/adminRecords');
const AppError = require('../utils/AppError');

async function overview(_request, response) {
  const business = { role: 'business' };
  const active = { status: 'active' };
  const since = new Date();
  since.setUTCDate(1);
  since.setUTCMonth(since.getUTCMonth() - 5);
  since.setUTCHours(0, 0, 0, 0);
  function group(Model, filter, groupBy) {
    return Model.aggregate([
      { $match: filter },
      { $group: { _id: groupBy, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);
  }
  const month = { $dateToString: { format: '%Y-%m', date: '$createdAt' } };
  const [
    businesses,
    pending,
    approved,
    materials,
    modes,
    pendingRequests,
    activeDeals,
    completedDeals,
    categories,
    registrations,
    deals,
  ] = await Promise.all([
    User.countDocuments(business),
    User.countDocuments({
      ...business,
      isActive: true,
      reviewStatus: 'pending',
    }),
    User.countDocuments({
      ...business,
      isActive: true,
      reviewStatus: 'approved',
    }),
    MaterialListing.countDocuments(active),
    group(MaterialListing, active, '$transactionMode'),
    Quotation.countDocuments({
      status: 'pending',
      $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    }),
    Transaction.countDocuments({
      status: { $nin: ['completed', 'cancelled'] },
    }),
    Transaction.countDocuments({ status: 'completed' }),
    group(MaterialListing, active, '$category'),
    group(User, { ...business, createdAt: { $gte: since } }, month),
    group(Transaction, { createdAt: { $gte: since } }, month),
  ]);
  response.json({
    success: true,
    data: {
      businesses,
      pending,
      approved,
      materials,
      modes: Object.fromEntries(modes.map(({ _id, count }) => [_id, count])),
      pendingRequests,
      activeDeals,
      completedDeals,
      categories,
      registrations,
      deals,
    },
  });
}

async function list(request, response) {
  const { directory } = request.params;
  const config = recordConfig(directory);
  const filter = await listFilter(directory, request.query, ['page', 'limit']);
  const { page, limit } = pagination(request.query);
  const [rows, total] = await Promise.all([
    selectRecords(config, filter)
      .skip((page - 1) * limit)
      .limit(limit),
    config.Model.countDocuments(filter),
  ]);
  response.json({
    success: true,
    data: rows.map((row) => present(directory, row)),
    pagination: { page, limit, total },
  });
}

async function detail(request, response) {
  const { directory, id } = request.params;
  checkFields(request.query, []);
  const config = recordConfig(directory);
  const row = await selectRecords(config, {
    ...config.base,
    _id: objectId(id),
  }).limit(1);
  if (!row.length) throw new AppError('Record not found', 404);
  response.json({ success: true, data: present(directory, row[0]) });
}

const moderation = {
  businesses: {
    suspend: {
      Model: User,
      entityType: 'User',
      filter: { role: 'business', isActive: true },
      fields: (now) => ({ isActive: false, suspendedAt: now }),
    },
    reactivate: {
      Model: User,
      entityType: 'User',
      filter: {
        role: 'business',
        isActive: false,
        suspendedAt: { $type: 'date' },
      },
      fields: () => ({ isActive: true, suspendedAt: null }),
    },
  },
  materials: {
    withdraw: {
      Model: MaterialListing,
      entityType: 'MaterialListing',
      filter: { status: { $ne: 'withdrawn' } },
      fields: (_now, reason) => ({
        status: 'withdrawn',
        moderationNotes: reason,
      }),
    },
  },
  requirements: {
    withdraw: {
      Model: BuyerRequirement,
      entityType: 'BuyerRequirement',
      filter: { shared: true, status: { $in: ['open', 'matched'] } },
      fields: () => ({ status: 'cancelled', shared: false }),
    },
  },
  reviews: {
    hide: {
      Model: Review,
      entityType: 'Review',
      filter: { isModeratedHidden: { $ne: true } },
      fields: () => ({ isModeratedHidden: true }),
    },
    restore: {
      Model: Review,
      entityType: 'Review',
      filter: { isModeratedHidden: true },
      fields: () => ({ isModeratedHidden: false }),
    },
  },
};

async function moderate(request, response) {
  const { directory, id } = request.params;
  checkFields(
    request.body,
    ['action', 'reason', 'updatedAt'],
    ['action', 'reason', 'updatedAt'],
  );
  const { action, reason, updatedAt } = request.body;
  const actions = Object.hasOwn(moderation, directory)
    ? moderation[directory]
    : {};
  if (
    typeof action !== 'string' ||
    !Object.hasOwn(actions, action) ||
    typeof reason !== 'string' ||
    reason.trim().length < 10 ||
    reason.trim().length > 500 ||
    typeof updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(updatedAt))
  )
    throw new AppError(
      'Select a valid action and give a reason of 10 to 500 characters',
    );
  const rule = actions[action];
  const entityId = objectId(id);
  await mongoose.connection.transaction(async (session) => {
    // Compare the state and revision displayed by the admin before acting.
    const changed = await rule.Model.updateOne(
      { _id: entityId, ...rule.filter, updatedAt: new Date(updatedAt) },
      {
        $set: rule.fields(new Date(), reason.trim()),
        $inc: { __v: 1 },
      },
      { session, runValidators: true },
    );
    if (!changed.matchedCount)
      throw new AppError(
        'Record changed or action unavailable. Refresh before retrying.',
        409,
      );
    await AuditLog.create(
      [
        {
          actor: request.user._id,
          actorRole: 'admin',
          action: directory + '.' + action,
          entityType: rule.entityType,
          entityId,
          summary:
            'Administrator ' +
            {
              suspend: 'suspended a business',
              reactivate: 'reactivated a business',
              withdraw: 'withdrew a record',
              hide: 'hid a review',
              restore: 'restored a review',
            }[action],
          metadata: { reason: reason.trim() },
        },
      ],
      { session },
    );
  });
  response.json({ success: true, data: { _id: entityId } });
}

module.exports = { overview, list, detail, moderate };
