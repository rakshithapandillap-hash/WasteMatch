const mongoose = require('mongoose');
const { markDemoSchema } = require('../demo/marker');
const {
  MEASUREMENT_UNITS,
  TRANSACTION_MODES,
  QUOTATION_STATUSES,
  QUOTATION_ACTIONS,
} = require('../config/constants');

const negotiationEntrySchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Negotiation actor is required'],
    },
    actorRole: {
      type: String,
      required: [true, 'Actor role is required'],
      enum: {
        values: ['buyer', 'supplier'],
        message: 'Actor role in negotiation must be buyer or supplier',
      },
    },
    action: {
      type: String,
      required: [true, 'Negotiation action is required'],
      enum: {
        values: QUOTATION_ACTIONS,
        message: 'Invalid negotiation action',
      },
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required for negotiation entry'],
      validate: {
        validator(value) {
          return Number.isFinite(value) && value > 0;
        },
        message: 'Negotiation quantity must be greater than zero',
      },
    },
    unit: { type: String, enum: MEASUREMENT_UNITS },
    paymentPreference: { type: String, enum: ['cod', 'online'] },
    pricePaise: Number,
    totalPaise: Number,
    expiresAt: Date,
    collectionTerms: String,
    offeredListing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaterialListing',
    },
    offeredTitle: String,
    offeredQuantity: Number,
    offeredUnit: { type: String, enum: MEASUREMENT_UNITS },
    pricePerUnit: {
      type: Number,
      default: 0,
      min: [0, 'Negotiation price cannot be negative'],
    },
    exchangeOfferDetails: {
      type: String,
      trim: true,
      maxlength: [500, 'Exchange offer details cannot exceed 500 characters'],
      default: '',
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Negotiation note cannot exceed 500 characters'],
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const quotationSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, sparse: true, immutable: true },
    activeKey: { type: String, unique: true, sparse: true, select: false },
    requirement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BuyerRequirement',
    },
    requirementTitle: String,
    isDemo: { type: Boolean, default: false, immutable: true },
    material: {
      title: String,
      image: mongoose.Schema.Types.Mixed,
      city: String,
    },
    revision: { type: Number, default: 0 },
    currentOffer: { type: mongoose.Schema.Types.Mixed },
    acceptedTerms: { type: mongoose.Schema.Types.Mixed },
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaterialListing',
      required: [true, 'Material listing is required'],
      index: true,
    },
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Buyer account is required'],
      index: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Supplier account is required'],
      index: true,
      validate: {
        validator(value) {
          if (!value || !this?.buyer) return true;
          return !value.equals(this.buyer);
        },
        message: 'Buyer and supplier cannot be the same business account',
      },
    },
    transactionMode: {
      type: String,
      required: [true, 'Transaction mode is required'],
      enum: {
        values: TRANSACTION_MODES,
        message: 'Transaction mode must be sale, exchange, or donation',
      },
    },
    requestedQuantity: {
      type: Number,
      required: [true, 'Requested quantity is required'],
      validate: {
        validator(value) {
          return Number.isFinite(value) && value > 0;
        },
        message: 'Requested quantity must be greater than zero',
      },
    },
    unit: {
      type: String,
      required: [true, 'Measurement unit is required'],
      enum: {
        values: MEASUREMENT_UNITS,
        message: 'Unsupported measurement unit',
      },
    },
    proposedPricePerUnit: {
      type: Number,
      default: 0,
      min: [0, 'Proposed price cannot be negative'],
      validate: {
        validator(value) {
          if (this?.transactionMode === 'sale') {
            return Number.isFinite(value) && value > 0;
          }
          return Number.isFinite(value) && value >= 0;
        },
        message: 'Sale quotations require a positive proposed price per unit',
      },
    },
    exchangeOfferDetails: {
      type: String,
      trim: true,
      maxlength: [500, 'Exchange offer details cannot exceed 500 characters'],
      default: '',
    },
    preferredPickupDate: {
      type: Date,
      default: null,
    },
    message: {
      type: String,
      trim: true,
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: QUOTATION_STATUSES,
        message: 'Invalid quotation status',
      },
      default: 'pending',
    },
    negotiationHistory: {
      type: [negotiationEntrySchema],
      default: [],
    },
    // Quotation requests must never reserve inventory; stock is only reserved
    // atomically when a confirmed Transaction is created.
    reservesInventory: {
      type: Boolean,
      default: false,
      immutable: true,
      validate: {
        validator(value) {
          return value === false;
        },
        message: 'Quotation requests must not reserve inventory',
      },
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

quotationSchema.pre('validate', function normalizeDonationQuote() {
  if (this.transactionMode === 'donation') {
    this.proposedPricePerUnit = 0;
  }
});

quotationSchema.index({ listing: 1, status: 1 });
quotationSchema.index({ buyer: 1, status: 1, createdAt: -1 });
quotationSchema.index({ supplier: 1, status: 1, createdAt: -1 });

quotationSchema.index({ buyer: 1, updatedAt: -1 });
quotationSchema.index({ supplier: 1, updatedAt: -1 });
markDemoSchema(quotationSchema);
module.exports = mongoose.model('Quotation', quotationSchema);
