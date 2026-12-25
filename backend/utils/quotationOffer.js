const AppError = require('./AppError');
const { checkFields } = require('./accountInput');
const { objectId } = require('./materialInput');
const { unitRatio } = require('./materialMatching');
const MaterialListing = require('../models/MaterialListing');
const publicPipeline = require('./publicMaterials');

const fields = [
  'quantity',
  'unit',
  'pricePerUnit',
  'paymentPreference',
  'exchangeTerms',
  'offeredListingId',
  'offeredQuantity',
  'collectionTerms',
  'note',
  'validDays',
];
const DAY = 86400000;

function scaled(value, decimals, field) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
    throw new AppError(field + ' must be a positive number');
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match || (match[2]?.length ?? 0) > decimals || value > 1e9)
    throw new AppError(field + ' exceeds supported precision or range');
  return BigInt(match[1] + (match[2] || '').padEnd(decimals, '0'));
}

function text(value, max, field) {
  if (value === undefined) return '';
  if (typeof value !== 'string' || value.trim().length > max)
    throw new AppError(
      field + ' must be text of at most ' + max + ' characters',
    );
  return value.trim();
}

async function eligibleListing(id, session) {
  const query = MaterialListing.aggregate(
    publicPipeline({ _id: objectId(String(id)) }, { includeSupplierId: true }),
  );
  if (session) query.session(session);
  const [listing] = await query;
  if (!listing) throw new AppError('Material is no longer available', 409);
  return listing;
}

function validateQuantity(quantity, unit, listing) {
  if (['Unit', 'Roll'].includes(unit) && !Number.isInteger(quantity))
    throw new AppError('Unit and roll quantities must be whole numbers');
  const ratio = unitRatio(unit, listing.unit);
  if (ratio === null)
    throw new AppError('Choose a compatible measurement unit');
  const amount = quantity * ratio;
  const tolerance =
    Number.EPSILON * Math.max(amount, listing.minOrderQuantity) * 4;
  if (
    amount - listing.availableQuantity > tolerance ||
    listing.minOrderQuantity - amount > tolerance
  )
    throw new AppError(
      'Quantity must meet the minimum order and current availability',
    );
}

async function makeOffer(
  body,
  listing,
  actor,
  actorRole,
  now,
  offeredOwner = actor,
) {
  checkFields(body, fields, ['quantity', 'unit']);
  const quantityMicros = scaled(body.quantity, 6, 'Quantity');
  validateQuantity(body.quantity, body.unit, listing);
  const validDays = body.validDays ?? 7;
  if (!Number.isInteger(validDays) || validDays < 1 || validDays > 30)
    throw new AppError('Offer validity must be between 1 and 30 days');
  const offer = {
    actor,
    actorRole,
    quantity: body.quantity,
    unit: body.unit,
    note: text(body.note, 500, 'Message'),
    collectionTerms: text(body.collectionTerms, 500, 'Collection terms'),
    expiresAt: new Date(+now + validDays * DAY),
  };
  if (Object.hasOwn(body, 'paymentPreference')) {
    if (
      listing.transactionMode !== 'sale' ||
      !['cod', 'online'].includes(body.paymentPreference)
    )
      throw new AppError(
        'Choose Cash on Delivery or Online Payment for purchases',
      );
    offer.paymentPreference = body.paymentPreference;
  }
  if (listing.transactionMode === 'sale') {
    const pricePaise = scaled(body.pricePerUnit, 2, 'Unit price');
    const totalPaise = (pricePaise * quantityMicros + 500000n) / 1000000n;
    if (totalPaise < 1n || totalPaise > BigInt(Number.MAX_SAFE_INTEGER))
      throw new AppError('Total amount is outside the supported range');
    Object.assign(offer, {
      pricePaise: Number(pricePaise),
      totalPaise: Number(totalPaise),
    });
  } else if (Object.hasOwn(body, 'pricePerUnit')) {
    throw new AppError('Only sale offers may contain a price');
  }
  if (listing.transactionMode === 'exchange') {
    offer.exchangeOfferDetails = text(
      body.exchangeTerms,
      500,
      'Exchange terms',
    );
    if (!offer.exchangeOfferDetails)
      throw new AppError('Enter the proposed exchange terms');
    if (
      body.offeredListingId !== undefined ||
      body.offeredQuantity !== undefined
    ) {
      const offered = await eligibleListing(body.offeredListingId);
      if (
        String(offered.supplier._id) !== String(offeredOwner) ||
        String(offered._id) === String(listing._id)
      )
        throw new AppError('Choose an eligible offered listing you own');
      scaled(body.offeredQuantity, 6, 'Offered quantity');
      validateQuantity(body.offeredQuantity, offered.unit, offered);
      Object.assign(offer, {
        offeredListing: offered._id,
        offeredTitle: offered.title,
        offeredQuantity: body.offeredQuantity,
        offeredUnit: offered.unit,
      });
    }
  } else if (
    ['exchangeTerms', 'offeredListingId', 'offeredQuantity'].some((key) =>
      Object.hasOwn(body, key),
    )
  ) {
    throw new AppError('Exchange terms apply only to exchanges');
  }
  return offer;
}

module.exports = { fields, eligibleListing, makeOffer, validateQuantity };
