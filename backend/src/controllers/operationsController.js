import mongoose from 'mongoose';
import Event from '../models/Event.js';
import Counter from '../models/Counter.js';
import SiteVisitor from '../models/SiteVisitor.js';
import {
  getBackupStatusSummary,
  syncAllParticipantsToBackups,
} from '../services/backupService.js';
import Participant from '../models/Participant.js';
import Attendance from '../models/Attendance.js';
import Certificate from '../models/Certificate.js';
import Query from '../models/Query.js';
import GalleryItem from '../models/GalleryItem.js';
import Announcement from '../models/Announcement.js';
import SiteSetting from '../models/SiteSetting.js';
import AuditLog from '../models/AuditLog.js';
import EmailLog from '../models/EmailLog.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { createPdfDownloadToken } from '../utils/crypto.js';
import {
  announcementSchema,
  attendanceMarkSchema,
  eventSchema,
  queryCreateSchema,
  youtubeVideoCreateSchema,
  youtubeVideoStatusSchema,
  youtubeVideoUpdateSchema,
} from '../utils/validationSchemas.js';
import { parseYouTubeUrl } from '../utils/youtube.js';
import {
  buildParticipantIdMatcher,
  formatParticipantIdFromSequence,
  generateNextQueryRef,
} from '../services/idGeneratorService.js';
import { recordAudit } from '../utils/audit.js';
import {
  buildAnnouncementTranslations,
  hasAllDistinctOrFilledTranslations,
} from '../utils/announcementTranslator.js';
import {
  detectImageSignature,
  detectVideoSignature,
} from '../middleware/upload.js';
import { removeGalleryMedia, saveGalleryMedia } from '../services/storageService.js';
import {
  checkInByQrCredential,
  commitExcelAttendanceImport,
  previewExcelAttendanceImport,
  recordParticipantAttendance,
} from '../services/attendanceService.js';
import {
  evaluateAttendanceDatesEligibility,
  getCertificateUnlockStatus,
} from '../services/certificateEligibilityService.js';

/* ==========================================================================
   MODULE 6: QUERIES & COMMUNICATION
   ========================================================================== */

export const submitPublicQuery = asyncHandler(async (req, res) => {
  const parsed = queryCreateSchema.parse(req.body);
  const currentEvent = await Event.findOne({ isCurrent: true }).lean();
  const referenceNumber = await generateNextQueryRef();

  let normalizedParticipantId = parsed.participantId ? parsed.participantId.toUpperCase() : '';
  if (normalizedParticipantId) {
    const idMatcher = buildParticipantIdMatcher(normalizedParticipantId);
    const matchedParticipant = idMatcher
      ? await Participant.findOne({ participantId: idMatcher }).select('participantId').lean()
      : null;
    if (matchedParticipant?.participantId) {
      normalizedParticipantId = matchedParticipant.participantId;
    } else if (typeof idMatcher === 'string') {
      normalizedParticipantId = idMatcher;
    }
  }

  const created = await Query.create({
    referenceNumber,
    eventId: currentEvent?._id,
    participantId: normalizedParticipantId,
    name: parsed.name,
    email: parsed.email,
    mobileNumber: parsed.mobileNumber,
    subject: parsed.subject,
    description: parsed.description,
    status: 'Open',
  });

  res.status(201).json({
    success: true,
    message: 'Your query has been submitted to the coordination desk.',
    data: {
      referenceNumber: created.referenceNumber,
      participantId: created.participantId || '',
      status: created.status,
      submittedAt: created.createdAt,
    },
  });
});

export const trackByUniqueId = asyncHandler(async (req, res) => {
  const rawId = String(req.body.uniqueId || req.body.participantId || '').trim();
  if (!rawId) {
    throw new AppError(
      'Please enter your Unique ID (e.g., SN27-A0001 or A1).',
      400,
      'VALIDATION_ERROR'
    );
  }

  const upperId = rawId.toUpperCase();
  const idMatcher = buildParticipantIdMatcher(rawId);

  let participant = await Participant.findOne({
    participantId: idMatcher || upperId,
  }).lean();

  let queries = [];
  if (participant) {
    queries = await Query.find({ participantId: participant.participantId })
      .sort({ createdAt: -1 })
      .lean();
  } else {
    queries = await Query.find({
      participantId: idMatcher || upperId,
    })
      .sort({ createdAt: -1 })
      .lean();

    if (queries.length === 0 && /^QRY\d*-\d+$/i.test(upperId)) {
      queries = await Query.find({ referenceNumber: upperId })
        .sort({ createdAt: -1 })
        .lean();
      if (queries[0]?.participantId) {
        participant = await Participant.findOne({
          participantId: queries[0].participantId,
        }).lean();
      }
    }
  }

  if (!participant && queries.length === 0) {
    throw new AppError(
      'No participant registration or query record was found for that Unique ID.',
      404,
      'RECORD_NOT_FOUND'
    );
  }

  const cert = participant
    ? await Certificate.findOne({
      participant: participant._id,
      event: participant.eventId,
    })
      .sort({ createdAt: -1 })
      .lean()
    : null;

  res.json({
    success: true,
    data: {
      uniqueId: participant?.participantId || queries[0]?.participantId || upperId,
      participant: participant
        ? {
          participantId: participant.participantId,
          name: `${participant.surname} ${participant.fullName}`.trim(),
          registrationStatus: participant.registrationStatus,
          state: participant.state,
          district: participant.district,
        }
        : null,
      certificate: {
        issued: cert?.status === 'Issued',
        status: cert ? cert.status : 'Not Issued',
        certificateNumber: cert?.certificateNumber || null,
        verificationCode: cert?.status === 'Issued' ? cert.verificationCode : null,
        attendedDates: cert?.attendedDates || [],
        issuedAt: cert?.status === 'Issued' ? cert.issuedAt : null,
        revokeReason: cert?.status === 'Revoked' ? cert.revokeReason : null,
        pdfDownloadUrl: null,
      },
      queries: queries.map((q) => ({
        referenceNumber: q.referenceNumber,
        participantId: q.participantId || '',
        subject: q.subject,
        description: q.description,
        status: q.status,
        submittedAt: q.createdAt,
        updatedAt: q.updatedAt,
        replies: (q.replies || []).map((r) => ({
          message: r.message,
          repliedByName: r.repliedByName,
          repliedAt: r.repliedAt,
        })),
      })),
    },
  });
});

