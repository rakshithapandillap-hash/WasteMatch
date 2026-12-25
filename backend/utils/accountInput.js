const { Buffer } = require('node:buffer');
const AppError = require('./AppError');
const {
  BUSINESS_TYPES,
  BUSINESS_PREFERENCES,
  MATERIAL_CATEGORIES,
} = require('../config/constants');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9\s-]{10,15}$/;
const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PIN = /^[1-9][0-9]{5}$/;
const PROFILE_FIELDS = {
  fullName: [2, 100],
  phone: [10, 16],
  showBusinessPhone: null,
  businessName: [2, 150],
  businessType: [1, 40],
  industryCategory: [2, 100],
  gstin: [0, 15],
  businessAddress: [5, 250],
  state: [2, 80],
  city: [2, 80],
  pinCode: [6, 6],
  businessPreference: [1, 20],
  businessDescription: [0, 1000],
  preferredCategories: null,
};

function checkFields(body, allowed, required = []) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Send a JSON object');
  }
  if (Object.keys(body).some((field) => !allowed.includes(field))) {
    throw new AppError('Request includes an unsupported field');
  }
  for (const field of required) {
    if (!Object.hasOwn(body, field)) throw new AppError(`${field} is required`);
  }
}

function normalizeEmail(value) {
  if (
    typeof value !== 'string' ||
    value.trim().length > 254 ||
    !EMAIL.test(value.trim())
  ) {
    throw new AppError('Enter a valid business email');
  }
  return value.trim().toLowerCase();
}

function validPassword(value, minimum = 1) {
  return (
    typeof value === 'string' &&
    value.length >= minimum &&
    Buffer.byteLength(value, 'utf8') <= 72
  );
}

function requireStrongPassword(value) {
  if (!validPassword(value, 12)) {
    throw new AppError(
      'Password must contain at least 12 characters and at most 72 UTF-8 bytes',
    );
  }
}

function profileInput(body, registering = false) {
  const profileFields = Object.keys(PROFILE_FIELDS);
  const optionalFields = [
    'gstin',
    'showBusinessPhone',
    'businessPreference',
    'businessDescription',
    'preferredCategories',
  ];
  const allowed = registering
    ? [...profileFields, 'email', 'password']
    : profileFields;
  const required = registering
    ? allowed.filter((field) => !optionalFields.includes(field))
    : [];
  checkFields(body, allowed, required);
  if (!Object.keys(body).length)
    throw new AppError('Provide at least one profile field');

  const profile = {};
  for (const field of profileFields) {
    if (!Object.hasOwn(body, field)) continue;
    const raw = body[field];
    if (field === 'showBusinessPhone') {
      if (typeof raw !== 'boolean')
        throw new AppError('Contact number visibility must be on or off');
      profile[field] = raw;
      continue;
    }
    if (field === 'preferredCategories') {
      if (
        !Array.isArray(raw) ||
        raw.length > MATERIAL_CATEGORIES.length ||
        raw.some((value) => !MATERIAL_CATEGORIES.includes(value))
      ) {
        throw new AppError('Select supported material categories');
      }
      profile[field] = [...new Set(raw)];
      continue;
    }
    const [min, max] = PROFILE_FIELDS[field];
    if (
      typeof raw !== 'string' ||
      raw.trim().length < min ||
      raw.trim().length > max
    ) {
      throw new AppError(`Enter a valid ${field} (${min}–${max} characters)`);
    }
    profile[field] = raw.trim();
  }
  if (
    profile.phone &&
    (!PHONE.test(profile.phone) ||
      !/^\d{10,15}$/.test(profile.phone.replace(/\D/g, '')))
  )
    throw new AppError('Enter a valid phone number');
  if (profile.pinCode && !PIN.test(profile.pinCode))
    throw new AppError('Enter a valid six-digit PIN code');
  if (profile.gstin) {
    profile.gstin = profile.gstin.toUpperCase();
    if (!GSTIN.test(profile.gstin)) throw new AppError('Enter a valid GSTIN');
  }
  if (profile.businessType && !BUSINESS_TYPES.includes(profile.businessType))
    throw new AppError('Select a valid business type');
  if (
    profile.businessPreference &&
    !BUSINESS_PREFERENCES.includes(profile.businessPreference)
  )
    throw new AppError('Select a valid business preference');
  return profile;
}

module.exports = {
  checkFields,
  normalizeEmail,
  validPassword,
  requireStrongPassword,
  profileInput,
};
