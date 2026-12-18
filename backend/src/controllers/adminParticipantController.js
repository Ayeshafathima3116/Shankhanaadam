import fs from 'node:fs/promises';
import ExcelJS from 'exceljs';
import Participant from '../models/Participant.js';
import Attendance from '../models/Attendance.js';
import Certificate from '../models/Certificate.js';
import EmailLog from '../models/EmailLog.js';
import AuditLog from '../models/AuditLog.js';
import Event from '../models/Event.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { recordAudit } from '../utils/audit.js';
import { createPdfDownloadToken } from '../utils/crypto.js';
import { loadPhotoBuffer } from '../services/storageService.js';
import { buildParticipantIdMatcher } from '../services/idGeneratorService.js';
import {
  buildCustomFieldsWorkbookBuffer,
  buildExportPayload,
} from '../services/exportService.js';
import { issueQrCredentials } from '../services/qrTokenService.js';
import { evaluateAttendanceDatesEligibility } from '../services/certificateEligibilityService.js';

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds combined MongoDB filter object supporting all 8 required admin filters + text search.
 */
export function buildParticipantFilterQuery(queryParams = {}) {
  const filter = {};

  if (queryParams.eventId) {
    filter.eventId = queryParams.eventId;
  }

  // 1. Gender
  if (queryParams.gender && ['Male', 'Female', 'Other'].includes(queryParams.gender)) {
    filter.gender = queryParams.gender;
  }

  // 2. Age (exact OR min/max range)
  if (queryParams.exactAge !== undefined && queryParams.exactAge !== '') {
    const exact = Number(queryParams.exactAge);
    if (!Number.isNaN(exact)) filter.age = exact;
  } else {
    const ageCond = {};
    if (queryParams.minAge !== undefined && queryParams.minAge !== '') {
      const min = Number(queryParams.minAge);
      if (!Number.isNaN(min)) ageCond.$gte = min;
    }
    if (queryParams.maxAge !== undefined && queryParams.maxAge !== '') {
      const max = Number(queryParams.maxAge);
      if (!Number.isNaN(max)) ageCond.$lte = max;
    }
    if (Object.keys(ageCond).length > 0) filter.age = ageCond;
  }

  // 3. Physically Fit (Yes / No)
  if (
    queryParams.physicallyFit &&
    ['Yes', 'No'].includes(queryParams.physicallyFit)
  ) {
    filter.physicallyFit = queryParams.physicallyFit;
  }

  // 4. Own Risk Declaration (Yes / No)
  if (queryParams.ownRisk && ['Yes', 'No'].includes(queryParams.ownRisk)) {
    filter.ownRiskDeclaration = queryParams.ownRisk;
  }

  // 5. State
  if (queryParams.state && String(queryParams.state).trim() !== '') {
    filter.state = new RegExp(`^${escapeRegex(queryParams.state.trim())}$`, 'i');
  }

  // 6. District (dependent on selected state when passed)
  if (queryParams.district && String(queryParams.district).trim() !== '') {
    filter.district = new RegExp(`^${escapeRegex(queryParams.district.trim())}$`, 'i');
  }

  // 7. Experience (exact OR min/max years)
  if (queryParams.exactExperience !== undefined && queryParams.exactExperience !== '') {
    const exactExp = Number(queryParams.exactExperience);
    if (!Number.isNaN(exactExp)) filter.yearsOfExperience = exactExp;
  } else {
    const expCond = {};
    if (queryParams.minExperience !== undefined && queryParams.minExperience !== '') {
      const minExp = Number(queryParams.minExperience);
      if (!Number.isNaN(minExp)) expCond.$gte = minExp;
    }
    if (queryParams.maxExperience !== undefined && queryParams.maxExperience !== '') {
      const maxExp = Number(queryParams.maxExperience);
      if (!Number.isNaN(maxExp)) expCond.$lte = maxExp;
    }
    if (Object.keys(expCond).length > 0) filter.yearsOfExperience = expCond;
  }

  // 8. Unique Participant Number (supports "1", "2", "00001", "SN27-1", or "SN27-00001")
  if (queryParams.participantId && String(queryParams.participantId).trim() !== '') {
    const matcher = buildParticipantIdMatcher(queryParams.participantId);
    if (matcher) filter.participantId = matcher;
  }

  // Optional Registration Status
  if (
    queryParams.registrationStatus &&
    ['Confirmed', 'Pending Review', 'Rejected', 'Cancelled', 'Merged'].includes(
      queryParams.registrationStatus
    )
  ) {
    filter.registrationStatus = queryParams.registrationStatus;
  }

  // Optional Participation Category
  if (queryParams.experienceLevel && String(queryParams.experienceLevel).trim() !== '') {
    filter.experienceLevel = new RegExp(
      `^${escapeRegex(String(queryParams.experienceLevel).trim())}$`,
      'i'
    );
  }

  // Optional Date Range
  if (queryParams.dateFrom || queryParams.dateTo) {
    const regDate = {};
    if (queryParams.dateFrom) {
      const dFrom = new Date(`${queryParams.dateFrom}T00:00:00.000Z`);
      if (!Number.isNaN(dFrom.getTime())) regDate.$gte = dFrom;
    }
    if (queryParams.dateTo) {
      const dTo = new Date(`${queryParams.dateTo}T23:59:59.999Z`);
      if (!Number.isNaN(dTo.getTime())) regDate.$lte = dTo;
    }
    if (Object.keys(regDate).length > 0) filter.registrationDate = regDate;
  }

  // General keyword search
  if (queryParams.search && String(queryParams.search).trim() !== '') {
    const rx = new RegExp(escapeRegex(queryParams.search.trim()), 'i');
    filter.$or = [
      { participantId: rx },
      { fullName: rx },
      { surname: rx },
      { mobileNumber: rx },
      { email: rx },
      { city: rx },
      { district: rx },
      { state: rx },
    ];
  }

  return filter;
}

