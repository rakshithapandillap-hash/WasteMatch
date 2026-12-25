const mongoose = require('mongoose');
const {
  User,
  MaterialListing,
  BuyerRequirement,
  Quotation,
  Transaction,
  Review,
  AuditLog,
} = require('../models');
const {
  MATERIAL_CATEGORIES,
  TRANSACTION_MODES,
  LISTING_STATUSES,
  REQUIREMENT_STATUSES,
  QUOTATION_STATUSES,
  TRANSACTION_STATUSES,
  BUSINESS_REVIEW_STATUSES,
  AUDIT_ENTITY_TYPES,
} = require('../config/constants');
const AppError = require('./AppError');
const { checkFields } = require('./accountInput');
const { currentStatus, statusFilter } = require('./requirementStatus');

const records = {
  businesses: {
    Model: User,
    base: { role: 'business' },
    fields:
      'businessName reviewStatus isActive suspendedAt city state createdAt updatedAt',
    search: ['businessName', 'city', 'state'],
    filters: {
      status: ['reviewStatus', BUSINESS_REVIEW_STATUSES],
      access: ['isActive', ['active', 'inactive']],
    },
  },
  materials: {
    Model: MaterialListing,
    fields:
      'title category condition transactionMode status supplier unit totalQuantity availableQuantity reservedQuantity transferredQuantity minOrderQuantity pricePerUnit description images pickupLocation.city pickupLocation.state moderationNotes createdAt updatedAt',
    search: ['title', 'subcategory'],
    people: 'supplier',
    filters: {
      status: ['status', LISTING_STATUSES],
      type: ['transactionMode', TRANSACTION_MODES],
      category: ['category', MATERIAL_CATEGORIES],
    },
  },
  requirements: {
    Model: BuyerRequirement,
    fields:
      'title materialName category requiredQuantity unit acceptedModes status shared neededByDate buyer createdAt updatedAt',
    search: ['title', 'materialName'],
    people: 'buyer',
    filters: {
      status: ['status', REQUIREMENT_STATUSES],
      category: ['category', MATERIAL_CATEGORIES],
      visibility: ['shared', ['shared', 'private']],
    },
  },
  requests: {
    Model: Quotation,
    fields:
      'reference buyer supplier material.title material.city transactionMode status requestedQuantity unit currentOffer.quantity currentOffer.unit currentOffer.pricePaise currentOffer.totalPaise currentOffer.paymentPreference currentOffer.offeredTitle currentOffer.offeredQuantity currentOffer.offeredUnit currentOffer.exchangeOfferDetails acceptedTerms.quantity acceptedTerms.unit acceptedTerms.pricePaise acceptedTerms.totalPaise acceptedTerms.paymentPreference acceptedTerms.offeredTitle acceptedTerms.offeredQuantity acceptedTerms.offeredUnit acceptedTerms.exchangeOfferDetails expiresAt createdAt updatedAt',
    search: ['reference', 'material.title'],
    people: 'buyer supplier',
    filters: {
      status: ['status', QUOTATION_STATUSES],
      type: ['transactionMode', TRANSACTION_MODES],
    },
  },
  deals: {
    Model: Transaction,
    fields:
      'reference quotationReference buyer supplier material.title material.city transactionMode status reservedQuantity unit agreedTerms.paymentPreference agreedTerms.pricePaise agreedTerms.totalPaise commitments.title commitments.quantity commitments.unit pickupSchedule.scheduledDate pickupSchedule.confirmedAt handedOverAt receivedAt completedAt createdAt updatedAt',
    search: ['reference', 'quotationReference', 'material.title'],
    people: 'buyer supplier',
    filters: {
      status: ['status', TRANSACTION_STATUSES],
      type: ['transactionMode', TRANSACTION_MODES],
    },
  },
  reviews: {
    Model: Review,
    fields:
      'rating comment reviewer reviewee transaction isModeratedHidden isDemo createdAt updatedAt',
    search: ['comment'],
    people: 'reviewer reviewee',
    filters: { visibility: ['isModeratedHidden', ['visible', 'hidden']] },
  },
  audit: {
    Model: AuditLog,
    fields: 'action actor actorRole entityType entityId summary createdAt',
    search: ['action', 'summary', 'entityType'],
    people: 'actor',
    filters: { type: ['entityType', AUDIT_ENTITY_TYPES] },
  },
};

function recordConfig(name) {
  if (!Object.hasOwn(records, name))
    throw new AppError('Unknown admin directory', 404);
  return records[name];
}

const literal = (value) =>
  new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

async function listFilter(name, query, extras = []) {
  const config = recordConfig(name);
  checkFields(query, ['q', ...Object.keys(config.filters), ...extras]);
  const filter = { ...config.base };
  for (const [key, [field, choices]] of Object.entries(config.filters)) {
    if (query[key] === undefined) continue;
    if (!choices.includes(query[key]))
      throw new AppError('Invalid ' + key + ' filter');
    if (name === 'requirements' && key === 'status')
      Object.assign(filter, statusFilter(query[key]));
    else if (name === 'requests' && key === 'status') {
      if (query[key] === 'expired') {
        filter.$or = [
          { status: 'expired' },
          {
            status: { $in: ['pending', 'countered'] },
            expiresAt: { $lte: new Date() },
          },
        ];
      } else {
        filter.status = query[key];
        if (['pending', 'countered'].includes(query[key]))
          filter.$or = [
            { expiresAt: null },
            { expiresAt: { $gt: new Date() } },
          ];
      }
    } else if (field === 'isActive') filter[field] = query[key] === 'active';
    else if (field === 'shared') filter[field] = query[key] === 'shared';
    else if (field === 'isModeratedHidden')
      filter[field] = query[key] === 'hidden';
    else filter[field] = query[key];
  }
  if (query.q === undefined) return filter;
  if (typeof query.q !== 'string' || query.q.length > 100)
    throw new AppError('Search must be text up to 100 characters');
  const term = query.q.trim();
  if (!term) return filter;
  const matches = literal(term);
  const clauses = config.search.map((field) => ({
    [field]: matches,
    ...(name === 'requirements' && { shared: true }),
  }));
  if (name === 'audit' && mongoose.isObjectIdOrHexString(term))
    clauses.push({ entityId: term });
  if (config.people) {
    const ids = await User.distinct('_id', {
      $or: [{ businessName: matches }, { fullName: matches }],
    });
    for (const field of config.people.split(' '))
      clauses.push({ [field]: { $in: ids } });
  }
  // A separate AND keeps search from overriding visibility or expiry filters.
  return { $and: [filter, { $or: clauses }] };
}

function selectRecords(config, filter) {
  const rows = config.Model.find(filter)
    .select(config.fields)
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  if (config.people) rows.populate(config.people, 'businessName fullName');
  return rows;
}

function present(name, row) {
  if (name === 'requirements') {
    row.status = currentStatus(row);
    if (!row.shared) {
      delete row.title;
      delete row.materialName;
      delete row.requiredQuantity;
      delete row.unit;
    }
  }
  if (
    name === 'requests' &&
    ['pending', 'countered'].includes(row.status) &&
    row.expiresAt &&
    row.expiresAt <= new Date()
  )
    row.status = 'expired';
  return row;
}

module.exports = { recordConfig, listFilter, selectRecords, present };
