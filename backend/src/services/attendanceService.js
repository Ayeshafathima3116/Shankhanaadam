import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import ExcelJS from 'exceljs';
import Attendance from '../models/Attendance.js';
import Event from '../models/Event.js';
import Participant from '../models/Participant.js';
import { AppError } from '../utils/errors.js';
import { buildParticipantIdMatcher } from './idGeneratorService.js';
import { parseQrTokenPayload } from './qrTokenService.js';

export function validateEventAndAttendanceDate(eventDoc, attendanceDate) {
  if (!eventDoc) {
    throw new AppError('Associated festival event not found.', 404, 'EVENT_NOT_FOUND');
  }
  const cleanDate = String(attendanceDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    throw new AppError(
      'Attendance date must use YYYY-MM-DD format.',
      400,
      'INVALID_ATTENDANCE_DATE'
    );
  }
  if (
    Array.isArray(eventDoc.eventDatesList) &&
    eventDoc.eventDatesList.length > 0 &&
    !eventDoc.eventDatesList.includes(cleanDate)
  ) {
    throw new AppError(
      `Attendance date ${cleanDate} is not configured for ${eventDoc.eventCode}. Allowed dates: ${eventDoc.eventDatesList.join(
        ', '
      )}`,
      400,
      'INVALID_ATTENDANCE_DATE'
    );
  }
  return cleanDate;
}

/**
 * Shared atomic attendance writer used by QR scanning, manual entry, and Excel imports.
 * Prevents duplicate attendance on the same participant + event + date even under concurrency.
 */
export async function recordParticipantAttendance({
  participant,
  eventDoc,
  attendanceDate,
  status = 'Present',
  method = 'manual',
  admin,
  notes = '',
  importBatchId = '',
  importFilename = '',
  throwOnDuplicatePresent = true,
}) {
  if (!participant) {
    throw new AppError('Registered participant not found.', 404, 'PARTICIPANT_NOT_FOUND');
  }

  if (participant.registrationStatus !== 'Confirmed') {
    throw new AppError(
      `Participant ${participant.participantId} registration status is "${participant.registrationStatus}". Only Confirmed registrations can check in.`,
      400,
      'PARTICIPANT_NOT_CONFIRMED'
    );
  }

  const event = eventDoc || (await Event.findById(participant.eventId).lean());
  const cleanDate = validateEventAndAttendanceDate(event, attendanceDate);

  const existing = await Attendance.findOne({
    participant: participant._id,
    event: event._id,
    attendanceDate: cleanDate,
  });

  if (existing && existing.status === 'Present' && status === 'Present') {
    if (throwOnDuplicatePresent) {
      throw new AppError(
        `Attendance for ${participant.participantId} on ${cleanDate} is already marked Present (by ${existing.markedByName}).`,
        409,
        'DUPLICATE_ATTENDANCE'
      );
    }
    return {
      alreadyCheckedIn: true,
      created: false,
      updated: false,
      record: existing,
    };
  }

  const cleanNotes = String(notes || '').trim();
  const historyEntry = {
    status,
    method,
    changedBy: admin._id,
    changedByName: admin.name,
    notes: cleanNotes || `Marked ${status} via ${method}`,
    changedAt: new Date(),
  };

  if (existing) {
    existing.status = status;
    existing.method = method;
    existing.eventCode = event.eventCode;
    existing.markedBy = admin._id;
    existing.markedByName = admin.name;
    existing.markedAt = new Date();
    existing.notes = cleanNotes || existing.notes;
    if (importBatchId) existing.importBatchId = importBatchId;
    if (importFilename) existing.importFilename = importFilename;
    existing.history.push(historyEntry);
    const saved = await existing.save();
    return {
      alreadyCheckedIn: false,
      created: false,
      updated: true,
      record: saved,
    };
  }

  try {
    const created = await Attendance.create({
      participant: participant._id,
      participantId: participant.participantId,
      event: event._id,
      eventCode: event.eventCode,
      attendanceDate: cleanDate,
      status,
      method,
      importBatchId,
      importFilename,
      markedBy: admin._id,
      markedByName: admin.name,
      markedAt: new Date(),
      notes: cleanNotes,
      history: [historyEntry],
    });
    return {
      alreadyCheckedIn: false,
      created: true,
      updated: false,
      record: created,
    };
  } catch (err) {
    // Handle concurrent write hitting the unique (participant, event, attendanceDate) index cleanly
    if (err?.code === 11000) {
      const winner = await Attendance.findOne({
        participant: participant._id,
        event: event._id,
        attendanceDate: cleanDate,
      });
      if (throwOnDuplicatePresent) {
        throw new AppError(
          `Attendance for ${participant.participantId} on ${cleanDate} was already recorded concurrently.`,
          409,
          'DUPLICATE_ATTENDANCE'
        );
      }
      return {
        alreadyCheckedIn: true,
        created: false,
        updated: false,
        record: winner,
      };
    }
    throw err;
  }
}

