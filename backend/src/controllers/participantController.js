import jwt from 'jsonwebtoken';
import Event from '../models/Event.js';
import Participant from '../models/Participant.js';
import Attendance from '../models/Attendance.js';
import Certificate from '../models/Certificate.js';
import Admin from '../models/Admin.js';
import { env } from '../config/env.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { registrationSchema } from '../utils/validationSchemas.js';
import {
  createPdfDownloadToken,
  hashAadhaar,
  maskAadhaar,
  verifyPdfDownloadToken,
} from '../utils/crypto.js';
import { detectImageSignature } from '../middleware/upload.js';
import {
  removeParticipantPhoto,
  saveParticipantPhoto,
} from '../services/storageService.js';
import { generateNextParticipantId } from '../services/idGeneratorService.js';
import { generateRegistrationPdfBuffer } from '../services/pdfService.js';
import { sendBulkOrScheduledEmails } from '../services/emailService.js';
import { enqueueParticipantBackup } from '../services/backupService.js';
import {
  ensureParticipantQrPayload,
  generateQrDataUrl,
  issueQrCredentials,
} from '../services/qrTokenService.js';
import {
  evaluateAttendanceDatesEligibility,
  getCertificateUnlockStatus,
} from '../services/certificateEligibilityService.js';

async function resolveActiveEvent(requestedCode) {
  let event = null;
  if (requestedCode) {
    event = await Event.findOne({ eventCode: requestedCode.toUpperCase() });
  } else {
    event = await Event.findOne({ isCurrent: true });
  }
  if (!event) {
    event = await Event.findOne().sort({ year: -1, createdAt: -1 });
  }
  if (!event) {
    throw new AppError(
      'No active festival event is currently configured. Please run seed setup or contact organizers.',
      503,
      'EVENT_NOT_CONFIGURED'
    );
  }
  if (event.registrationEnabled === false) {
    throw new AppError(
      `Registration is currently paused by organizers for ${event.eventName}.`,
      400,
      'REGISTRATION_DISABLED'
    );
  }
  if (!['upcoming', 'open', 'ongoing'].includes(event.status)) {
    throw new AppError(
      `Registration is currently closed for ${event.eventName} (status: ${event.status}).`,
      400,
      'REGISTRATION_CLOSED'
    );
  }
  if (event.registrationCloseDate && Date.now() > new Date(event.registrationCloseDate).getTime()) {
    throw new AppError(
      `Registration deadline has passed for ${event.eventName}.`,
      400,
      'REGISTRATION_DEADLINE_PASSED'
    );
  }
  if (event.maxParticipants > 0) {
    const activeCount = await Participant.countDocuments({
      eventId: event._id,
      registrationStatus: { $in: ['Confirmed', 'Pending Review'] },
    });
    if (activeCount >= event.maxParticipants) {
      throw new AppError(
        `Participant registration capacity (${event.maxParticipants}) has been reached.`,
        400,
        'CAPACITY_REACHED'
      );
    }
  }
  return event;
}

