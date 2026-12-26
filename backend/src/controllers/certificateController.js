import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import Attendance from '../models/Attendance.js';
import Certificate from '../models/Certificate.js';
import Event from '../models/Event.js';
import Participant from '../models/Participant.js';
import EmailLog from '../models/EmailLog.js';
import { sendBulkOrScheduledEmails } from '../services/emailService.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { recordAudit } from '../utils/audit.js';
import {
  createPdfDownloadToken,
  verifyPdfDownloadToken,
} from '../utils/crypto.js';
import {
  buildParticipantIdMatcher,
  generateNextCertificateNumber,
} from '../services/idGeneratorService.js';
import { generateCertificatePdfBuffer } from '../services/certificatePdfService.js';
import { detectPdfSignature } from '../middleware/upload.js';
import {
  loadCertificateTemplateBuffer,
  removeCertificateTemplatePdf,
  saveCertificateTemplatePdf,
} from '../services/storageService.js';
import {
  evaluateAttendanceDatesEligibility,
  evaluateParticipantEligibilityFromDb,
  getCertificateUnlockStatus,
} from '../services/certificateEligibilityService.js';

function createVerificationCode() {
  return crypto.randomBytes(12).toString('hex').toUpperCase();
}

async function resolveCertPdfAccess(req, certificate) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const queryJwt = typeof req.query?.authToken === 'string' ? req.query.authToken : '';
  const jwtStr = bearer || queryJwt;

  if (jwtStr) {
    try {
      const decoded = jwt.verify(jwtStr, env.jwtSecret);
      const admin = await Admin.findById(decoded.sub).lean();
      if (admin && admin.isActive) return { authorized: true, isAdmin: true };
    } catch {
      // Fall through to token check
    }
  }

  const token = typeof req.query?.token === 'string' ? req.query.token : '';
  if (token && verifyPdfDownloadToken(certificate.certificateNumber, token)) {
    return { authorized: true, isAdmin: false };
  }

  return { authorized: false, isAdmin: false };
}

/* ==========================================================================
   ADMIN CERTIFICATE MANAGEMENT
   ========================================================================== */