/**
 * Validates an opaque scanned QR token and records attendance via the shared service.
 */
export async function checkInByQrCredential({
  qrPayload,
  attendanceDate,
  expectedEventCode = '',
  admin,
  notes = 'QR Scanner Check-In',
}) {
  const parsedToken = parseQrTokenPayload(qrPayload);
  if (!parsedToken) {
    throw new AppError(
      'Invalid QR code format. Please scan an official Shankha Naadam participant QR pass.',
      400,
      'INVALID_QR_CODE'
    );
  }

  const targetEventCode = expectedEventCode
    ? String(expectedEventCode).trim().toUpperCase()
    : '';
  if (targetEventCode && parsedToken.eventCode !== targetEventCode) {
    throw new AppError(
      `This QR pass belongs to event edition ${parsedToken.eventCode}, not ${targetEventCode}.`,
      400,
      'QR_WRONG_EVENT'
    );
  }

  const participant = await Participant.findOne({
    qrTokenHash: parsedToken.tokenHash,
  });

  if (!participant) {
    throw new AppError(
      'QR code not recognized. No active participant credential matches this QR pass.',
      404,
      'QR_TOKEN_NOT_FOUND'
    );
  }

  if (participant.qrStatus === 'Revoked') {
    throw new AppError(
      `QR pass for ${participant.participantId} has been revoked and cannot be used for check-in.`,
      403,
      'QR_REVOKED'
    );
  }

  if (targetEventCode && participant.eventCode !== targetEventCode) {
    throw new AppError(
      `Participant ${participant.participantId} belongs to event ${participant.eventCode}, not ${targetEventCode}.`,
      400,
      'QR_WRONG_EVENT'
    );
  }

  const event = await Event.findById(participant.eventId).lean();
  const effectiveDate =
    String(attendanceDate || '').trim() ||
    event?.eventDatesList?.[0] ||
    '2027-01-05';

  const result = await recordParticipantAttendance({
    participant,
    eventDoc: event,
    attendanceDate: effectiveDate,
    status: 'Present',
    method: 'qr',
    admin,
    notes,
    throwOnDuplicatePresent: false,
  });

  return {
    ...result,
    participant,
    event,
    attendanceDate: effectiveDate,
  };
}

