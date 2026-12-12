import EmailLog from '../models/EmailLog.js';
import EmailTemplate from '../models/EmailTemplate.js';
import Participant from '../models/Participant.js';
import Attendance from '../models/Attendance.js';
import Certificate from '../models/Certificate.js';
import Event from '../models/Event.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { recordAudit } from '../utils/audit.js';
import { buildParticipantFilterQuery } from './adminParticipantController.js';
import {
  dispatchEmailLog,
  ensureDefaultEmailTemplates,
  isSmtpConfigured,
  sendBulkOrScheduledEmails,
} from '../services/emailService.js';

async function resolveEmailAudience(filters = {}) {
  if (Array.isArray(filters.participantIds) && filters.participantIds.length > 0) {
    return Participant.find({
      $or: [
        { _id: { $in: filters.participantIds.filter((id) => /^[0-9a-fA-F]{24}$/.test(String(id))) } },
        { participantId: { $in: filters.participantIds.map((s) => String(s).trim().toUpperCase()) } },
      ],
    }).lean();
  }

  const baseFilter = buildParticipantFilterQuery(filters);
  if (filters.experienceLevel) {
    baseFilter.experienceLevel = String(filters.experienceLevel).trim();
  }

  let participants = await Participant.find(baseFilter)
    .sort({ registrationDate: -1 })
    .lean();

  if (filters.attendanceFilter || filters.certificateFilter) {
    const [attRows, certs] = await Promise.all([
      Attendance.find({ status: 'Present' }).lean(),
      Certificate.find().lean(),
    ]);

    const attMap = new Map();
    for (const a of attRows) {
      const pid = String(a.participant);
      if (!attMap.has(pid)) attMap.set(pid, []);
      attMap.get(pid).push(a.attendanceDate);
    }

    const certMap = new Map();
    for (const c of certs) {
      certMap.set(String(c.participant), c);
    }

    participants = participants.filter((p) => {
      const pid = String(p._id);
      const dates = attMap.get(pid) || [];
      const cert = certMap.get(pid);

      if (filters.attendanceFilter === 'checked-in' && dates.length === 0) return false;
      if (filters.attendanceFilter === 'not-checked-in' && dates.length > 0) return false;
      if (filters.attendanceFilter === 'day1' && !dates.some((d) => d.endsWith('05'))) return false;
      if (filters.attendanceFilter === 'day2' && !dates.some((d) => d.endsWith('06'))) return false;

      if (filters.certificateFilter === 'issued' && (!cert || cert.status !== 'Issued')) return false;
      if (filters.certificateFilter === 'not-issued' && cert?.status === 'Issued') return false;
      if (filters.certificateFilter === 'eligible' && !(dates.length > 0 || p.certificateEligible === true)) {
        return false;
      }
      return true;
    });

    participants = participants.map((p) => ({
      ...p,
      certificateNumber: certMap.get(String(p._id))?.certificateNumber || '',
    }));
  }

  return participants;
}

export const adminListEmailTemplates = asyncHandler(async (_req, res) => {
  await ensureDefaultEmailTemplates();
  const templates = await EmailTemplate.find().sort({ isSystem: -1, updatedAt: -1 }).lean();
  res.json({ success: true, data: templates, smtpConfigured: isSmtpConfigured() });
});

export const adminCreateEmailTemplate = asyncHandler(async (req, res) => {
  const { name, category = 'General', subject, htmlBody, textBody = '' } = req.body;
  if (!name || !subject || !htmlBody) {
    throw new AppError('Template name, subject, and HTML body are required.', 400, 'VALIDATION_ERROR');
  }
  const slug = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') + `-${Date.now().toString(36)}`;

  const created = await EmailTemplate.create({
    name: String(name).trim(),
    slug,
    category,
    subject: String(subject).trim(),
    htmlBody: String(htmlBody),
    textBody: String(textBody),
    createdBy: req.admin._id,
    createdByName: req.admin.name,
  });

  await recordAudit({
    req,
    action: 'EMAIL_TEMPLATE_CREATED',
    resourceType: 'EmailTemplate',
    resourceId: created.slug,
    summary: `Created email template "${created.name}".`,
  });

  res.status(201).json({ success: true, data: created });
});

export const adminUpdateEmailTemplate = asyncHandler(async (req, res) => {
  const updates = {};
  for (const key of ['name', 'category', 'subject', 'htmlBody', 'textBody']) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  const updated = await EmailTemplate.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!updated) throw new AppError('Email template not found.', 404, 'NOT_FOUND');

  await recordAudit({
    req,
    action: 'EMAIL_TEMPLATE_UPDATED',
    resourceType: 'EmailTemplate',
    resourceId: updated.slug,
    summary: `Updated email template "${updated.name}".`,
  });

  res.json({ success: true, data: updated });
});

export const adminDeleteEmailTemplate = asyncHandler(async (req, res) => {
  const existing = await EmailTemplate.findById(req.params.id);
  if (!existing) throw new AppError('Email template not found.', 404, 'NOT_FOUND');
  if (existing.isSystem) {
    throw new AppError('System templates cannot be deleted; you may edit them instead.', 400, 'SYSTEM_TEMPLATE');
  }
  await existing.deleteOne();
  res.json({ success: true, message: 'Email template deleted.' });
});

export const adminPreviewEmailAudience = asyncHandler(async (req, res) => {
  const audience = await resolveEmailAudience(req.body || req.query || {});
  res.json({
    success: true,
    data: {
      count: audience.length,
      sample: audience.slice(0, 10).map((p) => ({
        _id: p._id,
        participantId: p.participantId,
        name: `${p.surname} ${p.fullName}`,
        email: p.email,
        state: p.state,
        registrationStatus: p.registrationStatus,
      })),
    },
  });
});

