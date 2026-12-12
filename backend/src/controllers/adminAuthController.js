import crypto from 'node:crypto';
import Admin from '../models/Admin.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { adminLoginSchema } from '../utils/validationSchemas.js';
import { signAdminToken } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';

export const loginAdmin = asyncHandler(async (req, res) => {
  const { email, password } = adminLoginSchema.parse(req.body);

  const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!admin || !admin.isActive) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await admin.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const now = new Date();
  admin.lastLoginAt = now;
  admin.lastActivityAt = now;
  admin.sessionId = crypto.randomUUID();
  await admin.save();

  const token = signAdminToken(admin);

  await recordAudit({
    req,
    admin,
    action: 'ADMIN_LOGIN',
    resourceType: 'Admin',
    resourceId: admin._id,
    summary: `Admin ${admin.email} (${admin.role}) signed in.`,
  });

  res.json({
    success: true,
    data: {
      token,
      idleTimeoutMs: env.adminIdleTimeoutMs,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLoginAt: admin.lastLoginAt,
      },
    },
  });
});

export const logoutAdmin = asyncHandler(async (req, res) => {
  await Admin.updateOne(
    { _id: req.admin._id },
    { $set: { sessionId: '', lastActivityAt: null } }
  );

  await recordAudit({
    req,
    action: 'ADMIN_LOGOUT',
    resourceType: 'Admin',
    resourceId: req.admin._id,
    summary: `Admin ${req.admin.email} signed out.`,
  });

  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

export const pingAdminSession = asyncHandler(async (req, res) => {
  const now = new Date();
  await Admin.updateOne(
    { _id: req.admin._id, sessionId: req.admin.sessionId },
    { $set: { lastActivityAt: now } }
  );

  res.json({
    success: true,
    data: {
      idleTimeoutMs: env.adminIdleTimeoutMs,
      lastActivityAt: now,
    },
  });
});

export const getCurrentAdmin = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: {
      id: req.admin._id,
      name: req.admin.name,
      email: req.admin.email,
      role: req.admin.role,
      lastLoginAt: req.admin.lastLoginAt,
    },
  });
});
