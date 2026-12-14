import { Router } from 'express';
import {
  getCurrentAdmin,
  loginAdmin,
  logoutAdmin,
  pingAdminSession,
} from '../controllers/adminAuthController.js';
import {
  changeOwnPassword,
  createAdminUser,
  listAdminUsers,
  listAuditLogs,
  updateAdminUser,
} from '../controllers/adminUsersController.js';
import {
  addParticipantNote,
  adminExportCustomFields,
  adminExportReport,
  bulkActionParticipants,
  exportParticipantsCsv,
  getParticipantById,
  getParticipantByUniqueId,
  getParticipantPhoto,
  listParticipants,
  mergeDuplicateParticipants,
  regenerateParticipantQr,
  revokeParticipantQr,
  updateParticipant,
} from '../controllers/adminParticipantController.js';
import {
  adminCreateEmailTemplate,
  adminDeleteEmailTemplate,
  adminListEmailLogs,
  adminListEmailTemplates,
  adminMarkEmailBounce,
  adminPreviewEmailAudience,
  adminRetryEmail,
  adminSendBulkEmail,
  adminSendTestEmail,
  adminUpdateEmailTemplate,
} from '../controllers/emailController.js';
import {
  adminGetCertificateTemplateInfo,
  adminIssueBulkCertificates,
  adminIssueSingleCertificate,
  adminListCertificates,
  adminReissueCertificate,
  adminResetCertificateTemplatePdf,
  adminUpdateCertificateApproval,
  adminUpdateCertificateStatus,
  adminUpdateCertificateTemplateConfig,
  adminUploadCertificateTemplatePdf,
  adminViewCertificateTemplatePdf,
  adminDistributeCertificatesEmail,
} from '../controllers/certificateController.js';
import {
  adminBulkImportAttendance,
  adminCheckInQr,
  adminConfirmExcelAttendance,
  adminCreateAnnouncement,
  adminCreateEvent,
  adminCreateGalleryItem,
  adminDeleteAnnouncement,
  adminDeleteGalleryItem,
  adminGetBackupStatus,
  adminGetQueryById,
  adminGetRegistrationCounter,
  adminListAnnouncements,
  adminListAttendance,
  adminListAttendanceAuditLogs,
  adminListEvents,
  adminListGallery,
  adminListQueries,
  adminMarkAttendance,
  adminPreviewExcelAttendance,
  adminReplyToQuery,
  adminSyncAllBackups,
  adminUpdateAnnouncement,
  adminUpdateAttendance,
  adminUpdateEvent,
  adminUpdateGalleryItem,
  adminUpdateQueryStatus,
  adminUpdateRegistrationCounter,
  exportReportsCsv,
  getAdminDashboardAndReports,
} from '../controllers/operationsController.js';
import { requireAdminAuth, requireRole } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rateLimiters.js';
import {
  attendanceExcelUpload,
  certificatePdfUpload,
  galleryMediaUpload,
} from '../middleware/upload.js';

const router = Router();

// Module 4: Authentication (No public admin registration)
router.post('/auth/login', loginLimiter, loginAdmin);
router.post('/auth/logout', requireAdminAuth, logoutAdmin);
router.get('/auth/me', requireAdminAuth, getCurrentAdmin);

// Protected routes below
router.use(requireAdminAuth);

router.post('/auth/ping', pingAdminSession);

// Self-service password rotation for authenticated admin
router.patch('/auth/password', changeOwnPassword);

// Super Admin: Staff & Role Management + Audit Log Viewer
router.get('/users', requireRole('Super Admin'), listAdminUsers);
router.post('/users', requireRole('Super Admin'), createAdminUser);
router.patch('/users/:id', requireRole('Super Admin'), updateAdminUser);
router.get('/audit-logs', requireRole('Super Admin'), listAuditLogs);

