import Counter from '../models/Counter.js';
import { AppError } from '../utils/errors.js';

const MAX_SERIES_LETTERS = 26;
const BLOCK_SIZE = 1000;
const MAX_SERIES_CAPACITY = MAX_SERIES_LETTERS * BLOCK_SIZE;

/**
 * Formats a 1-based sequence number into the SN27-A0001..SN27-Z1000 series.
 * Block A holds sequences 1..1000 (A0001..A1000), B holds 1001..2000 (B0001..B1000),
 * continuing sequentially through Z1000 (sequence 26000).
 */
export function formatParticipantIdFromSequence(eventCode = 'SN27', seq) {
  const cleanCode = String(eventCode || 'SN27').toUpperCase().trim();
  const num = Number(seq);
  if (!Number.isInteger(num) || num < 1 || num > MAX_SERIES_CAPACITY) {
    throw new AppError(
      'Registration capacity for this event series (Z1000) has been reached.',
      400,
      'ID_SERIES_EXHAUSTED'
    );
  }
  const blockIdx = Math.floor((num - 1) / BLOCK_SIZE);
  const withinBlock = ((num - 1) % BLOCK_SIZE) + 1;
  const letter = String.fromCharCode(65 + blockIdx);
  return `${cleanCode}-${letter}${String(withinBlock).padStart(4, '0')}`;
}

/**
 * Generates sequential unique participant IDs in the format:
 *   SN27-A0001..SN27-A1000, SN27-B0001..SN27-B1000, ..., SN27-Z0001..SN27-Z1000.
 * Uses atomic $inc on the Counter collection; never reuses failed sequences.
 */
export async function generateNextParticipantId(eventCode = 'SN27') {
  const cleanCode = String(eventCode || 'SN27').toUpperCase().trim();
  const seq = await Counter.getNextSequence(`participant_${cleanCode}`);
  return formatParticipantIdFromSequence(cleanCode, seq);
}

export async function generateNextQueryRef() {
  const seq = await Counter.getNextSequence('query_QRY27');
  return `QRY27-${String(seq).padStart(5, '0')}`;
}

export async function generateNextCertificateNumber(eventCode = 'SN27') {
  const cleanCode = String(eventCode || 'SN27').toUpperCase().trim();
  const seq = await Counter.getNextSequence(`certificate_${cleanCode}`);
  return `${cleanCode}-CERT-${String(seq).padStart(5, '0')}`;
}

/**
 * Normalizes flexible participant ID inputs (e.g. "1", "A1", "A0001", "SN27-A1", "SN27-A0001")
 * into an exact string or safe RegExp matcher for MongoDB queries.
 */
export function buildParticipantIdMatcher(rawInput) {
  const clean = String(rawInput || '').trim().toUpperCase();
  if (!clean) return null;

  const prefixedLetter = clean.match(/^([A-Z0-9]+)-([A-Z])(\d{1,4})$/);
  if (prefixedLetter) {
    const [, prefix, letter, digits] = prefixedLetter;
    return `${prefix}-${letter}${digits.padStart(4, '0')}`;
  }

  const shortLetter = clean.match(/^([A-Z])(\d{1,4})$/);
  if (shortLetter) {
    const [, letter, digits] = shortLetter;
    return new RegExp(`-${letter}${digits.padStart(4, '0')}$`, 'i');
  }

  const prefixedNumeric = clean.match(/^([A-Z0-9]+)-(\d+)$/);
  if (prefixedNumeric) {
    const [, prefix, digits] = prefixedNumeric;
    const n = parseInt(digits, 10);
    if (n >= 1 && n <= MAX_SERIES_CAPACITY) {
      return formatParticipantIdFromSequence(prefix, n);
    }
    return `${prefix}-${digits.padStart(5, '0')}`;
  }

  if (/^\d+$/.test(clean)) {
    const n = parseInt(clean, 10);
    if (n >= 1 && n <= MAX_SERIES_CAPACITY) {
      const codePart = formatParticipantIdFromSequence('SN27', n).split('-')[1];
      return new RegExp(`-${codePart}$`, 'i');
    }
    return new RegExp(`-${clean.padStart(5, '0')}$`, 'i');
  }

  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(escaped, 'i');
}
