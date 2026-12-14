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

  // Enforce single active session / invalidation only after explicit logout
  if (!admin.sessionId || decoded.sid !== admin.sessionId) {
    throw new AppError('Session expired. Please sign in again.', 401, 'UNAUTHORIZED');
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
