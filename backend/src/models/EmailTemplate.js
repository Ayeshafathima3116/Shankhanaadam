import mongoose from 'mongoose';

const emailTemplateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['Registration', 'Reminder', 'Certificate', 'General'],
      default: 'General',
    },
    subject: { type: String, required: true, trim: true, maxlength: 240 },
    htmlBody: { type: String, required: true },
    textBody: { type: String, default: '' },
    isSystem: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    createdByName: { type: String, default: 'System' },
  },
  { timestamps: true }
);

export default mongoose.model('EmailTemplate', emailTemplateSchema);
