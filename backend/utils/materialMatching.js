const MaterialListing = require('../models/MaterialListing');
const publicPipeline = require('./publicMaterials');

const weights = Object.freeze({
  material: 35,
  quantity: 25,
  budget: 20,
  location: 15,
  condition: 5,
});
const aliases = {
  aluminum: 'aluminium',
  offcuts: 'offcut',
  pallets: 'pallet',
  rolls: 'roll',
  sheets: 'sheet',
  plastics: 'plastic',
};
const stopWords = new Set([
  'and',
  'or',
  'for',
  'the',
  'of',
  'material',
  'surplus',
]);
const mass = { kg: 1, MT: 1000 };

function tokens(value = '') {
  return (
    value
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) || []
  )
    .filter((word) => !stopWords.has(word))
    .map((word) => (Object.hasOwn(aliases, word) ? aliases[word] : word));
}
function place(value) {
  return tokens(value).join(' ');
}
function unitRatio(from, to) {
  return from === to
    ? 1
    : Object.hasOwn(mass, from) && Object.hasOwn(mass, to)
      ? mass[from] / mass[to]
      : null;
}
function atLeast(actual, requested) {
  return (
    actual >= requested ||
    requested - actual <=
      Number.EPSILON * Math.max(Math.abs(actual), Math.abs(requested)) * 4
  );
}

function evaluateMatch(requirement, listing) {
  const ratio = unitRatio(listing.unit, requirement.unit);
  if (
    ratio === null ||
    requirement.category !== listing.category ||
    !requirement.acceptedModes.includes(listing.transactionMode)
  )
    return null;
  if (
    !atLeast(listing.availableQuantity * ratio, requirement.requiredQuantity) ||
    !atLeast(requirement.requiredQuantity, listing.minOrderQuantity * ratio)
  )
    return null;
  const budget =
    listing.transactionMode === 'sale' &&
    Number.isFinite(requirement.maxBudgetPerUnit);
  if (
    budget &&
    !atLeast(requirement.maxBudgetPerUnit, listing.pricePerUnit / ratio)
  )
    return null;
  if (
    requirement.preferredCondition &&
    requirement.preferredCondition !== listing.condition
  )
    return null;
  const grade = tokens(requirement.preferredGrade);
  const materialGrade = new Set(
    tokens(
      [
        listing.materialGrade,
        ...(listing.specifications || []).map(({ value }) => value),
      ].join(' '),
    ),
  );
  if (!grade.every((word) => materialGrade.has(word))) return null;
  const city = place(requirement.preferredLocation?.city);
  const state = place(requirement.preferredLocation?.state);
  const sameState = state && state === place(listing.pickupLocation.state);
  const samePlace =
    sameState && (!city || city === place(listing.pickupLocation.city));
  if (state && !samePlace && !requirement.allowAlternativeLocations)
    return null;

  const wanted = [...new Set(tokens(requirement.materialName))];
  const offered = new Set(
    tokens(
      [listing.title, listing.subcategory, listing.materialGrade].join(' '),
    ),
  );
  const overlap = wanted.filter((word) => offered.has(word)).length;
  const factors = [];
  function add(key, points, reason) {
    factors.push({ key, points, max: weights[key], reason });
  }
  add(
    'material',
    wanted.length ? 20 + Math.round((15 * overlap) / wanted.length) : 35,
    wanted.length
      ? `Material category matches. ${overlap} of ${wanted.length} material-name keywords match.`
      : 'Material category matches.',
  );
  add(
    'quantity',
    25,
    ratio === 1
      ? 'Required quantity is available and meets the minimum order.'
      : 'Required quantity and minimum order match after kilograms and metric tonnes conversion.',
  );
  if (budget) add('budget', 20, 'Within the specified budget per unit.');
  if (state)
    add(
      'location',
      samePlace ? 15 : sameState ? 10 : 0,
      samePlace
        ? 'Matches the preferred pickup location.'
        : sameState
          ? 'Alternative city in your preferred state.'
          : 'Alternative pickup state.',
    );
  if (requirement.preferredCondition)
    add('condition', 5, 'Matches the required material condition.');
  const score = Math.round(
    (100 * factors.reduce((total, row) => total + row.points, 0)) /
      factors.reduce((total, row) => total + row.max, 0),
  );
  const limitations = [];
  if (state && !samePlace)
    limitations.push(
      'Confirm whether the alternative pickup location works for you.',
    );
  if (wanted.length && overlap < wanted.length)
    limitations.push(
      'Some material-name keywords differ. Check the listing specifications.',
    );
  return { listing, score, factors, limitations };
}

async function rankedMatches(requirement, supplier = null) {
  const units = Object.hasOwn(mass, requirement.unit)
    ? ['kg', 'MT']
    : [requirement.unit];
  const candidates = await MaterialListing.aggregate(
    publicPipeline({
      supplier: supplier ?? { $ne: requirement.buyer },
      category: requirement.category,
      transactionMode: { $in: requirement.acceptedModes },
      unit: { $in: units },
      ...(requirement.preferredCondition && {
        condition: requirement.preferredCondition,
      }),
    }),
  ).option({ maxTimeMS: 5000 });
  return candidates
    .map((listing) => evaluateMatch(requirement, listing))
    .filter(Boolean)
    .sort(
      (a, b) =>
        b.score - a.score ||
        new Date(b.listing.createdAt) - new Date(a.listing.createdAt) ||
        String(a.listing._id).localeCompare(String(b.listing._id)),
    );
}
module.exports = { weights, unitRatio, evaluateMatch, rankedMatches };
