const MaterialListing = require('../models/MaterialListing');
const AppError = require('./AppError');
const { unitRatio } = require('./materialMatching');
const { eligibleListing, validateQuantity } = require('./quotationOffer');

function stockNumber(number) {
  return Number(number.toPrecision(15));
}

async function commitment(id, owner, quantity, unit, session, mode) {
  const listing = await eligibleListing(id, session);
  if (
    String(listing.supplier._id) !== String(owner) ||
    (mode && listing.transactionMode !== mode)
  )
    throw new AppError('The agreed material is no longer eligible', 409);
  try {
    if (!Number.isFinite(quantity) || quantity <= 0) throw new Error();
    validateQuantity(quantity, unit, listing);
  } catch {
    throw new AppError(
      'The agreed quantity no longer meets availability or minimum order',
      409,
    );
  }
  const amount = stockNumber(quantity * unitRatio(unit, listing.unit));
  if (amount <= 0) throw new AppError('Invalid reservation amount', 409);
  return {
    listing: listing._id,
    owner,
    quantity: amount,
    unit: listing.unit,
    title: listing.title,
  };
}

async function stockChange(commitments, action, session) {
  for (const item of commitments) {
    const filter = { _id: item.listing, supplier: item.owner, unit: item.unit };
    const listing = await MaterialListing.findOne(filter)
      .session(session)
      .lean();
    if (!listing)
      throw new AppError(
        'Committed listing no longer matches the transaction',
        409,
      );
    const reserved = listing.reservedQuantity || 0;
    const amount = item.quantity;
    const changes = {};
    if (action === 'reserve') {
      if (
        listing.status !== 'active' ||
        !listing.isNonHazardousConfirmed ||
        stockNumber(listing.availableQuantity) < amount
      )
        throw new AppError('The agreed quantity is no longer available', 409);
      changes.availableQuantity = Math.max(
        0,
        stockNumber(listing.availableQuantity - amount),
      );
      changes.reservedQuantity = stockNumber(reserved + amount);
    } else if (action === 'restore-transferred') {
      changes.availableQuantity = stockNumber(
        listing.availableQuantity + amount,
      );
      changes.totalQuantity = stockNumber(listing.totalQuantity + amount);
      if (stockNumber(listing.transferredQuantity || 0) < amount)
        throw new AppError(
          'Transferred stock needs manual reconciliation',
          409,
        );
      changes.transferredQuantity = Math.max(
        0,
        stockNumber(listing.transferredQuantity - amount),
      );
    } else {
      if (stockNumber(reserved) < amount)
        throw new AppError('Reserved stock needs manual reconciliation', 409);
      changes.reservedQuantity = Math.max(0, stockNumber(reserved - amount));
      if (action === 'release')
        changes.availableQuantity = stockNumber(
          listing.availableQuantity + amount,
        );
      if (action === 'complete') {
        if (stockNumber(listing.totalQuantity) < amount)
          throw new AppError('Physical stock needs manual reconciliation', 409);
        changes.totalQuantity = Math.max(
          0,
          stockNumber(listing.totalQuantity - amount),
        );
        changes.transferredQuantity = stockNumber(
          (listing.transferredQuantity || 0) + amount,
        );
      }
    }
    const result = await MaterialListing.updateOne(
      { ...filter, __v: listing.__v ?? { $exists: false } },
      { $set: changes, $inc: { __v: 1 } },
      { session },
    );
    if (!result.modifiedCount)
      throw new AppError('Inventory changed. Please retry.', 409);
  }
}

module.exports = { commitment, stockChange };
