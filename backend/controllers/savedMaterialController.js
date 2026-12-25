const SavedMaterial = require('../models/SavedMaterial');
const MaterialListing = require('../models/MaterialListing');
const AppError = require('../utils/AppError');
const { checkFields } = require('../utils/accountInput');
const { objectId, pagination } = require('../utils/materialInput');
const publicPipeline = require('../utils/publicMaterials');

async function listSaved(request, response) {
  checkFields(request.query, ['page', 'limit']);
  const { page, limit } = pagination(request.query);
  const owner = { user: request.user._id };
  const [saved, total] = await Promise.all([
    SavedMaterial.find(owner)
      .select('listing')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    SavedMaterial.countDocuments(owner),
  ]);
  const listings = await MaterialListing.aggregate(
    publicPipeline({ _id: { $in: saved.map((row) => row.listing) } }),
  );
  const byId = new Map(
    listings.map((listing) => [String(listing._id), listing]),
  );
  const data = saved.map(({ listing }) => ({
    listingId: listing,
    listing: byId.get(String(listing)) ?? null,
  }));
  return response.json({
    success: true,
    data,
    pagination: { page, limit, total },
  });
}

async function batchStatus(request, response) {
  checkFields(request.query, ['ids'], ['ids']);
  const { ids } = request.query;
  if (typeof ids !== 'string' || ids.length > 1200)
    throw new AppError('Invalid material identifiers');
  const listingIds = ids.split(',').map(objectId);
  const rows = await SavedMaterial.find({
    user: request.user._id,
    listing: { $in: listingIds },
  })
    .select('listing')
    .lean();
  return response.json({
    success: true,
    data: rows.map(({ listing }) => listing),
  });
}

async function savedStatus(request, response) {
  const listing = objectId(request.params.id);
  const saved = Boolean(
    await SavedMaterial.exists({ user: request.user._id, listing }),
  );
  return response.json({ success: true, data: { saved } });
}

async function saveMaterial(request, response) {
  const listing = objectId(request.params.id);
  const [visible] = await MaterialListing.aggregate(
    publicPipeline({ _id: listing }),
  );
  if (!visible) throw new AppError('Material listing not found', 404);
  const owner = { user: request.user._id, listing };
  try {
    await SavedMaterial.updateOne(
      owner,
      { $setOnInsert: owner },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return response.status(204).end();
}

async function removeSaved(request, response) {
  const listing = objectId(request.params.id);
  await SavedMaterial.deleteOne({ user: request.user._id, listing });
  return response.status(204).end();
}

module.exports = {
  listSaved,
  batchStatus,
  savedStatus,
  saveMaterial,
  removeSaved,
};
