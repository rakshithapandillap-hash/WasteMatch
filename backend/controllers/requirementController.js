const { BuyerRequirement, User } = require('../models');
const AppError = require('../utils/AppError');
const { objectId, pagination } = require('../utils/materialInput');
const { checkFields } = require('../utils/accountInput');
const {
  requirementInput,
  requirementQuery,
} = require('../utils/requirementInput');
const {
  ongoing,
  currentStatus,
  activeDate,
  statusFilter,
} = require('../utils/requirementStatus');
const { rankedMatches } = require('../utils/materialMatching');

const projection =
  'title materialName category preferredGrade description requiredQuantity unit acceptedModes maxBudgetPerUnit preferredCondition preferredLocation allowAlternativeLocations neededByDate status shared createdAt updatedAt';
const transitions = {
  open: ['closed', 'fulfilled', 'cancelled'],
  matched: ['closed', 'fulfilled', 'cancelled'],
  closed: ['open', 'cancelled'],
  expired: ['open', 'cancelled'],
};
function result(row) {
  return { ...row, status: currentStatus(row) };
}

function publicPipeline(filter = {}) {
  return [
    {
      $match: {
        $and: [{ status: 'open', shared: true }, activeDate(), filter],
      },
    },
    {
      $lookup: {
        from: User.collection.name,
        localField: 'buyer',
        foreignField: '_id',
        pipeline: [
          {
            $match: {
              role: 'business',
              isActive: true,
              reviewStatus: 'approved',
            },
          },
          { $project: { _id: 1 } },
        ],
        as: 'eligibleBuyer',
      },
    },
    { $unwind: '$eligibleBuyer' },
  ];
}

async function owned(request) {
  const row = await BuyerRequirement.findOne({
    _id: objectId(request.params.id),
    buyer: request.user._id,
  });
  if (!row) throw new AppError('Requirement not found', 404);
  return row;
}

async function shared(request) {
  const [row] = await BuyerRequirement.aggregate(
    publicPipeline({ _id: objectId(request.params.id) }),
  );
  if (!row) throw new AppError('Requirement not found', 404);
  return row;
}

function publicView(row) {
  const fields = projection.split(' ');
  return Object.fromEntries(
    ['_id', ...fields.filter((field) => field !== 'shared')].map((field) => [
      field,
      row[field],
    ]),
  );
}

async function list(request, response, own) {
  const { filter, status, sort, page, limit } = requirementQuery(
    request.query,
    own,
  );
  const skip = (page - 1) * limit;
  let rows, total;
  if (own) {
    const query = {
      $and: [
        { buyer: request.user._id },
        filter,
        ...(status ? [statusFilter(status)] : []),
      ],
    };
    [rows, total] = await Promise.all([
      BuyerRequirement.find(query)
        .select(projection)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      BuyerRequirement.countDocuments(query),
    ]);
  } else {
    const [summary] = await BuyerRequirement.aggregate([
      ...publicPipeline(filter),
      {
        $facet: {
          rows: [{ $sort: sort }, { $skip: skip }, { $limit: limit }],
          total: [{ $count: 'count' }],
        },
      },
    ]).option({ maxTimeMS: 5000 });
    rows = summary.rows.map(publicView);
    total = summary.total[0]?.count ?? 0;
  }
  return response.json({
    success: true,
    data: rows.map(result),
    pagination: { page, limit, total },
  });
}

async function create(request, response) {
  const data = await BuyerRequirement.create({
    ...requirementInput(request.body),
    buyer: request.user._id,
  });
  return response
    .status(201)
    .json({ success: true, data: result(data.toObject()) });
}

async function detail(request, response) {
  const row = await BuyerRequirement.findOne({
    _id: objectId(request.params.id),
    buyer: request.user._id,
  })
    .select(projection)
    .lean();
  if (row)
    return response.json({
      success: true,
      data: { ...result(row), owned: true },
    });
  if (request.user.reviewStatus !== 'approved')
    throw new AppError('Requirement not found', 404);
  return response.json({
    success: true,
    data: { ...publicView(await shared(request)), owned: false },
  });
}

async function update(request, response) {
  const row = await owned(request);
  const changes = requirementInput(request.body, row);
  const from = currentStatus(row);
  const next = request.body.status;
  if (next !== undefined && !(transitions[from] || []).includes(next))
    throw new AppError('Invalid requirement status transition', 409);
  if (!ongoing.includes(from) && next !== 'open') {
    if (Object.keys(changes).length || next === undefined)
      throw new AppError('Reopen this requirement before editing', 409);
  }
  if (
    next === 'open' &&
    (changes.neededByDate ?? row.neededByDate) < new Date() &&
    changes.neededByDate !== null &&
    row.neededByDate
  ) {
    throw new AppError('Choose a new required-by date before reopening', 409);
  }
  row.set(changes);
  if (next) row.status = next;
  await row.save();
  return response.json({ success: true, data: result(row.toObject()) });
}

async function cancel(request, response) {
  const row = await owned(request);
  if (row.status === 'cancelled') return response.status(204).end();
  if (!(transitions[currentStatus(row)] || []).includes('cancelled'))
    throw new AppError('This requirement cannot be cancelled', 409);
  row.status = 'cancelled';
  await row.save();
  return response.status(204).end();
}

async function matches(request, response, own) {
  checkFields(request.query, ['page', 'limit']);
  const { page, limit } = pagination(request.query);
  const row = own ? await owned(request) : await shared(request);
  if (!ongoing.includes(currentStatus(row)))
    throw new AppError('Matching is available for open requirements only', 409);
  const data =
    !own && row.buyer.equals(request.user._id)
      ? []
      : await rankedMatches(row, own ? null : request.user._id);
  return response.json({
    success: true,
    data: data.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: data.length },
  });
}

module.exports = { list, create, detail, update, cancel, matches };
