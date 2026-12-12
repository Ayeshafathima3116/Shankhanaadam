import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function signAdminToken(admin) {
  return jwt.sign(
    {
      sub: admin._id.toString(),
      role: admin.role,
      email: admin.email,
      sid: admin.sessionId || '',
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (typeof req.query?.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return '';
}

export const requireAdminAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError('Session expired or invalid. Please sign in again.', 401, 'UNAUTHORIZED');
  }

  const admin = await Admin.findById(decoded.sub);
  if (!admin || !admin.isActive) {
    throw new AppError('Admin account is inactive or no longer exists.', 401, 'UNAUTHORIZED');
  }

  // Enforce single active session / invalidation after logout or timeout
  if (!admin.sessionId || decoded.sid !== admin.sessionId) {
    throw new AppError('Session expired. Please sign in again.', 401, 'SESSION_TIMEOUT');
  }

  // Enforce 15-minute server-side inactivity timeout
  const now = Date.now();
  const lastActivityMs = new Date(admin.lastActivityAt || admin.lastLoginAt || 0).getTime();
  if (!lastActivityMs || now - lastActivityMs > env.adminIdleTimeoutMs) {
    await Admin.updateOne(
      { _id: admin._id, sessionId: admin.sessionId },
      { $set: { sessionId: '', lastActivityAt: null } }
    );
    throw new AppError(
      'Session timed out after 15 minutes of inactivity. Please sign in again.',
      401,
      'SESSION_TIMEOUT'
    );
  }

  // Throttle activity timestamp updates to avoid redundant writes on burst dashboard calls
  if (now - lastActivityMs >= 15000) {
    const activityDate = new Date(now);
    admin.lastActivityAt = activityDate;
    await Admin.updateOne(
      { _id: admin._id, sessionId: admin.sessionId },
      { $set: { lastActivityAt: activityDate } }
    );
  }

  req.admin = admin;
  next();
});

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.admin) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (req.admin.role === 'Super Admin' || allowedRoles.includes(req.admin.role)) {
      return next();
    }
    return next(
      new AppError(
        `Access denied for role "${req.admin.role}".`,
        403,
        'FORBIDDEN'
      )
    );
  };
}
