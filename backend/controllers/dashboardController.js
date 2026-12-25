const requirementOverview = require('../utils/requirementOverview');
const { MaterialListing, SavedMaterial, AuditLog } = require('../models');
const {
  MATERIAL_CATEGORIES,
  TRANSACTION_MODES,
  LISTING_STATUSES,
} = require('../config/constants');

function distribution(keys, values) {
  const counts = new Map(values.map(({ _id, count }) => [_id, count]));
  return keys.map((key) => ({ key, count: counts.get(key) || 0 }));
}

async function summary(request, response) {
  const { _id: supplier, reviewStatus } = request.user;
  const now = new Date();
  const months = Array.from(
    { length: 6 },
    (_, index) =>
      new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1),
      ),
  );
  const [inventory, requirements, saved, reviews] = await Promise.all([
    MaterialListing.aggregate([
      { $match: { supplier } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                available: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ['$status', 'active'] },
                          { $eq: ['$isNonHazardousConfirmed', true] },
                          { $gt: ['$availableQuantity', 0] },
                          { $gte: ['$availableQuantity', '$minOrderQuantity'] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          statuses: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          categories: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
          types: [{ $group: { _id: '$transactionMode', count: { $sum: 1 } } }],
          timeline: [
            { $match: { createdAt: { $gte: months[0], $lte: now } } },
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: '%Y-%m',
                    date: '$createdAt',
                    timezone: 'UTC',
                  },
                },
                count: { $sum: 1 },
              },
            },
          ],
          recent: [
            { $sort: { updatedAt: -1, _id: -1 } },
            { $limit: 6 },
            {
              $project: {
                title: 1,
                category: 1,
                transactionMode: 1,
                availableQuantity: 1,
                unit: 1,
                pricePerUnit: 1,
                status: 1,
                images: 1,
                createdAt: 1,
                updatedAt: 1,
              },
            },
          ],
        },
      },
    ]),
    requirementOverview(supplier),
    SavedMaterial.countDocuments({ user: supplier }),
    AuditLog.find({
      entityType: 'User',
      entityId: supplier,
      action: 'business_profile_reviewed',
    })
      .select('createdAt -_id')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
  ]);
  const data = inventory[0];
  const totals = data.totals[0];
  const statuses = distribution(LISTING_STATUSES, data.statuses);
  const activity = [
    ...data.recent.map((record) => ({
      type:
        record.createdAt.getTime() === record.updatedAt.getTime()
          ? 'listing_created'
          : 'listing_updated',
      title: record.title,
      at: record.updatedAt,
    })),
    ...reviews.map((review) => ({
      type: 'profile_reviewed',
      at: review.createdAt,
    })),
  ]
    .sort((first, second) => second.at - first.at)
    .slice(0, 6);
  return response.json({
    success: true,
    data: {
      reviewStatus,
      requirements,
      counts: {
        total: totals?.total ?? 0,
        available: reviewStatus === 'approved' ? (totals?.available ?? 0) : 0,
        active: statuses.find(({ key }) => key === 'active').count,
        withdrawn: statuses.find(({ key }) => key === 'withdrawn').count,
        saved,
      },
      categories: distribution(MATERIAL_CATEGORIES, data.categories),
      types: distribution(TRANSACTION_MODES, data.types),
      statuses,
      timeline: distribution(
        months.map((date) => date.toISOString().slice(0, 7)),
        data.timeline,
      ),
      recent: data.recent,
      activity,
    },
  });
}

module.exports = { summary };