export const adminListCertificates = asyncHandler(async (req, res) => {
  const statusQuery = String(req.query.status || '').trim();
  const searchQuery = String(req.query.search || '').trim();
  const searchLower = searchQuery.toLowerCase();

  const certFilter = {};
  if (statusQuery && ['Issued', 'Revoked'].includes(statusQuery)) {
    certFilter.status = statusQuery;
  }
  if (searchQuery) {
    const rx = new RegExp(
      searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    certFilter.$or = [
      { certificateNumber: rx },
      { participantId: rx },
      { verificationCode: rx },
    ];
  }

  const [
    currentEvent,
    certificates,
    allCertificates,
    presentAttendanceRows,
    issuedCount,
    revokedCount,
    failedDeliveries,
  ] = await Promise.all([
    Event.findOne({ isCurrent: true }).lean(),
    Certificate.find(certFilter)
      .populate(
        'participant',
        'participantId surname fullName state district gender age email'
      )
      .sort({ issuedAt: -1 })
      .limit(300)
      .lean(),
    Certificate.find()
      .populate(
        'participant',
        'participantId surname fullName state district gender age registrationStatus email'
      )
      .lean(),
    Attendance.find({ status: 'Present' }).sort({ attendanceDate: 1 }).lean(),
    Certificate.countDocuments({ status: 'Issued' }),
    Certificate.countDocuments({ status: 'Revoked' }),
    EmailLog.find({ category: 'Certificate', status: { $in: ['Failed', 'Bounced'] } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
  ]);

  const datesByParticipant = new Map();
  for (const row of presentAttendanceRows) {
    const pid = String(row.participant);
    if (!datesByParticipant.has(pid)) datesByParticipant.set(pid, []);
    const list = datesByParticipant.get(pid);
    if (!list.includes(row.attendanceDate)) list.push(row.attendanceDate);
  }

  const attendedParticipantIds = Array.from(datesByParticipant.keys());

  const [presentDocs, totalParticipantsCount] = await Promise.all([
    Participant.find({
      _id: { $in: attendedParticipantIds },
    })
      .select(
        'participantId surname fullName state district gender age registrationStatus certificateEligible'
      )
      .sort({ participantId: 1 })
      .lean(),
    Participant.countDocuments({ registrationStatus: 'Confirmed' }),
  ]);

  const certByParticipantId = new Map();
  for (const c of allCertificates) {
    const pid = String(c.participant?._id || c.participant);
    certByParticipantId.set(pid, c);
  }

  const eligibleBothDaysDocs = presentDocs.filter((p) => {
    const pDates = datesByParticipant.get(String(p._id)) || [];
    return evaluateAttendanceDatesEligibility(p, pDates, currentEvent).eligible;
  });

  const confirmedAttendedCount = eligibleBothDaysDocs.length;
  const oneDayOnlyCount = presentDocs.filter((p) => {
    const pDates = datesByParticipant.get(String(p._id)) || [];
    return p.registrationStatus === 'Confirmed' && pDates.length === 1;
  }).length;
  const existingConfirmedTotal = eligibleBothDaysDocs.filter((p) =>
    certByParticipantId.has(String(p._id))
  ).length;
  const totalDownloadsCount = allCertificates.reduce(
    (sum, c) => sum + (Number(c.downloadCount) || 0),
    0
  );
  const downloadedCertificatesCount = allCertificates.filter(
    (c) => (Number(c.downloadCount) || 0) > 0
  ).length;

  const seenParticipantIds = new Set();
  const mergedRoster = [];

  for (const p of presentDocs) {
    const pid = String(p._id);
    seenParticipantIds.add(pid);
    const cert = certByParticipantId.get(pid) || null;
    const pDates = datesByParticipant.get(pid) || cert?.attendedDates || [];
    const eligEval = evaluateAttendanceDatesEligibility(p, pDates, currentEvent);
    const status = cert
      ? cert.status
      : eligEval.eligible
      ? 'Pending'
      : p.registrationStatus === 'Confirmed'
      ? 'Partial (1 Day)'
      : p.registrationStatus;
    mergedRoster.push({
      _id: cert?._id || p._id,
      certificateId: cert?._id || null,
      participantMongoId: p._id,
      participantId: p.participantId,
      participant: {
        _id: p._id,
        participantId: p.participantId,
        surname: p.surname,
        fullName: p.fullName,
        state: p.state,
        district: p.district,
        gender: p.gender,
        age: p.age,
        registrationStatus: p.registrationStatus,
      },
      attendedDates: pDates,
      eligibleForCertificate: eligEval.eligible,
      missingDates: eligEval.missingDates,
      certificateNumber: cert?.certificateNumber || '',
      verificationCode: cert?.verificationCode || '',
      downloadCount: cert?.downloadCount || 0,
      pdfDownloadToken: cert
        ? createPdfDownloadToken(cert.certificateNumber, 900)
        : '',
      issuedAt: cert?.issuedAt || null,
      status,
    });
  }

  for (const cert of allCertificates) {
    const pid = String(cert.participant?._id || cert.participant);
    if (seenParticipantIds.has(pid)) continue;
    mergedRoster.push({
      _id: cert._id,
      certificateId: cert._id,
      participantMongoId: cert.participant?._id || cert.participant,
      participantId: cert.participantId,
      participant: cert.participant || null,
      attendedDates: cert.attendedDates || [],
      certificateNumber: cert.certificateNumber,
      verificationCode: cert.verificationCode,
      pdfDownloadToken: createPdfDownloadToken(cert.certificateNumber, 900),
      issuedAt: cert.issuedAt || null,
      status: cert.status,
    });
  }

  const filteredPresent = mergedRoster.filter((entry) => {
    if (statusQuery && ['Pending', 'Issued', 'Revoked'].includes(statusQuery)) {
      if (entry.status !== statusQuery) return false;
    }
    if (searchLower) {
      const haystack = [
        entry.participantId,
        entry.participant?.surname,
        entry.participant?.fullName,
        entry.participant?.district,
        entry.participant?.state,
        entry.certificateNumber,
        entry.verificationCode,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchLower)) return false;
    }
    return true;
  });

  const statusRank = { Pending: 0, Issued: 1, Revoked: 2 };
  filteredPresent.sort((a, b) => {
    const ra = statusRank[a.status] ?? 3;
    const rb = statusRank[b.status] ?? 3;
    if (ra !== rb) return ra - rb;
    return String(a.participantId).localeCompare(String(b.participantId));
  });

  res.json({
    success: true,
    data: {
      items: certificates.map((c) => ({
        ...c,
        pdfDownloadToken: createPdfDownloadToken(c.certificateNumber, 900),
      })),
      presentParticipants: filteredPresent.slice(0, 500),
      failedDeliveries,
      summary: {
        eligibleAttendedCount: confirmedAttendedCount,
        oneDayOnlyCount,
        notYetEligibleCount: Math.max(0, totalParticipantsCount - confirmedAttendedCount),
        issuedCount,
        revokedCount,
        downloadedCertificatesCount,
        totalDownloadsCount,
        failedDeliveryCount: failedDeliveries.length,
        pendingIssuanceCount: Math.max(
          0,
          confirmedAttendedCount - existingConfirmedTotal
        ),
      },
    },
  });
});

export const adminIssueSingleCertificate = asyncHandler(async (req, res) => {
  const rawId = String(req.body.participantId || '').trim().toUpperCase();
  if (!rawId) {
    throw new AppError('Participant ID is required.', 400, 'VALIDATION_ERROR');
  }

  const matcher = buildParticipantIdMatcher(rawId);
  const participant = await Participant.findOne({
    participantId: matcher || rawId,
  });
  if (!participant) {
    throw new AppError(
      `No participant found with ID ${rawId}.`,
      404,
      'PARTICIPANT_NOT_FOUND'
    );
  }

  const eligibility = await evaluateParticipantEligibilityFromDb(participant);
  if (!eligibility.eligible) {
    throw new AppError(
      eligibility.reasonMessage,
      400,
      eligibility.reasonCode
    );
  }

  const existing = await Certificate.findOne({
    participant: participant._id,
    event: participant.eventId,
  });

  if (existing) {
    throw new AppError(
      `Certificate ${existing.certificateNumber} has already been created for ${rawId} (status: ${existing.status}).`,
      409,
      'CERTIFICATE_ALREADY_EXISTS'
    );
  }

  const certificateNumber = await generateNextCertificateNumber(participant.eventCode);
  const verificationCode = createVerificationCode();
  const attendedDates = eligibility.attendedDates;

  const cert = await Certificate.create({
    certificateNumber,
    verificationCode,
    participant: participant._id,
    participantId: participant.participantId,
    event: participant.eventId,
    eventCode: participant.eventCode,
    attendedDates,
    status: 'Issued',
    issuedBy: req.admin._id,
    issuedByName: req.admin.name,
    issuedAt: new Date(),
  });

  await recordAudit({
    req,
    action: 'CERTIFICATE_ISSUED',
    resourceType: 'Certificate',
    resourceId: cert.certificateNumber,
    summary: `Issued certificate ${cert.certificateNumber} for ${participant.participantId}.`,
  });

  res.status(201).json({
    success: true,
    data: {
      ...cert.toObject(),
      pdfDownloadToken: createPdfDownloadToken(cert.certificateNumber, 900),
    },
  });
});

export const adminIssueBulkCertificates = asyncHandler(async (req, res) => {
  const [currentEvent, presentRows] = await Promise.all([
    getCurrentEventDoc(),
    Attendance.find({ status: 'Present' }).sort({ attendanceDate: 1 }).lean(),
  ]);

  const datesByParticipant = new Map();
  for (const row of presentRows) {
    const pid = String(row.participant);
    if (!datesByParticipant.has(pid)) datesByParticipant.set(pid, []);
    const list = datesByParticipant.get(pid);
    if (!list.includes(row.attendanceDate)) list.push(row.attendanceDate);
  }

  const candidateParticipants = await Participant.find({
    _id: { $in: Array.from(datesByParticipant.keys()) },
    registrationStatus: 'Confirmed',
  }).lean();

  const eligibleParticipants = candidateParticipants.filter((p) => {
    const pDates = datesByParticipant.get(String(p._id)) || [];
    return evaluateAttendanceDatesEligibility(p, pDates, currentEvent).eligible;
  });

  const existingCerts = await Certificate.find({
    participant: { $in: eligibleParticipants.map((p) => p._id) },
  }).lean();
  const alreadySet = new Set(existingCerts.map((c) => `${c.participant}_${c.event}`));

  const newlyIssued = [];
  let skippedCount = 0;

  for (const p of eligibleParticipants) {
    const key = `${p._id}_${p.eventId}`;
    if (alreadySet.has(key)) {
      skippedCount += 1;
      continue;
    }

    const certificateNumber = await generateNextCertificateNumber(p.eventCode);
    const created = await Certificate.create({
      certificateNumber,
      verificationCode: createVerificationCode(),
      participant: p._id,
      participantId: p.participantId,
      event: p.eventId,
      eventCode: p.eventCode,
      attendedDates: datesByParticipant.get(String(p._id)) || [],
      status: 'Issued',
      issuedBy: req.admin._id,
      issuedByName: req.admin.name,
      issuedAt: new Date(),
    });
    newlyIssued.push(created);
  }

  await recordAudit({
    req,
    action: 'CERTIFICATES_BULK_ISSUED',
    resourceType: 'Certificate',
    resourceId: `bulk:${newlyIssued.length}`,
    summary: `Bulk issued ${newlyIssued.length} participation certificates (${skippedCount} already existed).`,
  });

  res.status(201).json({
    success: true,
    data: {
      issuedCount: newlyIssued.length,
      skippedCount,
      newlyIssued,
    },
  });
});

export const adminUpdateCertificateStatus = asyncHandler(async (req, res) => {
  const { status, revokeReason = '' } = req.body;
  if (!['Issued', 'Revoked'].includes(status)) {
    throw new AppError('Status must be Issued or Revoked.', 400, 'INVALID_STATUS');
  }

  const cert = await Certificate.findById(req.params.id);
  if (!cert) {
    throw new AppError('Certificate not found.', 404, 'CERTIFICATE_NOT_FOUND');
  }

  cert.status = status;
  if (status === 'Revoked') {
    cert.revokedBy = req.admin._id;
    cert.revokedByName = req.admin.name;
    cert.revokedAt = new Date();
    cert.revokeReason = String(revokeReason).trim() || 'Revoked by organizer';
  } else {
    cert.revokeReason = '';
    cert.revokedAt = undefined;
  }
  await cert.save();

  await recordAudit({
    req,
    action: status === 'Revoked' ? 'CERTIFICATE_REVOKED' : 'CERTIFICATE_RESTORED',
    resourceType: 'Certificate',
    resourceId: cert.certificateNumber,
    summary: `Updated certificate ${cert.certificateNumber} status to ${status}.`,
  });

  res.json({ success: true, data: cert });
});

async function getCurrentEventDoc() {
  return (
    (await Event.findOne({ isCurrent: true })) ||
    (await Event.findOne().sort({ year: -1 }))
  );
}

function serializeTemplateInfo(eventDoc) {
  const meta = eventDoc?.customCertificatePdf;
  const hasCustomPdf = Boolean(meta && meta.storageType);
  return {
    hasCustomPdf,
    eventCode: eventDoc?.eventCode || 'SN27',
    eventName: eventDoc?.eventName || 'Shankha Naadam – National Conch Blowing Festival 2027',
    originalName: hasCustomPdf ? meta.originalName || meta.filename : '',
    size: hasCustomPdf ? meta.size || 0 : 0,
    uploadedByName: hasCustomPdf ? meta.uploadedByName || '' : '',
    uploadedAt: hasCustomPdf ? meta.uploadedAt || null : null,
  };
}

export const adminGetCertificateTemplateInfo = asyncHandler(async (_req, res) => {
  const eventDoc = await getCurrentEventDoc();
  res.json({
    success: true,
    data: serializeTemplateInfo(eventDoc),
  });
});

export const adminViewCertificateTemplatePdf = asyncHandler(async (req, res) => {
  const eventDoc = await getCurrentEventDoc();
  const customMeta = eventDoc?.customCertificatePdf;
  const requestedLang = typeof req.query?.lang === 'string' ? req.query.lang : 'en';

  let pdfBuffer = null;
  let downloadFilename = 'ShankhaNaadam-2027-Certificate-Preview.pdf';

  if (customMeta?.storageType) {
    pdfBuffer = await loadCertificateTemplateBuffer(customMeta);
    if (pdfBuffer && customMeta.originalName) {
      downloadFilename = customMeta.originalName.replace(/[^A-Za-z0-9._-]/g, '_');
    }
  }

  if (!pdfBuffer) {
    const sampleCert = {
      certificateNumber: `${eventDoc?.eventCode || 'SN27'}-CERT-SAMPLE`,
      verificationCode: 'SAMPLEVERIFICATION2027',
      attendedDates: eventDoc?.eventDatesList || ['2027-01-05', '2027-01-06'],
      issuedAt: new Date(),
    };
    const sampleParticipant = {
      participantId: `${eventDoc?.eventCode || 'SN27'}-A0001`,
      surname: 'Sample',
      fullName: 'Participant Name',
      district: 'Nandyal',
      state: 'Andhra Pradesh',
      photo: null,
    };
    pdfBuffer = await generateCertificatePdfBuffer(
      sampleCert,
      sampleParticipant,
      eventDoc?.toObject?.() || eventDoc || null,
      requestedLang
    );
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${downloadFilename}"`);
  res.setHeader('Content-Length', pdfBuffer.length);
  res.setHeader('Cache-Control', 'no-store');
  res.send(pdfBuffer);
});

export const adminUploadCertificateTemplatePdf = asyncHandler(async (req, res) => {
  if (!req.file || !req.file.buffer) {
    throw new AppError(
      'Please choose a PDF (.pdf) file to upload.',
      400,
      'PDF_FILE_REQUIRED'
    );
  }

  if (!detectPdfSignature(req.file.buffer)) {
    throw new AppError(
      'Uploaded file is not a valid PDF document.',
      400,
      'INVALID_CERTIFICATE_PDF'
    );
  }

  const eventDoc = await getCurrentEventDoc();
  if (!eventDoc) {
    throw new AppError('No active event configured to attach certificate PDF.', 404, 'EVENT_NOT_FOUND');
  }

  const previousMeta = eventDoc.customCertificatePdf?.storageType
    ? { ...eventDoc.customCertificatePdf.toObject?.() || eventDoc.customCertificatePdf }
    : null;

  const saved = await saveCertificateTemplatePdf(req.file.buffer, req.file.originalname);

  eventDoc.customCertificatePdf = {
    ...saved,
    uploadedByName: req.admin.name,
    uploadedAt: new Date(),
  };
  await eventDoc.save();

  if (previousMeta) {
    await removeCertificateTemplatePdf(previousMeta);
  }

  await recordAudit({
    req,
    action: 'CERTIFICATE_TEMPLATE_UPLOADED',
    resourceType: 'Event',
    resourceId: eventDoc.eventCode,
    summary: `Uploaded custom certificate PDF "${saved.originalName}" for ${eventDoc.eventCode}.`,
  });

  res.status(201).json({
    success: true,
    message: 'Certificate PDF uploaded successfully and will be sent to participants.',
    data: serializeTemplateInfo(eventDoc),
  });
});

export const adminResetCertificateTemplatePdf = asyncHandler(async (req, res) => {
  const eventDoc = await getCurrentEventDoc();
  if (!eventDoc) {
    throw new AppError('No active event configured.', 404, 'EVENT_NOT_FOUND');
  }

  const previousMeta = eventDoc.customCertificatePdf?.storageType
    ? { ...eventDoc.customCertificatePdf.toObject?.() || eventDoc.customCertificatePdf }
    : null;

  eventDoc.customCertificatePdf = {
    storageType: '',
    filename: '',
    originalName: '',
    path: '',
    url: '',
    publicId: '',
    size: 0,
    uploadedByName: '',
    uploadedAt: undefined,
  };
  await eventDoc.save();

  if (previousMeta) {
    await removeCertificateTemplatePdf(previousMeta);
  }

  await recordAudit({
    req,
    action: 'CERTIFICATE_TEMPLATE_RESET',
    resourceType: 'Event',
    resourceId: eventDoc.eventCode,
    summary: `Restored default auto-generated certificate PDF for ${eventDoc.eventCode}.`,
  });

  res.json({
    success: true,
    message: 'Restored default auto-generated certificate PDF.',
    data: serializeTemplateInfo(eventDoc),
  });
});

/* ==========================================================================
   PUBLIC QR VERIFICATION & SELF-SERVICE CERTIFICATE DOWNLOAD
   ========================================================================== */

export const verifyCertificatePublic = asyncHandler(async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!code) {
    throw new AppError('Verification code or certificate number is required.', 400, 'VALIDATION_ERROR');
  }

  const cert = await Certificate.findOne({
    $or: [{ verificationCode: code }, { certificateNumber: code }],
  })
    .populate('participant', 'participantId surname fullName state district')
    .populate('event', 'eventName venue year')
    .lean();

  if (!cert || !cert.participant) {
    return res.status(404).json({
      success: false,
      code: 'CERTIFICATE_NOT_FOUND',
      message: 'No participation certificate matches the provided code.',
      data: { valid: false },
    });
  }

  const isIssued = cert.status === 'Issued';

  // Strictly return non-sensitive public verification fields only
  res.json({
    success: true,
    data: {
      valid: isIssued,
      status: cert.status,
      certificateNumber: cert.certificateNumber,
      verificationCode: cert.verificationCode,
      participantId: cert.participantId,
      participantName: `${cert.participant.surname} ${cert.participant.fullName}`,
      state: cert.participant.state,
      district: cert.participant.district,
      eventName:
        cert.event?.eventName || 'Shankha Naadam – National Conch Blowing Festival 2027',
      venue: cert.event?.venue || 'Srisailam, Andhra Pradesh, India',
      attendedDates: cert.attendedDates,
      issuedAt: cert.issuedAt,
      revokeReason: isIssued ? undefined : cert.revokeReason,
    },
  });
});

export const lookupParticipantCertificate = asyncHandler(async (req, res) => {
  const participantId = String(req.body.participantId || '').trim().toUpperCase();
  const certificateName = String(req.body.certificateName || req.body.fullName || '').trim();
  const mobileNumber = String(req.body.mobileNumber || '').replace(/\D/g, '');
  const dateOfBirth = String(req.body.dateOfBirth || '').trim();

  if (!participantId || !/^\d{10}$/.test(mobileNumber) || !dateOfBirth) {
    throw new AppError(
      'Participant ID, 10-digit Mobile Number, and Date of Birth are all required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const participant = await Participant.findOne({
    participantId,
    mobileNumber,
  }).lean();

  if (!participant) {
    throw new AppError(
      'No matching registration found for the provided Participant ID and mobile number.',
      404,
      'PARTICIPANT_NOT_FOUND'
    );
  }

  const storedDob = new Date(participant.dateOfBirth).toISOString().slice(0, 10);
  if (storedDob !== dateOfBirth) {
    throw new AppError(
      'Provided Date of Birth does not match our registration records.',
      403,
      'VERIFICATION_MISMATCH'
    );
  }

  const eligibility = await evaluateParticipantEligibilityFromDb(participant);
  const unlockStatus = getCertificateUnlockStatus(eligibility.event);

  if (!unlockStatus.unlocked) {
    throw new AppError(
      `Certificates will become available after the event eligibility verification window (${unlockStatus.unlockAtIstLabel}).`,
      403,
      'CERTIFICATE_NOT_YET_AVAILABLE'
    );
  }

  if (!eligibility.eligible) {
    throw new AppError(
      eligibility.reasonMessage,
      403,
      eligibility.reasonCode
    );
  }

  let cert = await Certificate.findOne({
    participant: participant._id,
    event: participant.eventId,
  }).lean();

  if (!cert) {
    // Auto-generate canonical certificate for verified both-day attendee after release unlock
    const certificateNumber = await generateNextCertificateNumber(participant.eventCode);
    const systemAdmin = await Admin.findOne({ role: 'Super Admin', isActive: true }).lean();
    cert = (
      await Certificate.create({
        certificateNumber,
        verificationCode: createVerificationCode(),
        participant: participant._id,
        participantId: participant.participantId,
        event: participant.eventId,
        eventCode: participant.eventCode,
        attendedDates: eligibility.attendedDates,
        status: 'Issued',
        issuedBy: systemAdmin?._id || participant._id,
        issuedByName: systemAdmin?.name || 'Automated Eligibility Release',
        issuedAt: new Date(),
      })
    ).toObject();
  }

  if (cert.status !== 'Issued') {
    throw new AppError(
      `This certificate (${cert.certificateNumber}) is currently ${cert.status}.`,
      403,
      'CERTIFICATE_REVOKED'
    );
  }

  const printedName =
    certificateName || `${participant.surname} ${participant.fullName}`.trim();
  const token = createPdfDownloadToken(cert.certificateNumber, 900);
  const nameQuery = certificateName
    ? `&name=${encodeURIComponent(certificateName)}`
    : '';
  res.json({
    success: true,
    data: {
      certificateNumber: cert.certificateNumber,
      verificationCode: cert.verificationCode,
      participantId: cert.participantId,
      participantName: printedName,
      attendedDates: cert.attendedDates,
      issuedAt: cert.issuedAt,
      pdfDownloadToken: token,
      pdfDownloadUrl: `/api/certificates/${cert.certificateNumber}/pdf?token=${encodeURIComponent(
        token
      )}${nameQuery}`,
    },
  });
});

export const downloadCertificatePdf = asyncHandler(async (req, res) => {
  const idParam = String(req.params.id || '').trim();
  const upper = idParam.toUpperCase();

  let cert = await Certificate.findOne({
    $or: [{ certificateNumber: upper }, { verificationCode: upper }],
  }).lean();

  if (!cert && /^[0-9a-f]{24}$/i.test(idParam)) {
    cert = await Certificate.findById(idParam).lean();
  }

  if (!cert) {
    throw new AppError('Certificate not found.', 404, 'CERTIFICATE_NOT_FOUND');
  }

  if (cert.status !== 'Issued') {
    throw new AppError(
      'This certificate has been revoked and cannot be downloaded.',
      403,
      'CERTIFICATE_REVOKED'
    );
  }

  const access = await resolveCertPdfAccess(req, cert);
  if (!access.authorized) {
    throw new AppError(
      'Valid certificate download token or admin authentication is required.',
      401,
      'CERTIFICATE_PDF_UNAUTHORIZED'
    );
  }

  const [participant, eventInfo] = await Promise.all([
    Participant.findById(cert.participant).lean(),
    Event.findById(cert.event).lean(),
  ]);

  if (!participant) {
    throw new AppError('Associated participant not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }

  if (!access.isAdmin) {
    const unlockStatus = getCertificateUnlockStatus(eventInfo);
    if (!unlockStatus.unlocked) {
      throw new AppError(
        `Certificates will become available after ${unlockStatus.unlockAtIstLabel}.`,
        403,
        'CERTIFICATE_NOT_YET_AVAILABLE'
      );
    }

    const eligibility = await evaluateParticipantEligibilityFromDb(participant, eventInfo);
    if (!eligibility.eligible) {
      throw new AppError(eligibility.reasonMessage, 403, eligibility.reasonCode);
    }
  }

  const requestedLang = typeof req.query?.lang === 'string' ? req.query.lang : 'en';
  const requestedName =
    typeof req.query?.name === 'string' ? req.query.name.trim().slice(0, 140) : '';
  let pdfBuffer = null;
  if (eventInfo?.customCertificatePdf?.storageType) {
    pdfBuffer = await loadCertificateTemplateBuffer(eventInfo.customCertificatePdf);
  }
  if (!pdfBuffer) {
    pdfBuffer = await generateCertificatePdfBuffer(
      cert,
      participant,
      eventInfo,
      requestedLang,
      requestedName
    );
  }

  if (!access.isAdmin) {
    await Certificate.updateOne(
      { _id: cert._id },
      { $inc: { downloadCount: 1 }, $set: { lastDownloadedAt: new Date() } }
    ).catch(() => {});
  }
  const safeCertNo = cert.certificateNumber.replace(/[^A-Za-z0-9_-]/g, '');

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="ShankhaNaadam-${safeCertNo}.pdf"`
  );
  res.setHeader('Content-Length', pdfBuffer.length);
  res.setHeader('Cache-Control', 'no-store');
  res.send(pdfBuffer);
});

export const adminUpdateCertificateTemplateConfig = asyncHandler(async (req, res) => {
  const currentEvent =
    (await Event.findOne({ isCurrent: true })) ||
    (await Event.findOne().sort({ year: -1 }));
  if (!currentEvent) {
    throw new AppError('No active event found.', 404, 'EVENT_NOT_FOUND');
  }

  const allowed = ['heading', 'subheading', 'signatoryName', 'signatoryTitle', 'sealText', 'footerNote'];
  const nextConfig = { ...(currentEvent.certificateTemplateConfig?.toObject?.() || currentEvent.certificateTemplateConfig || {}) };
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      nextConfig[key] = String(req.body[key]).trim();
    }
  }
  currentEvent.certificateTemplateConfig = nextConfig;
  await currentEvent.save();

  await recordAudit({
    req,
    action: 'CERTIFICATE_TEMPLATE_CONFIG_UPDATED',
    resourceType: 'Certificate',
    resourceId: currentEvent.eventCode,
    summary: `Updated certificate template text configuration for ${currentEvent.eventCode}.`,
  });

  res.json({ success: true, data: currentEvent.certificateTemplateConfig });
});

export const adminUpdateCertificateApproval = asyncHandler(async (req, res) => {
  const { approvalStatus } = req.body || {};
  if (!['Pending Approval', 'Approved'].includes(approvalStatus)) {
    throw new AppError('Invalid approvalStatus.', 400, 'VALIDATION_ERROR');
  }

  const cert = await Certificate.findByIdAndUpdate(
    req.params.id,
    { $set: { approvalStatus } },
    { new: true }
  );
  if (!cert) throw new AppError('Certificate not found.', 404, 'CERTIFICATE_NOT_FOUND');

  await recordAudit({
    req,
    action: 'CERTIFICATE_APPROVAL_UPDATED',
    resourceType: 'Certificate',
    resourceId: cert.certificateNumber,
    summary: `Updated certificate ${cert.certificateNumber} approvalStatus to ${approvalStatus}.`,
  });

  res.json({ success: true, data: cert });
});

export const adminReissueCertificate = asyncHandler(async (req, res) => {
  const cert = await Certificate.findById(req.params.id);
  if (!cert) throw new AppError('Certificate not found.', 404, 'CERTIFICATE_NOT_FOUND');

  const previousCertNo = cert.certificateNumber;
  cert.certificateNumber = await generateNextCertificateNumber(cert.eventCode);
  cert.verificationCode = createVerificationCode();
  cert.status = 'Issued';
  cert.approvalStatus = 'Approved';
  cert.revision = (cert.revision || 1) + 1;
  cert.reissuedFrom = previousCertNo;
  cert.issuedBy = req.admin._id;
  cert.issuedByName = req.admin.name;
  cert.issuedAt = new Date();
  cert.revokedAt = undefined;
  cert.revokeReason = '';
  await cert.save();

  await recordAudit({
    req,
    action: 'CERTIFICATE_REISSUED',
    resourceType: 'Certificate',
    resourceId: cert.certificateNumber,
    summary: `Reissued certificate ${previousCertNo} as ${cert.certificateNumber} (rev ${cert.revision}).`,
  });

  res.json({
    success: true,
    data: {
      ...cert.toObject(),
      pdfDownloadToken: createPdfDownloadToken(cert.certificateNumber, 900),
    },
  });
});

export const adminDistributeCertificatesEmail = asyncHandler(async (req, res) => {
  const { certificateIds = [], subject, htmlBody } = req.body || {};
  const query = { status: 'Issued' };
  if (Array.isArray(certificateIds) && certificateIds.length > 0) {
    query._id = { $in: certificateIds };
  }

  const certs = await Certificate.find(query)
    .populate('participant')
    .limit(500);

  if (certs.length === 0) {
    throw new AppError('No issued certificates found for email distribution.', 400, 'EMPTY_AUDIENCE');
  }

  const currentEvent = await Event.findOne({ isCurrent: true }).lean();
  const recipients = certs
    .filter((c) => c.participant?.email)
    .map((c) => ({
      ...c.participant.toObject(),
      certificateNumber: c.certificateNumber,
    }));

  const result = await sendBulkOrScheduledEmails({
    recipients,
    subject: subject || 'Your Shankha Naadam 2027 Participation Certificate ({{certificateNumber}})',
    htmlBody:
      htmlBody ||
      '<p>Namaste <strong>{{fullName}}</strong>,</p><p>Your official participation certificate (<strong>{{certificateNumber}}</strong>) for <strong>{{eventName}}</strong> has been issued.</p><p>Participant ID: <strong>{{participantId}}</strong></p>',
    category: 'Certificate',
    eventName: currentEvent?.eventName || 'Shankha Naadam – National Conch Blowing Festival 2027',
    sentBy: req.admin._id,
    sentByName: req.admin.name,
  });

  await recordAudit({
    req,
    action: 'CERTIFICATES_EMAILED',
    resourceType: 'Certificate',
    resourceId: result.batchId,
    summary: `Distributed certificate notifications to ${result.count} participant(s).`,
  });

  res.json({
    success: true,
    data: {
      batchId: result.batchId,
      totalCount: result.count,
      sentCount: result.logs.filter((l) => l.status === 'Sent').length,
      failedCount: result.logs.filter((l) => l.status === 'Failed').length,
    },
  });
});