function normalizeHeaderKey(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const PARTICIPANT_ID_HEADERS = new Set([
  'participantid',
  'registrationid',
  'regid',
  'uniqueid',
  'id',
]);

async function extractSpreadsheetRows(buffer, originalname) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError('Uploaded file is empty.', 400, 'EMPTY_FILE');
  }

  const lower = String(originalname || '').toLowerCase();
  const isZipXlsx = buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b; // PK
  const isLegacyBinaryXls =
    buffer.length >= 4 &&
    buffer[0] === 0xd0 &&
    buffer[1] === 0xcf &&
    buffer[2] === 0x11 &&
    buffer[3] === 0xe0;

  if (isLegacyBinaryXls) {
    throw new AppError(
      'Legacy binary .xls format cannot be parsed safely without conversion. Please save as Excel (.xlsx) or CSV (.csv) and re-upload.',
      400,
      'UNSUPPORTED_LEGACY_XLS'
    );
  }

  const wb = new ExcelJS.Workbook();
  if (lower.endsWith('.xlsx') || isZipXlsx) {
    await wb.xlsx.load(buffer);
  } else {
    // Parse CSV / plain text spreadsheet safely
    await wb.csv.read(Readable.from([buffer.toString('utf8')]));
  }

  const sheet = wb.worksheets[0];
  if (!sheet || sheet.rowCount === 0) {
    throw new AppError(
      'The uploaded spreadsheet contains no rows.',
      400,
      'EMPTY_SPREADSHEET'
    );
  }

  const headerRow = sheet.getRow(1);
  let idColIdx = -1;
  let statusColIdx = -1;
  let notesColIdx = -1;

  headerRow.eachCell((cell, colNumber) => {
    const key = normalizeHeaderKey(cell.text || cell.value);
    if (PARTICIPANT_ID_HEADERS.has(key) && idColIdx === -1) idColIdx = colNumber;
    if ((key === 'status' || key === 'attendancestatus') && statusColIdx === -1) {
      statusColIdx = colNumber;
    }
    if ((key === 'notes' || key === 'remarks' || key === 'note') && notesColIdx === -1) {
      notesColIdx = colNumber;
    }
  });

  // Fallback: if no recognized header row and single-column sheet, treat row 1 as data if it matches SN27-...
  let startRow = 2;
  if (idColIdx === -1) {
    const firstCell = String(headerRow.getCell(1).text || headerRow.getCell(1).value || '').trim();
    if (/^SN\d{2}-[A-Z]?\d+$/i.test(firstCell)) {
      idColIdx = 1;
      startRow = 1;
    } else {
      throw new AppError(
        'Missing required "Participant ID" column header in row 1 (accepted headers: Participant ID, participantId, Registration ID, ID).',
        400,
        'MISSING_PARTICIPANT_ID_COLUMN'
      );
    }
  }

  const rows = [];
  const maxRows = Math.min(sheet.rowCount, 2000);
  for (let r = startRow; r <= maxRows; r += 1) {
    const row = sheet.getRow(r);
    const rawId = String(row.getCell(idColIdx).text || row.getCell(idColIdx).value || '').trim();
    const rawStatus =
      statusColIdx > 0
        ? String(row.getCell(statusColIdx).text || row.getCell(statusColIdx).value || '').trim()
        : '';
    const rawNotes =
      notesColIdx > 0
        ? String(row.getCell(notesColIdx).text || row.getCell(notesColIdx).value || '').trim()
        : '';

    if (!rawId && !rawStatus && !rawNotes) continue;
    rows.push({
      rowNumber: r,
      rawId,
      rawStatus,
      rawNotes,
    });
  }

  return rows;
}

/**
 * Parses an Excel/CSV attendance upload and classifies every row before database mutation.
 */
