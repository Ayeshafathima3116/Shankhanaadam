import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import Participant from '../models/Participant.js';

const SHEET_HEADERS = [
  'Participant ID',
  'Event Code',
  'Surname',
  'Full Name',
  'Date of Birth',
  'Age',
  'Gender',
  'Blood Group',
  'Mobile Number',
  'Email',
  'Aadhaar (Masked)',
  'State',
  'District',
  'City',
  'Address',
  'Experience Category',
  'Years of Experience',
  'Emergency Contact Name',
  'Emergency Contact Phone',
  'Guardian Name',
  'Physically Fit',
  'Own-Risk Declaration',
  'Photo URL',
  'QR Status',
  'Registration Status',
  'Registration Date',
];

let jsonWriteChain = Promise.resolve();
let queueWriteChain = Promise.resolve();
let cachedGoogleToken = { token: '', expiresAt: 0 };
let headerCheckedForSheet = false;
let processingQueue = false;

function withJsonLock(fn) {
  const next = jsonWriteChain.then(fn, fn);
  jsonWriteChain = next.catch(() => {});
  return next;
}

function withQueueLock(fn) {
  const next = queueWriteChain.then(fn, fn);
  queueWriteChain = next.catch(() => {});
  return next;
}

async function atomicWriteJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, filePath);
}

/**
 * Resolves the best accessible URL for a participant's uploaded photograph.
 * Prefers Cloudinary secure_url when available; falls back to the admin photo route.
 */
export function resolveParticipantPhotoUrl(participant) {
  if (participant?.photo?.url) {
    return participant.photo.url;
  }
  if (participant?._id) {
    const base = String(env.frontendUrl || 'https://shankhanaadham.com').replace(/\/+$/, '');
    return `${base}/api/admin/participants/${participant._id}/photo`;
  }
  return '';
}

/**
 * Normalizes a Mongoose Participant document or lean object for JSON & Google Sheets backup.
 */
export function serializeParticipantForBackup(participant) {
  const dobIso = participant.dateOfBirth
    ? new Date(participant.dateOfBirth).toISOString().slice(0, 10)
    : '';
  const regIso = participant.registrationDate
    ? new Date(participant.registrationDate).toISOString()
    : new Date().toISOString();

  return {
    participantId: participant.participantId || '',
    eventCode: participant.eventCode || '',
    surname: participant.surname || '',
    fullName: participant.fullName || '',
    dateOfBirth: dobIso,
    age: participant.age ?? '',
    gender: participant.gender || '',
    bloodGroup: participant.bloodGroup || '',
    mobileNumber: participant.mobileNumber || '',
    email: participant.email || '',
    aadhaarMasked: participant.aadhaarMasked || '',
    state: participant.state || '',
    district: participant.district || '',
    city: participant.city || '',
    address: participant.address || '',
    experienceLevel: participant.experienceLevel || '',
    yearsOfExperience: participant.yearsOfExperience ?? 0,
    emergencyContactName: participant.emergencyContactName || '',
    emergencyContactPhone: participant.emergencyContactPhone || '',
    guardianName: participant.guardianName || '',
    physicallyFit: participant.physicallyFit || 'Yes',
    ownRiskDeclaration: participant.ownRiskDeclaration || 'Yes',
    photoUrl: resolveParticipantPhotoUrl(participant),
    photoStorageType: participant.photo?.storageType || '',
    qrStatus: participant.qrStatus || 'Active',
    registrationStatus: participant.registrationStatus || 'Confirmed',
    registrationDate: regIso,
    backedUpAt: new Date().toISOString(),
  };
}

function recordToSheetRow(record) {
  return [
    record.participantId,
    record.eventCode,
    record.surname,
    record.fullName,
    record.dateOfBirth,
    record.age,
    record.gender,
    record.bloodGroup,
    record.mobileNumber,
    record.email,
    record.aadhaarMasked,
    record.state,
    record.district,
    record.city,
    record.address,
    record.experienceLevel,
    record.yearsOfExperience,
    record.emergencyContactName,
    record.emergencyContactPhone,
    record.guardianName,
    record.physicallyFit,
    record.ownRiskDeclaration,
    record.photoUrl,
    record.qrStatus,
    record.registrationStatus,
    record.registrationDate,
  ];
}

/**
 * Upserts a participant record into the structured JSON backup file atomically.
 */
