import AuditLog from '../models/AuditLog.js';

export async function recordAudit({
  req,
  admin,
  action,
  resourceType,
  resourceId = '',
  summary,
}) {
  try {
    await AuditLog.create({
      actorId: admin?._id || req?.admin?._id || undefined,
      actorEmail: admin?.email || req?.admin?.email || '',
      actorRole: admin?.role || req?.admin?.role || '',
      action,
      resourceType,
      resourceId: String(resourceId || ''),
      summary: String(summary || '').slice(0, 500),
      ipAddress: req?.ip || '',
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to persist audit entry:', err.message);
  }
}
