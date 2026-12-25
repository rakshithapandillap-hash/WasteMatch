const mongoose = require('mongoose');
const { markDemoSchema } = require('../demo/marker');

const savedMaterialSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User account is required'],
      index: true,
    },
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaterialListing',
      required: [true, 'Material listing is required'],
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  },
);

// Prevent saving the same listing multiple times for one account.
savedMaterialSchema.index({ user: 1, listing: 1 }, { unique: true });

markDemoSchema(savedMaterialSchema);

module.exports = mongoose.model('SavedMaterial', savedMaterialSchema);
