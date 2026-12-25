const mongoose = require('mongoose');
const { markDemoSchema } = require('../demo/marker');
const {
  USER_ROLES,
  BUSINESS_TYPES,
  BUSINESS_PREFERENCES,
  BUSINESS_REVIEW_STATUSES,
  MATERIAL_CATEGORIES,
} = require('../config/constants');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s-]{10,15}$/;
const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PIN_CODE_PATTERN = /^[1-9][0-9]{5}$/;

function sanitizeSerializedUser(_doc, ret) {
  delete ret.passwordHash;
  delete ret.sessionVersion;
  delete ret.__v;
  return ret;
}

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_PATTERN, 'Please provide a valid email address'],
    },
    sessionVersion: { type: Number, default: 0, select: false },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    showBusinessPhone: { type: Boolean, default: false },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [PHONE_PATTERN, 'Please provide a valid phone number'],
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Account role must be either business or admin',
      },
      default: 'business',
    },
    businessName: {
      type: String,
      trim: true,
      maxlength: [150, 'Business name cannot exceed 150 characters'],
      required: [
        function isBusinessRole() {
          return this.role === 'business';
        },
        'Business name is required for business accounts',
      ],
      default: '',
    },
    businessType: {
      type: String,
      enum: {
        values: BUSINESS_TYPES,
        message: 'Invalid business type',
      },
      default: 'manufacturer',
    },
    industryCategory: {
      type: String,
      trim: true,
      maxlength: [100, 'Industry category cannot exceed 100 characters'],
      default: '',
    },
    gstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      validate: {
        validator(value) {
          if (!value) return true;
          return GSTIN_PATTERN.test(value);
        },
        message: 'GSTIN must be a valid 15-character format',
      },
    },
    businessAddress: {
      type: String,
      trim: true,
      maxlength: [250, 'Business address cannot exceed 250 characters'],
      default: '',
    },
    state: {
      type: String,
      trim: true,
      maxlength: [80, 'State cannot exceed 80 characters'],
      default: '',
    },
    city: {
      type: String,
      trim: true,
      maxlength: [80, 'City cannot exceed 80 characters'],
      default: '',
    },
    pinCode: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator(value) {
          if (!value) return true;
          return PIN_CODE_PATTERN.test(value);
        },
        message: 'PIN code must be a valid 6-digit number',
      },
    },
    // A single business account can supply materials, source materials, or both.
    businessPreference: {
      type: String,
      enum: {
        values: BUSINESS_PREFERENCES,
        message: 'Business preference must be supplying, sourcing, or both',
      },
      default: 'both',
    },
    preferredCategories: {
      type: [String],
      enum: {
        values: MATERIAL_CATEGORIES,
        message: 'Preferred categories must use supported material categories',
      },
      default: [],
    },
    businessDescription: {
      type: String,
      trim: true,
      maxlength: [1000, 'Business description cannot exceed 1000 characters'],
      default: '',
    },
    // Administrative profile review status only. Does not imply government
    // certification, GST verification, or independent material safety testing.
    reviewStatus: {
      type: String,
      enum: {
        values: BUSINESS_REVIEW_STATUSES,
        message: 'Invalid business review status',
      },
      default: 'pending',
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Review notes cannot exceed 500 characters'],
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    suspendedAt: { type: Date, default: null },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    toJSON: { transform: sanitizeSerializedUser },
    toObject: { transform: sanitizeSerializedUser },
  },
);

userSchema.index({ role: 1, reviewStatus: 1 });
userSchema.index({ state: 1, city: 1 });
userSchema.index({ businessPreference: 1, isActive: 1 });

markDemoSchema(userSchema);

module.exports = mongoose.model('User', userSchema);
