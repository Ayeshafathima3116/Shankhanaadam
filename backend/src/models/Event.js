import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    eventName: { type: String, required: true, trim: true },
    eventCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      unique: true,
      index: true,
    },
    year: { type: Number, required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    venue: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['upcoming', 'open', 'ongoing', 'completed', 'archived'],
      default: 'open',
    },
    registrationOpenDate: { type: Date },
    registrationCloseDate: { type: Date },
    isCurrent: { type: Boolean, default: false, index: true },
    registrationEnabled: { type: Boolean, default: true },
    requireAdminApproval: { type: Boolean, default: false },
    maxParticipants: { type: Number, default: 0, min: 0 },
    formFields: {
      type: [
        {
          key: { type: String, required: true },
          label: { type: String, required: true },
          enabled: { type: Boolean, default: true },
          required: { type: Boolean, default: true },
        },
      ],
      default: [
        { key: 'surname', label: 'Surname / Family Name', enabled: true, required: true },
        { key: 'fullName', label: 'Full Name', enabled: true, required: true },
        { key: 'dob', label: 'Date of Birth', enabled: true, required: true },
        { key: 'gender', label: 'Gender', enabled: true, required: true },
        { key: 'aadhaar', label: 'Aadhaar Number', enabled: true, required: true },
        { key: 'mobile', label: 'Mobile Number', enabled: true, required: true },
        { key: 'email', label: 'Email Address', enabled: true, required: true },
        { key: 'state', label: 'State / UT', enabled: true, required: true },
        { key: 'district', label: 'District', enabled: true, required: true },
        { key: 'city', label: 'City / Town / Village', enabled: true, required: true },
        { key: 'address', label: 'Postal Address', enabled: true, required: true },
        { key: 'experienceLevel', label: 'Participation Category', enabled: true, required: true },
        { key: 'yearsOfExperience', label: 'Years of Experience', enabled: true, required: true },
        { key: 'emergencyContactName', label: 'Emergency Contact Name', enabled: true, required: true },
        { key: 'emergencyContactPhone', label: 'Emergency Contact Phone', enabled: true, required: true },
        { key: 'accommodationNeed', label: 'Accommodation Preference', enabled: true, required: false },
      ],
    },
    certificateTemplateConfig: {
      heading: { type: String, default: 'CERTIFICATE OF SACRED PARTICIPATION' },
      subheading: { type: String, default: 'Shankhanaadham – National Conch Blowing Festival 2027' },
      signatoryName: { type: String, default: 'Festival Organizing Committee' },
      signatoryTitle: { type: String, default: 'Srisailam, Andhra Pradesh' },
      sealText: { type: String, default: 'OFFICIAL SEAL • SN27' },
      footerNote: { type: String, default: 'Verified digital credential issued by Shankhanaadham.' },
    },
    eventDatesList: {
      type: [String],
      default: ['2027-01-05', '2027-01-06'],
    },
    certificateReleaseAt: {
      type: Date,
      default: () => new Date('2027-01-06T12:00:00+05:30'),
    },
    customCertificatePdf: {
      storageType: { type: String, enum: ['local', 'cloudinary', ''], default: '' },
      filename: { type: String, default: '' },
      originalName: { type: String, default: '' },
      path: { type: String, default: '' },
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
      size: { type: Number, default: 0 },
      uploadedByName: { type: String, default: '' },
      uploadedAt: { type: Date },
    },
  },
  { timestamps: true }
);

export default mongoose.model('Event', eventSchema);
