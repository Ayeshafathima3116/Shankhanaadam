import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const ADMIN_ROLES = [
  'Super Admin',
  'Registration Admin',
  'Attendance Coordinator',
  'Gallery Manager',
];

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ADMIN_ROLES,
      required: true,
      default: 'Registration Admin',
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    lastActivityAt: { type: Date },
    sessionId: { type: String, default: '' },
  },
  { timestamps: true }
);

adminSchema.methods.comparePassword = function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

adminSchema.statics.hashPassword = function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, 12);
};

export default mongoose.model('Admin', adminSchema);
