const mongoose = require('mongoose');
const { markDemoSchema } = require('../demo/marker');
const {
  MATERIAL_CATEGORIES,
  MATERIAL_CONDITIONS,
  MEASUREMENT_UNITS,
  TRANSACTION_MODES,
  LISTING_STATUSES,
} = require('../config/constants');

const specificationSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Specification label is required'],
      trim: true,
      maxlength: [80, 'Specification label cannot exceed 80 characters'],
    },
    value: {
      type: String,
      required: [true, 'Specification value is required'],
      trim: true,
      maxlength: [160, 'Specification value cannot exceed 160 characters'],
    },
  },
  { _id: false },
);

const imageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
      maxlength: [500, 'Image URL cannot exceed 500 characters'],
    },
    alt: {
      type: String,
      trim: true,
      maxlength: [160, 'Image alt text cannot exceed 160 characters'],
      default: '',
    },
  },
  { _id: false },
);

const materialListingSchema = new mongoose.Schema(
  {
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Supplier account is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Listing title is required'],
      trim: true,
      minlength: [3, 'Listing title must be at least 3 characters'],
      maxlength: [150, 'Listing title cannot exceed 150 characters'],
    },
    category: {
      type: String,
      required: [true, 'Material category is required'],
      enum: {
        values: MATERIAL_CATEGORIES,
        message: 'Material category is not supported',
      },
    },
    subcategory: {
      type: String,
      trim: true,
      maxlength: [80, 'Subcategory cannot exceed 80 characters'],
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Material description is required'],
      trim: true,
      minlength: [10, 'Material description must be at least 10 characters'],
      maxlength: [2000, 'Material description cannot exceed 2000 characters'],
    },
    materialGrade: {
      type: String,
      trim: true,
      maxlength: [100, 'Material grade cannot exceed 100 characters'],
      default: '',
    },
    condition: {
      type: String,
      required: [true, 'Material condition is required'],
      enum: {
        values: MATERIAL_CONDITIONS,
        message: 'Invalid material condition',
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
    unit: {
      type: String,
      required: [true, 'Measurement unit is required'],
      enum: {
        values: MEASUREMENT_UNITS,
        message: 'Unsupported measurement unit',
      },
    },
    totalQuantity: {
      type: Number,
      required: [true, 'Total quantity is required'],
      validate: {
        validator(value) {
          return (
            Number.isFinite(value) &&
            (value > 0 || (value === 0 && this.transferredQuantity > 0))
          );
        },
        message: 'Total quantity cannot be negative',
      },
    },
    reservedQuantity: { type: Number, min: 0, default: 0 },
    transferredQuantity: { type: Number, min: 0, default: 0 },
    availableQuantity: {
      type: Number,
      required: [true, 'Available quantity is required'],
      min: [0, 'Available quantity cannot be negative'],
      validate: {
        validator(value) {
          if (!Number.isFinite(value) || value < 0) return false;
          if (typeof this?.totalQuantity === 'number') {
            return value <= this.totalQuantity;
          }
          return true;
        },
        message: 'Available quantity cannot exceed total quantity',
      },
    },
    minOrderQuantity: {
      type: Number,
      required: [true, 'Minimum order quantity is required'],
      validate: {
        validator(value) {
          if (!Number.isFinite(value) || value <= 0) return false;
          if (typeof this?.totalQuantity === 'number') {
            return value <= this.totalQuantity || this.transferredQuantity > 0;
          }
          return true;
        },
        message:
          'Minimum order quantity must be positive and valid for the listing',
      },
    },
    pricePerUnit: {
      type: Number,
      default: 0,
      min: [0, 'Price per unit cannot be negative'],
      validate: {
        validator(value) {
          if (this?.transactionMode === 'sale') {
            return Number.isFinite(value) && value > 0;
          }
          return Number.isFinite(value) && value >= 0;
        },
        message: 'Sale listings require a positive price per unit',
      },
    },
    exchangePreferences: {
      type: String,
      trim: true,
      maxlength: [300, 'Exchange preferences cannot exceed 300 characters'],
      default: '',
    },
    specifications: {
      type: [specificationSchema],
      default: [],
    },
    pickupLocation: {
      address: {
        type: String,
        trim: true,
        maxlength: [250, 'Pickup address cannot exceed 250 characters'],
        default: '',
      },
      city: {
        type: String,
        required: [true, 'Pickup city is required'],
        trim: true,
        maxlength: [80, 'Pickup city cannot exceed 80 characters'],
      },
      state: {
        type: String,
        required: [true, 'Pickup state is required'],
        trim: true,
        maxlength: [80, 'Pickup state cannot exceed 80 characters'],
      },
      pinCode: {
        type: String,
        trim: true,
        default: '',
      },
      loadingAccess: {
        type: String,
        trim: true,
        maxlength: [160, 'Loading access notes cannot exceed 160 characters'],
        default: '',
      },
    },
    images: {
      type: [imageSchema],
      validate: {
        validator(items) {
          return !Array.isArray(items) || items.length <= 6;
        },
        message: 'A listing can include at most 6 images',
      },
      default: [],
    },
    // WasteMatch exclusively allows safe, reusable, non-hazardous surplus.
    isNonHazardousConfirmed: {
      type: Boolean,
      required: [true, 'Non-hazardous material confirmation is required'],
      validate: {
        validator(value) {
          return value === true;
        },
        message:
          'Supplier must confirm the material is non-hazardous. Hazardous industrial waste is not permitted.',
      },
    },
    status: {
      type: String,
      enum: {
        values: LISTING_STATUSES,
        message: 'Invalid listing status',
      },
      default: 'active',
    },
    moderationNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Moderation notes cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);

// Donation listings do not require a monetary price.
materialListingSchema.pre('validate', function normalizeDonationPrice() {
  if (this.transactionMode === 'donation') {
    this.pricePerUnit = 0;
  }
});

materialListingSchema.index({ category: 1, status: 1, transactionMode: 1 });
materialListingSchema.index({
  'pickupLocation.state': 1,
  'pickupLocation.city': 1,
});
materialListingSchema.index({ supplier: 1, createdAt: -1 });
materialListingSchema.index({ status: 1, createdAt: -1, _id: -1 });
materialListingSchema.index({
  status: 1,
  transactionMode: 1,
  unit: 1,
  pricePerUnit: 1,
});
materialListingSchema.index({
  title: 'text',
  description: 'text',
  materialGrade: 'text',
  subcategory: 'text',
});

markDemoSchema(materialListingSchema);

module.exports = mongoose.model('MaterialListing', materialListingSchema);
