const mongoose = require('mongoose');
const { markDemoSchema } = require('../demo/marker');

const reviewSchema = new mongoose.Schema(
  {
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      required: [true, 'Transaction reference is required'],
      index: true,
    },
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reviewer account is required'],
      index: true,
    },
    reviewee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reviewee account is required'],
      index: true,
      validate: {
        validator(value) {
          if (!value || !this?.reviewer) return true;
          return !value.equals(this.reviewer);
        },
        message: 'A business cannot review itself',
      },
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be a whole number from 1 to 5',
      },
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, 'Review comment cannot exceed 1000 characters'],
      default: '',
    },
    isDemo: { type: Boolean, default: false, immutable: true },
    isModeratedHidden: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// Each transaction participant may submit at most one review per transaction.
reviewSchema.index({ transaction: 1, reviewer: 1 }, { unique: true });

reviewSchema.index({ reviewee: 1, isModeratedHidden: 1, createdAt: -1 });
markDemoSchema(reviewSchema);
module.exports = mongoose.model('Review', reviewSchema);