export const trackPublicQuery = asyncHandler(async (req, res) => {
  const referenceNumber = String(req.body.referenceNumber || '').trim().toUpperCase();
  const email = String(req.body.email || '').trim().toLowerCase();

  if (!referenceNumber || !email) {
    throw new AppError(
      'Query Reference Number and Email Address are both required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const queryDoc = await Query.findOne({ referenceNumber, email }).lean();
  if (!queryDoc) {
    throw new AppError(
      'No query found matching that Reference Number and Email Address.',
      404,
      'QUERY_NOT_FOUND'
    );
  }

  res.json({
    success: true,
    data: {
      referenceNumber: queryDoc.referenceNumber,
      participantId: queryDoc.participantId || '',
      subject: queryDoc.subject,
      description: queryDoc.description,
      status: queryDoc.status,
      submittedAt: queryDoc.createdAt,
      updatedAt: queryDoc.updatedAt,
      replies: (queryDoc.replies || []).map((r) => ({
        message: r.message,
        repliedByName: r.repliedByName,
        repliedAt: r.repliedAt,
      })),
    },
  });
});

export const adminListQueries = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status && ['Open', 'In Progress', 'Answered', 'Closed'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.search && req.query.search.trim()) {
    const rx = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { referenceNumber: rx },
      { participantId: rx },
      { name: rx },
      { email: rx },
      { subject: rx },
    ];
  }

  const queries = await Query.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  res.json({ success: true, data: queries });
});

export const adminGetQueryById = asyncHandler(async (req, res) => {
  const q = await Query.findById(req.params.id).lean();
  if (!q) throw new AppError('Query not found.', 404, 'QUERY_NOT_FOUND');
  res.json({ success: true, data: q });
});

export const adminUpdateQueryStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['Open', 'In Progress', 'Answered', 'Closed'].includes(status)) {
    throw new AppError('Invalid query status.', 400, 'INVALID_STATUS');
  }
  const q = await Query.findByIdAndUpdate(
    req.params.id,
    { $set: { status } },
    { new: true }
  );
  if (!q) throw new AppError('Query not found.', 404, 'QUERY_NOT_FOUND');

  await recordAudit({
    req,
    action: 'QUERY_STATUS_UPDATED',
    resourceType: 'Query',
    resourceId: q.referenceNumber,
    summary: `Updated query ${q.referenceNumber} status to ${status}.`,
  });

  res.json({ success: true, data: q });
});

export const adminReplyToQuery = asyncHandler(async (req, res) => {
  const message = String(req.body.message || '').trim();
  if (message.length < 3) {
    throw new AppError('Reply message must be at least 3 characters.', 400, 'VALIDATION_ERROR');
  }

  const q = await Query.findById(req.params.id);
  if (!q) throw new AppError('Query not found.', 404, 'QUERY_NOT_FOUND');

  q.replies.push({
    message,
    repliedBy: req.admin._id,
    repliedByName: req.admin.name,
    repliedAt: new Date(),
  });
  q.status = 'Answered';
  await q.save();

  await recordAudit({
    req,
    action: 'QUERY_REPLIED',
    resourceType: 'Query',
    resourceId: q.referenceNumber,
    summary: `Replied to query ${q.referenceNumber}.`,
  });

  res.json({ success: true, data: q });
});

/* ==========================================================================
   MODULE 7: ATTENDANCE MANAGEMENT (Day 1 & Day 2)
   ========================================================================== */

export const adminMarkAttendance = asyncHandler(async (req, res) => {
  const parsed = attendanceMarkSchema.parse(req.body);
  const idMatcher = buildParticipantIdMatcher(parsed.participantId);
  const participant = await Participant.findOne({
    participantId: idMatcher || parsed.participantId.toUpperCase(),
  });

  if (!participant) {
    throw new AppError(
      `No registered participant found with ID ${parsed.participantId.toUpperCase()}.`,
      404,
      'PARTICIPANT_NOT_FOUND'
    );
  }

  const event = await Event.findById(participant.eventId);
  if (!event) {
    throw new AppError('Associated event not found.', 404, 'EVENT_NOT_FOUND');
  }

  const expectedEventCode = req.body.eventCode
    ? String(req.body.eventCode).trim().toUpperCase()
    : '';
  if (expectedEventCode && participant.eventCode !== expectedEventCode) {
    throw new AppError(
      `Participant ${participant.participantId} belongs to event ${participant.eventCode}, not ${expectedEventCode}.`,
      400,
      'WRONG_EVENT_EDITION'
    );
  }

  const outcome = await recordParticipantAttendance({
    participant,
    eventDoc: event,
    attendanceDate: parsed.attendanceDate,
    status: parsed.status,
    method: 'manual',
    admin: req.admin,
    notes: parsed.notes,
    throwOnDuplicatePresent: true,
  });

  await recordAudit({
    req,
    action: 'ATTENDANCE_MARKED',
    resourceType: 'Attendance',
    resourceId: `${participant.participantId}@${parsed.attendanceDate}`,
    summary: `Manually marked ${parsed.status} for ${participant.participantId} on ${parsed.attendanceDate}.`,
  });

  res.status(outcome.created ? 201 : 200).json({
    success: true,
    data: outcome.record,
  });
});

export const adminUpdateAttendance = asyncHandler(async (req, res) => {
  const { status, notes = '' } = req.body;
  if (!['Present', 'Revoked'].includes(status)) {
    throw new AppError('Status must be Present or Revoked.', 400, 'INVALID_STATUS');
  }

  const record = await Attendance.findById(req.params.id);
  if (!record) {
    throw new AppError('Attendance record not found.', 404, 'ATTENDANCE_NOT_FOUND');
  }

  record.status = status;
  record.markedBy = req.admin._id;
  record.markedByName = req.admin.name;
  record.markedAt = new Date();
  record.notes = String(notes).trim();
  record.history.push({
    status,
    changedBy: req.admin._id,
    changedByName: req.admin.name,
    notes: String(notes).trim() || 'Authorized correction',
    changedAt: new Date(),
  });
  await record.save();

  await recordAudit({
    req,
    action: 'ATTENDANCE_CORRECTED',
    resourceType: 'Attendance',
    resourceId: `${record.participantId}@${record.attendanceDate}`,
    summary: `Corrected attendance for ${record.participantId} on ${record.attendanceDate} to ${status}.`,
  });

  res.json({ success: true, data: record });
});

export const adminListAttendance = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.date) filter.attendanceDate = req.query.date;
  if (req.query.status && ['Present', 'Revoked'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.participantId) {
    filter.participantId = String(req.query.participantId).trim().toUpperCase();
  }

  const records = await Attendance.find(filter)
    .populate(
      'participant',
      'participantId surname fullName gender state district mobileNumber'
    )
    .sort({ updatedAt: -1 })
    .limit(300)
    .lean();

  res.json({ success: true, data: records });
});

export const adminCheckInQr = asyncHandler(async (req, res) => {
  const rawPayload = String(req.body.qrPayload || '').trim();
  if (!rawPayload) {
    throw new AppError('Scanned QR payload is required.', 400, 'VALIDATION_ERROR');
  }

  const outcome = await checkInByQrCredential({
    qrPayload: rawPayload,
    attendanceDate: req.body.attendanceDate,
    expectedEventCode: req.body.eventCode || '',
    admin: req.admin,
    notes: req.body.notes || 'QR Desk Check-In',
  });

  if (outcome.alreadyCheckedIn) {
    return res.json({
      success: true,
      alreadyCheckedIn: true,
      data: {
        record: outcome.record,
        participant: outcome.participant,
        attendanceDate: outcome.attendanceDate,
      },
    });
  }

  await recordAudit({
    req,
    action: 'ATTENDANCE_QR_CHECKIN',
    resourceType: 'Attendance',
    resourceId: `${outcome.participant.participantId}@${outcome.attendanceDate}`,
    summary: `QR check-in marked Present for ${outcome.participant.participantId} on ${outcome.attendanceDate}.`,
  });

  res.status(201).json({
    success: true,
    alreadyCheckedIn: false,
    data: {
      record: outcome.record,
      participant: outcome.participant,
      attendanceDate: outcome.attendanceDate,
    },
  });
});

