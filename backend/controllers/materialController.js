const MaterialListing = require('../models/MaterialListing');
const AppError = require('../utils/AppError');
const {
  publicQuery,
  inventoryQuery,
  objectId,
  materialInput,
} = require('../utils/materialInput');
const publicPipeline = require('../utils/publicMaterials');
const {
  saveImages,
  removeImages,
  retainedImages,
} = require('../utils/materialImages');

async function listPublic(request, response) {
  const { filter, sort, page, limit } = publicQuery(request.query);
  const [result] = await MaterialListing.aggregate([
    ...publicPipeline(filter),
    {
      $facet: {
        data: [
          { $sort: sort },
          { $skip: (page - 1) * limit },
          { $limit: limit },
        ],
        count: [{ $count: 'total' }],
      },
    },
  ]).allowDiskUse(true);
  return response.json({
    success: true,
    data: result.data,
    pagination: { page, limit, total: result.count[0]?.total || 0 },
  });
}

async function getPublic(request, response) {
  const [listing] = await MaterialListing.aggregate(
    publicPipeline({ _id: objectId(request.params.id) }),
  );
  if (!listing) throw new AppError('Material listing not found', 404);
  return response.json({ success: true, data: listing });
}

async function listOwned(request, response) {
  const { filter, page, limit } = inventoryQuery(request.query);
  filter.supplier = request.user._id;
  const [data, total] = await Promise.all([
    MaterialListing.find(filter)
      .select('-moderationNotes -__v')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    MaterialListing.countDocuments(filter),
  ]);
  return response.json({
    success: true,
    data,
    pagination: { page, limit, total },
  });
}

async function findOwned(request) {
  const listing = await MaterialListing.findOne({
    _id: objectId(request.params.id),
    supplier: request.user._id,
  }).select('-moderationNotes');
  if (!listing) throw new AppError('Material listing not found', 404);
  return listing;
}

async function getOwned(request, response) {
  return response.json({ success: true, data: await findOwned(request) });
}

async function writeListing(request, response, listing = null) {
  if (listing && !['active', 'paused'].includes(listing.status)) {
    throw new AppError('Only active or paused listings may be edited', 409);
  }
  if (listing?.reservedQuantity > 0)
    throw new AppError(
      'Finish or cancel active reservations before editing this listing',
      409,
    );
  const changes = materialInput(request.body, listing);
  if (
    listing?.transferredQuantity > 0 &&
    changes.unit &&
    changes.unit !== listing.unit
  )
    throw new AppError(
      'Keep the unit used for historical transfers on this listing',
      409,
    );
  const files = request.files || [];
  const current = listing?.images ?? [];
  const keep = retainedImages(current, request.body.keepImages, files.length);
  const document =
    listing ?? new MaterialListing({ supplier: request.user._id });
  document.set({ ...changes, images: keep });
  // Validate the document before allocating storage.
  await document.validate();
  const uploaded = await saveImages(files);
  try {
    document.images = [...keep, ...uploaded];
    await document.save();
  } catch (error) {
    await removeImages(uploaded, { discardNew: true });
    throw error;
  }
  // Keep historical images on withdrawal; only remove images explicitly replaced on edit.
  await removeImages(current.filter((image) => !keep.includes(image)));
  return response
    .status(listing ? 200 : 201)
    .json({ success: true, data: document });
}

function createListing(request, response) {
  return writeListing(request, response);
}

async function updateListing(request, response) {
  return writeListing(request, response, await findOwned(request));
}

async function withdrawListing(request, response) {
  const listing = await findOwned(request);
  if (listing.status === 'withdrawn') return response.status(204).end();
  if (!['active', 'paused'].includes(listing.status))
    throw new AppError('Only active or paused listings may be withdrawn', 409);
  if (listing.reservedQuantity > 0)
    throw new AppError('This listing has active reservations', 409);
  listing.status = 'withdrawn';
  await listing.save();
  return response.status(204).end();
}

module.exports = {
  listPublic,
  getPublic,
  listOwned,
  getOwned,
  createListing,
  updateListing,
  withdrawListing,
};