export async function previewExcelAttendanceImport({
  buffer,
  originalname,
  attendanceDate,
  expectedEventCode = 'SN27',
}) {
  const eventCode = String(expectedEventCode || 'SN27').trim().toUpperCase();
  const eventDoc =
    (await Event.findOne({ eventCode }).lean()) ||
    (await Event.findOne({ isCurrent: true }).lean());
  const cleanDate = validateEventAndAttendanceDate(eventDoc, attendanceDate);

  const parsedRows = await extractSpreadsheetRows(buffer, originalname);
  if (parsedRows.length === 0) {
    throw new AppError('No data rows found in uploaded spreadsheet.', 400, 'NO_DATA_ROWS');
  }

  const matchedReady = [];
  const alreadyCheckedIn = [];
  const unknownIds = [];
  const invalidRows = [];
  const duplicateInFile = [];

  const seenCanonicalIds = new Set();

  for (const item of parsedRows) {
    const cleanId = String(item.rawId || '').trim().toUpperCase();
    if (!cleanId) {
      invalidRows.push({
        rowNumber: item.rowNumber,
        rawId: item.rawId,
        reason: 'Blank Participant ID',
      });
      continue;
    }

    const normalizedStatus = item.rawStatus
      ? item.rawStatus.toLowerCase() === 'revoked'
        ? 'Revoked'
        : item.rawStatus.toLowerCase() === 'present'
        ? 'Present'
        : null
      : 'Present';

    if (!normalizedStatus) {
      invalidRows.push({
        rowNumber: item.rowNumber,
        rawId: cleanId,
        reason: `Invalid attendance status "${item.rawStatus}" (expected Present or Revoked)`,
      });
      continue;
    }

    const matcher = buildParticipantIdMatcher(cleanId);
    const participant = await Participant.findOne({
      participantId: matcher || cleanId,
    })
      .select('participantId surname fullName eventId eventCode registrationStatus state district')
      .lean();

    if (!participant) {
      if (seenCanonicalIds.has(cleanId)) {
        duplicateInFile.push({
          rowNumber: item.rowNumber,
          participantId: cleanId,
          reason: 'Duplicate entry inside uploaded spreadsheet',
        });
      } else {
        seenCanonicalIds.add(cleanId);
        unknownIds.push({
          rowNumber: item.rowNumber,
          rawId: cleanId,
          reason: 'Participant ID not found in database',
        });
      }
      continue;
    }

    if (seenCanonicalIds.has(participant.participantId)) {
      duplicateInFile.push({
        rowNumber: item.rowNumber,
        participantId: participant.participantId,
        participantName: `${participant.surname} ${participant.fullName}`.trim(),
        reason: 'Duplicate Participant ID within the uploaded file',
      });
      continue;
    }
    seenCanonicalIds.add(participant.participantId);

    if (String(participant.eventId) !== String(eventDoc._id)) {
      invalidRows.push({
        rowNumber: item.rowNumber,
        rawId: participant.participantId,
        reason: `Participant registered for ${participant.eventCode}, not ${eventDoc.eventCode}`,
      });
      continue;
    }

    if (participant.registrationStatus !== 'Confirmed') {
      invalidRows.push({
        rowNumber: item.rowNumber,
        rawId: participant.participantId,
        reason: `Registration status is "${participant.registrationStatus}" (must be Confirmed)`,
      });
      continue;
    }

    const existing = await Attendance.findOne({
      participant: participant._id,
      event: eventDoc._id,
      attendanceDate: cleanDate,
    }).lean();

    if (existing && existing.status === normalizedStatus) {
      alreadyCheckedIn.push({
        rowNumber: item.rowNumber,
        participantId: participant.participantId,
        participantName: `${participant.surname} ${participant.fullName}`.trim(),
        status: existing.status,
        reason: `Already marked ${existing.status} for ${cleanDate}`,
      });
      continue;
    }

    matchedReady.push({
      rowNumber: item.rowNumber,
      participantId: participant.participantId,
      participantName: `${participant.surname} ${participant.fullName}`.trim(),
      location: `${participant.district}, ${participant.state}`,
      status: normalizedStatus,
      notes: item.rawNotes || `Excel import (${originalname || 'sheet'})`,
    });
  }

  return {
    filename: originalname || 'attendance-upload.xlsx',
    attendanceDate: cleanDate,
    eventCode: eventDoc.eventCode,
    summary: {
      totalRows: parsedRows.length,
      matchedCount: matchedReady.length,
      alreadyCheckedInCount: alreadyCheckedIn.length,
      unknownCount: unknownIds.length,
      invalidCount: invalidRows.length,
      duplicateCount: duplicateInFile.length,
    },
    preview: {
      matchedReady,
      alreadyCheckedIn,
      unknownIds,
      invalidRows,
      duplicateInFile,
    },
  };
}

