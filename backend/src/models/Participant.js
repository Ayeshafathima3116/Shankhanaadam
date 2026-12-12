import mongoose from 'mongoose';

const photoSchema = new mongoose.Schema(
  {
    storageType: {
      type: String,
      enum: ['local', 'cloudinary'],
      required: true,
    },
    filename: { type: String },
    path: { type: String },
    url: { type: String },
    publicId: { type: String },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { _id: false }
);

const participantSchema = new mongoose.Schema(
  {
    participantId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    eventCode: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    surname: { type: String, required: true, trim: true, maxlength: 80 },
    fullName: { type: String, required: true, trim: true, maxlength: 140 },
    fullNameNormalized: { type: String, required: true, lowercase: true, trim: true },
    dateOfBirth: { type: Date, required: true },
    age: { type: Number, required: true, min: 10, max: 120, index: true },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
      required: true,
      index: true,
    },
    bloodGroup: {
      type: String,
      enum: ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      default: '',
      trim: true,
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{10}$/,
      index: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
    },
    aadhaarMasked: { type: String, required: true },
    aadhaarHash: { type: String, required: true, select: false },
    qrTokenHash: { type: String, unique: true, sparse: true, select: false },
    qrTokenEncrypted: { type: String, select: false },
    qrStatus: {
      type: String,
      enum: ['Active', 'Revoked'],
      default: 'Active',
      index: true,
    },
    qrIssuedAt: { type: Date },
    qrRevokedAt: { type: Date },
    photo: { type: photoSchema, required: true },
    state: { type: String, required: true, trim: true, index: true },
    district: { type: String, required: true, trim: true, index: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true, maxlength: 400 },
    experienceLevel: { type: String, required: true, trim: true },
    yearsOfExperience: { type: Number, required: true, min: 0, max: 100, index: true },
    emergencyContactName: { type: String, required: true, trim: true, maxlength: 120 },
    emergencyContactPhone: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{10}$/,
    },
    accommodationNeed: {
      type: String,
      enum: ['Not Required', 'Requested (Subject to Availability)'],
      default: 'Not Required',
    },
    registrationCategory: {
      type: String,
      enum: ['Individual', 'Group / Mandali'],
      default: 'Individual',
    },
    groupName: { type: String, trim: true, maxlength: 140, default: '' },
    guardianName: { type: String, trim: true, maxlength: 140, default: '' },
    travelMode: {
      type: String,
      enum: ['', 'Private Car', 'Organized Bus', 'Public Transport'],
      default: '',
    },
    arrivalDate: { type: String, trim: true, maxlength: 20, default: '' },
    physicallyFit: {
      type: String,
      enum: ['Yes', 'No'],
      required: true,
      index: true,
    },
    ownRiskDeclaration: {
      type: String,
      enum: ['Yes', 'No'],
      required: true,
      index: true,
    },
    consentAccepted: { type: Boolean, required: true },
    consentTimestamp: { type: Date, default: Date.now },
    registrationStatus: {
      type: String,
      enum: ['Confirmed', 'Pending Review', 'Rejected', 'Cancelled', 'Merged'],
      default: 'Confirmed',
      index: true,
    },
    certificateEligible: { type: Boolean, default: null },
    mergedIntoParticipantId: { type: String, default: '' },
    adminNotes: {
      type: [
        {
          note: { type: String, required: true, trim: true, maxlength: 1000 },
          addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
          addedByName: { type: String, default: 'Admin' },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    registrationDate: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

// Prevent duplicate registration of the same Aadhaar within the same event
participantSchema.index({ eventId: 1, aadhaarHash: 1 }, { unique: true });

// Support duplicate detection for same person sharing a mobile number
participantSchema.index({
  eventId: 1,
  mobileNumber: 1,
  fullNameNormalized: 1,
  dateOfBirth: 1,
});

// Compound index for common admin dashboard queries
participantSchema.index({ eventId: 1, state: 1, district: 1, gender: 1 });

export default mongoose.model('Participant', participantSchema);
