/**
 * Centralized domain constants for WasteMatch.
 * Keeping enums in one place prevents mismatched values across models,
 * validation middleware, controllers, and automated tests.
 */

const USER_ROLES = Object.freeze(['business', 'admin']);

const BUSINESS_TYPES = Object.freeze([
  'manufacturer',
  'fabricator',
  'sme',
  'recycler',
  'supplier',
  'workshop',
  'other',
]);

const BUSINESS_PREFERENCES = Object.freeze(['supplying', 'sourcing', 'both']);

const BUSINESS_REVIEW_STATUSES = Object.freeze([
  'pending',
  'approved',
  'changes_requested',
  'rejected',
]);

const MATERIAL_CATEGORIES = Object.freeze([
  'Metals and alloys',
  'Plastics and polymers',
  'Wood and pallets',
  'Paper and cardboard',
  'Textiles',
  'Other safe materials',
]);

const MATERIAL_CONDITIONS = Object.freeze([
  'unused_offcut',
  'unused_surplus',
  'clean_regrind',
  'reusable_grade_a',
  'dry_baled',
  'other_clean',
]);

const MEASUREMENT_UNITS = Object.freeze(['MT', 'kg', 'Unit', 'Roll', 'Litre']);

const TRANSACTION_MODES = Object.freeze(['sale', 'exchange', 'donation']);

const LISTING_STATUSES = Object.freeze([
  'active',
  'reserved',
  'fulfilled',
  'paused',
  'withdrawn',
  'moderated',
]);

const REQUIREMENT_STATUSES = Object.freeze([
  'cancelled',
  'expired',
  'open',
  'matched',
  'fulfilled',
  'closed',
]);

const QUOTATION_STATUSES = Object.freeze([
  'pending',
  'countered',
  'accepted',
  'rejected',
  'withdrawn',
  'expired',
  'converted',
]);

const QUOTATION_ACTIONS = Object.freeze([
  'expired',
  'requested',
  'countered',
  'accepted',
  'rejected',
  'withdrawn',
]);

const TRANSACTION_STATUSES = Object.freeze([
  'reserved',
  'pickup_proposed',
  'pickup_scheduled',
  'ready',
  'in_transit',
  'completed',
  'cancelled',
]);

const AUDIT_ACTOR_ROLES = Object.freeze(['business', 'admin', 'system']);

const AUDIT_ENTITY_TYPES = Object.freeze([
  'User',
  'MaterialListing',
  'BuyerRequirement',
  'SavedMaterial',
  'Quotation',
  'Transaction',
  'Review',
  'System',
]);

module.exports = {
  USER_ROLES,
  BUSINESS_TYPES,
  BUSINESS_PREFERENCES,
  BUSINESS_REVIEW_STATUSES,
  MATERIAL_CATEGORIES,
  MATERIAL_CONDITIONS,
  MEASUREMENT_UNITS,
  TRANSACTION_MODES,
  LISTING_STATUSES,
  REQUIREMENT_STATUSES,
  QUOTATION_STATUSES,
  QUOTATION_ACTIONS,
  TRANSACTION_STATUSES,
  AUDIT_ACTOR_ROLES,
  AUDIT_ENTITY_TYPES,
};