export async function upsertJsonBackupRecord(record) {
  return withJsonLock(async () => {
    let payload = {
      event: 'Shankha Naadam 2027',
      updatedAt: new Date().toISOString(),
      totalRecords: 0,
      participants: [],
    };

    try {
      const raw = await fs.readFile(env.jsonBackupPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.participants)) {
        payload = parsed;
      }
    } catch {
      // File does not exist yet or is empty; start fresh
    }

    const idx = payload.participants.findIndex(
      (item) => item.participantId === record.participantId
    );
    if (idx >= 0) {
      payload.participants[idx] = record;
    } else {
      payload.participants.push(record);
    }

    payload.updatedAt = new Date().toISOString();
    payload.totalRecords = payload.participants.length;

    await atomicWriteJson(env.jsonBackupPath, payload);
    return { totalRecords: payload.totalRecords };
  });
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getGoogleAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cachedGoogleToken.token && cachedGoogleToken.expiresAt - 60 > now) {
    return cachedGoogleToken.token;
  }

  const { serviceAccountEmail, privateKey } = env.googleSheets;
  if (!serviceAccountEmail || !privateKey) {
    throw new Error('Google Service Account credentials are not configured.');
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccountEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      `Google OAuth token exchange failed (${tokenRes.status}): ${tokenJson.error_description || tokenJson.error || 'Unknown error'}`
    );
  }

  cachedGoogleToken = {
    token: tokenJson.access_token,
    expiresAt: now + Number(tokenJson.expires_in || 3600),
  };
  return cachedGoogleToken.token;
}

async function ensureSheetHeaderRow(accessToken, spreadsheetId, sheetName) {
  if (headerCheckedForSheet) return;
  const range = encodeURIComponent(`${sheetName}!A1:Z1`);
  const getRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!getRes.ok) {
    const errText = await getRes.text().catch(() => '');
    throw new Error(`Google Sheets header check failed (${getRes.status}): ${errText}`);
  }

  const getJson = await getRes.json().catch(() => ({}));
  const existingRow = Array.isArray(getJson.values) ? getJson.values[0] : null;
  if (!existingRow || existingRow.length === 0) {
    const putRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [SHEET_HEADERS] }),
      }
    );
    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => '');
      throw new Error(`Google Sheets header write failed (${putRes.status}): ${errText}`);
    }
  }
  headerCheckedForSheet = true;
}

export function isGoogleSheetsConfigured() {
  const { spreadsheetId, serviceAccountEmail, privateKey, webhookUrl } = env.googleSheets;
  return Boolean(
    webhookUrl || (spreadsheetId && serviceAccountEmail && privateKey)
  );
}

/**
 * Appends a single participant record to Google Sheets via either Service Account API v4
 * or an Apps Script Web App webhook.
 */
export async function appendRecordToGoogleSheet(record) {
  const { spreadsheetId, sheetName, serviceAccountEmail, privateKey, webhookUrl } =
    env.googleSheets;
  const row = recordToSheetRow(record);

  if (serviceAccountEmail && privateKey && spreadsheetId) {
    const accessToken = await getGoogleAccessToken();
    await ensureSheetHeaderRow(accessToken, spreadsheetId, sheetName);

    const appendRange = encodeURIComponent(`${sheetName}!A1`);
    const appendRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${appendRange}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [row] }),
      }
    );

    if (!appendRes.ok) {
      const errText = await appendRes.text().catch(() => '');
      throw new Error(`Google Sheets append failed (${appendRes.status}): ${errText}`);
    }
    return { mode: 'service_account' };
  }

  if (webhookUrl) {
    const hookRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spreadsheetId,
        sheetName,
        headers: SHEET_HEADERS,
        row,
        record,
      }),
    });

    if (!hookRes.ok) {
      const errText = await hookRes.text().catch(() => '');
      throw new Error(`Google Sheets webhook failed (${hookRes.status}): ${errText}`);
    }
    return { mode: 'webhook' };
  }

  throw new Error(
    'Google Sheets sync is not configured (set GOOGLE_SHEETS_WEBHOOK_URL or GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_PRIVATE_KEY).'
  );
}