export const registerParticipant = asyncHandler(async (req, res) => {
  if (!req.file || !req.file.buffer) {
    throw new AppError(
      'Participant photograph (PNG or JPG) is required.',
      400,
      'PHOTO_REQUIRED'
    );
  }

  const detectedMime = detectImageSignature(req.file.buffer);
  if (!detectedMime || !['image/png', 'image/jpeg'].includes(detectedMime)) {
    throw new AppError(
      'Invalid photograph file content. Only genuine PNG or JPG/JPEG images are accepted.',
      400,
      'INVALID_PHOTO_SIGNATURE'
    );
  }

  const parsed = registrationSchema.parse(req.body);
  const event = await resolveActiveEvent(parsed.eventCode);

  const dobDate = new Date(parsed.dob);
  const fullNameNormalized = parsed.fullName.trim().toLowerCase();
  const aadhaarHash = hashAadhaar(parsed.aadhaar);
  const aadhaarMasked = maskAadhaar(parsed.aadhaar);

  // Duplicate Policy Check 1: Same Aadhaar within same event
  const existingByAadhaar = await Participant.findOne({
    eventId: event._id,
    aadhaarHash,
  }).lean();

  if (existingByAadhaar) {
    throw new AppError(
      'A participant with this Aadhaar number is already registered for this festival edition.',
      409,
      'DUPLICATE_AADHAAR'
    );
  }

  // Duplicate Policy Check 2: Same person sharing a mobile number (same mobile + fullName + DOB)
  const existingSamePerson = await Participant.findOne({
    eventId: event._id,
    mobileNumber: parsed.mobile,
    fullNameNormalized,
    dateOfBirth: dobDate,
  }).lean();

  if (existingSamePerson) {
    throw new AppError(
      'A registration already exists with the same full name, date of birth, and mobile number. If registering a family member with the same mobile number, ensure their name and Aadhaar details belong to that person.',
      409,
      'DUPLICATE_PARTICIPANT'
    );
  }

  // Persist photograph securely before atomic ID issuance
  const photoMeta = await saveParticipantPhoto(req.file.buffer, detectedMime);
  const qrCreds = issueQrCredentials(event.eventCode);

  let participant;
  try {
    const participantId = await generateNextParticipantId(event.eventCode);

    participant = await Participant.create({
      participantId,
      eventId: event._id,
      eventCode: event.eventCode,
      surname: parsed.surname,
      fullName: parsed.fullName,
      fullNameNormalized,
      dateOfBirth: dobDate,
      age: parsed.age,
      gender: parsed.gender,
      bloodGroup: parsed.bloodGroup || '',
      mobileNumber: parsed.mobile,
      email: parsed.email,
      aadhaarMasked,
      aadhaarHash,
      qrTokenHash: qrCreds.qrTokenHash,
      qrTokenEncrypted: qrCreds.qrTokenEncrypted,
      qrStatus: qrCreds.qrStatus,
      qrIssuedAt: qrCreds.qrIssuedAt,
      photo: photoMeta,
      state: parsed.state,
      district: parsed.district,
      city: parsed.city,
      address: parsed.address,
      experienceLevel: parsed.experienceLevel,
      yearsOfExperience: parsed.yearsOfExperience,
      emergencyContactName: parsed.emergencyContactName,
      emergencyContactPhone: parsed.emergencyContactPhone,
      accommodationNeed: parsed.accommodationNeed,
      registrationCategory: parsed.registrationCategory,
      groupName: parsed.groupName,
      guardianName: parsed.guardianName,
      travelMode: parsed.travelMode,
      arrivalDate: parsed.arrivalDate,
      physicallyFit: parsed.physicallyFit,
      ownRiskDeclaration: parsed.ownRisk,
      consentAccepted: true,
      consentTimestamp: new Date(),
      registrationStatus: event.requireAdminApproval ? 'Pending Review' : 'Confirmed',
      registrationDate: new Date(),
    });
  } catch (err) {
    // Clean up orphaned photo if DB insert fails; consumed counter seq is intentionally never reused
    await removeParticipantPhoto(photoMeta);
    if (err?.code === 11000 && err?.keyPattern?.aadhaarHash) {
      throw new AppError(
        'A participant with this Aadhaar number is already registered for this festival edition.',
        409,
        'DUPLICATE_AADHAAR'
      );
    }
    throw err;
  }

  // Dispatch non-blocking registration confirmation email log
  sendBulkOrScheduledEmails({
    recipients: [participant],
    subject: 'Shankha Naadam 2027 — Registration Received ({{participantId}})',
    htmlBody:
      '<p>Namaste <strong>{{fullName}}</strong>,</p><p>Your registration for <strong>{{eventName}}</strong> has been recorded with ID <strong>{{participantId}}</strong>.</p>',
    category: 'Registration',
    eventName: event.eventName,
    sentByName: 'System',
  }).catch(() => {});

  // Non-blocking backup to JSON file & Google Sheets (with automatic retry queue)
  enqueueParticipantBackup(participant);

  const pdfToken = createPdfDownloadToken(participant.participantId, 3600);
  const qrImageDataUrl = await generateQrDataUrl(qrCreds.qrPayload).catch(() => '');

  res.status(201).json({
    success: true,
    message: 'Participant registration completed successfully.',
    data: {
      id: participant._id,
      participantId: participant.participantId,
      eventCode: participant.eventCode,
      surname: participant.surname,
      fullName: participant.fullName,
      dateOfBirth: participant.dateOfBirth,
      age: participant.age,
      gender: participant.gender,
      bloodGroup: participant.bloodGroup,
      mobileNumber: participant.mobileNumber,
      email: participant.email,
      aadhaarMasked: participant.aadhaarMasked,
      state: participant.state,
      district: participant.district,
      city: participant.city,
      experienceLevel: participant.experienceLevel,
      yearsOfExperience: participant.yearsOfExperience,
      accommodationNeed: participant.accommodationNeed,
      physicallyFit: participant.physicallyFit,
      ownRiskDeclaration: participant.ownRiskDeclaration,
      registrationStatus: participant.registrationStatus,
      registrationDate: participant.registrationDate,
      qrStatus: participant.qrStatus || 'Active',
      qrIssuedAt: participant.qrIssuedAt,
      qrImageDataUrl,
      pdfDownloadToken: pdfToken,
      pdfDownloadUrl: `/api/participants/${participant.participantId}/registration-pdf?token=${encodeURIComponent(
        pdfToken
      )}&lang=${encodeURIComponent(String(req.body?.lang || 'en').slice(0, 5))}`,
    },
  });
});