/**
 * Commits validated rows from an Excel attendance import using the shared atomic attendance service.
 */
export async function commitExcelAttendanceImport({
  attendanceDate,
  expectedEventCode = 'SN27',
  entries = [],
  filename = 'excel-import.xlsx',
  admin,
}) {
  const eventCode = String(expectedEventCode || 'SN27').trim().toUpperCase();
  const eventDoc =
    (await Event.findOne({ eventCode }).lean()) ||
    (await Event.findOne({ isCurrent: true }).lean());
  const cleanDate = validateEventAndAttendanceDate(eventDoc, attendanceDate);

  if (!Array.isArray(entries) || entries.length === 0) {
    throw new AppError('No attendance entries provided to import.', 400, 'VALIDATION_ERROR');
  }

  const importBatchId = `IMP-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  let created = 0;
  let updated = 0;
  let alreadyCheckedIn = 0;
  let skipped = 0;
  const unknownIds = [];
  const invalidRows = [];
  const duplicateRows = [];
  const seenIds = new Set();

  for (const rawEntry of entries.slice(0, 2000)) {
    const rawId = String(
      typeof rawEntry === 'string' ? rawEntry : rawEntry?.participantId || ''
    )
      .trim()
      .toUpperCase();

    if (!rawId) {
      invalidRows.push({ participantId: '', reason: 'Blank Participant ID' });
      skipped += 1;
      continue;
    }

    if (seenIds.has(rawId)) {
      duplicateRows.push({ participantId: rawId, reason: 'Duplicate entry in import batch' });
      skipped += 1;
      continue;
    }
    seenIds.add(rawId);

    const status =
      typeof rawEntry === 'object' && rawEntry?.status === 'Revoked' ? 'Revoked' : 'Present';
    const notes =
      typeof rawEntry === 'object' && rawEntry?.notes
        ? String(rawEntry.notes).trim()
        : `Excel attendance import (${filename})`;

    const matcher = buildParticipantIdMatcher(rawId);
    const participant = await Participant.findOne({
      participantId: matcher || rawId,
    }).lean();

    if (!participant) {
      unknownIds.push({ participantId: rawId, reason: 'Participant not found' });
      skipped += 1;
      continue;
    }

    if (String(participant.eventId) !== String(eventDoc._id)) {
      invalidRows.push({
        participantId: participant.participantId,
        reason: `Registered for ${participant.eventCode}, not ${eventDoc.eventCode}`,
      });
      skipped += 1;
      continue;
    }

    try {
      const outcome = await recordParticipantAttendance({
        participant,
        eventDoc,
        attendanceDate: cleanDate,
        status,
        method: 'excel',
        admin,
        notes,
        importBatchId,
        importFilename: filename,
        throwOnDuplicatePresent: false,
      });
      if (outcome.alreadyCheckedIn) {
        alreadyCheckedIn += 1;
        skipped += 1;
      } else if (outcome.created) {
        created += 1;
      } else if (outcome.updated) {
        updated += 1;
      }
    } catch (err) {
      invalidRows.push({
        participantId: participant.participantId,
        reason: err.message || 'Attendance validation failed',
      });
      skipped += 1;
    }
  }

  return {
    importBatchId,
    filename,
    attendanceDate: cleanDate,
    eventCode: eventDoc.eventCode,
    totalProcessed: entries.length,
    created,
    updated,
    alreadyCheckedIn,
    skipped,
    unknownIds,
    invalidRows,
    duplicateRows,
    errors: [
      ...unknownIds.map((u) => `${u.participantId}: ${u.reason}`),
      ...invalidRows.map((i) => `${i.participantId || 'Row'}: ${i.reason}`),
      ...duplicateRows.map((d) => `${d.participantId}: ${d.reason}`),
    ].slice(0, 40),
  };
}
