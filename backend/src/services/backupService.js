import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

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
  'Experience Level',
  'Years of Experience',
  'Emergency Contact Name',
  'Emergency Contact Phone',
  'Accommodation Need',
  'Registration Category',
  'Group Name',
  'Guardian Name',
  'Travel Mode',
  'Arrival Date',
  'Physically Fit',
  'Own Risk Declaration',
  'Registration Status',
  'Registration Date',
  'QR Status',
  'Photo Storage',
  'Photo Filename / URL',
  'Backed Up At',
];

const RETRY_DELAYS_MS = [5_000, 15_000, 45_000, 120_000, 300_000, 600_000];

let jsonWriteChain = Promise.resolve();
let queueWriteChain = Promise.resolve();
let retryTimer = null;
let cachedToken = { accessToken: '', expiresAtMs: 0 };
let sheetsHeaderEnsured = false;
let missingSheetsConfigWarned = false;

function enqueueJsonWrite(task) {
  const next = jsonWriteChain.then(task, task);
  jsonWriteChain = next.catch(() => {});
  return next;
}

function enqueueQueueWrite(task) {
  const next = queueWriteChain.then(task, task);
  queueWriteChain = next.catch(() => {});
  return next;
}

async function atomicWriteJson(targetPath, data) {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, targetPath);
}

async function readJsonSafe(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function serializeParticipantForBackup(participant) {
  const p = participant?.toObject ? participant.toObject() : participant || {};
  return {
    participantId: p.participantId || '',
    eventCode: p.eventCode || 'SN27',
    surname: p.surname || '',
    fullName: p.fullName || '',
    dateOfBirth: p.dateOfBirth ? new Date(p.dateOfBirth).toISOString().slice(0, 10) : '',
    age: Number(p.age || 0),
    gender: p.gender || '',
    bloodGroup: p.bloodGroup || '',
    mobileNumber: p.mobileNumber || '',
    email: p.email || '',
    aadhaarMasked: p.aadhaarMasked || '',
    state: p.state || '',
    district: p.district || '',
    city: p.city || '',
    address: p.address || '',
    experienceLevel: p.experienceLevel || '',
    yearsOfExperience: Number(p.yearsOfExperience || 0),
    emergencyContactName: p.emergencyContactName || '',
    emergencyContactPhone: p.emergencyContactPhone || '',
    accommodationNeed: p.accommodationNeed || 'Not Required',
    registrationCategory: p.registrationCategory || 'Individual',
    groupName: p.groupName || '',
    guardianName: p.guardianName || '',
    travelMode: p.travelMode || '',
    arrivalDate: p.arrivalDate || '',
    physicallyFit: p.physicallyFit || 'Yes',
    ownRiskDeclaration: p.ownRiskDeclaration || 'Yes',
    consentAccepted: Boolean(p.consentAccepted),
    consentTimestamp: p.consentTimestamp ? new Date(p.consentTimestamp).toISOString() : '',
    registrationStatus: p.registrationStatus || 'Confirmed',
    registrationDate: p.registrationDate
      ? new Date(p.registrationDate).toISOString()
      : new Date().toISOString(),
    qrStatus: p.qrStatus || 'Active',
    photo: p.photo
      ? {
          storageType: p.photo.storageType || 'local',
          filename: p.photo.filename || '',
          url: p.photo.url || '',
        }
      : null,
    backedUpAt: new Date().toISOString(),
  };
}

function formatIstDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (type) => parts.find((p) => p.type === type)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')} IST`;
}

function toSheetRow(record) {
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
    record.accommodationNeed,
    record.registrationCategory,
    record.groupName,
    record.guardianName,
    record.travelMode,
    record.arrivalDate,
    record.physicallyFit,
    record.ownRiskDeclaration,
    record.registrationStatus,
    formatIstDateTime(record.registrationDate),
    record.qrStatus,
    record.photo?.storageType || '',
    record.photo?.url || record.photo?.filename || '',
    formatIstDateTime(record.backedUpAt),
  ];
}

