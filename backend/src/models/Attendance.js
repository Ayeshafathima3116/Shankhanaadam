import mongoose from 'mongoose';

const attendanceHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['Present', 'Revoked'], required: true },
    method: { type: String, enum: ['qr', 'manual', 'excel'], default: 'manual' },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    changedByName: { type: String, required: true },
    notes: { type: String, trim: true, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Participant',
      required: true,
      index: true,
    },
    participantId: {
      type: String,
      required: true,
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
      uppercase: true,
      default: 'SN27',
    },
    attendanceDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    status: {
      type: String,
      enum: ['Present', 'Revoked'],
      default: 'Present',
    },
    method: {
      type: String,
      enum: ['qr', 'manual', 'excel'],
      default: 'manual',
      index: true,
    },
    importBatchId: { type: String, default: '' },
    importFilename: { type: String, default: '' },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    markedByName: { type: String, required: true },
    markedAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: '' },
    history: { type: [attendanceHistorySchema], default: [] },
  },
  { timestamps: true }
);

// Prevent duplicate attendance rows for the same participant on the same event date
attendanceSchema.index(
  { participant: 1, event: 1, attendanceDate: 1 },
  { unique: true }
);

export default mongoose.model('Attendance', attendanceSchema);