// Module 10: Dashboard & Analytics Reports
router.get('/dashboard', getAdminDashboardAndReports);
router.get('/reports', getAdminDashboardAndReports);
router.get(
  '/reports/export',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  exportReportsCsv
);
router.get(
  '/reports/export-workbook',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminExportReport
);
router.get(
  '/reports/export-custom-fields',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminExportCustomFields
);

// Module 5: Participant Management, Bulk Actions, Notes, Merge & 8-Filter Engine
router.get(
  '/participants/export',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  exportParticipantsCsv
);
router.post(
  '/participants/bulk-action',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  bulkActionParticipants
);
router.post(
  '/participants/merge',
  requireRole('Super Admin', 'Registration Admin'),
  mergeDuplicateParticipants
);
router.post(
  '/participants/:id/notes',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  addParticipantNote
);
router.post(
  '/participants/:id/qr/revoke',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  revokeParticipantQr
);
router.post(
  '/participants/:id/qr/regenerate',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  regenerateParticipantQr
);
router.get(
  '/participants/unique/:participantId',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  getParticipantByUniqueId
);
router.get(
  '/participants/:id/photo',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  getParticipantPhoto
);
router.get(
  '/participants/:id',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  getParticipantById
);
router.get(
  '/participants',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  listParticipants
);
router.patch(
  '/participants/:id',
  requireRole('Super Admin', 'Registration Admin'),
  updateParticipant
);

// Module 6: Queries Management
router.get(
  '/queries',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminListQueries
);
router.get(
  '/queries/:id',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminGetQueryById
);
router.patch(
  '/queries/:id/status',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminUpdateQueryStatus
);
router.post(
  '/queries/:id/reply',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminReplyToQuery
);

// Module 7: Attendance Management (Day 1 & Day 2)
router.get(
  '/attendance',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminListAttendance
);
router.get(
  '/attendance/audit-logs',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminListAttendanceAuditLogs
);
router.post(
  '/attendance/qr-checkin',
  requireRole('Super Admin', 'Attendance Coordinator'),
  adminCheckInQr
);
router.post(
  '/attendance/excel/preview',
  requireRole('Super Admin', 'Attendance Coordinator'),
  attendanceExcelUpload.single('file'),
  adminPreviewExcelAttendance
);
router.post(
  '/attendance/excel/confirm',
  requireRole('Super Admin', 'Attendance Coordinator'),
  adminConfirmExcelAttendance
);
router.post(
  '/attendance/bulk-import',
  requireRole('Super Admin', 'Attendance Coordinator'),
  adminBulkImportAttendance
);
router.post(
  '/attendance',
  requireRole('Super Admin', 'Attendance Coordinator'),
  adminMarkAttendance
);
router.patch(
  '/attendance/:id',
  requireRole('Super Admin', 'Attendance Coordinator'),
  adminUpdateAttendance
);

// Module 8: Gallery Management
router.get(
  '/gallery',
  requireRole('Super Admin', 'Gallery Manager'),
  adminListGallery
);
router.post(
  '/gallery',
  requireRole('Super Admin', 'Gallery Manager'),
  galleryMediaUpload.single('media'),
  adminCreateGalleryItem
);
router.patch(
  '/gallery/:id',
  requireRole('Super Admin', 'Gallery Manager'),
  adminUpdateGalleryItem
);
router.delete(
  '/gallery/:id',
  requireRole('Super Admin', 'Gallery Manager'),
  adminDeleteGalleryItem
);

// Module 10: Announcements Management
router.get(
  '/announcements',
  requireRole('Super Admin', 'Registration Admin', 'Gallery Manager'),
  adminListAnnouncements
);
router.post(
  '/announcements',
  requireRole('Super Admin', 'Registration Admin'),
  adminCreateAnnouncement
);
router.patch(
  '/announcements/:id',
  requireRole('Super Admin', 'Registration Admin'),
  adminUpdateAnnouncement
);
router.delete(
  '/announcements/:id',
  requireRole('Super Admin', 'Registration Admin'),
  adminDeleteAnnouncement
);