async function readRetryQueue() {
  try {
    const raw = await fs.readFile(env.backupRetryQueuePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function upsertRetryQueueItem(item) {
  return withQueueLock(async () => {
    const queue = await readRetryQueue();
    const idx = queue.findIndex((q) => q.participantId === item.participantId);
    if (idx >= 0) {
      queue[idx] = item;
    } else {
      queue.push(item);
    }
    await atomicWriteJson(env.backupRetryQueuePath, queue);
  });
}

async function removeRetryQueueItem(participantId) {
  return withQueueLock(async () => {
    const queue = await readRetryQueue();
    const filtered = queue.filter((q) => q.participantId !== participantId);
    if (filtered.length !== queue.length) {
      await atomicWriteJson(env.backupRetryQueuePath, filtered);
    }
  });
}

function nextRetryTimestampMs(attempts) {
  const delaysMs = [10_000, 30_000, 120_000, 300_000, 600_000];
  const delay = delaysMs[Math.min(attempts, delaysMs.length - 1)];
  return Date.now() + delay;
}

/**
 * Attempts to sync a serialized participant record to JSON and Google Sheets.
 * Returns status flags; any failure is queued for automatic background retry.
 */
export async function syncParticipantBackups(record, { needJson = true, needSheets = true } = {}, attempts = 0) {
  let jsonOk = !needJson;
  let sheetsOk = !needSheets;
  const errors = [];

  if (needJson) {
    try {
      await upsertJsonBackupRecord(record);
      jsonOk = true;
    } catch (err) {
      errors.push(`JSON: ${err.message}`);
      console.error(`[Backup] JSON backup failed for ${record.participantId}:`, err.message);
    }
  }

  if (needSheets) {
    try {
      await appendRecordToGoogleSheet(record);
      sheetsOk = true;
    } catch (err) {
      errors.push(`Sheets: ${err.message}`);
      console.warn(`[Backup] Google Sheets backup failed for ${record.participantId}:`, err.message);
    }
  }

  if (!jsonOk || !sheetsOk) {
    const nextAttempts = attempts + 1;
    await upsertRetryQueueItem({
      participantId: record.participantId,
      record,
      needJson: !jsonOk,
      needSheets: !sheetsOk,
      attempts: nextAttempts,
      nextRetryAt: nextRetryTimestampMs(nextAttempts),
      lastError: errors.join(' | '),
      updatedAt: new Date().toISOString(),
    });
  } else {
    await removeRetryQueueItem(record.participantId);
  }

  return { jsonOk, sheetsOk, errors };
}

/**
 * Non-blocking fire-and-forget entry point called right after MongoDB registration save.
 * Never throws or delays the participant's confirmation PDF response.
 */
export function enqueueParticipantBackup(participant) {
  const record = serializeParticipantForBackup(participant);
  const needSheets = !env.googleSheets.managedByAtlas;
  setImmediate(() => {
    syncParticipantBackups(record, { needJson: true, needSheets }).catch((err) => {
      console.error('[Backup] Unexpected backup error:', err?.message || err);
    });
  });
}

/**
 * Processes due items in the persistent retry queue (called on startup and interval).
 */
export async function processBackupRetryQueue() {
  if (processingQueue) return;
  processingQueue = true;
  try {
    const queue = await readRetryQueue();
    if (queue.length === 0) return;

    const now = Date.now();
    for (const item of queue) {
      if (item.nextRetryAt && item.nextRetryAt > now) continue;
      if (item.needSheets && !item.needJson && !isGoogleSheetsConfigured()) continue;
      await syncParticipantBackups(
        item.record,
        { needJson: item.needJson, needSheets: item.needSheets },
        item.attempts || 0
      );
    }
  } catch (err) {
    console.warn('[Backup] Retry queue sweep failed:', err?.message || err);
  } finally {
    processingQueue = false;
  }
}

/**
 * Full backfill/re-sync of all MongoDB participants to JSON backup and (if configured) Google Sheets.
 */
export async function syncAllParticipantsToBackups() {
  const participants = await Participant.find({}).sort({ registrationDate: 1 }).lean();
  const records = participants.map(serializeParticipantForBackup);

  await withJsonLock(async () => {
    await atomicWriteJson(env.jsonBackupPath, {
      event: 'Shankha Naadam 2027',
      updatedAt: new Date().toISOString(),
      totalRecords: records.length,
      participants: records,
    });
  });

  let sheetsSynced = 0;
  let sheetsFailed = 0;

  if (isGoogleSheetsConfigured()) {
    for (const rec of records) {
      try {
        await appendRecordToGoogleSheet(rec);
        sheetsSynced += 1;
      } catch {
        sheetsFailed += 1;
      }
    }
  }

  return {
    totalMongoRecords: records.length,
    jsonBackupPath: env.jsonBackupPath,
    googleSheetsConfigured: isGoogleSheetsConfigured(),
    sheetsSynced,
    sheetsFailed,
  };
}

export async function getBackupStatusSummary() {
  const [mongoCount, queue] = await Promise.all([
    Participant.countDocuments({}),
    readRetryQueue(),
  ]);

  let jsonCount = 0;
  let jsonUpdatedAt = null;
  try {
    const raw = await fs.readFile(env.jsonBackupPath, 'utf8');
    const parsed = JSON.parse(raw);
    jsonCount = Array.isArray(parsed?.participants) ? parsed.participants.length : 0;
    jsonUpdatedAt = parsed?.updatedAt || null;
  } catch {
    // Not created yet
  }

  return {
    mongoCount,
    jsonCount,
    jsonUpdatedAt,
    jsonBackupPath: env.jsonBackupPath,
    googleSheetsConfigured: isGoogleSheetsConfigured(),
    spreadsheetId: env.googleSheets.spreadsheetId,
    pendingRetries: queue.length,
  };
}
