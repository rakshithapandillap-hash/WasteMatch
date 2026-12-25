const mongoose = require('mongoose');
const {
  AUDIT_ACTOR_ROLES,
  AUDIT_ENTITY_TYPES,
} = require('../config/constants');

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorRole: {
      type: String,
      enum: {
        values: AUDIT_ACTOR_ROLES,
        message: 'Invalid audit actor role',
      },
      default: 'business',
    },
    action: {
      type: String,
      required: [true, 'Audit action is required'],
      trim: true,
      maxlength: [100, 'Audit action cannot exceed 100 characters'],
    },
    entityType: {
      type: String,
      required: [true, 'Audit entity type is required'],
      enum: {
        values: AUDIT_ENTITY_TYPES,
        message: 'Invalid audit entity type',
      },
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    summary: {
      type: String,
      required: [true, 'Audit summary is required'],
      trim: true,
      maxlength: [300, 'Audit summary cannot exceed 300 characters'],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    // Audit logs are append-only records of business and administrative actions.
    timestamps: { createdAt: true, updatedAt: false },
  },
);

auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
