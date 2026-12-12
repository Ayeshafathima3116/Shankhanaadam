import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '../config/env.js';

function getAesKey() {
  return crypto
    .createHash('sha256')
    .update(String(env.pdfTokenSecret || 'shankha_naadam_dev_secret'))
    .digest();
}

export function hashQrSecret(rawToken) {
  return crypto
    .createHmac('sha256', env.pdfTokenSecret)
    .update(String(rawToken || '').trim())
    .digest('hex');
}

function encryptQrSecret(rawToken) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(String(rawToken), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${encrypted.toString('hex')}`;
}

function decryptQrSecret(cipherText) {
  if (!cipherText || typeof cipherText !== 'string') return null;
  const parts = cipherText.split('.');
  if (parts.length !== 3) return null;
  try {
    const [ivHex, tagHex, encHex] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getAesKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(encHex, 'hex')),
      decipher.final(),
    ]);
    return plain.toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Generates opaque, non-sequential QR credentials for a participant.
 * Payload encodes only event edition and a random cryptographic token (no PII).
 */
export function issueQrCredentials(eventCode = 'SN27') {
  const cleanCode = String(eventCode || 'SN27').trim().toUpperCase();
  const rawToken = crypto.randomBytes(24).toString('hex');
  const qrPayload = `SNQR:${cleanCode}:${rawToken}`;
  return {
    qrPayload,
    qrTokenHash: hashQrSecret(rawToken),
    qrTokenEncrypted: encryptQrSecret(rawToken),
    qrStatus: 'Active',
    qrIssuedAt: new Date(),
  };
}

export function reconstructQrPayload(participant) {
  if (!participant || participant.qrStatus === 'Revoked') return null;
  const rawToken = decryptQrSecret(participant.qrTokenEncrypted);
  if (!rawToken) return null;
  const cleanCode = String(participant.eventCode || 'SN27').trim().toUpperCase();
  return `SNQR:${cleanCode}:${rawToken}`;
}

/**
 * Ensures older participant documents receive secure QR credentials on demand if missing.
 */
export async function ensureParticipantQrPayload(participantDoc) {
  if (!participantDoc) return null;
  if (participantDoc.qrStatus === 'Revoked') return null;
  const existing = reconstructQrPayload(participantDoc);
  if (existing) return existing;

  const creds = issueQrCredentials(participantDoc.eventCode || 'SN27');
  participantDoc.qrTokenHash = creds.qrTokenHash;
  participantDoc.qrTokenEncrypted = creds.qrTokenEncrypted;
  participantDoc.qrStatus = 'Active';
  participantDoc.qrIssuedAt = creds.qrIssuedAt;
  participantDoc.qrRevokedAt = undefined;
  await participantDoc.save();
  return creds.qrPayload;
}

/**
 * Parses an incoming scanned QR payload string (opaque SNQR:<EVENT>:<TOKEN>).
 * Returns { eventCode, tokenHash } if valid token format, or null.
 */
export function parseQrTokenPayload(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) return null;

  let candidate = raw;
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.t === 'string') {
        const ev = String(parsed.e || 'SN27').trim().toUpperCase();
        candidate = `SNQR:${ev}:${parsed.t.trim()}`;
      }
    } catch {
      return null;
    }
  }

  const m = candidate.match(/^SNQR:([A-Z0-9_-]+):([a-f0-9]{32,128})$/i);
  if (!m) return null;

  const eventCode = m[1].toUpperCase();
  const rawToken = m[2].toLowerCase();
  return {
    eventCode,
    tokenHash: hashQrSecret(rawToken),
  };
}

export async function generateQrDataUrl(qrPayload) {
  if (!qrPayload) return '';
  return QRCode.toDataURL(qrPayload, {
    width: 280,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#361E13',
      light: '#FFFFFF',
    },
  });
}

export async function generateQrPngBuffer(qrPayload) {
  if (!qrPayload) return null;
  return QRCode.toBuffer(qrPayload, {
    type: 'png',
    width: 240,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#361E13',
      light: '#FFFFFF',
    },
  });
}
