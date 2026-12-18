import ExcelJS from 'exceljs';
import Participant from '../models/Participant.js';
import Attendance from '../models/Attendance.js';
import Certificate from '../models/Certificate.js';
import EmailLog from '../models/EmailLog.js';

const HEADER_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF71352D' }, // Temple Maroon from official palette
};

const HEADER_FONT = {
  name: 'Calibri',
  bold: true,
  color: { argb: 'FFF7F1E5' }, // Warm Cream from official palette
  size: 11,
};

const ALT_ROW_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF7F1E5' },
};

const BORDER_STYLE = {
  top: { style: 'thin', color: { argb: 'FFE8D5B5' } },
  bottom: { style: 'thin', color: { argb: 'FFE8D5B5' } },
  left: { style: 'thin', color: { argb: 'FFE8D5B5' } },
  right: { style: 'thin', color: { argb: 'FFE8D5B5' } },
};

export function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvBuffer(headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  return Buffer.from(`\uFEFF${lines.join('\r\n')}`, 'utf8');
}

function styleWorksheet(ws, columns) {
  ws.columns = columns;
  if (columns.length > 0) {
    const lastColLetter = ws.getColumn(columns.length).letter;
    ws.autoFilter = `A1:${lastColLetter}1`;
  }
  const headerRow = ws.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = BORDER_STYLE;
  });
}

function styleDataRows(ws, startRow = 2) {
  for (let r = startRow; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r);
    row.height = 22;
    row.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 10.5, color: { argb: 'FF361E13' } };
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = BORDER_STYLE;
      if (r % 2 === 1) {
        cell.fill = ALT_ROW_FILL;
      }
    });
  }
}

function formatDateIso(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
  return d.toISOString().slice(0, 10);
}

function formatDateTimeIst(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) return String(dt);
  return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}

