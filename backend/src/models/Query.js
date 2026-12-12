import mongoose from 'mongoose';

const replySchema = new mongoose.Schema(
  {
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    repliedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true },
    repliedByName: { type: String, required: true },
    repliedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const querySchema = new mongoose.Schema(
  {
    referenceNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
    },
    participantId: { type: String, trim: true, uppercase: true, default: '' },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    mobileNumber: { type: String, trim: true, default: '' },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Answered', 'Closed'],
      default: 'Open',
      index: true,
    },
    replies: { type: [replySchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('Query', querySchema);
