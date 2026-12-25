const User = require('../models/User');
const { demoFilter } = require('../demo/marker');

const eligibility = {
  status: 'active',
  isNonHazardousConfirmed: true,
  $expr: {
    $and: [
      { $gt: ['$availableQuantity', 0] },
      { $gte: ['$availableQuantity', '$minOrderQuantity'] },
    ],
  },
};

// Limit the join to active, approved businesses and project an explicit public view.
function publicPipeline(filter = {}, { includeSupplierId = false } = {}) {
  const { $expr, ...fields } = filter;
  return [
    {
      $match: {
        ...eligibility,
        ...fields,
        $expr: $expr ? { $and: [eligibility.$expr, $expr] } : eligibility.$expr,
      },
    },
    {
      $lookup: {
        from: User.collection.name,
        localField: 'supplier',
        foreignField: '_id',
        pipeline: [
          {
            $match: {
              role: 'business',
              isActive: true,
              reviewStatus: 'approved',
            },
          },
          { $project: { businessName: 1 } },
        ],
        as: 'supplier',
      },
    },
    { $unwind: '$supplier' },
    {
      $project: {
        isDemo: {
          $regexMatch: {
            input: { $ifNull: ['$demoKey', ''] },
            regex: demoFilter.$regex,
          },
        },
        title: 1,
        description: 1,
        category: 1,
        subcategory: 1,
        materialGrade: 1,
        condition: 1,
        transactionMode: 1,
        availableQuantity: 1,
        minOrderQuantity: 1,
        unit: 1,
        pricePerUnit: 1,
        exchangePreferences: 1,
        specifications: 1,
        images: 1,
        status: 1,
        createdAt: 1,
        updatedAt: 1,
        isNonHazardousConfirmed: 1,
        ownerId: '$supplier._id',
        'supplier.businessName': 1,
        ...(includeSupplierId && { 'supplier._id': 1 }),
        'pickupLocation.city': 1,
        'pickupLocation.state': 1,
        'pickupLocation.pinCode': 1,
      },
    },
  ];
}

module.exports = publicPipeline;