export const adminPreviewExcelAttendance = asyncHandler(async (req, res) => {
  if (!req.file || !req.file.buffer) {
    throw new AppError(
      'Please upload an Excel (.xlsx) or CSV attendance file.',
      400,
      'ATTENDANCE_FILE_REQUIRED'
    );
  }
  const attendanceDate = String(req.body.attendanceDate || '').trim();
  if (!attendanceDate) {
    throw new AppError('Event attendanceDate is required.', 400, 'VALIDATION_ERROR');
  }

  const previewData = await previewExcelAttendanceImport({
    buffer: req.file.buffer,
    originalname: req.file.originalname,
    attendanceDate,
    expectedEventCode: req.body.eventCode || 'SN27',
  });

  res.json({
    success: true,
    data: previewData,
  });
});

export const adminConfirmExcelAttendance = asyncHandler(async (req, res) => {
  const {
    attendanceDate,
    eventCode = 'SN27',
    filename = 'excel-import.xlsx',
    entries = [],
  } = req.body || {};

  if (!attendanceDate || !Array.isArray(entries) || entries.length === 0) {
    throw new AppError(
      'attendanceDate and non-empty entries array are required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const summary = await commitExcelAttendanceImport({
    attendanceDate,
    expectedEventCode: eventCode,
    entries,
    filename,
    admin: req.admin,
  });

  await recordAudit({
    req,
    action: 'ATTENDANCE_EXCEL_IMPORTED',
    resourceType: 'Attendance',
    resourceId: `${summary.eventCode}@${summary.attendanceDate}:${summary.importBatchId}`,
    summary: `Excel attendance import "${summary.filename}" for ${summary.attendanceDate}: created=${summary.created}, updated=${summary.updated}, alreadyCheckedIn=${summary.alreadyCheckedIn}, skipped=${summary.skipped}.`,
  });

  res.json({
    success: true,
    data: summary,
  });
});

export const adminBulkImportAttendance = asyncHandler(async (req, res) => {
  const {
    attendanceDate,
    eventCode = 'SN27',
    filename = 'bulk-import.csv',
    entries = [],
  } = req.body || {};
  if (!attendanceDate || !Array.isArray(entries) || entries.length === 0) {
    throw new AppError('attendanceDate and non-empty entries array are required.', 400, 'VALIDATION_ERROR');
  }

  const summary = await commitExcelAttendanceImport({
    attendanceDate,
    expectedEventCode: eventCode,
    entries,
    filename,
    admin: req.admin,
  });

  await recordAudit({
    req,
    action: 'ATTENDANCE_BULK_IMPORTED',
    resourceType: 'Attendance',
    resourceId: summary.attendanceDate,
    summary: `Bulk imported attendance for ${summary.attendanceDate}: created=${summary.created}, updated=${summary.updated}, skipped=${summary.skipped}.`,
  });

  res.json({
    success: true,
    data: summary,
  });
});

export const adminListAttendanceAuditLogs = asyncHandler(async (_req, res) => {
  const logs = await AuditLog.find({ resourceType: 'Attendance' })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  res.json({ success: true, data: logs });
});

/* ==========================================================================
   MODULE 8: GALLERY MANAGEMENT
   ========================================================================== */

function buildPublicGalleryFilter(query = {}) {
  const filter = { isPublished: true };
  const type = String(query.type || 'all').toLowerCase();
  if (type === 'image' || type === 'photos') {
    filter.mediaType = 'image';
  } else if (type === 'video' || type === 'videos') {
    filter.mediaType = { $in: ['video', 'video-link'] };
  }

  if (query.year && query.year !== 'All') {
    const numYear = Number(query.year);
    if (!Number.isNaN(numYear)) filter.eventYear = numYear;
  }
  if (query.category && query.category !== 'All') {
    filter.category = String(query.category).trim();
  }
  if (query.featured === 'true') {
    filter.isFeatured = true;
  }
  return filter;
}

