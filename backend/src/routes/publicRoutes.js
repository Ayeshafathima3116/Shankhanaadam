import { Router } from 'express';
import mongoose from 'mongoose';
import Admin from '../models/Admin.js';
import {
  downloadRegistrationPdf,
  lookupRegistrationStatus,
  registerParticipant,
} from '../controllers/participantController.js';
import {
  listParticipants,
} from '../controllers/adminParticipantController.js';
import {
  downloadCertificatePdf,
  lookupParticipantCertificate,
  verifyCertificatePublic,
} from '../controllers/certificateController.js';
import {
  adminBulkImportAttendance,
  adminCheckInQr,
  adminConfirmExcelAttendance,
  adminCreateYoutubeVideo,
  adminDeleteGalleryItem,
  adminListAttendance,
  adminListYoutubeVideos,
  adminMarkAttendance,
  adminPreviewExcelAttendance,
  adminToggleYoutubeVideoStatus,
  adminUpdateAttendance,
  adminUpdateYoutubeVideo,
  getCurrentEvent,
  getFeaturedGalleryVideos,
  getPublicEvents,
  getPublicGallery,
  getPublicGalleryVideos,
  getPublicRegistrationCount,
  getPublishedAnnouncements,
  getSiteViews,
  incrementSiteViews,
  submitPublicQuery,
  trackByUniqueId,
  trackPublicQuery,
} from '../controllers/operationsController.js';
import { adminExportReport } from '../controllers/adminParticipantController.js';
import { requireAdminAuth, requireRole } from '../middleware/auth.js';
import { attendanceExcelUpload, participantPhotoUpload } from '../middleware/upload.js';
import { queryLimiter, registrationLimiter } from '../middleware/rateLimiters.js';

const router = Router();

// Module 1, 2, 3: Participant Registration & Secured PDF Download
router.post(
  '/participants/register',
  registrationLimiter,
  participantPhotoUpload.single('photo'),
  registerParticipant
);
router.get('/participants/:id/registration-pdf', downloadRegistrationPdf);
router.post('/participants/status-lookup', queryLimiter, lookupRegistrationStatus);

// Module 9: Public Events
router.get('/events/current', getCurrentEvent);
router.get('/events', getPublicEvents);

// Module 10: Public Published Announcements
router.get('/announcements', getPublishedAnnouncements);

// Module 8: Public & Admin Gallery & YouTube Video Management
router.get('/gallery', getPublicGallery);
router.get('/gallery/videos/featured', getFeaturedGalleryVideos);
router.get('/gallery/videos', getPublicGalleryVideos);
router.get(
  '/gallery/videos/admin',
  requireAdminAuth,
  requireRole('Super Admin', 'Gallery Manager'),
  adminListYoutubeVideos
);
router.post(
  '/gallery/videos',
  requireAdminAuth,
  requireRole('Super Admin', 'Gallery Manager'),
  adminCreateYoutubeVideo
);
router.put(
  '/gallery/videos/:id',
  requireAdminAuth,
  requireRole('Super Admin', 'Gallery Manager'),
  adminUpdateYoutubeVideo
);
router.patch(
  '/gallery/videos/:id/status',
  requireAdminAuth,
  requireRole('Super Admin', 'Gallery Manager'),
  adminToggleYoutubeVideoStatus
);
router.delete(
  '/gallery/videos/:id',
  requireAdminAuth,
  requireRole('Super Admin', 'Gallery Manager'),
  adminDeleteGalleryItem
);

// Module 6: Public Query Submission & Tracking
router.post('/queries', queryLimiter, submitPublicQuery);
router.post('/queries/track', queryLimiter, trackPublicQuery);
router.post('/queries/track-by-id', queryLimiter, trackByUniqueId);

// Phase 4: Public QR Certificate Verification & Verified Self-Service Download
router.get('/certificates/verify/:code', verifyCertificatePublic);
router.post('/certificates/lookup', queryLimiter, lookupParticipantCertificate);
router.get('/certificates/:id/pdf', downloadCertificatePdf);

// Website Visitor View Counter
router.get('/site-views', getSiteViews);
router.post('/site-views', incrementSiteViews);
router.get('/registrations/count', getPublicRegistrationCount);

// Open Attendance Check-In Page Endpoints (/attendance)
const attachAttendanceDeskOperator = async (req, _res, next) => {
  try {
    const operator = await Admin.findOne({
      role: { $in: ['Attendance Coordinator', 'Super Admin'] },
      isActive: true,
    })
      .select('_id name role email')
      .lean();
    req.admin = operator
      ? { ...operator, name: operator.name || 'Attendance Desk' }
      : {
          _id: new mongoose.Types.ObjectId(),
          name: 'Attendance Desk',
          role: 'Attendance Coordinator',
          email: 'attendance@gmail.com',
        };
    next();
  } catch (err) {
    next(err);
  }
};

router.get('/attendance', attachAttendanceDeskOperator, adminListAttendance);
router.post('/attendance', attachAttendanceDeskOperator, adminMarkAttendance);
router.patch('/attendance/:id', attachAttendanceDeskOperator, adminUpdateAttendance);
router.post('/attendance/check-in-qr', attachAttendanceDeskOperator, adminCheckInQr);
router.post(
  '/attendance/excel-preview',
  attachAttendanceDeskOperator,
  attendanceExcelUpload.single('file'),
  adminPreviewExcelAttendance
);
router.post('/attendance/excel-confirm', attachAttendanceDeskOperator, adminConfirmExcelAttendance);
router.post('/attendance/bulk-import', attachAttendanceDeskOperator, adminBulkImportAttendance);
router.get('/attendance/participants', attachAttendanceDeskOperator, listParticipants);
router.get('/attendance/export', attachAttendanceDeskOperator, adminExportReport);

export default router;