// Module 9: Event Editions Management
router.get('/events', requireRole('Super Admin', 'Registration Admin'), adminListEvents);
router.post('/events', requireRole('Super Admin'), adminCreateEvent);
router.patch('/events/:id', requireRole('Super Admin', 'Registration Admin'), adminUpdateEvent);
router.get(
  '/registration-counter',
  requireRole('Super Admin', 'Registration Admin'),
  adminGetRegistrationCounter
);
router.put(
  '/registration-counter',
  requireRole('Super Admin', 'Registration Admin'),
  adminUpdateRegistrationCounter
);

// Phase 4: Participation Certificates Management
router.get(
  '/certificates/template',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminGetCertificateTemplateInfo
);
router.get(
  '/certificates/template/pdf',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminViewCertificateTemplatePdf
);
router.post(
  '/certificates/template',
  requireRole('Super Admin', 'Registration Admin'),
  certificatePdfUpload.single('certificatePdf'),
  adminUploadCertificateTemplatePdf
);
router.delete(
  '/certificates/template',
  requireRole('Super Admin', 'Registration Admin'),
  adminResetCertificateTemplatePdf
);
router.get(
  '/certificates',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminListCertificates
);
router.post(
  '/certificates/issue',
  requireRole('Super Admin', 'Registration Admin', 'Attendance Coordinator'),
  adminIssueSingleCertificate
);
router.post(
  '/certificates/issue-bulk',
  requireRole('Super Admin', 'Registration Admin'),
  adminIssueBulkCertificates
);
router.patch(
  '/certificates/template-config',
  requireRole('Super Admin', 'Registration Admin'),
  adminUpdateCertificateTemplateConfig
);
router.post(
  '/certificates/email-distribute',
  requireRole('Super Admin', 'Registration Admin'),
  adminDistributeCertificatesEmail
);
router.patch(
  '/certificates/:id/approval',
  requireRole('Super Admin', 'Registration Admin'),
  adminUpdateCertificateApproval
);
router.post(
  '/certificates/:id/reissue',
  requireRole('Super Admin', 'Registration Admin'),
  adminReissueCertificate
);
router.patch(
  '/certificates/:id/status',
  requireRole('Super Admin', 'Registration Admin'),
  adminUpdateCertificateStatus
);

// Email Center Management
router.get(
  '/emails/templates',
  requireRole('Super Admin', 'Registration Admin'),
  adminListEmailTemplates
);
router.post(
  '/emails/templates',
  requireRole('Super Admin', 'Registration Admin'),
  adminCreateEmailTemplate
);
router.patch(
  '/emails/templates/:id',
  requireRole('Super Admin', 'Registration Admin'),
  adminUpdateEmailTemplate
);
router.delete(
  '/emails/templates/:id',
  requireRole('Super Admin', 'Registration Admin'),
  adminDeleteEmailTemplate
);
router.post(
  '/emails/preview-audience',
  requireRole('Super Admin', 'Registration Admin'),
  adminPreviewEmailAudience
);
router.post(
  '/emails/test',
  requireRole('Super Admin', 'Registration Admin'),
  adminSendTestEmail
);
router.post(
  '/emails/send',
  requireRole('Super Admin', 'Registration Admin'),
  adminSendBulkEmail
);
router.get(
  '/emails/logs',
  requireRole('Super Admin', 'Registration Admin'),
  adminListEmailLogs
);
router.post(
  '/emails/logs/:id/retry',
  requireRole('Super Admin', 'Registration Admin'),
  adminRetryEmail
);
router.post(
  '/emails/logs/:id/bounce',
  requireRole('Super Admin', 'Registration Admin'),
  adminMarkEmailBounce
);

// Triple-Storage Participant Backup Status & Manual Full Sync
router.get('/backups/status', requireRole('Super Admin'), adminGetBackupStatus);
router.post('/backups/sync', requireRole('Super Admin'), adminSyncAllBackups);

export default router;
