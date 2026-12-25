const mongoose = require('mongoose');
const { markDemoSchema } = require('../demo/marker');
const {
  MATERIAL_CATEGORIES,
  MATERIAL_CONDITIONS,
  MEASUREMENT_UNITS,
  TRANSACTION_MODES,
  REQUIREMENT_STATUSES,
} = require('../config/constants');

const buyerRequirementSchema = new mongoose.Schema(
  {
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Buyer account is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Requirement title is required'],
      trim: true,
      minlength: [3, 'Requirement title must be at least 3 characters'],
      maxlength: [150, 'Requirement title cannot exceed 150 characters'],
    },
    category: {
      type: String,
      required: [true, 'Material category is required'],
      enum: {
        values: MATERIAL_CATEGORIES,
        message: 'Material category is not supported',
      },
    },
    materialName: { type: String, default: '', trim: true, maxlength: 100 },
    preferredCondition: {
      type: String,
      enum: ['', ...MATERIAL_CONDITIONS],
      default: '',
    },
    allowAlternativeLocations: { type: Boolean, default: false },
    shared: { type: Boolean, default: false },
    subcategory: {
      type: String,
      trim: true,
      maxlength: [80, 'Subcategory cannot exceed 80 characters'],
      default: '',
    },
    preferredGrade: {
      type: String,
      trim: true,
      maxlength: [100, 'Preferred grade cannot exceed 100 characters'],
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Requirement description is required'],
      trim: true,
      minlength: [10, 'Requirement description must be at least 10 characters'],
      maxlength: [
        1500,
        'Requirement description cannot exceed 1500 characters',
      ],
    },
    requiredQuantity: {
      type: Number,
      required: [true, 'Required quantity is required'],
      validate: {
        validator(value) {
          return Number.isFinite(value) && value > 0;
        },
        message: 'Required quantity must be greater than zero',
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
    acceptedModes: {
      type: [String],
      enum: {
        values: TRANSACTION_MODES,
        message: 'Accepted modes must use sale, exchange, or donation',
      },
      validate: {
        validator(modes) {
          return Array.isArray(modes) && modes.length > 0;
        },
        message: 'Select at least one accepted transaction mode',
      },
      default: ['sale'],
    },
    maxBudgetPerUnit: {
      type: Number,
      min: [0, 'Maximum budget cannot be negative'],
      default: null,
    },
    preferredLocation: {
      state: {
        type: String,
        required: [true, 'Preferred state is required'],
        trim: true,
        maxlength: [80, 'State cannot exceed 80 characters'],
      },
      city: {
        type: String,
        trim: true,
        maxlength: [80, 'City cannot exceed 80 characters'],
        default: '',
      },
    },
    neededByDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: REQUIREMENT_STATUSES,
        message: 'Invalid requirement status',
      },
      default: 'open',
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  },
);

buyerRequirementSchema.index({
  category: 1,
  status: 1,
  'preferredLocation.state': 1,
});
buyerRequirementSchema.index({ buyer: 1, createdAt: -1 });

markDemoSchema(buyerRequirementSchema);

buyerRequirementSchema.index({ shared: 1, status: 1, createdAt: -1 });
module.exports = mongoose.model('BuyerRequirement', buyerRequirementSchema);