async function isAuthorizedForPdf(req, participant) {
  const token = typeof req.query?.token === 'string' ? req.query.token : '';
  if (token && verifyPdfDownloadToken(participant.participantId, token)) {
    return true;
  }

  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const queryJwt = typeof req.query?.authToken === 'string' ? req.query.authToken : '';
  const jwtStr = bearer || queryJwt;

  if (jwtStr) {
    try {
      const decoded = jwt.verify(jwtStr, env.jwtSecret);
      const admin = await Admin.findById(decoded.sub).lean();
      if (admin && admin.isActive) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export const downloadRegistrationPdf = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const isUniqueCode = /^[A-Z0-9]+-[A-Z]?\d+$/i.test(id);

  const participant = isUniqueCode
    ? await Participant.findOne({ participantId: id.toUpperCase() }).select('+qrTokenEncrypted')
    : await Participant.findById(id).select('+qrTokenEncrypted');

  if (!participant) {
    throw new AppError('Participant registration record not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }

  const allowed = await isAuthorizedForPdf(req, participant);
  if (!allowed) {
    throw new AppError(
      'Valid registration download token or admin authentication is required to download this PDF.',
      401,
      'PDF_UNAUTHORIZED'
    );
  }

  const eventInfo = await Event.findById(participant.eventId).lean();
  const qrPayload = await ensureParticipantQrPayload(participant).catch(() => null);
  const requestedLang =
    typeof req.query?.lang === 'string' ? req.query.lang : 'en';
  let pdfBuffer;
  try {
    pdfBuffer = await generateRegistrationPdfBuffer(
      participant.toObject(),
      eventInfo,
      requestedLang,
      qrPayload
    );
  } catch (err) {
    console.error('[PDF] Generation failed for', participant.participantId, err);
    throw new AppError(
      'Registration is saved, but PDF generation temporarily failed. Please use the retry download option.',
      500,
      'PDF_GENERATION_FAILED'
    );
  }

  const safeId = participant.participantId.replace(/[^A-Za-z0-9_-]/g, '');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="ShankhaNaadam-${safeId}-Registration.pdf"`
  );
  res.setHeader('Content-Length', pdfBuffer.length);
  res.setHeader('Cache-Control', 'no-store');
  res.send(pdfBuffer);
});

export const lookupRegistrationStatus = asyncHandler(async (req, res) => {
  const participantId = String(req.body.participantId || '').trim().toUpperCase();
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
  }).select('+qrTokenEncrypted');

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

  const [eventInfo, attendanceRows, issuedCert] = await Promise.all([
    Event.findById(participant.eventId).lean(),
    Attendance.find({
      participant: participant._id,
      event: participant.eventId,
      status: 'Present',
    })
      .sort({ attendanceDate: 1 })
      .lean(),
    Certificate.findOne({
      participant: participant._id,
      event: participant.eventId,
      status: 'Issued',
    }).lean(),
  ]);

  const pdfToken = createPdfDownloadToken(participant.participantId, 900);
  const qrPayload = await ensureParticipantQrPayload(participant).catch(() => null);
  const qrImageDataUrl = qrPayload
    ? await generateQrDataUrl(qrPayload).catch(() => '')
    : '';
  const attendanceDates = attendanceRows.map((r) => r.attendanceDate);
  const eligibility = evaluateAttendanceDatesEligibility(
    participant,
    attendanceDates,
    eventInfo
  );
  const unlockStatus = getCertificateUnlockStatus(eventInfo);
  const canDownloadCert =
    unlockStatus.unlocked && eligibility.eligible && issuedCert?.status === 'Issued';
  const certToken = canDownloadCert
    ? createPdfDownloadToken(issuedCert.certificateNumber, 900)
    : '';

  res.json({
    success: true,
    data: {
      participantId: participant.participantId,
      surname: participant.surname,
      fullName: participant.fullName,
      age: participant.age,
      gender: participant.gender,
      bloodGroup: participant.bloodGroup,
      city: participant.city,
      district: participant.district,
      state: participant.state,
      experienceLevel: participant.experienceLevel,
      yearsOfExperience: participant.yearsOfExperience,
      accommodationNeed: participant.accommodationNeed,
      registrationStatus: participant.registrationStatus,
      registrationDate: participant.registrationDate,
      qrStatus: participant.qrStatus || 'Active',
      qrIssuedAt: participant.qrIssuedAt,
      qrImageDataUrl,
      eventName:
        eventInfo?.eventName || 'Shankhanaadham – National Conch Blowing Festival 2027',
      venue: eventInfo?.venue || 'Srisailam, Andhra Pradesh, India',
      attendanceDays: attendanceDates,
      certificateEligibility: {
        eligible: eligibility.eligible,
        reasonCode: eligibility.reasonCode,
        reasonMessage: eligibility.reasonMessage,
        requiredDates: eligibility.requiredDates,
        attendedDates: eligibility.attendedDates,
        missingDates: eligibility.missingDates,
        unlocked: unlockStatus.unlocked,
        unlockAtIso: unlockStatus.unlockAtIso,
        unlockAtIstLabel: unlockStatus.unlockAtIstLabel,
      },
      pdfDownloadUrl: `/api/participants/${participant.participantId}/registration-pdf?token=${encodeURIComponent(
        pdfToken
      )}`,
      certificate: issuedCert
        ? {
          certificateNumber: issuedCert.certificateNumber,
          verificationCode: issuedCert.verificationCode,
          attendedDates: issuedCert.attendedDates,
          issuedAt: issuedCert.issuedAt,
          unlocked: unlockStatus.unlocked,
          eligible: eligibility.eligible,
          pdfDownloadUrl: canDownloadCert
            ? `/api/certificates/${issuedCert.certificateNumber}/pdf?token=${encodeURIComponent(
                certToken
              )}`
            : null,
        }
        : null,
    },
  });
});
