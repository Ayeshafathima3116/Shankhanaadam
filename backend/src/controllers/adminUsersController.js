import Admin from '../models/Admin.js';
import AuditLog from '../models/AuditLog.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  adminCreateSchema,
  adminUpdateSchema,
  changeOwnPasswordSchema,
} from '../utils/validationSchemas.js';
import { recordAudit } from '../utils/audit.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const changeOwnPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = changeOwnPasswordSchema.parse(req.body);

  const admin = await Admin.findById(req.admin._id).select('+passwordHash');
  if (!admin) {
    throw new AppError('Admin account not found.', 404, 'ADMIN_NOT_FOUND');
  }

  const valid = await admin.comparePassword(currentPassword);
  if (!valid) {
    throw new AppError('Current password is incorrect.', 400, 'INVALID_CURRENT_PASSWORD');
  }

  admin.passwordHash = await Admin.hashPassword(newPassword);
  await admin.save();

  await recordAudit({
    req,
    action: 'ADMIN_PASSWORD_CHANGED',
    resourceType: 'Admin',
    resourceId: admin.email,
    summary: `Admin ${admin.email} rotated their password.`,
  });

  res.json({
    success: true,
    message: 'Password updated successfully.',
  });
});

export const listAdminUsers = asyncHandler(async (_req, res) => {
  const users = await Admin.find()
    .select('-passwordHash')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: users });
});

export const createAdminUser = asyncHandler(async (req, res) => {
  const parsed = adminCreateSchema.parse(req.body);
  const email = parsed.email.toLowerCase();

  const existing = await Admin.findOne({ email }).lean();
  if (existing) {
    throw new AppError(
      'An administrator account with this email already exists.',
      409,
      'DUPLICATE_ADMIN_EMAIL'
    );
  }

  const passwordHash = await Admin.hashPassword(parsed.password);
  const created = await Admin.create({
    name: parsed.name,
    email,
    passwordHash,
    role: parsed.role,
    isActive: true,
  });

  await recordAudit({
    req,
    action: 'ADMIN_USER_CREATED',
    resourceType: 'Admin',
    resourceId: created.email,
    summary: `Created admin user ${created.email} with role ${created.role}.`,
  });

  res.status(201).json({
    success: true,
    data: {
      _id: created._id,
      name: created.name,
      email: created.email,
      role: created.role,
      isActive: created.isActive,
      createdAt: created.createdAt,
    },
  });
});

export const updateAdminUser = asyncHandler(async (req, res) => {
  const parsed = adminUpdateSchema.parse(req.body);
  const target = await Admin.findById(req.params.id).select('+passwordHash');
  if (!target) {
    throw new AppError('Administrator account not found.', 404, 'ADMIN_NOT_FOUND');
  }

  const isSelf = target._id.toString() === req.admin._id.toString();
  if (isSelf && (parsed.isActive === false || (parsed.role && parsed.role !== 'Super Admin'))) {
    throw new AppError(
      'You cannot deactivate or demote your own Super Admin account.',
      400,
      'SELF_LOCKOUT_PREVENTED'
    );
  }

  const demotingSuperAdmin =
    target.role === 'Super Admin' &&
    ((parsed.role && parsed.role !== 'Super Admin') || parsed.isActive === false);

  if (demotingSuperAdmin) {
    const activeSupers = await Admin.countDocuments({
      role: 'Super Admin',
      isActive: true,
      _id: { $ne: target._id },
    });
    if (activeSupers === 0) {
      throw new AppError(
        'At least one active Super Admin account must remain in the system.',
        400,
        'LAST_SUPER_ADMIN'
      );
    }
  }

  const changedFields = [];
  if (parsed.name !== undefined) {
    target.name = parsed.name;
    changedFields.push('name');
  }
  if (parsed.role !== undefined) {
    target.role = parsed.role;
    changedFields.push(`role=${parsed.role}`);
  }
  if (parsed.isActive !== undefined) {
    target.isActive = parsed.isActive;
    changedFields.push(`isActive=${parsed.isActive}`);
  }
  if (parsed.password) {
    target.passwordHash = await Admin.hashPassword(parsed.password);
    changedFields.push('password_reset');
  }

  await target.save();

  await recordAudit({
    req,
    action: 'ADMIN_USER_UPDATED',
    resourceType: 'Admin',
    resourceId: target.email,
    summary: `Updated admin ${target.email}: ${changedFields.join(', ') || 'no changes'}.`,
  });

  res.json({
    success: true,
    data: {
      _id: target._id,
      name: target.name,
      email: target.email,
      role: target.role,
      isActive: target.isActive,
      lastLoginAt: target.lastLoginAt,
      createdAt: target.createdAt,
    },
  });
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.action && req.query.action.trim()) {
    filter.action = req.query.action.trim();
  }
  if (req.query.resourceType && req.query.resourceType.trim()) {
    filter.resourceType = req.query.resourceType.trim();
  }
  if (req.query.search && req.query.search.trim()) {
    const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [
      { actorEmail: rx },
      { action: rx },
      { resourceId: rx },
      { summary: rx },
    ];
  }
  if (req.query.fromDate || req.query.toDate) {
    filter.createdAt = {};
    if (req.query.fromDate) filter.createdAt.$gte = new Date(req.query.fromDate);
    if (req.query.toDate) {
      const end = new Date(req.query.toDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const skip = (page - 1) * limit;

  const [items, total, distinctActions, distinctResources] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
    AuditLog.distinct('action'),
    AuditLog.distinct('resourceType'),
  ]);

  res.json({
    success: true,
    data: {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      filterOptions: {
        actions: distinctActions.filter(Boolean).sort(),
        resourceTypes: distinctResources.filter(Boolean).sort(),
      },
    },
  });
});
