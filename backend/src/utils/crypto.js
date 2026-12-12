import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function hashAadhaar(aadhaarDigits) {
  return crypto
    .createHmac('sha256', env.aadhaarPepper)
    .update(String(aadhaarDigits).trim())
    .digest('hex');
}

export function maskAadhaar(aadhaarDigits) {
  const digits = String(aadhaarDigits || '').replace(/\D/g, '');
  if (digits.length !== 12) return 'XXXX-XXXX-XXXX';
  return `XXXX-XXXX-${digits.slice(8)}`;
}

/**
 * Generates a short-lived HMAC token authorizing PDF download for a specific registration ID.
 * Prevents unauthenticated enumeration of participant PDFs.
 */
export function createPdfDownloadToken(participantId, ttlSeconds = 3600) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${participantId}.${exp}`;
  const sig = crypto
    .createHmac('sha256', env.pdfTokenSecret)
    .update(payload)
    .digest('hex');
  return `${exp}.${sig}`;
}

export function verifyPdfDownloadToken(participantId, token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const payload = `${participantId}.${exp}`;
  const expectedSig = crypto
    .createHmac('sha256', env.pdfTokenSecret)
    .update(payload)
    .digest('hex');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
