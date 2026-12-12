import mongoose from 'mongoose';

const emailLogSchema = new mongoose.Schema(
  {
    batchId: { type: String, required: true, index: true },
    subject: { type: String, required: true, trim: true },
    htmlBody: { type: String, required: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    recipientName: { type: String, default: '' },
    participant: { type: mongoose.Schema.Types.ObjectId, ref: 'Participant', index: true },
    participantId: { type: String, default: '', index: true },
    template: { type: mongoose.Schema.Types.ObjectId, ref: 'EmailTemplate' },
    category: {
      type: String,
      enum: ['Registration', 'Reminder', 'Certificate', 'General', 'Test'],
      default: 'General',
    },
    status: {
      type: String,
      enum: ['Queued', 'Scheduled', 'Sent', 'Failed', 'Bounced'],
      default: 'Queued',
      index: true,
    },
    scheduledFor: { type: Date, index: true },
    sentAt: { type: Date },
    messageId: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
    bounceReason: { type: String, default: '' },
    retryCount: { type: Number, default: 0 },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    sentByName: { type: String, default: 'System' },
  },
  { timestamps: true }
);

emailLogSchema.index({ createdAt: -1, status: 1 });

export default mongoose.model('EmailLog', emailLogSchema);
