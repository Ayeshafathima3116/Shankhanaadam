import mongoose from 'mongoose';

const siteVisitorSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 120,
    },
    firstSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

export default mongoose.model('SiteVisitor', siteVisitorSchema);
