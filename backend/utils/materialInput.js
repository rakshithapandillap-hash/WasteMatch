const { isObjectIdOrHexString, Types } = require('mongoose');
const AppError = require('./AppError');
const { checkFields } = require('./accountInput');
const {
  MATERIAL_CATEGORIES,
  MATERIAL_CONDITIONS,
  MEASUREMENT_UNITS,
  TRANSACTION_MODES,
  LISTING_STATUSES,
} = require('../config/constants');

const textFields = {
  title: [3, 150],
  description: [10, 2000],
  subcategory: [0, 80],
  materialGrade: [0, 100],
  exchangePreferences: [0, 300],
};
const pickupFields = {
  city: [1, 80],
  state: [1, 80],
  address: [0, 250],
  pinCode: [0, 6],
  loadingAccess: [0, 160],
};
const enumFields = {
  category: MATERIAL_CATEGORIES,
  condition: MATERIAL_CONDITIONS,
  unit: MEASUREMENT_UNITS,
  transactionMode: TRANSACTION_MODES,
};
const numberFields = [
  'totalQuantity',
  'availableQuantity',
  'minOrderQuantity',
  'pricePerUnit',
];

function objectId(value) {
  if (!isObjectIdOrHexString(value))
    throw new AppError('Invalid material identifier');
  return new Types.ObjectId(value);
}

function selectedText(input, rules) {
  const result = {};
  for (const [name, [min, max]] of Object.entries(rules)) {
    if (!Object.hasOwn(input, name)) continue;
    const value = input[name];
    if (
      typeof value !== 'string' ||
      value.trim().length < min ||
      value.trim().length > max
    ) {
      throw new AppError(`Enter a valid ${name}`);
    }
    result[name] = value.trim();
  }
  return result;
}

function materialInput(body, existing = null) {
  const allowed = [
    ...Object.keys(textFields),
    ...Object.keys(enumFields),
    ...numberFields,
    'pickupLocation',
    'isNonHazardousConfirmed',
    'specifications',
    'status',
    'keepImages',
  ];
  const required = existing
    ? []
    : [
        'title',
        'description',
        ...Object.keys(enumFields),
        'totalQuantity',
        'availableQuantity',
        'minOrderQuantity',
        'pickupLocation',
        'isNonHazardousConfirmed',
      ];
  checkFields(body, allowed, required);
  const result = selectedText(body, textFields);
  for (const [name, options] of Object.entries(enumFields)) {
    if (!Object.hasOwn(body, name)) continue;
    if (!options.includes(body[name]))
      throw new AppError(`Choose a valid ${name}`);
    result[name] = body[name];
  }
  for (const name of numberFields) {
    if (!Object.hasOwn(body, name)) continue;
    if (
      typeof body[name] !== 'number' ||
      !Number.isFinite(body[name]) ||
      body[name] < 0 ||
      body[name] > 1e10
    ) {
      throw new AppError(`Enter a valid ${name}`);
    }
    result[name] = body[name];
  }
  if (Object.hasOwn(body, 'pickupLocation')) {
    checkFields(body.pickupLocation, Object.keys(pickupFields), [
      'city',
      'state',
    ]);
    result.pickupLocation = selectedText(body.pickupLocation, pickupFields);
    if (
      result.pickupLocation.pinCode &&
      !/^[1-9]\d{5}$/.test(result.pickupLocation.pinCode)
    )
      throw new AppError('Enter a valid six-digit PIN code');
  }
  if (Object.hasOwn(body, 'specifications')) {
    if (!Array.isArray(body.specifications) || body.specifications.length > 12)
      throw new AppError('Provide at most 12 specifications');
    result.specifications = body.specifications.map((entry) => {
      checkFields(entry, ['label', 'value'], ['label', 'value']);
      return selectedText(entry, { label: [1, 80], value: [1, 160] });
    });
  }
  if (Object.hasOwn(body, 'isNonHazardousConfirmed')) {
    if (body.isNonHazardousConfirmed !== true)
      throw new AppError('Confirm that the material is non-hazardous');
    result.isNonHazardousConfirmed = true;
  }
  if (Object.hasOwn(body, 'status')) {
    if (!['active', 'paused'].includes(body.status))
      throw new AppError('Choose active or paused availability');
    result.status = body.status;
  }
  const quantity = result.availableQuantity ?? existing?.availableQuantity;
  const total = result.totalQuantity ?? existing?.totalQuantity;
  const minimum = result.minOrderQuantity ?? existing?.minOrderQuantity;
  const unit = result.unit ?? existing?.unit;
  if (total <= 0 || minimum <= 0 || quantity > total || minimum > total) {
    throw new AppError(
      'Total quantity must be positive and cover available stock and the minimum order',
    );
  }
  if (
    ['Unit', 'Roll'].includes(unit) &&
    ![total, quantity, minimum].every(Number.isInteger)
  ) {
    throw new AppError('Units and rolls require whole-number quantities');
  }
  const mode = result.transactionMode ?? existing?.transactionMode;
  const price = result.pricePerUnit ?? existing?.pricePerUnit ?? 0;
  if (mode === 'sale' && price <= 0)
    throw new AppError('Sale listings require a positive price per unit');
  if (mode !== 'sale') result.pricePerUnit = 0;
  return result;
}