export async function buildExportPayload({
  reportType = 'participants',
  format = 'xlsx',
  participantFilter = {},
  includeSensitive = false,
  exportedBy = 'Admin',
}) {
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const exportedAtIst = formatDateTimeIst(now);

  const [participants, attendanceRecords, certificates, emailLogs] = await Promise.all([
    Participant.find(participantFilter).sort({ registrationDate: -1 }).lean(),
    Attendance.find().populate('participant', 'participantId surname fullName state district mobileNumber').sort({ attendanceDate: 1, updatedAt: -1 }).lean(),
    Certificate.find().populate('participant', 'participantId surname fullName state district email').sort({ issuedAt: -1 }).lean(),
    EmailLog.find({ category: 'Certificate', status: { $in: ['Failed', 'Bounced'] } }).sort({ createdAt: -1 }).lean(),
  ]);

  // Build lookup maps per participant
  const attByPid = new Map();
  for (const a of attendanceRecords) {
    if (a.status !== 'Present') continue;
    const pid = a.participantId;
    if (!attByPid.has(pid)) attByPid.set(pid, []);
    attByPid.get(pid).push(a.attendanceDate);
  }
  const certByPid = new Map();
  for (const c of certificates) {
    certByPid.set(c.participantId, c);
  }

  // Filter attendance & certificates when scoped to filtered participants
  const pidSet = new Set(participants.map((p) => p.participantId));
  const scopedAttendance = Object.keys(participantFilter).length
    ? attendanceRecords.filter((a) => pidSet.has(a.participantId))
    : attendanceRecords;
  const scopedCertificates = Object.keys(participantFilter).length
    ? certificates.filter((c) => pidSet.has(c.participantId))
    : certificates;

  const buildParticipantRow = (p) => {
    const dates = attByPid.get(p.participantId) || [];
    const cert = certByPid.get(p.participantId);
    const base = {
      participantId: p.participantId,
      surname: p.surname,
      fullName: p.fullName,
      age: p.age,
      gender: p.gender,
      mobileNumber: p.mobileNumber,
      email: p.email,
      state: p.state,
      district: p.district,
      city: p.city,
      experienceLevel: p.experienceLevel,
      yearsOfExperience: p.yearsOfExperience,
      physicallyFit: p.physicallyFit,
      ownRiskDeclaration: p.ownRiskDeclaration,
      accommodationNeed: p.accommodationNeed,
      registrationStatus: p.registrationStatus,
      attendanceDates: dates.length ? dates.join(', ') : 'Not Checked In',
      certificateStatus: cert ? `${cert.status} (${cert.certificateNumber})` : p.certificateEligible === true ? 'Eligible' : 'Pending',
      registrationDate: formatDateTimeIst(p.registrationDate),
    };
    if (includeSensitive) {
      base.aadhaarMasked = p.aadhaarMasked;
      base.address = p.address;
      base.emergencyContactName = p.emergencyContactName;
      base.emergencyContactPhone = p.emergencyContactPhone;
    }
    return base;
  };

  const participantCols = [
    { header: 'Registration ID', key: 'participantId', width: 18 },
    { header: 'Surname', key: 'surname', width: 16 },
    { header: 'Full Name', key: 'fullName', width: 26 },
    { header: 'Age', key: 'age', width: 8 },
    { header: 'Gender', key: 'gender', width: 10 },
    { header: 'Mobile Number', key: 'mobileNumber', width: 15 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'State', key: 'state', width: 18 },
    { header: 'District', key: 'district', width: 18 },
    { header: 'City', key: 'city', width: 16 },
    { header: 'Participation Category', key: 'experienceLevel', width: 28 },
    { header: 'Experience (Yrs)', key: 'yearsOfExperience', width: 14 },
    { header: 'Physically Fit', key: 'physicallyFit', width: 13 },
    { header: 'Own Risk', key: 'ownRiskDeclaration', width: 12 },
    { header: 'Accommodation', key: 'accommodationNeed', width: 24 },
    { header: 'Registration Status', key: 'registrationStatus', width: 18 },
    { header: 'Attendance Status', key: 'attendanceDates', width: 22 },
    { header: 'Certificate Status', key: 'certificateStatus', width: 24 },
    { header: 'Registration Date', key: 'registrationDate', width: 22 },
  ];
  if (includeSensitive) {
    participantCols.push(
      { header: 'Aadhaar (Masked)', key: 'aadhaarMasked', width: 18 },
      { header: 'Postal Address', key: 'address', width: 34 },
      { header: 'Emergency Contact', key: 'emergencyContactName', width: 22 },
      { header: 'Emergency Phone', key: 'emergencyContactPhone', width: 16 }
    );
  }

  // CSV Single-Report Dispatch
  if (format === 'csv') {
    let headers = [];
    let csvRows = [];
    let filename = `ShankhaNaadam-${reportType}-${dateStamp}.csv`;

    if (reportType === 'attendance') {
      headers = ['Participant ID', 'Full Name', 'State', 'District', 'Attendance Date', 'Status', 'Marked By', 'Notes', 'Marked At'];
      csvRows = scopedAttendance.map((a) => [
        a.participantId,
        a.participant ? `${a.participant.surname} ${a.participant.fullName}` : '',
        a.participant?.state || '',
        a.participant?.district || '',
        a.attendanceDate,
        a.status,
        a.markedByName,
        a.notes || '',
        formatDateTimeIst(a.markedAt),
      ]);
    } else if (reportType === 'certificates') {
      headers = ['Certificate Number', 'Participant ID', 'Participant Name', 'Email', 'Status', 'Approval', 'Revision', 'Email Delivery', 'Attended Dates', 'Issued At'];
      csvRows = scopedCertificates.map((c) => [
        c.certificateNumber,
        c.participantId,
        c.participant ? `${c.participant.surname} ${c.participant.fullName}` : '',
        c.participant?.email || '',
        c.status,
        c.approvalStatus || 'Approved',
        c.revision || 1,
        c.emailDeliveryStatus || 'Not Sent',
        (c.attendedDates || []).join(', '),
        formatDateTimeIst(c.issuedAt),
      ]);
    } else if (reportType === 'state-wise') {
      const map = new Map();
      participants.forEach((p) => {
        const key = p.state || 'Unknown';
        map.set(key, (map.get(key) || 0) + 1);
      });
      headers = ['State / UT', 'Total Registrations'];
      csvRows = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    } else if (reportType === 'day-wise') {
      const map = new Map();
      scopedAttendance.filter((a) => a.status === 'Present').forEach((a) => {
        map.set(a.attendanceDate, (map.get(a.attendanceDate) || 0) + 1);
      });
      headers = ['Event Date', 'Checked-In Count'];
      csvRows = Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    } else if (reportType === 'accommodation') {
      headers = ['Registration ID', 'Full Name', 'Gender', 'Age', 'Mobile', 'State', 'District', 'Accommodation Request', 'Registration Status'];
      csvRows = participants
        .filter((p) => p.accommodationNeed && p.accommodationNeed !== 'Not Required')
        .map((p) => [
          p.participantId,
          `${p.surname} ${p.fullName}`,
          p.gender,
          p.age,
          p.mobileNumber,
          p.state,
          p.district,
          p.accommodationNeed,
          p.registrationStatus,
        ]);
    } else {
      headers = participantCols.map((c) => c.header);
      csvRows = participants.map((p) => {
        const rowObj = buildParticipantRow(p);
        return participantCols.map((c) => rowObj[c.key]);
      });
      filename = `ShankhaNaadam-Participants-${dateStamp}.csv`;
    }

    return {
      buffer: buildCsvBuffer(headers, csvRows),
      contentType: 'text/csv; charset=utf-8',
      filename,
      count: csvRows.length,
    };
  }

  // Rich Multi-Sheet XLSX Workbook
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Shankha Naadam 2027 Admin Portal';
  workbook.created = now;

  const addMetaSheet = () => {
    const meta = workbook.addWorksheet('Export Info', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    styleWorksheet(meta, [
      { header: 'Report Field', key: 'field', width: 28 },
      { header: 'Value', key: 'value', width: 52 },
    ]);
    meta.addRow({ field: 'Platform', value: 'Shankha Naadam – National Conch Blowing Festival 2027' });
    meta.addRow({ field: 'Report Type', value: reportType });
    meta.addRow({ field: 'Export Timestamp (IST)', value: exportedAtIst });
    meta.addRow({ field: 'Exported By', value: exportedBy });
    meta.addRow({ field: 'Total Participants Included', value: participants.length });
    meta.addRow({
      field: 'Sensitive Fields Included',
      value: includeSensitive ? 'Yes (Authorized Super Admin)' : 'No (Excluded by Default Policy)',
    });
    styleDataRows(meta);
  };

  const addParticipantsSheet = (name = 'Participants') => {
    const ws = workbook.addWorksheet(name, {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    styleWorksheet(ws, participantCols);
    participants.forEach((p) => ws.addRow(buildParticipantRow(p)));
    styleDataRows(ws);
  };

  const addStateWiseSheet = () => {
    const ws = workbook.addWorksheet('State-wise Report', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    styleWorksheet(ws, [
      { header: 'State / UT', key: 'state', width: 28 },
      { header: 'Registrations', key: 'total', width: 16 },
      { header: 'Confirmed', key: 'confirmed', width: 14 },
      { header: 'Accommodation Requests', key: 'accom', width: 24 },
    ]);
    const stateMap = new Map();
    participants.forEach((p) => {
      const k = p.state || 'Unknown';
      const cur = stateMap.get(k) || { state: k, total: 0, confirmed: 0, accom: 0 };
      cur.total += 1;
      if (p.registrationStatus === 'Confirmed') cur.confirmed += 1;
      if (p.accommodationNeed && p.accommodationNeed !== 'Not Required') cur.accom += 1;
      stateMap.set(k, cur);
    });
    Array.from(stateMap.values())
      .sort((a, b) => b.total - a.total)
      .forEach((r) => ws.addRow(r));
    styleDataRows(ws);
  };

  const addDayWiseSheet = () => {
    const ws = workbook.addWorksheet('Day-wise Attendance', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    styleWorksheet(ws, [
      { header: 'Attendance Date', key: 'date', width: 18 },
      { header: 'Present Count', key: 'present', width: 16 },
      { header: 'Revoked Count', key: 'revoked', width: 16 },
    ]);
    const dayMap = new Map();
    scopedAttendance.forEach((a) => {
      const cur = dayMap.get(a.attendanceDate) || { date: a.attendanceDate, present: 0, revoked: 0 };
      if (a.status === 'Present') cur.present += 1;
      else cur.revoked += 1;
      dayMap.set(a.attendanceDate, cur);
    });
    Array.from(dayMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((r) => ws.addRow(r));
    styleDataRows(ws);
  };

  const addAttendanceSheet = () => {
    const ws = workbook.addWorksheet('Attendance Log', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    styleWorksheet(ws, [
      { header: 'Registration ID', key: 'participantId', width: 18 },
      { header: 'Full Name', key: 'name', width: 26 },
      { header: 'State', key: 'state', width: 18 },
      { header: 'District', key: 'district', width: 18 },
      { header: 'Attendance Date', key: 'attendanceDate', width: 16 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Verified By', key: 'markedByName', width: 22 },
      { header: 'Notes', key: 'notes', width: 28 },
      { header: 'Timestamp (IST)', key: 'markedAt', width: 22 },
    ]);
    scopedAttendance.forEach((a) =>
      ws.addRow({
        participantId: a.participantId,
        name: a.participant ? `${a.participant.surname} ${a.participant.fullName}` : '',
        state: a.participant?.state || '',
        district: a.participant?.district || '',
        attendanceDate: a.attendanceDate,
        status: a.status,
        markedByName: a.markedByName,
        notes: a.notes || '',
        markedAt: formatDateTimeIst(a.markedAt),
      })
    );
    styleDataRows(ws);
  };

  const addCertificatesSheet = () => {
    const ws = workbook.addWorksheet('Certificates', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    styleWorksheet(ws, [
      { header: 'Certificate Number', key: 'certificateNumber', width: 22 },
      { header: 'Registration ID', key: 'participantId', width: 18 },
      { header: 'Participant Name', key: 'name', width: 26 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Approval Status', key: 'approvalStatus', width: 18 },
      { header: 'Revision', key: 'revision', width: 10 },
      { header: 'Email Delivery', key: 'emailDeliveryStatus', width: 16 },
      { header: 'Attended Dates', key: 'attendedDates', width: 22 },
      { header: 'Issued At (IST)', key: 'issuedAt', width: 22 },
    ]);
    scopedCertificates.forEach((c) =>
      ws.addRow({
        certificateNumber: c.certificateNumber,
        participantId: c.participantId,
        name: c.participant ? `${c.participant.surname} ${c.participant.fullName}` : '',
        email: c.participant?.email || '',
        status: c.status,
        approvalStatus: c.approvalStatus || 'Approved',
        revision: c.revision || 1,
        emailDeliveryStatus: c.emailDeliveryStatus || 'Not Sent',
        attendedDates: (c.attendedDates || []).join(', '),
        issuedAt: formatDateTimeIst(c.issuedAt),
      })
    );
    styleDataRows(ws);
  };

  const addAccommodationSheet = () => {
    const ws = workbook.addWorksheet('Accommodation Requests', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    styleWorksheet(ws, [
      { header: 'Registration ID', key: 'participantId', width: 18 },
      { header: 'Full Name', key: 'name', width: 26 },
      { header: 'Gender', key: 'gender', width: 10 },
      { header: 'Age', key: 'age', width: 8 },
      { header: 'Mobile', key: 'mobileNumber', width: 15 },
      { header: 'State', key: 'state', width: 18 },
      { header: 'District', key: 'district', width: 18 },
      { header: 'Accommodation Preference', key: 'accommodationNeed', width: 28 },
      { header: 'Registration Status', key: 'registrationStatus', width: 18 },
    ]);
    participants
      .filter((p) => p.accommodationNeed && p.accommodationNeed !== 'Not Required')
      .forEach((p) =>
        ws.addRow({
          participantId: p.participantId,
          name: `${p.surname} ${p.fullName}`,
          gender: p.gender,
          age: p.age,
          mobileNumber: p.mobileNumber,
          state: p.state,
          district: p.district,
          accommodationNeed: p.accommodationNeed,
          registrationStatus: p.registrationStatus,
        })
      );
    styleDataRows(ws);
  };

  if (reportType === 'attendance') {
    addAttendanceSheet();
    addDayWiseSheet();
    addMetaSheet();
  } else if (reportType === 'certificates') {
    addCertificatesSheet();
    if (emailLogs.length > 0) {
      const failWs = workbook.addWorksheet('Failed Deliveries', {
        views: [{ state: 'frozen', ySplit: 1 }],
      });
      styleWorksheet(failWs, [
        { header: 'Participant ID', key: 'participantId', width: 18 },
        { header: 'Email', key: 'recipientEmail', width: 28 },
        { header: 'Status', key: 'status', width: 12 },
        { header: 'Error / Bounce Reason', key: 'reason', width: 42 },
        { header: 'Logged At', key: 'createdAt', width: 22 },
      ]);
      emailLogs.forEach((l) =>
        failWs.addRow({
          participantId: l.participantId,
          recipientEmail: l.recipientEmail,
          status: l.status,
          reason: l.bounceReason || l.errorMessage || '',
          createdAt: formatDateTimeIst(l.createdAt),
        })
      );
      styleDataRows(failWs);
    }
    addMetaSheet();
  } else if (reportType === 'state-wise') {
    addStateWiseSheet();
    addMetaSheet();
  } else if (reportType === 'day-wise') {
    addDayWiseSheet();
    addAttendanceSheet();
    addMetaSheet();
  } else if (reportType === 'accommodation') {
    addAccommodationSheet();
    addMetaSheet();
  } else if (reportType === 'comprehensive') {
    addParticipantsSheet('Participants');
    addStateWiseSheet();
    addDayWiseSheet();
    addAttendanceSheet();
    addCertificatesSheet();
    addAccommodationSheet();
    addMetaSheet();
  } else {
    addParticipantsSheet('Participants');
    addStateWiseSheet();
    addMetaSheet();
  }

  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  return {
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: `ShankhaNaadam-${reportType}-${dateStamp}.xlsx`,
    count: participants.length,
  };
}

export const REGISTRATION_EXPORT_FIELDS = [
  { key: 'participantId', header: 'Participant ID', width: 18, value: (p) => p.participantId || '' },
  { key: 'surname', header: 'Surname / Family Name', width: 20, value: (p) => p.surname || '' },
  { key: 'fullName', header: 'Full Name (as per Aadhaar)', width: 28, value: (p) => p.fullName || '' },
  { key: 'dateOfBirth', header: 'Date of Birth', width: 14, value: (p) => formatDateIso(p.dateOfBirth) },
  { key: 'age', header: 'Age', width: 8, value: (p) => p.age ?? '' },
  { key: 'gender', header: 'Gender', width: 10, value: (p) => p.gender || '' },
  { key: 'bloodGroup', header: 'Blood Group', width: 12, value: (p) => p.bloodGroup || '' },
  { key: 'aadhaarMasked', header: 'Aadhaar Number (Masked)', width: 20, value: (p) => p.aadhaarMasked || '' },
  { key: 'mobileNumber', header: 'Mobile Number', width: 16, value: (p) => p.mobileNumber || '' },
  { key: 'email', header: 'Email Address', width: 28, value: (p) => p.email || '' },
  { key: 'state', header: 'State / Union Territory', width: 22, value: (p) => p.state || '' },
  { key: 'district', header: 'District', width: 18, value: (p) => p.district || '' },
  { key: 'city', header: 'City / Town / Village', width: 20, value: (p) => p.city || '' },
  { key: 'address', header: 'Full Postal Address', width: 36, value: (p) => p.address || '' },
  { key: 'experienceLevel', header: 'Conch Experience Level', width: 28, value: (p) => p.experienceLevel || '' },
  { key: 'yearsOfExperience', header: 'Years of Experience', width: 18, value: (p) => p.yearsOfExperience ?? 0 },
  { key: 'emergencyContactName', header: 'Emergency Contact Name', width: 24, value: (p) => p.emergencyContactName || '' },
  { key: 'emergencyContactPhone', header: 'Emergency Contact Phone', width: 22, value: (p) => p.emergencyContactPhone || '' },
  { key: 'accommodationNeed', header: 'Accommodation Preference', width: 28, value: (p) => p.accommodationNeed || '' },
  { key: 'physicallyFit', header: 'Physically Fit Declaration', width: 20, value: (p) => p.physicallyFit || '' },
  { key: 'ownRiskDeclaration', header: 'Own Risk Declaration', width: 20, value: (p) => p.ownRiskDeclaration || '' },
  { key: 'registrationStatus', header: 'Registration Status', width: 18, value: (p) => p.registrationStatus || '' },
  { key: 'registrationDate', header: 'Registration Date', width: 22, value: (p) => formatDateTimeIst(p.registrationDate) },
];

const FIELD_MAP = new Map(REGISTRATION_EXPORT_FIELDS.map((f) => [f.key, f]));

export async function buildCustomFieldsWorkbookBuffer({ fields = [], exportedBy = 'Admin' }) {
  const uniqueKeys = [...new Set(fields.map((f) => String(f || '').trim()).filter((k) => FIELD_MAP.has(k)))];
  const selectedSpecs = uniqueKeys.map((k) => FIELD_MAP.get(k));
  const participants = await Participant.find().sort({ registrationDate: -1 }).lean();

  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = exportedBy || 'Shankha Naadam 2027 Admin Portal';
  workbook.created = now;

  const ws = workbook.addWorksheet('Selected Participant Fields', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  styleWorksheet(
    ws,
    selectedSpecs.map((spec) => ({
      header: spec.header,
      key: spec.key,
      width: spec.width,
    }))
  );

  for (const participant of participants) {
    const rowObj = {};
    for (const spec of selectedSpecs) {
      rowObj[spec.key] = spec.value(participant);
    }
    ws.addRow(rowObj);
  }
  styleDataRows(ws);

  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  return {
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: `ShankhaNaadam-XL-Export-${dateStamp}.xlsx`,
    count: participants.length,
    fieldKeys: uniqueKeys,
  };
}