export const getPublicGallery = asyncHandler(async (req, res) => {
  const filter = buildPublicGalleryFilter(req.query);
  const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 60));

  const [items, total] = await Promise.all([
    GalleryItem.find(filter)
      .select('-createdBy -consentVerified -publicId')
      .sort({ isFeatured: -1, createdAt: -1 })
      .skip(hasPagination ? (page - 1) * limit : 0)
      .limit(hasPagination ? limit : 120)
      .lean(),
    GalleryItem.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getPublicGalleryVideos = asyncHandler(async (req, res) => {
  const filter = buildPublicGalleryFilter({ ...req.query, type: 'video' });
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 24));

  const [items, total] = await Promise.all([
    GalleryItem.find(filter)
      .select('-createdBy -consentVerified -publicId')
      .sort({ isFeatured: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    GalleryItem.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const getFeaturedGalleryVideos = asyncHandler(async (_req, res) => {
  const items = await GalleryItem.find({
    isPublished: true,
    isFeatured: true,
    mediaType: { $in: ['video', 'video-link'] },
  })
    .select('-createdBy -consentVerified -publicId')
    .sort({ createdAt: -1 })
    .limit(12)
    .lean();

  res.json({ success: true, data: items });
});

export const adminListGallery = asyncHandler(async (req, res) => {
  const filter = {};
  const type = String(req.query.type || '').toLowerCase();
  if (type === 'image') filter.mediaType = 'image';
  if (type === 'video') filter.mediaType = { $in: ['video', 'video-link'] };
  const items = await GalleryItem.find(filter).sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: items });
});

export const adminListYoutubeVideos = asyncHandler(async (req, res) => {
  const filter = { mediaType: { $in: ['video', 'video-link'] } };
  if (req.query.status === 'published') filter.isPublished = true;
  if (req.query.status === 'unpublished') filter.isPublished = false;
  if (req.query.featured === 'true') filter.isFeatured = true;
  if (req.query.year && req.query.year !== 'All') {
    const yr = Number(req.query.year);
    if (!Number.isNaN(yr)) filter.eventYear = yr;
  }
  if (req.query.category && req.query.category !== 'All') {
    filter.category = String(req.query.category).trim();
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

  const [items, total] = await Promise.all([
    GalleryItem.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    GalleryItem.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

export const adminCreateYoutubeVideo = asyncHandler(async (req, res) => {
  const parsed = youtubeVideoCreateSchema.parse(req.body);
  const yt = parseYouTubeUrl(parsed.youtubeUrl);
  if (!yt.valid) {
    throw new AppError(yt.error || 'Invalid YouTube URL.', 400, 'INVALID_YOUTUBE_URL');
  }

  const description = (parsed.description || parsed.caption || '').trim();
  const category = (parsed.category || '').trim() || 'Video Previews';

  const created = await GalleryItem.create({
    mediaType: 'video',
    storageType: 'external',
    title: parsed.title,
    description,
    caption: description.slice(0, 600),
    category,
    eventYear: parsed.eventYear || 2027,
    url: yt.youtubeUrl,
    youtubeUrl: yt.youtubeUrl,
    youtubeVideoId: yt.youtubeVideoId,
    embedUrl: yt.embedUrl,
    thumbnailUrl: yt.thumbnailUrl,
    publicId: '',
    isFeatured: Boolean(parsed.isFeatured),
    isPublished: parsed.isPublished !== false,
    consentVerified: true,
    createdBy: req.admin._id,
  });

  await recordAudit({
    req,
    action: 'GALLERY_VIDEO_CREATED',
    resourceType: 'GalleryItem',
    resourceId: created._id,
    summary: `Added YouTube video "${created.title}" (${created.youtubeVideoId}).`,
  });

  res.status(201).json({ success: true, data: created });
});

export const adminUpdateYoutubeVideo = asyncHandler(async (req, res) => {
  const parsed = youtubeVideoUpdateSchema.parse(req.body);
  const existing = await GalleryItem.findById(req.params.id);
  if (!existing) {
    throw new AppError('Gallery video not found.', 404, 'GALLERY_NOT_FOUND');
  }

  if (parsed.title !== undefined) existing.title = parsed.title;
  if (parsed.description !== undefined || parsed.caption !== undefined) {
    const desc = (parsed.description ?? parsed.caption ?? '').trim();
    existing.description = desc;
    existing.caption = desc.slice(0, 600);
  }
  if (parsed.category !== undefined) {
    existing.category = parsed.category.trim() || 'Video Previews';
  }
  if (parsed.eventYear !== undefined) existing.eventYear = parsed.eventYear;
  if (parsed.isFeatured !== undefined) existing.isFeatured = parsed.isFeatured;
  if (parsed.isPublished !== undefined) existing.isPublished = parsed.isPublished;

  if (parsed.youtubeUrl !== undefined) {
    const yt = parseYouTubeUrl(parsed.youtubeUrl);
    if (!yt.valid) {
      throw new AppError(yt.error || 'Invalid YouTube URL.', 400, 'INVALID_YOUTUBE_URL');
    }
    existing.mediaType = 'video';
    existing.storageType = 'external';
    existing.youtubeUrl = yt.youtubeUrl;
    existing.url = yt.youtubeUrl;
    existing.youtubeVideoId = yt.youtubeVideoId;
    existing.embedUrl = yt.embedUrl;
    existing.thumbnailUrl = yt.thumbnailUrl;
  }

  await existing.save();

  await recordAudit({
    req,
    action: 'GALLERY_VIDEO_UPDATED',
    resourceType: 'GalleryItem',
    resourceId: existing._id,
    summary: `Updated YouTube video "${existing.title}" (published=${existing.isPublished}, featured=${existing.isFeatured}).`,
  });

  res.json({ success: true, data: existing });
});

export const adminToggleYoutubeVideoStatus = asyncHandler(async (req, res) => {
  const parsed = youtubeVideoStatusSchema.parse(req.body);
  const updates = {};
  if (parsed.isPublished !== undefined) updates.isPublished = parsed.isPublished;
  if (parsed.isFeatured !== undefined) updates.isFeatured = parsed.isFeatured;

  const updated = await GalleryItem.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!updated) {
    throw new AppError('Gallery video not found.', 404, 'GALLERY_NOT_FOUND');
  }

  await recordAudit({
    req,
    action: 'GALLERY_VIDEO_STATUS_UPDATED',
    resourceType: 'GalleryItem',
    resourceId: updated._id,
    summary: `Updated status for video "${updated.title}" (published=${updated.isPublished}, featured=${updated.isFeatured}).`,
  });

  res.json({ success: true, data: updated });
});

export const adminCreateGalleryItem = asyncHandler(async (req, res) => {
  const title = String(req.body.title || '').trim();
  const description = String(req.body.description ?? req.body.caption ?? '').trim();
  const category = String(req.body.category || '').trim() || 'Cultural Heritage';
  const eventYear = Number(req.body.eventYear) || 2027;
  const isPublished =
    req.body.isPublished === true || req.body.isPublished === 'true';
  const isFeatured =
    req.body.isFeatured === true || req.body.isFeatured === 'true';
  const consentVerified =
    req.body.consentVerified === undefined
      ? true
      : req.body.consentVerified === true || req.body.consentVerified === 'true';
  const rawYoutubeUrl = String(req.body.youtubeUrl || req.body.videoLink || '').trim();

  if (title.length < 2) {
    throw new AppError('Gallery item title is required.', 400, 'VALIDATION_ERROR');
  }

  let mediaPayload;
  if (req.file && req.file.buffer) {
    const imgSig = detectImageSignature(req.file.buffer);
    const vidSig = detectVideoSignature(req.file.buffer);
    const actualMime = imgSig || vidSig;
    if (!actualMime) {
      throw new AppError(
        'Uploaded media file failed signature verification.',
        400,
        'INVALID_MEDIA_SIGNATURE'
      );
    }
    const mediaType = vidSig ? 'video' : 'image';
    const stored = await saveGalleryMedia(req.file.buffer, actualMime, mediaType);
    mediaPayload = {
      mediaType,
      storageType: stored.storageType,
      imageUrl: mediaType === 'image' ? stored.url : '',
      url: stored.url,
      publicId: stored.publicId,
    };
  } else if (rawYoutubeUrl) {
    const yt = parseYouTubeUrl(rawYoutubeUrl);
    if (!yt.valid) {
      throw new AppError(
        yt.error || 'Video URL must be a valid YouTube URL.',
        400,
        'INVALID_YOUTUBE_URL'
      );
    }
    mediaPayload = {
      mediaType: 'video',
      storageType: 'external',
      url: yt.youtubeUrl,
      youtubeUrl: yt.youtubeUrl,
      youtubeVideoId: yt.youtubeVideoId,
      embedUrl: yt.embedUrl,
      thumbnailUrl: yt.thumbnailUrl,
      publicId: '',
    };
  } else {
    throw new AppError(
      'Please upload an image file or provide a valid YouTube video URL.',
      400,
      'MEDIA_REQUIRED'
    );
  }

  const created = await GalleryItem.create({
    title,
    description,
    caption: description.slice(0, 600),
    category,
    eventYear,
    ...mediaPayload,
    isFeatured,
    isPublished,
    consentVerified,
    createdBy: req.admin._id,
  });

  await recordAudit({
    req,
    action: 'GALLERY_CREATED',
    resourceType: 'GalleryItem',
    resourceId: created._id,
    summary: `Added gallery item "${created.title}" (${created.mediaType}).`,
  });

  res.status(201).json({ success: true, data: created });
});

export const adminUpdateGalleryItem = asyncHandler(async (req, res) => {
  const existing = await GalleryItem.findById(req.params.id);
  if (!existing) throw new AppError('Gallery item not found.', 404, 'GALLERY_NOT_FOUND');

  const allowed = [
    'title',
    'description',
    'caption',
    'category',
    'eventYear',
    'isFeatured',
    'isPublished',
    'consentVerified',
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) existing[key] = req.body[key];
  }
  if (req.body.description !== undefined && req.body.caption === undefined) {
    existing.caption = String(req.body.description).trim().slice(0, 600);
  } else if (req.body.caption !== undefined && req.body.description === undefined) {
    existing.description = String(req.body.caption).trim();
  }

  const rawYoutubeUrl = req.body.youtubeUrl ?? req.body.videoLink;
  if (rawYoutubeUrl !== undefined && String(rawYoutubeUrl).trim() !== '') {
    const yt = parseYouTubeUrl(String(rawYoutubeUrl));
    if (!yt.valid) {
      throw new AppError(yt.error || 'Invalid YouTube URL.', 400, 'INVALID_YOUTUBE_URL');
    }
    existing.mediaType = 'video';
    existing.storageType = 'external';
    existing.youtubeUrl = yt.youtubeUrl;
    existing.url = yt.youtubeUrl;
    existing.youtubeVideoId = yt.youtubeVideoId;
    existing.embedUrl = yt.embedUrl;
    existing.thumbnailUrl = yt.thumbnailUrl;
  }

  await existing.save();

  await recordAudit({
    req,
    action: 'GALLERY_UPDATED',
    resourceType: 'GalleryItem',
    resourceId: existing._id,
    summary: `Updated gallery item "${existing.title}" (published=${existing.isPublished}).`,
  });

  res.json({ success: true, data: existing });
});

export const adminDeleteGalleryItem = asyncHandler(async (req, res) => {
  const item = await GalleryItem.findByIdAndDelete(req.params.id);
  if (!item) throw new AppError('Gallery item not found.', 404, 'GALLERY_NOT_FOUND');
  await removeGalleryMedia(item);

  await recordAudit({
    req,
    action: 'GALLERY_DELETED',
    resourceType: 'GalleryItem',
    resourceId: req.params.id,
    summary: `Deleted gallery item "${item.title}".`,
  });

  res.json({ success: true, message: 'Gallery item removed.' });
});

/* ==========================================================================
   MODULE 9: EVENT MANAGEMENT
   ========================================================================== */

export const getCurrentEvent = asyncHandler(async (_req, res) => {
  const event =
    (await Event.findOne({ isCurrent: true }).lean()) ||
    (await Event.findOne().sort({ year: -1 }).lean());
  res.json({ success: true, data: event || null });
});

export const getPublicEvents = asyncHandler(async (_req, res) => {
  const events = await Event.find().sort({ year: -1, startDate: -1 }).lean();
  res.json({ success: true, data: events });
});

export const adminListEvents = asyncHandler(async (_req, res) => {
  const events = await Event.find().sort({ year: -1 }).lean();
  res.json({ success: true, data: events });
});

export const adminCreateEvent = asyncHandler(async (req, res) => {
  const parsed = eventSchema.parse(req.body);
  if (parsed.isCurrent) {
    await Event.updateMany({}, { $set: { isCurrent: false } });
  }
  const created = await Event.create({
    ...parsed,
    startDate: new Date(parsed.startDate),
    endDate: new Date(parsed.endDate),
    registrationOpenDate: parsed.registrationOpenDate
      ? new Date(parsed.registrationOpenDate)
      : undefined,
    registrationCloseDate: parsed.registrationCloseDate
      ? new Date(parsed.registrationCloseDate)
      : undefined,
  });

  await recordAudit({
    req,
    action: 'EVENT_CREATED',
    resourceType: 'Event',
    resourceId: created.eventCode,
    summary: `Created event ${created.eventName} (${created.eventCode}).`,
  });

  res.status(201).json({ success: true, data: created });
});

export const adminUpdateEvent = asyncHandler(async (req, res) => {
  if (req.body.isCurrent === true) {
    await Event.updateMany(
      { _id: { $ne: req.params.id } },
      { $set: { isCurrent: false } }
    );
  }
  const updated = await Event.findByIdAndUpdate(
    req.params.id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!updated) throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');

  await recordAudit({
    req,
    action: 'EVENT_UPDATED',
    resourceType: 'Event',
    resourceId: updated.eventCode,
    summary: `Updated event ${updated.eventCode} (status=${updated.status}, current=${updated.isCurrent}).`,
  });

  res.json({ success: true, data: updated });
});

export const adminGetRegistrationCounter = asyncHandler(async (req, res) => {
  const eventCode = String(req.query.eventCode || 'SN27')
    .toUpperCase()
    .trim();
  const [counter, totalParticipants] = await Promise.all([
    Counter.findById(`participant_${eventCode}`).lean(),
    Participant.countDocuments({ eventCode }),
  ]);
  const currentSeq = Number(counter?.seq || 0);
  const nextSeq = currentSeq + 1;
  const nextParticipantId =
    nextSeq <= 26000 ? formatParticipantIdFromSequence(eventCode, nextSeq) : 'CAPACITY_REACHED';

  res.json({
    success: true,
    data: {
      eventCode,
      currentSeq,
      nextSeq,
      nextParticipantId,
      totalParticipants,
    },
  });
});

export const adminUpdateRegistrationCounter = asyncHandler(async (req, res) => {
  const eventCode = String(req.body.eventCode || 'SN27')
    .toUpperCase()
    .trim();
  const seq = Number(req.body.seq);

  if (!Number.isInteger(seq) || seq < 0 || seq >= 26000) {
    throw new AppError(
      'Counter sequence must be a whole number between 0 and 25999.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const nextSeq = seq + 1;
  const nextParticipantId = formatParticipantIdFromSequence(eventCode, nextSeq);

  const collision = await Participant.exists({ participantId: nextParticipantId });
  if (collision) {
    throw new AppError(
      `Cannot set counter to ${seq} because Participant ID ${nextParticipantId} already exists.`,
      409,
      'COUNTER_COLLISION'
    );
  }

  await Counter.findOneAndUpdate(
    { _id: `participant_${eventCode}` },
    { $set: { seq } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const totalParticipants = await Participant.countDocuments({ eventCode });

  await recordAudit({
    req,
    action: seq === 0 ? 'REGISTRATION_COUNTER_RESET' : 'REGISTRATION_COUNTER_UPDATED',
    resourceType: 'Counter',
    resourceId: `participant_${eventCode}`,
    summary: `Set registration ID counter for ${eventCode} to ${seq} (next ID: ${nextParticipantId}).`,
  });

  res.json({
    success: true,
    data: {
      eventCode,
      currentSeq: seq,
      nextSeq,
      nextParticipantId,
      totalParticipants,
    },
  });
});

/* ==========================================================================
   MODULE 10: ANNOUNCEMENTS & LIVE ANALYTICS REPORTS
   ========================================================================== */

export async function ensureDefaultScrollBannerItems() {
  const alreadySeeded = await SiteSetting.findById('scrollBannerInitialized').lean();
  if (alreadySeeded) return false;

  const existingVenue = await Announcement.findOne({ category: 'Venue' }).lean();
  if (!existingVenue) {
    await Announcement.create({
      title: 'EVENT DATES & VENUE',
      message: '05–06 January 2027 • Srisailam, Andhra Pradesh, India',
      translations: {
        en: {
          title: 'EVENT DATES & VENUE',
          message: '05–06 January 2027 • Srisailam, Andhra Pradesh, India',
        },
        te: {
          title: 'ఉత్సవ తేదీలు & వేదిక',
          message: '05–06 జనవరి 2027 • శ్రీశైలం, ఆంధ్రప్రదేశ్, భారతదేశం',
        },
        hi: {
          title: 'महोत्सव तिथियाँ एवं स्थान',
          message: '05–06 जनवरी 2027 • श्रीशैलम, आंध्र प्रदेश, भारत',
        },
        kn: {
          title: 'ಉತ್ಸವ ದಿನಾಂಕಗಳು ಮತ್ತು ಸ್ಥಳ',
          message: '05–06 ಜನವರಿ 2027 • ಶ್ರೀಶೈಲಂ, ಆಂಧ್ರಪ್ರದೇಶ, ಭಾರತ',
        },
        ta: {
          title: 'நிகழ்வு தேதிகள் & இடம்',
          message: '05–06 ஜனவரி 2027 • ஸ்ரீசைலம், ஆந்திரப் பிரதேசம், இந்தியா',
        },
        mr: {
          title: 'महोत्सव तारखा व स्थळ',
          message: '05–06 जानेवारी 2027 • श्रीशैलम, आंध्र प्रदेश, भारत',
        },
      },
      category: 'Venue',
      priority: 'important',
      isPublished: true,
      publishedAt: new Date(),
    });
  }

  await SiteSetting.findByIdAndUpdate(
    'scrollBannerInitialized',
    { $set: { value: true } },
    { upsert: true }
  );
  return true;
}

export const getPublishedAnnouncements = asyncHandler(async (_req, res) => {
  const items = await Announcement.find({ isPublished: true })
    .sort({ priority: 1, publishedAt: -1, createdAt: -1 })
    .lean();

  // Lazily populate missing 5-language translations for pre-existing announcements once
  const enriched = await Promise.all(
    items.map(async (item) => {
      if (hasAllDistinctOrFilledTranslations(item)) {
        return item;
      }
      const generated = await buildAnnouncementTranslations(
        item.title,
        item.message,
        item.translations || {}
      );
      const hasTranslatedText = ['te', 'hi', 'kn', 'ta', 'mr'].some(
        (lang) =>
          (generated[lang]?.title && generated[lang].title !== item.title) ||
          (generated[lang]?.message && generated[lang].message !== item.message)
      );
      if (hasTranslatedText) {
        await Announcement.updateOne(
          { _id: item._id },
          { $set: { translations: generated } }
        ).catch(() => {});
      }
      return { ...item, translations: generated };
    })
  );

  res.json({ success: true, data: enriched });
});

export const adminListAnnouncements = asyncHandler(async (_req, res) => {
  const items = await Announcement.find()
    .sort({ priority: 1, publishedAt: -1, createdAt: -1 })
    .lean();
  res.json({ success: true, data: items });
});

export const adminCreateAnnouncement = asyncHandler(async (req, res) => {
  const parsed = announcementSchema.parse(req.body);
  const translations = await buildAnnouncementTranslations(
    parsed.title,
    parsed.message,
    parsed.translations || {}
  );
  const created = await Announcement.create({
    ...parsed,
    translations,
    publishedAt: parsed.isPublished ? new Date() : undefined,
    createdBy: req.admin._id,
  });

  await recordAudit({
    req,
    action: 'ANNOUNCEMENT_CREATED',
    resourceType: 'Announcement',
    resourceId: created._id,
    summary: `Created announcement "${created.title}" (published=${created.isPublished}).`,
  });

  res.status(201).json({ success: true, data: created });
});

export const adminUpdateAnnouncement = asyncHandler(async (req, res) => {
  const existing = await Announcement.findById(req.params.id);
  if (!existing) throw new AppError('Announcement not found.', 404, 'NOT_FOUND');

  const titleChanged =
    req.body.title !== undefined && req.body.title !== existing.title;
  const msgChanged =
    req.body.message !== undefined && req.body.message !== existing.message;

  const fields = ['title', 'message', 'category', 'priority', 'isPublished'];
  for (const key of fields) {
    if (req.body[key] !== undefined) existing[key] = req.body[key];
  }

  if (req.body.translations !== undefined || titleChanged || msgChanged) {
    const baseTranslations =
      req.body.translations !== undefined
        ? req.body.translations
        : titleChanged || msgChanged
        ? {}
        : existing.translations?.toObject?.() || existing.translations || {};
    existing.translations = await buildAnnouncementTranslations(
      existing.title,
      existing.message,
      baseTranslations
    );
  }

  if (req.body.isPublished === true && !existing.publishedAt) {
    existing.publishedAt = new Date();
  }
  await existing.save();

  await recordAudit({
    req,
    action: 'ANNOUNCEMENT_UPDATED',
    resourceType: 'Announcement',
    resourceId: existing._id,
    summary: `Updated announcement "${existing.title}" (published=${existing.isPublished}).`,
  });

  res.json({ success: true, data: existing });
});

export const adminDeleteAnnouncement = asyncHandler(async (req, res) => {
  const deleted = await Announcement.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Announcement not found.', 404, 'NOT_FOUND');

  await recordAudit({
    req,
    action: 'ANNOUNCEMENT_DELETED',
    resourceType: 'Announcement',
    resourceId: req.params.id,
    summary: `Deleted announcement "${deleted.title}".`,
  });

  res.json({ success: true, message: 'Announcement deleted.' });
});

export const getAdminDashboardAndReports = asyncHandler(async (req, res) => {
  const match = {};
  if (req.query.eventId && mongoose.Types.ObjectId.isValid(req.query.eventId)) {
    match.eventId = new mongoose.Types.ObjectId(req.query.eventId);
  }
  if (req.query.state && String(req.query.state).trim()) {
    match.state = new RegExp(
      `^${String(req.query.state).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      'i'
    );
  }
  if (req.query.registrationStatus && String(req.query.registrationStatus).trim()) {
    match.registrationStatus = String(req.query.registrationStatus).trim();
  }
  if (req.query.dateFrom || req.query.dateTo) {
    const regDate = {};
    if (req.query.dateFrom) {
      const df = new Date(`${req.query.dateFrom}T00:00:00.000Z`);
      if (!Number.isNaN(df.getTime())) regDate.$gte = df;
    }
    if (req.query.dateTo) {
      const dt = new Date(`${req.query.dateTo}T23:59:59.999Z`);
      if (!Number.isNaN(dt.getTime())) regDate.$lte = dt;
    }
    if (Object.keys(regDate).length > 0) match.registrationDate = regDate;
  }

  const IST_OFFSET_MS = 330 * 60 * 1000;
  const todayIstDateStr = new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
  const todayStart = new Date(`${todayIstDateStr}T00:00:00.000+05:30`);

  const [
    currentEvent,
    allEvents,
    allStates,
    totalRegistrations,
    todayRegistrations,
    statusAgg,
    genderAgg,
    stateAgg,
    districtAgg,
    categoryAgg,
    regOverTimeAgg,
    ageAgg,
    expAgg,
    fitAgg,
    riskAgg,
    matchingParticipants,
    attendancePresentAgg,
    attendanceMethodAgg,
    certificatesIssued,
    certificatesRevoked,
    certDownloadAgg,
    emailSentCount,
    emailFailedBouncedCount,
    openQueriesCount,
    recentAuditLogs,
  ] = await Promise.all([
    Event.findOne({ isCurrent: true }).lean(),
    Event.find().select('_id eventCode eventName year isCurrent').sort({ year: -1 }).lean(),
    Participant.distinct('state'),
    Participant.countDocuments(match),
    Participant.countDocuments({ ...match, registrationDate: { $gte: todayStart } }),
    Participant.aggregate([
      { $match: match },
      { $group: { _id: '$registrationStatus', count: { $sum: 1 } } },
    ]),
    Participant.aggregate([
      { $match: match },
      { $group: { _id: '$gender', count: { $sum: 1 } } },
    ]),
    Participant.aggregate([
      { $match: match },
      { $group: { _id: '$state', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
    Participant.aggregate([
      { $match: match },
      { $group: { _id: { state: '$state', district: '$district' }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 50 },
    ]),
    Participant.aggregate([
      { $match: match },
      { $group: { _id: '$experienceLevel', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Participant.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$registrationDate',
              timezone: 'Asia/Kolkata',
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 60 },
    ]),
    Participant.aggregate([
      { $match: match },
      {
        $bucket: {
          groupBy: '$age',
          boundaries: [10, 18, 30, 45, 60, 121],
          default: 'Other',
          output: { count: { $sum: 1 } },
        },
      },
    ]),
    Participant.aggregate([
      { $match: match },
      {
        $bucket: {
          groupBy: '$yearsOfExperience',
          boundaries: [0, 2, 6, 11, 21, 121],
          default: 'Other',
          output: { count: { $sum: 1 } },
        },
      },
    ]),
    Participant.aggregate([
      { $match: match },
      { $group: { _id: '$physicallyFit', count: { $sum: 1 } } },
    ]),
    Participant.aggregate([
      { $match: match },
      { $group: { _id: '$ownRiskDeclaration', count: { $sum: 1 } } },
    ]),
    Participant.find(match).select('_id state certificateEligible registrationStatus').lean(),
    Attendance.aggregate([
      { $match: { status: 'Present' } },
      {
        $group: {
          _id: '$attendanceDate',
          count: { $sum: 1 },
          uniqueParticipants: { $addToSet: '$participant' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Attendance.aggregate([
      { $match: { status: 'Present' } },
      { $group: { _id: '$method', count: { $sum: 1 } } },
    ]),
    Certificate.countDocuments({ status: 'Issued' }),
    Certificate.countDocuments({ status: 'Revoked' }),
    Certificate.aggregate([
      {
        $group: {
          _id: null,
          totalDownloads: { $sum: '$downloadCount' },
          uniqueDownloaded: {
            $sum: { $cond: [{ $gt: ['$downloadCount', 0] }, 1, 0] },
          },
        },
      },
    ]),
    EmailLog.countDocuments({ status: 'Sent' }),
    EmailLog.countDocuments({ status: { $in: ['Failed', 'Bounced'] } }),
    Query.countDocuments({ status: { $in: ['Open', 'In Progress'] } }),
    AuditLog.find().sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  const toMap = (arr) =>
    arr.reduce((acc, row) => {
      acc[row._id] = row.count;
      return acc;
    }, {});

  const statusCounts = toMap(statusAgg);
  const genderCounts = toMap(genderAgg);
  const fitCounts = toMap(fitAgg);
  const riskCounts = toMap(riskAgg);

  const matchingPidSet = new Set(matchingParticipants.map((p) => String(p._id)));
  const uniqueAttendedSet = new Set();
  const dayWiseAttendance = attendancePresentAgg.map((row) => {
    const filteredIds = (row.uniqueParticipants || []).filter((id) =>
      matchingPidSet.has(String(id))
    );
    filteredIds.forEach((id) => uniqueAttendedSet.add(String(id)));
    return {
      date: row._id,
      count: Object.keys(match).length > 0 ? filteredIds.length : row.count,
    };
  });

  const day1Date = currentEvent?.eventDatesList?.[0] || '2027-01-05';
  const day2Date = currentEvent?.eventDatesList?.[1] || '2027-01-06';
  const day1Attendance = dayWiseAttendance.find((d) => d.date === day1Date)?.count || 0;
  const day2Attendance = dayWiseAttendance.find((d) => d.date === day2Date)?.count || 0;

  const day1ParticipantSet = new Set(
    (attendancePresentAgg.find((d) => d.date === day1Date || d._id === day1Date)?.uniqueParticipants || []).map(String)
  );
  const day2ParticipantSet = new Set(
    (attendancePresentAgg.find((d) => d.date === day2Date || d._id === day2Date)?.uniqueParticipants || []).map(String)
  );

  let presentBothDaysCount = 0;
  let presentOneDayOnlyCount = 0;
  let absentBothDaysCount = 0;
  let certificateEligible = 0;

  for (const p of matchingParticipants) {
    const pid = String(p._id);
    const d1 = day1ParticipantSet.has(pid);
    const d2 = day2ParticipantSet.has(pid);
    const pDates = [];
    if (d1) pDates.push(day1Date);
    if (d2) pDates.push(day2Date);
    if (d1 && d2) presentBothDaysCount += 1;
    else if (d1 || d2) presentOneDayOnlyCount += 1;
    else absentBothDaysCount += 1;

    if (evaluateAttendanceDatesEligibility(p, pDates, currentEvent).eligible) {
      certificateEligible += 1;
    }
  }

  const methodCounts = toMap(attendanceMethodAgg);
  const qrAttendanceCount = methodCounts.qr || 0;
  const manualAttendanceCount = methodCounts.manual || 0;
  const excelAttendanceCount = methodCounts.excel || 0;
  const certificatesDownloadedTotal = certDownloadAgg[0]?.totalDownloads || 0;
  const certificatesDownloadedUnique = certDownloadAgg[0]?.uniqueDownloaded || 0;
  const unlockStatus = getCertificateUnlockStatus(currentEvent);

  const confirmedParticipants = statusCounts.Confirmed || 0;
  const pendingRegistrations = statusCounts['Pending Review'] || 0;
  const verifiedRegistrations = confirmedParticipants;
  const totalExpectedParticipants =
    currentEvent?.maxParticipants > 0
      ? currentEvent.maxParticipants
      : confirmedParticipants;
  const notYetEligibleCount = Math.max(0, matchingParticipants.length - certificateEligible);

  const emailAttempted = emailSentCount + emailFailedBouncedCount;
  const emailDeliverySuccessRate =
    emailAttempted > 0
      ? Math.round((emailSentCount / emailAttempted) * 1000) / 10
      : 100;

  // Registration vs Attendance by top states
  const stateAttendedMap = new Map();
  matchingParticipants.forEach((p) => {
    if (uniqueAttendedSet.has(String(p._id))) {
      const st = p.state || 'Unknown';
      stateAttendedMap.set(st, (stateAttendedMap.get(st) || 0) + 1);
    }
  });
  const registrationVsAttendance = stateAgg.slice(0, 8).map((r) => ({
    state: r._id,
    registered: r.count,
    attended: stateAttendedMap.get(r._id) || 0,
  }));

  const ageLabels = {
    10: '10–17 yrs',
    18: '18–29 yrs',
    30: '30–44 yrs',
    45: '45–59 yrs',
    60: '60+ yrs',
  };

  const expLabels = {
    0: '0–1 yrs',
    2: '2–5 yrs',
    6: '6–10 yrs',
    11: '11–20 yrs',
    21: '21+ yrs',
  };

  res.json({
    success: true,
    data: {
      summary: {
        totalRegistrations,
        todayRegistrations,
        verifiedRegistrations,
        pendingRegistrations,
        totalExpectedParticipants,
        checkedInParticipants: uniqueAttendedSet.size,
        day1Attendance,
        day2Attendance,
        presentBothDaysCount,
        presentOneDayOnlyCount,
        absentBothDaysCount,
        qrAttendanceCount,
        manualAttendanceCount,
        excelAttendanceCount,
        confirmedParticipants,
        certificateEligible,
        notYetEligibleCount,
        certificatesIssued,
        certificatesRevoked,
        certificatesDownloadedTotal,
        certificatesDownloadedUnique,
        certificateUnlocked: unlockStatus.unlocked,
        certificateUnlockAtIso: unlockStatus.unlockAtIso,
        emailDeliverySuccessRate,
        maleCount: genderCounts.Male || 0,
        femaleCount: genderCounts.Female || 0,
        otherGenderCount: genderCounts.Other || 0,
        physicallyFitYes: fitCounts.Yes || 0,
        physicallyFitNo: fitCounts.No || 0,
        ownRiskYes: riskCounts.Yes || 0,
        ownRiskNo: riskCounts.No || 0,
        totalUniqueAttendance: uniqueAttendedSet.size,
        totalAttendanceMarks: dayWiseAttendance.reduce((s, d) => s + d.count, 0),
        openQueriesCount,
      },
      registrationsOverTime: regOverTimeAgg.map((r) => ({ date: r._id, count: r.count })),
      byState: stateAgg.map((r) => ({ state: r._id, count: r.count })),
      byDistrict: districtAgg.map((r) => ({
        state: r._id.state,
        district: r._id.district,
        count: r.count,
      })),
      categoryDistribution: categoryAgg.map((r) => ({
        category: r._id || 'Other',
        count: r.count,
      })),
      ageDistribution: ageAgg.map((b) => ({
        range: ageLabels[b._id] || String(b._id),
        count: b.count,
      })),
      experienceDistribution: expAgg.map((b) => ({
        range: expLabels[b._id] || String(b._id),
        count: b.count,
      })),
      dayWiseAttendance,
      registrationVsAttendance,
      certificateProgress: {
        eligible: certificateEligible,
        notEligible: notYetEligibleCount,
        issued: certificatesIssued,
        pending: Math.max(0, certificateEligible - certificatesIssued),
        revoked: certificatesRevoked,
        downloadedTotal: certificatesDownloadedTotal,
        downloadedUnique: certificatesDownloadedUnique,
      },
      filterOptions: {
        states: allStates.filter(Boolean).sort(),
        events: allEvents,
      },
      recentAuditLogs,
    },
  });
});

export const exportReportsCsv = asyncHandler(async (_req, res) => {
  const [total, byState, byGender, attendance] = await Promise.all([
    Participant.countDocuments(),
    Participant.aggregate([
      { $group: { _id: '$state', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Participant.aggregate([
      { $group: { _id: '$gender', count: { $sum: 1 } } },
    ]),
    Attendance.aggregate([
      { $match: { status: 'Present' } },
      { $group: { _id: '$attendanceDate', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const lines = ['Section,Category,Count'];
  lines.push(`Summary,Total Registrations,${total}`);
  byGender.forEach((g) => lines.push(`Gender,"${g._id}",${g.count}`));
  byState.forEach((s) => lines.push(`State,"${s._id}",${s.count}`));
  attendance.forEach((a) => lines.push(`Attendance,${a._id},${a.count}`));

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="ShankhaNaadam-Analytics-Report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv"`
  );
  res.send(`\uFEFF${lines.join('\r\n')}`);
});

export const getSiteViews = asyncHandler(async (_req, res) => {
  const counter = await Counter.findById('site_views').lean();
  res.json({
    success: true,
    data: { views: Number(counter?.seq || 0) },
  });
});

export const getPublicRegistrationCount = asyncHandler(async (_req, res) => {
  const count = await Participant.countDocuments({
    registrationStatus: { $ne: 'Cancelled' },
  });
  res.json({
    success: true,
    data: { count },
  });
});

export const incrementSiteViews = asyncHandler(async (req, res) => {
  const visitorId = String(req.body?.visitorId || '').trim().slice(0, 120);
  let shouldIncrement = false;

  if (visitorId) {
    try {
      await SiteVisitor.create({ visitorId });
      shouldIncrement = true;
    } catch (err) {
      if (err?.code !== 11000) {
        throw err;
      }
    }
  }

  const counter = shouldIncrement
    ? await Counter.findOneAndUpdate(
        { _id: 'site_views' },
        { $inc: { seq: 1 } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ).lean()
    : await Counter.findById('site_views').lean();

  res.json({
    success: true,
    data: { views: Number(counter?.seq || 0) },
  });
});

export const adminGetBackupStatus = asyncHandler(async (_req, res) => {
  const summary = await getBackupStatusSummary();
  res.json({ success: true, data: summary });
});

export const adminSyncBackups = asyncHandler(async (_req, res) => {
  const result = await syncAllParticipantsToBackups();
  res.json({ success: true, data: result });
});

export const adminSyncAllBackups = adminSyncBackups;
