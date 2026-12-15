import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// server/src/config -> server/
export const SERVER_ROOT = path.resolve(__dirname, '..', '..');
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.');
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  mongodbUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shankha_naadam_2027',
  jwtSecret:
    process.env.JWT_SECRET || 'dev_only_fallback_jwt_secret_change_immediately',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',
  adminIdleTimeoutMs: Math.max(
    60_000,
    Number(process.env.ADMIN_IDLE_TIMEOUT_MS) || 20 * 60 * 1000
  ),
  aadhaarPepper:
    process.env.AADHAAR_PEPPER || 'dev_only_aadhaar_pepper_change_immediately',
  pdfTokenSecret:
    process.env.PDF_TOKEN_SECRET || 'dev_only_pdf_token_secret_change_immediately',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  uploadsDir: path.join(SERVER_ROOT, 'uploads'),
  participantUploadsDir: path.join(SERVER_ROOT, 'uploads', 'participants'),
  galleryUploadsDir: path.join(SERVER_ROOT, 'uploads', 'gallery'),
  certificateUploadsDir: path.join(SERVER_ROOT, 'uploads', 'certificates'),
  templeLogoPath: path.join(SERVER_ROOT, 'assets', 'srisaila_logo.png'),
  templeArtworkPath: path.join(SERVER_ROOT, 'assets', 'BackgroundImage.jpeg'),
  confirmationSlipTemplatePath: path.join(
    SERVER_ROOT,
    'assets',
    'confirmation-slip-template.jpg'
  ),
  certificateTemplatePath: path.join(SERVER_ROOT, 'assets', 'certificate-template.jpg'),
  backupsDir: path.join(SERVER_ROOT, 'backups'),
  participantBackupJsonPath:
    process.env.PARTICIPANT_BACKUP_JSON_PATH ||
    path.join(SERVER_ROOT, 'backups', 'participants-backup.json'),
  pendingBackupQueuePath: path.join(SERVER_ROOT, 'backups', 'pending-sync-queue.json'),
  googleSheets: {
    spreadsheetId: String(process.env.GOOGLE_SHEETS_SPREADSHEET_ID || '').trim(),
    tabName: String(process.env.GOOGLE_SHEETS_TAB_NAME || 'Participants').trim() || 'Participants',
    clientEmail: String(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim(),
    privateKey: String(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    webhookUrl: String(process.env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim(),
  },
};

export const hasCloudinary = Boolean(
  env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret
);