function queryNumber(query, name, max = 1e10) {
  const value = query[name];
  if (value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    !/^\d+(?:\.\d+)?$/.test(value) ||
    Number(value) > max
  ) {
    throw new AppError(`Invalid ${name} filter`);
  }
  return Number(value);
}

function selection(query, name, options) {
  if (query[name] === undefined) return undefined;
  if (!options.includes(query[name]))
    throw new AppError(`Invalid ${name} filter`);
  return query[name];
}

function literal(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const trackingKey =
  /^(?:utm_[a-z0-9_]+|gclid|dclid|fbclid|msclkid|gbraid|wbraid|_gl|mc_cid|mc_eid)$/i;

const marketplaceSorts = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  updated: { updatedAt: -1, _id: -1 },
  'price-asc': { pricePerUnit: 1, _id: -1 },
  'price-desc': { pricePerUnit: -1, _id: -1 },
  'quantity-asc': { availableQuantity: 1, _id: -1 },
  'quantity-desc': { availableQuantity: -1, _id: -1 },
};

function publicQuery(rawQuery) {
  const query = Object.fromEntries(
    Object.entries(rawQuery).filter(([key]) => !trackingKey.test(key)),
  );
  checkFields(query, [
    'page',
    'limit',
    'q',
    'category',
    'mode',
    'location',
    'condition',
    'unit',
    'minPrice',
    'maxPrice',
    'minQuantity',
    'availability',
    'sort',
  ]);
  const paging = pagination(query);
  const filter = {};
  const sortName =
    selection(query, 'sort', Object.keys(marketplaceSorts)) || 'newest';
  const category = selection(query, 'category', MATERIAL_CATEGORIES);
  const mode = selection(query, 'mode', TRANSACTION_MODES);
  const condition = selection(query, 'condition', MATERIAL_CONDITIONS);
  const unit = selection(query, 'unit', MEASUREMENT_UNITS);
  if (category) filter.category = category;
  if (mode) filter.transactionMode = mode;
  if (condition) filter.condition = condition;
  if (unit) filter.unit = unit;
  const minPrice = queryNumber(query, 'minPrice');
  const maxPrice = queryNumber(query, 'maxPrice');
  const minQuantity = queryNumber(query, 'minQuantity');
  const priceSearch =
    minPrice !== undefined ||
    maxPrice !== undefined ||
    sortName.startsWith('price-');
  const quantitySearch =
    minQuantity !== undefined || sortName.startsWith('quantity-');
  if ((priceSearch || quantitySearch) && !unit)
    throw new AppError('Select a unit for price or quantity comparisons');
  if (
    ['Unit', 'Roll'].includes(unit) &&
    minQuantity !== undefined &&
    !Number.isInteger(minQuantity)
  )
    throw new AppError('Units and rolls require whole-number quantities');
  if (priceSearch && mode && mode !== 'sale')
    throw new AppError('Price comparisons apply to sale listings');
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)
    throw new AppError('Minimum price cannot exceed maximum price');
  if (priceSearch) filter.transactionMode = 'sale';
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.pricePerUnit = {
      ...(minPrice !== undefined && { $gte: minPrice }),
      ...(maxPrice !== undefined && { $lte: maxPrice }),
    };
  }
  if (minQuantity !== undefined)
    filter.availableQuantity = { $gte: minQuantity };
  const availability = selection(query, 'availability', [
    'in-stock',
    'limited',
  ]);
  if (availability === 'limited')
    filter.$expr = {
      $lte: ['$availableQuantity', { $multiply: ['$minOrderQuantity', 2] }],
    };
  const terms = selectedText(query, { q: [1, 100], location: [1, 80] });
  if (terms.q) {
    const words = terms.q.match(/[\p{L}\p{N}]+/gu)?.slice(0, 8);
    if (!words?.length) throw new AppError('Enter a material keyword');
    filter.$text = { $search: words.join(' ') };
  }
  if (terms.location) {
    const expression = new RegExp(literal(terms.location), 'i');
    filter.$or = [
      { 'pickupLocation.city': expression },
      { 'pickupLocation.state': expression },
    ];
  }
  return { filter, sort: marketplaceSorts[sortName], ...paging };
}

function pagination(query) {
  const page = queryNumber(query, 'page', 1000) ?? 1;
  const limit = queryNumber(query, 'limit', 48) ?? 12;
  if (![page, limit].every((value) => Number.isInteger(value) && value > 0))
    throw new AppError('Invalid pagination');
  return { page, limit };
}

function inventoryQuery(query) {
  checkFields(query, ['status', 'q', 'page', 'limit']);
  const filter = {};
  const status = selection(query, 'status', LISTING_STATUSES);
  if (status) filter.status = status;
  const { q } = selectedText(query, { q: [1, 100] });
  if (q) filter.title = new RegExp(literal(q), 'i');
  return { filter, ...pagination(query) };
}

module.exports = {
  materialInput,
  objectId,
  publicQuery,
  pagination,
  inventoryQuery,
};