export const listParticipants = asyncHandler(async (req, res) => {
  const filter = buildParticipantFilterQuery(req.query);

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const allowedSort = new Set([
    'registrationDate',
    'participantId',
    'fullName',
    'age',
    'yearsOfExperience',
    'state',
    'district',
    'registrationStatus',
    'experienceLevel',
  ]);
  const sortField = allowedSort.has(req.query.sortBy)
    ? req.query.sortBy
    : 'registrationDate';
  const sortDir = req.query.sortOrder === 'asc' ? 1 : -1;

  const attStatusFilter = String(req.query.attendanceStatus || '').trim();
  const certStatusFilter = String(req.query.certificateStatus || '').trim();

  // If filtering by derived attendance/certificate status, compute matching participant IDs first
  if (attStatusFilter || certStatusFilter) {
    const [allPresent, allCerts] = await Promise.all([
      Attendance.find({ status: 'Present' }).select('participant attendanceDate').lean(),
      Certificate.find().select('participant status').lean(),
    ]);
    const attByPid = new Map();
    allPresent.forEach((a) => {
      const k = String(a.participant);
      if (!attByPid.has(k)) attByPid.set(k, []);
      attByPid.get(k).push(a.attendanceDate);
    });
    const certByPid = new Map();
    allCerts.forEach((c) => certByPid.set(String(c.participant), c.status));

    const matchingCandidates = await Participant.find(filter)
      .select('_id registrationStatus certificateEligible')
      .lean();
    const currentEventDoc = await Event.findOne({ isCurrent: true }).lean();
    const matchedIds = matchingCandidates
      .filter((p) => {
        const k = String(p._id);
        const dates = attByPid.get(k) || [];
        const certSt = certByPid.get(k);
        const isBothDaysEligible = evaluateAttendanceDatesEligibility(
          p,
          dates,
          currentEventDoc
        ).eligible;
        if (attStatusFilter === 'checked-in' && dates.length === 0) return false;
        if (attStatusFilter === 'not-checked-in' && dates.length > 0) return false;
        if (attStatusFilter === 'day1' && !dates.some((d) => d.endsWith('05'))) return false;
        if (attStatusFilter === 'day2' && !dates.some((d) => d.endsWith('06'))) return false;

        if (certStatusFilter === 'Issued' && certSt !== 'Issued') return false;
        if (certStatusFilter === 'Revoked' && certSt !== 'Revoked') return false;
        if (
          certStatusFilter === 'Eligible' &&
          !(certSt !== 'Issued' && isBothDaysEligible)
        ) {
          return false;
        }
        if (certStatusFilter === 'Pending' && (certSt === 'Issued' || isBothDaysEligible)) {
          return false;
        }
        return true;
      })
      .map((p) => p._id);

    filter._id = { $in: matchedIds };
  }

  const [rawItems, total, distinctStates, distinctDistricts, distinctCategories] = await Promise.all([
    Participant.find(filter)
      .sort({ [sortField]: sortDir })
      .skip(skip)
      .limit(limit)
      .lean(),
    Participant.countDocuments(filter),
    Participant.distinct('state'),
    req.query.state
      ? Participant.distinct('district', {
          state: new RegExp(`^${escapeRegex(req.query.state.trim())}$`, 'i'),
        })
      : Participant.distinct('district'),
    Participant.distinct('experienceLevel'),
  ]);

  const itemIds = rawItems.map((p) => p._id);
  const [attRows, certRows] = itemIds.length
    ? await Promise.all([
        Attendance.find({ participant: { $in: itemIds }, status: 'Present' })
          .select('participant attendanceDate')
          .lean(),
        Certificate.find({ participant: { $in: itemIds } })
          .select('participant certificateNumber status approvalStatus emailDeliveryStatus')
          .lean(),
      ])
    : [[], []];

  const attMap = new Map();
  attRows.forEach((a) => {
    const k = String(a.participant);
    if (!attMap.has(k)) attMap.set(k, []);
    attMap.get(k).push(a.attendanceDate);
  });
  const certMap = new Map();
  certRows.forEach((c) => certMap.set(String(c.participant), c));

  const currentEvForList = await Event.findOne({ isCurrent: true }).lean();
  const items = rawItems.map((p) => {
    const k = String(p._id);
    const dates = (attMap.get(k) || []).sort();
    const cert = certMap.get(k) || null;
    const isEligible = evaluateAttendanceDatesEligibility(
      p,
      dates,
      currentEvForList
    ).eligible;
    return {
      ...p,
      attendanceDates: dates,
      attendanceStatus: dates.length > 0 ? `Checked In (${dates.length}d)` : 'Not Checked In',
      certificateNumber: cert?.certificateNumber || '',
      certificateStatus: cert ? cert.status : isEligible ? 'Eligible' : 'Not Eligible',
      pdfDownloadToken: createPdfDownloadToken(p.participantId, 900),
    };
  });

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
        states: distinctStates.filter(Boolean).sort(),
        districts: distinctDistricts.filter(Boolean).sort(),
        categories: distinctCategories.filter(Boolean).sort(),
      },
    },
  });
});

