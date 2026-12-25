const { Review } = require('../models');
const { find } = require('./transactionController');
const { checkFields } = require('../utils/accountInput');
const AppError = require('../utils/AppError');
const { pagination, objectId } = require('../utils/materialInput');
const MaterialListing = require('../models/MaterialListing');
const publicPipeline = require('../utils/publicMaterials');

const reviewFields = 'reviewer rating comment createdAt isDemo';

async function create(request, response) {
  const item = await find(request.params.id, request.user._id);
  if (item.status !== 'completed')
    throw new AppError('Reviews require a completed transaction', 409);
  checkFields(request.body, ['rating', 'comment'], ['rating', 'comment']);
  const { rating, comment } = request.body;
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    typeof comment !== 'string' ||
    comment.trim().length < 3 ||
    comment.trim().length > 1000
  )
    throw new AppError(
      'Enter a rating from 1 to 5 and feedback of 3 to 1000 characters',
    );
  const reviewer = request.user._id;
  const reviewee =
    String(item.buyer) === String(reviewer) ? item.supplier : item.buyer;
  try {
    const row = await Review.create({
      transaction: item._id,
      reviewer,
      reviewee,
      rating,
      comment,
      isDemo: item.isDemo,
    });
    response.status(201).json({
      success: true,
      data: { rating: row.rating, comment: row.comment, isDemo: row.isDemo },
    });
  } catch (error) {
    if (error.code === 11000)
      throw new AppError('You have already reviewed this transaction', 409);
    throw error;
  }
}

async function transaction(request, response) {
  const item = await find(request.params.id, request.user._id);
  const data = await Review.find({
    transaction: item._id,
    isModeratedHidden: false,
  })
    .select(reviewFields)
    .populate('reviewer', 'businessName')
    .sort({ createdAt: -1 })
    .lean();
  response.json({ success: true, data });
}

async function forMaterial(request, response) {
  checkFields(request.query, ['page', 'limit']);
  const { page, limit } = pagination(request.query);
  const [material] = await MaterialListing.aggregate(
    publicPipeline(
      { _id: objectId(request.params.id) },
      { includeSupplierId: true },
    ),
  );
  if (!material) throw new AppError('Material listing not found', 404);
  const filter = { reviewee: material.supplier._id, isModeratedHidden: false };
  const [data, stats] = await Promise.all([
    Review.find(filter)
      .select('rating comment createdAt isDemo')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Review.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$isDemo',
          count: { $sum: 1 },
          average: { $avg: '$rating' },
        },
      },
    ]),
  ]);
  const actual = stats.find((row) => row._id !== true);
  const total = stats.reduce((sum, row) => sum + row.count, 0);
  response.json({
    success: true,
    data,
    average: actual?.average ?? null,
    reviewCount: actual?.count ?? 0,
    pagination: { page, limit, total },
  });
}
module.exports = { create, transaction, forMaterial };
