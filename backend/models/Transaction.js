const mongoose = require('mongoose');
const { markDemoSchema } = require('../demo/marker');
const {
  MEASUREMENT_UNITS,
  TRANSACTION_MODES,
  TRANSACTION_STATUSES,
} = require('../config/constants');

const pickupScheduleSchema = new mongoose.Schema(
  {
    endAt: Date,
    address: String,
    proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    confirmedAt: Date,
    scheduledDate: {
      type: Date,
      default: null,
    },
    timeWindow: {
      type: String,
      trim: true,
      maxlength: [80, 'Pickup time window cannot exceed 80 characters'],
      default: '',
    },
    dockInstructions: {
      type: String,
      trim: true,
      maxlength: [300, 'Dock instructions cannot exceed 300 characters'],
      default: '',
    },
    vehicleDetails: {
      type: String,
      trim: true,
      maxlength: [160, 'Vehicle details cannot exceed 160 characters'],
      default: '',
    },
    contactPhone: {
      type: String,
      trim: true,
      maxlength: [20, 'Contact phone cannot exceed 20 characters'],
      default: '',
    },
  },
  { _id: false },
);

const transactionSchema = new mongoose.Schema(
  {
    reference: { type: String, unique: true, sparse: true, immutable: true },
    quotationReference: String,
    requirement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BuyerRequirement',
    },
    material: mongoose.Schema.Types.Mixed,
    agreedTerms: { type: mongoose.Schema.Types.Mixed, immutable: true },
    commitments: {
      type: [
        {
          _id: false,
          listing: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'MaterialListing',
          },
          owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          quantity: Number,
          unit: String,
          title: String,
        },
      ],
      immutable: true,
    },
    revision: { type: Number, default: 0 },
    isDemo: { type: Boolean, default: false, immutable: true },
    handedOverAt: Date,
    receivedAt: Date,
    statusHistory: [
      {
        _id: false,
        status: { type: String, enum: TRANSACTION_STATUSES },
        actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        at: Date,
      },
    ],
    // Unique reference prevents duplicate transaction confirmation for one quotation.
    quotation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quotation',
      required: [true, 'Quotation reference is required'],
      unique: true,
    },
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaterialListing',
      required: [true, 'Material listing reference is required'],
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
    reservedQuantity: {
      type: Number,
      required: [true, 'Reserved quantity is required'],
      validate: {
        validator(value) {
          return Number.isFinite(value) && value > 0;
        },
        message: 'Reserved quantity must be greater than zero',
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
    agreedPricePerUnit: {
      type: Number,
      default: 0,
      min: [0, 'Agreed price per unit cannot be negative'],
    },
    totalAmount: {
      type: Number,
      default: 0,
      min: [0, 'Total amount cannot be negative'],
    },
    exchangeSummary: {
      type: String,
      trim: true,
      maxlength: [500, 'Exchange summary cannot exceed 500 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: TRANSACTION_STATUSES,
        message: 'Invalid transaction status',
      },
      default: 'reserved',
    },
    pickupSchedule: {
      type: pickupScheduleSchema,
      default: () => ({}),
    },
    inventoryReservedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Cancellation reason cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  },
);

transactionSchema.pre('validate', function normalizeDonationTotals() {
  if (this.transactionMode === 'donation') {
    this.agreedPricePerUnit = 0;
    this.totalAmount = 0;
  }
});

transactionSchema.index({ buyer: 1, status: 1, createdAt: -1 });
transactionSchema.index({ supplier: 1, status: 1, createdAt: -1 });
transactionSchema.index({ listing: 1, status: 1 });

transactionSchema.index({ buyer: 1, updatedAt: -1 });
transactionSchema.index({ supplier: 1, updatedAt: -1 });
markDemoSchema(transactionSchema);
module.exports = mongoose.model('Transaction', transactionSchema);
