import mongoose from 'mongoose';

const translationEntrySchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 220, default: '' },
    message: { type: String, trim: true, maxlength: 2400, default: '' },
  },
  { _id: false }
);

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    translations: {
      en: { type: translationEntrySchema, default: () => ({}) },
      te: { type: translationEntrySchema, default: () => ({}) },
      hi: { type: translationEntrySchema, default: () => ({}) },
      kn: { type: translationEntrySchema, default: () => ({}) },
      ta: { type: translationEntrySchema, default: () => ({}) },
      mr: { type: translationEntrySchema, default: () => ({}) },
    },
    category: {
      type: String,
      enum: ['General', 'Schedule', 'Registration', 'Venue', 'Advisory'],
      default: 'General',
    },
    priority: {
      type: String,
      enum: ['normal', 'important'],
      default: 'normal',
    },
    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

export default mongoose.model('Announcement', announcementSchema);
