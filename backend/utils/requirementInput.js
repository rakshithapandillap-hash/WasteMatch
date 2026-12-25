const AppError = require('./AppError');
const { checkFields } = require('./accountInput');
const { pagination } = require('./materialInput');
const {
  MATERIAL_CATEGORIES,
  MATERIAL_CONDITIONS,
  MEASUREMENT_UNITS,
  TRANSACTION_MODES,
  REQUIREMENT_STATUSES,
} = require('../config/constants');

const textRules = {
  title: [3, 150],
  materialName: [2, 100],
  preferredGrade: [0, 100],
  description: [10, 1500],
};
const fields = [
  ...Object.keys(textRules),
  'category',
  'requiredQuantity',
  'unit',
  'acceptedModes',
  'maxBudgetPerUnit',
  'preferredCondition',
  'preferredLocation',
  'allowAlternativeLocations',
  'neededByDate',
  'shared',
  'status',
];
function text(input, key, min, max) {
  const value = input[key];
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.trim().length > max
  )
    throw new AppError('Enter a valid ' + key);
  return value.trim();
}
function allowed(value, values, name) {
  if (!values.includes(value)) throw new AppError('Choose a valid ' + name);
  return value;
}
function endOfDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new AppError('Choose a valid required-by date');
  const date = new Date(value + 'T23:59:59.999Z');
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value ||
    date <= new Date()
  )
    throw new AppError('Required-by date must be today or later');
  return date;
}
function requirementInput(input, existing = null) {
  const required = existing
    ? []
    : [
        'title',
        'materialName',
        'description',
        'category',
        'requiredQuantity',
        'unit',
        'acceptedModes',
        'preferredLocation',
      ];
  checkFields(
    input,
    existing ? fields : fields.filter((key) => key !== 'status'),
    required,
  );
  if (!Object.keys(input).length)
    throw new AppError('Provide at least one field');
  const result = {};
  for (const [key, [min, max]] of Object.entries(textRules))
    if (Object.hasOwn(input, key)) result[key] = text(input, key, min, max);
  for (const [key, choices] of Object.entries({
    category: MATERIAL_CATEGORIES,
    unit: MEASUREMENT_UNITS,
    preferredCondition: ['', ...MATERIAL_CONDITIONS],
  })) {
    if (Object.hasOwn(input, key))
      result[key] = allowed(input[key], choices, key);
  }
  if (Object.hasOwn(input, 'requiredQuantity')) {
    if (
      !Number.isFinite(input.requiredQuantity) ||
      input.requiredQuantity <= 0 ||
      input.requiredQuantity > 1e10
    )
      throw new AppError('Required quantity must be positive');
    result.requiredQuantity = input.requiredQuantity;
  }
  if (
    ['Unit', 'Roll'].includes(result.unit ?? existing?.unit) &&
    !Number.isInteger(result.requiredQuantity ?? existing?.requiredQuantity)
  )
    throw new AppError('Units and rolls require whole numbers');
  if (Object.hasOwn(input, 'acceptedModes')) {
    if (
      !Array.isArray(input.acceptedModes) ||
      !input.acceptedModes.length ||
      input.acceptedModes.length > 3 ||
      new Set(input.acceptedModes).size !== input.acceptedModes.length
    )
      throw new AppError('Select distinct accepted listing types');
    result.acceptedModes = input.acceptedModes.map((mode) =>
      allowed(mode, TRANSACTION_MODES, 'listing type'),
    );
  }
  if (Object.hasOwn(input, 'maxBudgetPerUnit')) {
    const value = input.maxBudgetPerUnit;
    if (
      value !== null &&
      (!Number.isFinite(value) || value <= 0 || value > 1e10)
    )
      throw new AppError('Enter a positive budget per unit');
    if (
      value !== null &&
      !(result.acceptedModes ?? existing?.acceptedModes).includes('sale')
    )
      throw new AppError('A budget applies only to sale listings');
    result.maxBudgetPerUnit = value;
  }
  if (result.acceptedModes && !result.acceptedModes.includes('sale'))
    result.maxBudgetPerUnit = null;
  if (Object.hasOwn(input, 'preferredLocation')) {
    checkFields(input.preferredLocation, ['city', 'state'], ['state']);
    result.preferredLocation = {
      state: text(input.preferredLocation, 'state', 1, 80),
      city: Object.hasOwn(input.preferredLocation, 'city')
        ? text(input.preferredLocation, 'city', 0, 80)
        : '',
    };
  }
  for (const key of ['allowAlternativeLocations', 'shared'])
    if (Object.hasOwn(input, key)) {
      if (typeof input[key] !== 'boolean')
        throw new AppError('Choose a valid ' + key);
      result[key] = input[key];
    }
  if (Object.hasOwn(input, 'neededByDate'))
    result.neededByDate =
      input.neededByDate === null ? null : endOfDate(input.neededByDate);
  return result;
}

function literal(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

function requirementQuery(query, own) {
  checkFields(query, [
    'q',
    'category',
    'location',
    'mode',
    'sort',
    'page',
    'limit',
    ...(own ? ['status'] : []),
  ]);
  const filter = {};
  if (query.q !== undefined) {
    const search = literal(text(query, 'q', 1, 100));
    filter.$or = [
      { title: search },
      { materialName: search },
      { preferredGrade: search },
    ];
  }
  if (query.category !== undefined)
    filter.category = allowed(query.category, MATERIAL_CATEGORIES, 'category');
  if (query.mode !== undefined)
    filter.acceptedModes = allowed(
      query.mode,
      TRANSACTION_MODES,
      'listing type',
    );
  if (query.location !== undefined) {
    const location = literal(text(query, 'location', 1, 80));
    filter.$and = [
      {
        $or: [
          { 'preferredLocation.city': location },
          { 'preferredLocation.state': location },
        ],
      },
    ];
  }
  if (query.status !== undefined)
    allowed(query.status, REQUIREMENT_STATUSES, 'status');
  const ordering =
    query.sort === undefined
      ? 'newest'
      : allowed(query.sort, ['newest', 'oldest', 'updated'], 'sort order');
  return {
    ...pagination(query),
    filter,
    status: query.status,
    sort:
      ordering === 'oldest'
        ? { createdAt: 1, _id: 1 }
        : ordering === 'updated'
          ? { updatedAt: -1, _id: -1 }
          : { createdAt: -1, _id: -1 },
  };
}

module.exports = { requirementInput, requirementQuery };