export const getParticipantById = asyncHandler(async (req, res) => {
  const participant = await Participant.findById(req.params.id).lean();
  if (!participant) {
    throw new AppError('Participant not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }
  const pdfDownloadToken = createPdfDownloadToken(participant.participantId, 900);

  const [attendanceHistory, certificate, emailHistory, auditHistory] = await Promise.all([
    Attendance.find({ participant: participant._id }).sort({ attendanceDate: 1 }).lean(),
    Certificate.findOne({ participant: participant._id }).lean(),
    EmailLog.find({
      $or: [{ participant: participant._id }, { recipientEmail: participant.email }],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    AuditLog.find({
      $or: [
        { resourceId: participant.participantId },
        { summary: new RegExp(escapeRegex(participant.participantId), 'i') },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
  ]);

  res.json({
    success: true,
    data: {
      ...participant,
      pdfDownloadToken,
      attendanceHistory,
      certificate: certificate
        ? {
            ...certificate,
            pdfDownloadToken: createPdfDownloadToken(certificate.certificateNumber, 900),
          }
        : null,
      emailHistory,
      auditHistory,
    },
  });
});

export const getParticipantByUniqueId = asyncHandler(async (req, res) => {
  const raw = String(req.params.participantId || '').trim().toUpperCase();
  const matcher = buildParticipantIdMatcher(raw);
  const participant = await Participant.findOne({
    participantId: matcher || raw,
  }).lean();
  if (!participant) {
    throw new AppError(
      `No participant found with ID ${raw}.`,
      404,
      'PARTICIPANT_NOT_FOUND'
    );
  }
  const pdfDownloadToken = createPdfDownloadToken(participant.participantId, 900);
  res.json({
    success: true,
    data: {
      ...participant,
      pdfDownloadToken,
    },
  });
});

export const getParticipantPhoto = asyncHandler(async (req, res) => {
  const participant = await Participant.findById(req.params.id).lean();
  if (!participant || !participant.photo) {
    throw new AppError('Participant photograph not found.', 404, 'PHOTO_NOT_FOUND');
  }

  if (participant.photo.storageType === 'cloudinary' && participant.photo.url) {
    return res.redirect(participant.photo.url);
  }

  if (participant.photo.storageType === 'local' && participant.photo.path) {
    try {
      const buf = await fs.readFile(participant.photo.path);
      res.setHeader('Content-Type', participant.photo.mimeType || 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=300');
      return res.send(buf);
    } catch {
      throw new AppError('Stored photograph file could not be read.', 404, 'PHOTO_MISSING');
    }
  }

  throw new AppError('Photograph unavailable.', 404, 'PHOTO_NOT_FOUND');
});

export const updateParticipant = asyncHandler(async (req, res) => {
  const allowedUpdates = [
    'surname',
    'fullName',
    'gender',
    'state',
    'district',
    'city',
    'address',
    'experienceLevel',
    'yearsOfExperience',
    'accommodationNeed',
    'physicallyFit',
    'ownRiskDeclaration',
    'registrationStatus',
    'certificateEligible',
    'mobileNumber',
    'email',
    'age',
  ];

  const updates = {};
  for (const key of allowedUpdates) {
    if (req.body[key] !== undefined) {
      updates[key] = req.body[key];
    }
  }
  if (updates.fullName) {
    updates.fullNameNormalized = String(updates.fullName).trim().toLowerCase();
  }

  const updated = await Participant.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError('Participant not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }

  await recordAudit({
    req,
    action: 'PARTICIPANT_UPDATED',
    resourceType: 'Participant',
    resourceId: updated.participantId,
    summary: `Updated participant ${updated.participantId}: ${Object.keys(updates).join(', ')}`,
  });

  res.json({
    success: true,
    data: updated,
  });
});

function escapeCsvCell(value) {
  let str = String(value ?? '');
  // Neutralize Excel formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const exportParticipantsCsv = asyncHandler(async (req, res) => {
  const filter = buildParticipantFilterQuery(req.query);
  const participants = await Participant.find(filter)
    .sort({ registrationDate: -1 })
    .lean();

  const dateStamp = new Date().toISOString().slice(0, 10);

  if (req.query.format === 'csv') {
    const headers = [
      'Unique Participant ID',
      'Surname',
      'Full Name',
      'Date of Birth',
      'Age',
      'Gender',
      'Mobile Number',
      'Email',
      'Aadhaar (Masked)',
      'State',
      'District',
      'City',
      'Address',
      'Experience Category',
      'Years of Experience',
      'Physically Fit',
      'Own-Risk Declaration',
      'Emergency Contact Name',
      'Emergency Contact Phone',
      'Accommodation Request',
      'Registration Status',
      'Registration Date',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const p of participants) {
      lines.push(
        [
          p.participantId,
          p.surname,
          p.fullName,
          p.dateOfBirth ? new Date(p.dateOfBirth).toISOString().slice(0, 10) : '',
          p.age,
          p.gender,
          p.mobileNumber,
          p.email,
          p.aadhaarMasked,
          p.state,
          p.district,
          p.city,
          p.address,
          p.experienceLevel,
          p.yearsOfExperience,
          p.physicallyFit,
          p.ownRiskDeclaration,
          p.emergencyContactName,
          p.emergencyContactPhone,
          p.accommodationNeed,
          p.registrationStatus,
          p.registrationDate
            ? new Date(p.registrationDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
            : '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }

    await recordAudit({
      req,
      action: 'PARTICIPANTS_EXPORTED',
      resourceType: 'Participant',
      resourceId: 'bulk-csv',
      summary: `Exported ${participants.length} participant records to CSV.`,
    });

    const csvContent = `\uFEFF${lines.join('\r\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ShankhaNaadam-Participants-${dateStamp}.csv"`
    );
    return res.send(csvContent);
  }

  // Native Excel (.xlsx) workbook with embedded participant photographs
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Shankha Naadam 2027 Organizer Portal';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet('Participants', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  worksheet.columns = [
    { header: 'Unique Participant ID', key: 'participantId', width: 20 },
    { header: 'Photo', key: 'photo', width: 14 },
    { header: 'Surname', key: 'surname', width: 16 },
    { header: 'Full Name', key: 'fullName', width: 24 },
    { header: 'Date of Birth', key: 'dob', width: 14 },
    { header: 'Age', key: 'age', width: 8 },
    { header: 'Gender', key: 'gender', width: 10 },
    { header: 'Mobile Number', key: 'mobileNumber', width: 15 },
    { header: 'Email', key: 'email', width: 26 },
    { header: 'Aadhaar (Masked)', key: 'aadhaarMasked', width: 18 },
    { header: 'State', key: 'state', width: 18 },
    { header: 'District', key: 'district', width: 18 },
    { header: 'City', key: 'city', width: 16 },
    { header: 'Address', key: 'address', width: 34 },
    { header: 'Experience Category', key: 'experienceLevel', width: 30 },
    { header: 'Years of Experience', key: 'yearsOfExperience', width: 16 },
    { header: 'Physically Fit', key: 'physicallyFit', width: 14 },
    { header: 'Own-Risk Declaration', key: 'ownRiskDeclaration', width: 18 },
    { header: 'Emergency Contact Name', key: 'emergencyContactName', width: 22 },
    { header: 'Emergency Contact Phone', key: 'emergencyContactPhone', width: 18 },
    { header: 'Accommodation Request', key: 'accommodationNeed', width: 26 },
    { header: 'Registration Status', key: 'registrationStatus', width: 16 },
    { header: 'Registration Date', key: 'registrationDate', width: 20 },
  ];

  const headerRow = worksheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4A0E19' },
    };
    cell.font = { bold: true, color: { argb: 'FFF7E1A0' }, size: 11 };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });

  // Load participant photos in bounded batches and embed into column B
  const photoBuffers = await Promise.all(
    participants.map((p) => loadPhotoBuffer(p.photo))
  );

  for (let i = 0; i < participants.length; i += 1) {
    const p = participants[i];
    const photoBuf = photoBuffers[i];

    const row = worksheet.addRow({
      participantId: p.participantId,
      photo: photoBuf ? '' : 'Unavailable',
      surname: p.surname,
      fullName: p.fullName,
      dob: p.dateOfBirth ? new Date(p.dateOfBirth).toISOString().slice(0, 10) : '',
      age: p.age,
      gender: p.gender,
      mobileNumber: p.mobileNumber,
      email: p.email,
      aadhaarMasked: p.aadhaarMasked,
      state: p.state,
      district: p.district,
      city: p.city,
      address: p.address,
      experienceLevel: p.experienceLevel,
      yearsOfExperience: p.yearsOfExperience,
      physicallyFit: p.physicallyFit,
      ownRiskDeclaration: p.ownRiskDeclaration,
      emergencyContactName: p.emergencyContactName,
      emergencyContactPhone: p.emergencyContactPhone,
      accommodationNeed: p.accommodationNeed,
      registrationStatus: p.registrationStatus,
      registrationDate: p.registrationDate
        ? new Date(p.registrationDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
        : '',
    });

    row.height = 68;
    row.eachCell((cell) => {
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFEAE0C9' } },
        bottom: { style: 'thin', color: { argb: 'FFEAE0C9' } },
      };
    });

    if (photoBuf && photoBuf.length > 8) {
      const isPng =
        photoBuf[0] === 0x89 &&
        photoBuf[1] === 0x50 &&
        photoBuf[2] === 0x4e &&
        photoBuf[3] === 0x47;
      const isJpeg =
        photoBuf[0] === 0xff && photoBuf[1] === 0xd8 && photoBuf[2] === 0xff;
      const ext = isPng ? 'png' : isJpeg ? 'jpeg' : null;
      if (ext) {
        try {
          const imgId = workbook.addImage({
            buffer: photoBuf,
            extension: ext,
          });
          worksheet.addImage(imgId, {
            tl: { col: 1.08, row: i + 1.08 },
            ext: { width: 64, height: 76 },
            editAs: 'oneCell',
          });
        } catch {
          row.getCell('photo').value = 'Unavailable';
        }
      } else {
        row.getCell('photo').value = 'Unavailable';
      }
    }
  }

  await recordAudit({
    req,
    action: 'PARTICIPANTS_EXPORTED',
    resourceType: 'Participant',
    resourceId: 'bulk-xlsx',
    summary: `Exported ${participants.length} participant records with photos to Excel (.xlsx).`,
  });

  let xlsxBuffer;
  try {
    xlsxBuffer = Buffer.from(await workbook.xlsx.writeBuffer());
  } catch (err) {
    console.warn('[Export] XLSX with photos failed, retrying without embedded photos:', err.message);
    const fallbackWorkbook = new ExcelJS.Workbook();
    fallbackWorkbook.creator = workbook.creator;
    fallbackWorkbook.created = new Date();
    const fallbackSheet = fallbackWorkbook.addWorksheet('Participants', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    fallbackSheet.columns = worksheet.columns;
    const fbHeader = fallbackSheet.getRow(1);
    fbHeader.height = 28;
    fbHeader.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4A0E19' } };
      cell.font = { bold: true, color: { argb: 'FFF7E1A0' }, size: 11 };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
    for (let i = 0; i < participants.length; i += 1) {
      const p = participants[i];
      fallbackSheet.addRow({
        participantId: p.participantId,
        photo: photoBuffers[i] ? 'Available' : 'Unavailable',
        surname: p.surname,
        fullName: p.fullName,
        dob: p.dateOfBirth ? new Date(p.dateOfBirth).toISOString().slice(0, 10) : '',
        age: p.age,
        gender: p.gender,
        mobileNumber: p.mobileNumber,
        email: p.email,
        aadhaarMasked: p.aadhaarMasked,
        state: p.state,
        district: p.district,
        city: p.city,
        address: p.address,
        experienceLevel: p.experienceLevel,
        yearsOfExperience: p.yearsOfExperience,
        physicallyFit: p.physicallyFit,
        ownRiskDeclaration: p.ownRiskDeclaration,
        emergencyContactName: p.emergencyContactName,
        emergencyContactPhone: p.emergencyContactPhone,
        accommodationNeed: p.accommodationNeed,
        registrationStatus: p.registrationStatus,
        registrationDate: p.registrationDate
          ? new Date(p.registrationDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
          : '',
      });
    }
    xlsxBuffer = Buffer.from(await fallbackWorkbook.xlsx.writeBuffer());
  }
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="ShankhaNaadam-Participants-${dateStamp}.xlsx"`
  );
  res.setHeader('Content-Length', xlsxBuffer.length);
  res.send(xlsxBuffer);
});

export const addParticipantNote = asyncHandler(async (req, res) => {
  const noteText = String(req.body.note || '').trim();
  if (!noteText) {
    throw new AppError('Note text cannot be empty.', 400, 'VALIDATION_ERROR');
  }

  const participant = await Participant.findByIdAndUpdate(
    req.params.id,
    {
      $push: {
        adminNotes: {
          note: noteText,
          addedBy: req.admin._id,
          addedByName: req.admin.name,
          createdAt: new Date(),
        },
      },
    },
    { new: true }
  );
  if (!participant) {
    throw new AppError('Participant not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }

  await recordAudit({
    req,
    action: 'PARTICIPANT_NOTE_ADDED',
    resourceType: 'Participant',
    resourceId: participant.participantId,
    summary: `Added admin note on ${participant.participantId}.`,
  });

  res.status(201).json({ success: true, data: participant.adminNotes });
});

export const bulkActionParticipants = asyncHandler(async (req, res) => {
  const { ids = [], action, attendanceDate } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new AppError('Select at least one participant.', 400, 'VALIDATION_ERROR');
  }
  const validActions = [
    'approve',
    'reject',
    'cancel',
    'mark-certificate-eligible',
    'revoke-certificate-eligibility',
    'verify-attendance',
  ];
  if (!validActions.includes(action)) {
    throw new AppError('Unsupported bulk action.', 400, 'INVALID_ACTION');
  }

  const participants = await Participant.find({ _id: { $in: ids } });
  if (participants.length === 0) {
    throw new AppError('No matching participants found.', 404, 'PARTICIPANT_NOT_FOUND');
  }

  let affected = 0;
  if (action === 'approve') {
    const r = await Participant.updateMany(
      { _id: { $in: participants.map((p) => p._id) } },
      { $set: { registrationStatus: 'Confirmed' } }
    );
    affected = r.modifiedCount || participants.length;
  } else if (action === 'reject') {
    const r = await Participant.updateMany(
      { _id: { $in: participants.map((p) => p._id) } },
      { $set: { registrationStatus: 'Rejected' } }
    );
    affected = r.modifiedCount || participants.length;
  } else if (action === 'cancel') {
    const r = await Participant.updateMany(
      { _id: { $in: participants.map((p) => p._id) } },
      { $set: { registrationStatus: 'Cancelled' } }
    );
    affected = r.modifiedCount || participants.length;
  } else if (action === 'mark-certificate-eligible') {
    const r = await Participant.updateMany(
      { _id: { $in: participants.map((p) => p._id) } },
      { $set: { certificateEligible: true } }
    );
    affected = r.modifiedCount || participants.length;
  } else if (action === 'revoke-certificate-eligibility') {
    const r = await Participant.updateMany(
      { _id: { $in: participants.map((p) => p._id) } },
      { $set: { certificateEligible: false } }
    );
    affected = r.modifiedCount || participants.length;
  } else if (action === 'verify-attendance') {
    const currentEvent = await Event.findOne({ isCurrent: true }).lean();
    const targetDate = attendanceDate || currentEvent?.eventDatesList?.[0] || '2027-01-05';
    for (const p of participants) {
      const existing = await Attendance.findOne({
        participant: p._id,
        attendanceDate: targetDate,
      });
      if (!existing) {
        await Attendance.create({
          participant: p._id,
          participantId: p.participantId,
          event: p.eventId,
          attendanceDate: targetDate,
          status: 'Present',
          markedBy: req.admin._id,
          markedByName: req.admin.name,
          markedAt: new Date(),
          notes: 'Bulk verified attendance',
          history: [
            {
              status: 'Present',
              changedBy: req.admin._id,
              changedByName: req.admin.name,
              notes: 'Bulk verified attendance',
              changedAt: new Date(),
            },
          ],
        });
        affected += 1;
      } else if (existing.status !== 'Present') {
        existing.status = 'Present';
        existing.markedBy = req.admin._id;
        existing.markedByName = req.admin.name;
        existing.markedAt = new Date();
        existing.history.push({
          status: 'Present',
          changedBy: req.admin._id,
          changedByName: req.admin.name,
          notes: 'Bulk verified attendance',
          changedAt: new Date(),
        });
        await existing.save();
        affected += 1;
      }
    }
  }

  await recordAudit({
    req,
    action: 'PARTICIPANTS_BULK_ACTION',
    resourceType: 'Participant',
    resourceId: action,
    summary: `Executed bulk action "${action}" on ${participants.length} participant(s) (affected=${affected}).`,
  });

  res.json({
    success: true,
    data: { action, selected: participants.length, affected },
  });
});

export const mergeDuplicateParticipants = asyncHandler(async (req, res) => {
  const { primaryId, duplicateId, reason = 'Duplicate record merged by admin' } = req.body || {};
  if (!primaryId || !duplicateId) {
    throw new AppError('Both primaryId and duplicateId are required.', 400, 'VALIDATION_ERROR');
  }

  const findByIdOrCode = async (val) => {
    const str = String(val).trim();
    if (/^[0-9a-fA-F]{24}$/.test(str)) {
      return Participant.findById(str);
    }
    const matcher = buildParticipantIdMatcher(str);
    return Participant.findOne({ participantId: matcher || str.toUpperCase() });
  };

  const [primary, duplicate] = await Promise.all([
    findByIdOrCode(primaryId),
    findByIdOrCode(duplicateId),
  ]);

  if (!primary || !duplicate) {
    throw new AppError('Primary or duplicate participant not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }
  if (String(primary._id) === String(duplicate._id)) {
    throw new AppError('Cannot merge a participant record into itself.', 400, 'INVALID_MERGE');
  }

  // Move any non-conflicting attendance records to primary
  const dupAttendance = await Attendance.find({ participant: duplicate._id });
  let movedAttendance = 0;
  for (const att of dupAttendance) {
    const existsOnPrimary = await Attendance.findOne({
      participant: primary._id,
      attendanceDate: att.attendanceDate,
    });
    if (!existsOnPrimary) {
      att.participant = primary._id;
      att.participantId = primary.participantId;
      att.history.push({
        status: att.status,
        changedBy: req.admin._id,
        changedByName: req.admin.name,
        notes: `Transferred during merge from ${duplicate.participantId}`,
        changedAt: new Date(),
      });
      await att.save();
      movedAttendance += 1;
    }
  }

  duplicate.registrationStatus = 'Merged';
  duplicate.mergedIntoParticipantId = primary.participantId;
  duplicate.adminNotes.push({
    note: `Merged into ${primary.participantId}: ${reason}`,
    addedBy: req.admin._id,
    addedByName: req.admin.name,
    createdAt: new Date(),
  });
  await duplicate.save();

  primary.adminNotes.push({
    note: `Merged duplicate ${duplicate.participantId} into this record (${movedAttendance} attendance transferred): ${reason}`,
    addedBy: req.admin._id,
    addedByName: req.admin.name,
    createdAt: new Date(),
  });
  await primary.save();

  await recordAudit({
    req,
    action: 'PARTICIPANTS_MERGED',
    resourceType: 'Participant',
    resourceId: `${primary.participantId}<-${duplicate.participantId}`,
    summary: `Merged duplicate ${duplicate.participantId} into ${primary.participantId}.`,
  });

  res.json({
    success: true,
    data: {
      primaryId: primary.participantId,
      duplicateId: duplicate.participantId,
      movedAttendance,
    },
  });
});

export const adminExportReport = asyncHandler(async (req, res) => {
  const reportType = String(req.query.reportType || 'participants').trim();
  const format = String(req.query.format || 'xlsx').toLowerCase() === 'csv' ? 'csv' : 'xlsx';
  const requestedSensitive = req.query.includeSensitive === 'true';
  const includeSensitive = requestedSensitive && req.admin?.role === 'Super Admin';

  const filter = buildParticipantFilterQuery(req.query);
  if (req.query.ids) {
    const idList = String(req.query.ids)
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^[0-9a-fA-F]{24}$/.test(s));
    if (idList.length > 0) filter._id = { $in: idList };
  }

  const payload = await buildExportPayload({
    reportType,
    format,
    participantFilter: filter,
    includeSensitive,
    exportedBy: `${req.admin.name} (${req.admin.role})`,
  });

  await recordAudit({
    req,
    action: 'REPORT_EXPORTED',
    resourceType: 'Export',
    resourceId: `${reportType}-${format}`,
    summary: `Exported ${reportType} report (${format.toUpperCase()}, rows=${payload.count}, sensitive=${includeSensitive}).`,
  });

  res.setHeader('Content-Type', payload.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${payload.filename}"`);
  res.setHeader('Content-Length', payload.buffer.length);
  res.send(payload.buffer);
});

export const adminExportCustomFields = asyncHandler(async (req, res) => {
  const rawFields = String(req.query.fields || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawFields.length === 0) {
    throw new AppError(
      'Please select at least one registration form field to export.',
      400,
      'EXPORT_FIELDS_REQUIRED'
    );
  }

  const payload = await buildCustomFieldsWorkbookBuffer({
    fields: rawFields,
    exportedBy: `${req.admin.name} (${req.admin.role})`,
  });

  if (payload.fieldKeys.length === 0) {
    throw new AppError(
      'None of the requested export fields are recognized.',
      400,
      'INVALID_EXPORT_FIELDS'
    );
  }

  await recordAudit({
    req,
    action: 'REPORT_EXPORTED',
    resourceType: 'Export',
    resourceId: 'custom-xl-export',
    summary: `Exported custom XL fields [${payload.fieldKeys.join(', ')}] (rows=${payload.count}).`,
  });

  res.setHeader('Content-Type', payload.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${payload.filename}"`);
  res.setHeader('Content-Length', payload.buffer.length);
  res.send(payload.buffer);
});

export const revokeParticipantQr = asyncHandler(async (req, res) => {
  const participant = await Participant.findById(req.params.id);
  if (!participant) {
    throw new AppError('Participant not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }

  participant.qrStatus = 'Revoked';
  participant.qrRevokedAt = new Date();
  await participant.save();

  await recordAudit({
    req,
    action: 'QR_REVOKED',
    resourceType: 'Participant',
    resourceId: participant.participantId,
    summary: `Revoked QR pass for ${participant.participantId}.`,
  });

  res.json({
    success: true,
    data: {
      participantId: participant.participantId,
      qrStatus: participant.qrStatus,
      qrRevokedAt: participant.qrRevokedAt,
    },
  });
});

export const regenerateParticipantQr = asyncHandler(async (req, res) => {
  const participant = await Participant.findById(req.params.id);
  if (!participant) {
    throw new AppError('Participant not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }

  const creds = issueQrCredentials(participant.eventCode || 'SN27');
  participant.qrTokenHash = creds.qrTokenHash;
  participant.qrTokenEncrypted = creds.qrTokenEncrypted;
  participant.qrStatus = 'Active';
  participant.qrIssuedAt = creds.qrIssuedAt;
  participant.qrRevokedAt = undefined;
  await participant.save();

  await recordAudit({
    req,
    action: 'QR_REGENERATED',
    resourceType: 'Participant',
    resourceId: participant.participantId,
    summary: `Issued replacement active QR pass for ${participant.participantId}.`,
  });

  res.json({
    success: true,
    data: {
      participantId: participant.participantId,
      qrStatus: participant.qrStatus,
      qrIssuedAt: participant.qrIssuedAt,
    },
  });
});