export async function upsertParticipantJsonBackup(record) {
  return enqueueJsonWrite(async () => {
    const current = await readJsonSafe(env.participantBackupJsonPath, {
      updatedAt: null,
      totalRecords: 0,
      records: [],
    });
    const records = Array.isArray(current?.records) ? current.records : [];
    const idx = records.findIndex((item) => item.participantId === record.participantId);
    if (idx >= 0) {
      records[idx] = record;
    } else {
      records.push(record);
    }

    await atomicWriteJson(env.participantBackupJsonPath, {
      updatedAt: new Date().toISOString(),
      totalRecords: records.length,
      records,
    });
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
  if (cachedToken.accessToken && Date.now() < cachedToken.expiresAtMs) {
    return cachedToken.accessToken;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: env.googleSheets.clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();
  const signature = signer
    .sign(env.googleSheets.privateKey)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

  const assertion = `${unsignedJwt}.${signature}`;
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Google OAuth token error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: Date.now() + Math.max(60, Number(data.expires_in || 3600) - 300) * 1000,
  };
  return cachedToken.accessToken;
}

async function ensureSheetHeaderRow(accessToken) {
  if (sheetsHeaderEnsured) return;

  const { spreadsheetId, tabName } = env.googleSheets;
  const headerRange = encodeURIComponent(`${tabName}!A1:AG1`);
  const getUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${headerRange}`;

  const checkRes = await fetch(getUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!checkRes.ok) {
    const errText = await checkRes.text().catch(() => '');
    throw new Error(`Google Sheets header check failed (${checkRes.status}): ${errText}`);
  }

  const existing = await checkRes.json();
  const hasHeaders = Array.isArray(existing.values) && existing.values[0]?.length > 0;
  if (!hasHeaders) {
    const putUrl = `${getUrl}?valueInputOption=RAW`;
    const writeRes = await fetch(putUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [SHEET_HEADERS] }),
    });
    if (!writeRes.ok) {
      const errText = await writeRes.text().catch(() => '');
      throw new Error(`Google Sheets header write failed (${writeRes.status}): ${errText}`);
    }
  }

  sheetsHeaderEnsured = true;
}

export function isGoogleSheetsConfigured() {
  return Boolean(
    env.googleSheets.webhookUrl ||
      (env.googleSheets.spreadsheetId &&
        env.googleSheets.clientEmail &&
        env.googleSheets.privateKey)
  );
}

export async function appendParticipantToGoogleSheets(record) {
  if (env.googleSheets.webhookUrl) {
    const res = await fetch(env.googleSheets.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ headers: SHEET_HEADERS, row: toSheetRow(record), record }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Google Sheets webhook failed (${res.status}): ${text}`);
    }
    return { skipped: false, mode: 'webhook' };
  }

  if (
    !env.googleSheets.spreadsheetId ||
    !env.googleSheets.clientEmail ||
    !env.googleSheets.privateKey
  ) {
    if (!missingSheetsConfigWarned) {
      missingSheetsConfigWarned = true;
      console.warn(
        '[Backup] Google Sheets sync skipped: set GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY (or GOOGLE_SHEETS_WEBHOOK_URL) in backend/.env to enable.'
      );
    }
    return { skipped: true };
  }

  const accessToken = await getGoogleAccessToken();
  await ensureSheetHeaderRow(accessToken);

  const range = encodeURIComponent(`${env.googleSheets.tabName}!A:AG`);
  const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    env.googleSheets.spreadsheetId
  )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const res = await fetch(appendUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values: [toSheetRow(record)] }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google Sheets append failed (${res.status}): ${text}`);
  }

  return { skipped: false, mode: 'api' };
}

async function addPendingSyncTask(target, record, errorMessage) {
  await enqueueQueueWrite(async () => {
    const queue = await readJsonSafe(env.pendingBackupQueuePath, []);
    const items = Array.isArray(queue) ? queue : [];
    const existingIdx = items.findIndex(
      (item) => item.target === target && item.record?.participantId === record.participantId
    );
    const entry = {
      target,
      record,
      attempts: 1,
      nextRetryAt: Date.now() + RETRY_DELAYS_MS[0],
      lastError: errorMessage,
      updatedAt: new Date().toISOString(),
    };
    if (existingIdx >= 0) {
      items[existingIdx] = entry;
    } else {
      items.push(entry);
    }
    await atomicWriteJson(env.pendingBackupQueuePath, items);
  });
  scheduleNextRetrySweep(RETRY_DELAYS_MS[0]);
}

function scheduleNextRetrySweep(delayMs = RETRY_DELAYS_MS[0]) {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    processPendingBackupQueue().catch((err) => {
      console.error('[Backup] Retry sweep failed:', err?.message || err);
    });
  }, delayMs);
}

export async function processPendingBackupQueue() {
  const pending = await enqueueQueueWrite(async () => {
    const data = await readJsonSafe(env.pendingBackupQueuePath, []);
    return Array.isArray(data) ? data : [];
  });

  if (pending.length === 0) return { processed: 0, remaining: 0 };

  const now = Date.now();
  const nextQueue = [];
  let nextSoonestDelay = null;

  for (const item of pending) {
    if (item.nextRetryAt && item.nextRetryAt > now) {
      nextQueue.push(item);
      const waitMs = item.nextRetryAt - now;
      if (nextSoonestDelay === null || waitMs < nextSoonestDelay) {
        nextSoonestDelay = waitMs;
      }
      continue;
    }

    try {
      if (item.target === 'json') {
        await upsertParticipantJsonBackup(item.record);
      } else if (item.target === 'google_sheets') {
        await appendParticipantToGoogleSheets(item.record);
      }
      console.log(
        `[Backup] Retry succeeded for ${item.target} (${item.record?.participantId}).`
      );
    } catch (err) {
      const nextAttempts = Number(item.attempts || 0) + 1;
      if (nextAttempts <= RETRY_DELAYS_MS.length) {
        const delayMs = RETRY_DELAYS_MS[Math.min(nextAttempts - 1, RETRY_DELAYS_MS.length - 1)];
        nextQueue.push({
          ...item,
          attempts: nextAttempts,
          nextRetryAt: Date.now() + delayMs,
          lastError: err?.message || String(err),
          updatedAt: new Date().toISOString(),
        });
        if (nextSoonestDelay === null || delayMs < nextSoonestDelay) {
          nextSoonestDelay = delayMs;
        }
      } else {
        console.error(
          `[Backup] Exhausted ${RETRY_DELAYS_MS.length} retries for ${item.target} (${item.record?.participantId}):`,
          err?.message || err
        );
      }
    }
  }

  await enqueueQueueWrite(async () => {
    await atomicWriteJson(env.pendingBackupQueuePath, nextQueue);
  });

  if (nextSoonestDelay !== null) {
    scheduleNextRetrySweep(Math.max(5_000, nextSoonestDelay));
  }

  return { processed: pending.length - nextQueue.length, remaining: nextQueue.length };
}

/**
 * Triggers non-blocking JSON and Google Sheets backups after MongoDB registration succeeds.
 * Failures are queued and retried automatically without impacting registration or PDF delivery.
 */
export function backupParticipantRecord(participant) {
  const record = serializeParticipantForBackup(participant);

  setImmediate(async () => {
    const [jsonRes, sheetsRes] = await Promise.allSettled([
      upsertParticipantJsonBackup(record),
      appendParticipantToGoogleSheets(record),
    ]);

    if (jsonRes.status === 'rejected') {
      const msg = jsonRes.reason?.message || String(jsonRes.reason);
      console.error(`[Backup] JSON backup failed for ${record.participantId}:`, msg);
      await addPendingSyncTask('json', record, msg).catch(() => {});
    }

    if (sheetsRes.status === 'rejected') {
      const msg = sheetsRes.reason?.message || String(sheetsRes.reason);
      console.error(`[Backup] Google Sheets sync failed for ${record.participantId}:`, msg);
      await addPendingSyncTask('google_sheets', record, msg).catch(() => {});
    }
  });
}

export async function initBackupWorker() {
  await fs.mkdir(env.backupsDir, { recursive: true });
  await processPendingBackupQueue().catch((err) => {
    console.warn('[Backup] Initial retry check warning:', err?.message || err);
  });
  const interval = setInterval(() => {
    processPendingBackupQueue().catch(() => {});
  }, 300_000);
  return interval;
}

export async function getBackupStatusSummary() {
  const [jsonBackup, pendingQueue] = await Promise.all([
    readJsonSafe(env.participantBackupJsonPath, { updatedAt: null, totalRecords: 0, records: [] }),
    readJsonSafe(env.pendingBackupQueuePath, []),
  ]);
  const records = Array.isArray(jsonBackup?.records) ? jsonBackup.records : [];
  const pending = Array.isArray(pendingQueue) ? pendingQueue : [];
  return {
    jsonBackupPath: env.participantBackupJsonPath,
    jsonRecordCount: records.length,
    jsonUpdatedAt: jsonBackup?.updatedAt || null,
    googleSheetsConfigured: isGoogleSheetsConfigured(),
    googleSheetsTab: env.googleSheets.tabName,
    pendingRetries: pending.length,
  };
}

export const upsertJsonBackupRecord = upsertParticipantJsonBackup;
export const appendRecordToGoogleSheet = appendParticipantToGoogleSheets;
export const enqueueParticipantBackup = backupParticipantRecord;
export const processBackupRetryQueue = processPendingBackupQueue;

export function resolveParticipantPhotoUrl(participant) {
  return participant?.photo?.url || participant?.photo?.filename || '';
}

export async function syncParticipantBackups(
  record,
  { needJson = true, needSheets = true } = {}
) {
  const normalized = record?.participantId && !record?.backedUpAt
    ? serializeParticipantForBackup(record)
    : record;
  if (needJson) await upsertParticipantJsonBackup(normalized);
  if (needSheets) await appendParticipantToGoogleSheets(normalized);
  return { ok: true };
}

export async function syncAllParticipantsToBackups() {
  const { default: Participant } = await import('../models/Participant.js');
  const list = await Participant.find({}).sort({ participantId: 1 }).lean();
  let jsonSynced = 0;
  let sheetsSynced = 0;
  for (const p of list) {
    const rec = serializeParticipantForBackup(p);
    await upsertParticipantJsonBackup(rec);
    jsonSynced += 1;
    if (isGoogleSheetsConfigured()) {
      await appendParticipantToGoogleSheets(rec);
      sheetsSynced += 1;
    }
  }
  return { total: list.length, jsonSynced, sheetsSynced };
}


