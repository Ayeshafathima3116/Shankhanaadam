import mongoose from 'mongoose';

const siteSettingSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false }
);

export default mongoose.model('SiteSetting', siteSettingSchema);
