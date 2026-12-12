import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    certificateNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true,
    },
    verificationCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true,
    },
    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Participant',
      required: true,
      index: true,
    },
    participantId: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    eventCode: {
      type: String,
      required: true,
      uppercase: true,
    },
    attendedDates: {
      type: [String],
      required: true,
      default: [],
    },
    status: {
      type: String,
      enum: ['Issued', 'Revoked'],
      default: 'Issued',
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ['Pending Approval', 'Approved'],
      default: 'Approved',
      index: true,
    },
    revision: { type: Number, default: 1 },
    reissuedFrom: { type: String, default: '' },
    emailDeliveryStatus: {
      type: String,
      enum: ['Not Sent', 'Sent', 'Failed', 'Bounced'],
      default: 'Not Sent',
    },
    lastEmailedAt: { type: Date },
    downloadCount: { type: Number, default: 0 },
    lastDownloadedAt: { type: Date },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    issuedByName: { type: String, required: true },
    issuedAt: { type: Date, default: Date.now },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    revokedByName: { type: String, default: '' },
    revokedAt: { type: Date },
    revokeReason: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

// One canonical certificate per participant per event edition
certificateSchema.index({ participant: 1, event: 1 }, { unique: true });

export default mongoose.model('Certificate', certificateSchema);