export const adminSendTestEmail = asyncHandler(async (req, res) => {
  const { testEmail, subject, htmlBody } = req.body;
  if (!testEmail || !subject || !htmlBody) {
    throw new AppError('Test recipient email, subject, and body are required.', 400, 'VALIDATION_ERROR');
  }
  const currentEvent = await Event.findOne({ isCurrent: true }).lean();
  const result = await sendBulkOrScheduledEmails({
    recipients: [
      {
        participantId: 'SN27-TEST',
        surname: 'Test',
        fullName: 'Recipient',
        email: String(testEmail).trim(),
        state: 'Andhra Pradesh',
        district: 'Nandyal',
        accommodationNeed: 'Not Required',
        certificateNumber: 'SN27-CERT-PREVIEW',
      },
    ],
    subject: `[TEST] ${subject}`,
    htmlBody,
    category: 'Test',
    eventName: currentEvent?.eventName || 'Shankha Naadam – National Conch Blowing Festival 2027',
    sentBy: req.admin._id,
    sentByName: req.admin.name,
  });

  res.json({
    success: true,
    smtpConfigured: isSmtpConfigured(),
    data: result.logs[0],
  });
});

export const adminSendBulkEmail = asyncHandler(async (req, res) => {
  const {
    subject,
    htmlBody,
    category = 'General',
    templateId = null,
    scheduledFor = null,
    filters = {},
    participantIds = [],
  } = req.body;

  if (!subject || !htmlBody) {
    throw new AppError('Email subject and body are required.', 400, 'VALIDATION_ERROR');
  }

  const audience = await resolveEmailAudience({
    ...filters,
    participantIds,
  });

  if (audience.length === 0) {
    throw new AppError('No matching participants found for the selected filters.', 400, 'EMPTY_AUDIENCE');
  }

  const currentEvent = await Event.findOne({ isCurrent: true }).lean();
  const result = await sendBulkOrScheduledEmails({
    recipients: audience,
    subject,
    htmlBody,
    category,
    templateId,
    scheduledFor,
    eventName: currentEvent?.eventName || 'Shankha Naadam – National Conch Blowing Festival 2027',
    sentBy: req.admin._id,
    sentByName: req.admin.name,
  });

  await recordAudit({
    req,
    action: result.isScheduled ? 'EMAIL_BATCH_SCHEDULED' : 'EMAIL_BATCH_SENT',
    resourceType: 'EmailLog',
    resourceId: result.batchId,
    summary: `${result.isScheduled ? 'Scheduled' : 'Dispatched'} email batch "${subject}" to ${result.count} recipient(s).`,
  });

  res.status(201).json({
    success: true,
    smtpConfigured: isSmtpConfigured(),
    data: {
      batchId: result.batchId,
      isScheduled: result.isScheduled,
      totalCount: result.count,
      sentCount: result.logs.filter((l) => l.status === 'Sent').length,
      failedCount: result.logs.filter((l) => l.status === 'Failed').length,
      scheduledCount: result.logs.filter((l) => l.status === 'Scheduled').length,
    },
  });
});

export const adminListEmailLogs = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) {
    const rx = new RegExp(String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ recipientEmail: rx }, { participantId: rx }, { subject: rx }, { recipientName: rx }];
  }

  const [logs, sent, failed, bounced, scheduled, total] = await Promise.all([
    EmailLog.find(filter).sort({ createdAt: -1 }).limit(200).lean(),
    EmailLog.countDocuments({ status: 'Sent' }),
    EmailLog.countDocuments({ status: 'Failed' }),
    EmailLog.countDocuments({ status: 'Bounced' }),
    EmailLog.countDocuments({ status: 'Scheduled' }),
    EmailLog.countDocuments(),
  ]);

  const attempted = sent + failed + bounced;
  const deliveryRate = attempted > 0 ? Math.round((sent / attempted) * 1000) / 10 : 100;

  res.json({
    success: true,
    smtpConfigured: isSmtpConfigured(),
    data: {
      items: logs,
      summary: { total, sent, failed, bounced, scheduled, deliveryRate },
    },
  });
});

export const adminRetryEmail = asyncHandler(async (req, res) => {
  const log = await EmailLog.findById(req.params.id);
  if (!log) throw new AppError('Email log not found.', 404, 'NOT_FOUND');

  log.retryCount += 1;
  log.bounceReason = '';
  await dispatchEmailLog(log);

  await recordAudit({
    req,
    action: 'EMAIL_RETRIED',
    resourceType: 'EmailLog',
    resourceId: log._id,
    summary: `Retried email to ${log.recipientEmail} (status=${log.status}).`,
  });

  res.json({ success: true, data: log });
});

export const adminMarkEmailBounce = asyncHandler(async (req, res) => {
  const { bounceReason = 'Recipient mailbox bounced / undeliverable' } = req.body || {};
  const log = await EmailLog.findByIdAndUpdate(
    req.params.id,
    { $set: { status: 'Bounced', bounceReason: String(bounceReason).trim() } },
    { new: true }
  );
  if (!log) throw new AppError('Email log not found.', 404, 'NOT_FOUND');

  if (log.category === 'Certificate' && log.participant) {
    await Certificate.updateMany(
      { participant: log.participant },
      { $set: { emailDeliveryStatus: 'Bounced' } }
    ).catch(() => {});
  }

  res.json({ success: true, data: log });
});
