export const BUSINESS_TYPES = [
  ['manufacturer', 'Manufacturer'],
  ['fabricator', 'Fabricator'],
  ['sme', 'Small or medium enterprise'],
  ['recycler', 'Recycler'],
  ['supplier', 'Supplier'],
  ['workshop', 'Workshop'],
  ['other', 'Other'],
];
export const PREFERENCES = [
  ['supplying', 'Supplying materials'],
  ['sourcing', 'Sourcing materials'],
  ['both', 'Supplying and sourcing'],
];
export const CATEGORIES = [
  'Metals and alloys',
  'Plastics and polymers',
  'Wood and pallets',
  'Paper and cardboard',
  'Textiles',
  'Other safe materials',
];

export const CONTACT_FIELDS = [
  {
    name: 'fullName',
    label: 'Full name',
    min: 2,
    max: 100,
    autocomplete: 'name',
  },
  {
    name: 'phone',
    label: 'Phone number',
    type: 'tel',
    min: 10,
    max: 16,
    pattern: '\\+?(?:[0-9][\\s\\-]*){10,15}',
    autocomplete: 'tel',
  },
];

export const BUSINESS_FIELDS = [
  {
    name: 'businessName',
    label: 'Business name',
    min: 2,
    max: 150,
    autocomplete: 'organization',
  },
  { name: 'businessType', label: 'Business type', options: BUSINESS_TYPES },
  { name: 'industryCategory', label: 'Industry category', min: 2, max: 100 },
  {
    name: 'gstin',
    label: 'GSTIN (optional)',
    max: 15,
    optional: true,
    pattern: '[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z][Zz][0-9A-Za-z]',
  },
  {
    name: 'businessAddress',
    label: 'Business address',
    min: 5,
    max: 250,
    autocomplete: 'street-address',
  },
  {
    name: 'state',
    label: 'State',
    min: 2,
    max: 80,
    autocomplete: 'address-level1',
  },
  {
    name: 'city',
    label: 'City',
    min: 2,
    max: 80,
    autocomplete: 'address-level2',
  },
  {
    name: 'pinCode',
    label: 'PIN code',
    min: 6,
    max: 6,
    pattern: '[1-9][0-9]{5}',
    autocomplete: 'postal-code',
    inputMode: 'numeric',
  },
];

export const PREFERENCE_FIELDS = [
  {
    name: 'businessPreference',
    label: 'Business preference',
    options: PREFERENCES,
  },
  {
    name: 'preferredCategories',
    label: 'Preferred material categories',
    categories: CATEGORIES,
    optional: true,
  },
  {
    name: 'businessDescription',
    label: 'Business description (optional)',
    max: 1000,
    multiline: true,
    optional: true,
  },
];
export const PROFILE_FIELDS = [
  ...CONTACT_FIELDS,
  ...BUSINESS_FIELDS,
  ...PREFERENCE_FIELDS,
];
export const REVIEW_LABELS = {
  pending: 'Pending review',
  approved: 'Approved',
  changes_requested: 'Changes requested',
  rejected: 'Rejected',
};

export function profileValidationMessage(fields, values) {
  for (const { name, label, min, max } of fields) {
    if (typeof values[name] !== 'string') continue;
    const value = values[name].trim();
    if ((min && value.length < min) || (max && value.length > max)) {
      return `Enter a valid ${label.toLowerCase()}`;
    }
    if (
      name === 'phone' &&
      (!/^\+?[0-9\s-]{10,15}$/.test(value) ||
        !/^\d{10,15}$/.test(value.replace(/\D/g, '')))
    )
      return 'Enter a valid phone number.';
    if (name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return 'Enter a valid business email.';
    }
  }
  return '';
}
