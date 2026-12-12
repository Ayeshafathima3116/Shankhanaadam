import multer from 'multer';
import { AppError } from '../utils/errors.js';

const PHOTO_MIME_TYPES = new Set(['image/png', 'image/jpeg']);
const GALLERY_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'video/webm',
]);

export const participantPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = (file.originalname || '').toLowerCase();
    const validExt = ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg');
    if (!PHOTO_MIME_TYPES.has(file.mimetype) || !validExt) {
      return cb(
        new AppError(
          'Participant photograph must be a valid PNG or JPG/JPEG image.',
          400,
          'INVALID_PHOTO_TYPE'
        )
      );
    }
    cb(null, true);
  },
});

export const galleryMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB for images or short clips
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!GALLERY_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new AppError(
          'Unsupported gallery file type. Allowed: PNG, JPG, WebP, MP4, WebM.',
          400,
          'INVALID_MEDIA_TYPE'
        )
      );
    }
    cb(null, true);
  },
});

export const certificatePdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB PDF
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = (file.originalname || '').toLowerCase();
    const isPdfMime =
      file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
    if (!isPdfMime || !ext.endsWith('.pdf')) {
      return cb(
        new AppError(
          'Please upload a valid PDF (.pdf) certificate file.',
          400,
          'INVALID_CERTIFICATE_PDF'
        )
      );
    }
    cb(null, true);
  },
});

const EXCEL_MIME_TYPES = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'text/plain',
  'application/csv',
  'application/octet-stream',
]);

export const attendanceExcelUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB spreadsheet limit
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = (file.originalname || '').toLowerCase();
    const validExt =
      ext.endsWith('.xlsx') || ext.endsWith('.csv') || ext.endsWith('.txt') || ext.endsWith('.xls');
    if (!validExt || (file.mimetype && !EXCEL_MIME_TYPES.has(file.mimetype))) {
      return cb(
        new AppError(
          'Unsupported attendance file. Upload an .xlsx or .csv spreadsheet (up to 5 MB).',
          400,
          'INVALID_ATTENDANCE_FILE'
        )
      );
    }
    cb(null, true);
  },
});

export function detectPdfSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

/**
 * Verifies actual magic bytes of uploaded buffers to defeat spoofed extensions/MIME types.
 */
export function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function detectVideoSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // MP4: ....ftyp
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return 'video/mp4';
  }
  // WebM / EBML: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return 'video/webm';
  }
  return null;
}
