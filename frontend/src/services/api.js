import axios from 'axios';
import i18n from '../i18n';

const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

export const SERVER_ORIGIN = API_BASE.replace(/\/api$/, '');

function appendLanguageQuery(url) {
  const lang = encodeURIComponent((i18n.language || 'en').split('-')[0]);
  if (/[?&]lang=/.test(url)) {
    return url.replace(/([?&]lang=)[^&]*/i, `$1${lang}`);
  }
  return `${url}${url.includes('?') ? '&' : '?'}lang=${lang}`;
}

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const ADMIN_TOKEN_KEY = 'sn27_admin_token';
const ADMIN_USER_KEY = 'sn27_admin_user';
const ADMIN_LAST_ACTIVITY_KEY = 'sn27_admin_last_activity';
const ATTENDANCE_TOKEN_KEY = 'sn27_attendance_token';
const ATTENDANCE_USER_KEY = 'sn27_attendance_user';
export const ADMIN_IDLE_TIMEOUT_MS = 20 * 60 * 1000;

export function getAdminLastActivity() {
  const raw = Number(sessionStorage.getItem(ADMIN_LAST_ACTIVITY_KEY) || 0);
  return Number.isFinite(raw) ? raw : 0;
}

export function isAdminSessionExpired() {
  if (!getAdminToken()) return false;
  const last = getAdminLastActivity();
  if (!last) return false;
  return Date.now() - last > ADMIN_IDLE_TIMEOUT_MS;
}

export function touchAdminActivity(now = Date.now()) {
  if (!sessionStorage.getItem(ADMIN_TOKEN_KEY)) return;
  sessionStorage.setItem(ADMIN_LAST_ACTIVITY_KEY, String(now));
}

export function getAdminToken() {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
}

export function getStoredAdmin() {
  if (!getAdminToken()) return null;
  try {
    const raw = sessionStorage.getItem(ADMIN_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAdminSession(token, admin) {
  sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  sessionStorage.setItem(ADMIN_USER_KEY, JSON.stringify(admin));
  sessionStorage.setItem(ADMIN_LAST_ACTIVITY_KEY, String(Date.now()));
}

export function clearAdminSession() {
  sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  sessionStorage.removeItem(ADMIN_USER_KEY);
  sessionStorage.removeItem(ADMIN_LAST_ACTIVITY_KEY);
}

export function getAttendanceToken() {
  return sessionStorage.getItem(ATTENDANCE_TOKEN_KEY) || '';
}

export function getStoredAttendanceUser() {
  if (!getAttendanceToken()) return null;
  try {
    const raw = sessionStorage.getItem(ATTENDANCE_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAttendanceSession(token, admin) {
  sessionStorage.setItem(ATTENDANCE_TOKEN_KEY, token);
  sessionStorage.setItem(ATTENDANCE_USER_KEY, JSON.stringify(admin));
}

export function clearAttendanceSession() {
  sessionStorage.removeItem(ATTENDANCE_TOKEN_KEY);
  sessionStorage.removeItem(ATTENDANCE_USER_KEY);
}

async function normalizeAxiosError(error) {
  const res = error?.response;
  if (!res) {
    const netErr = new Error(error?.message || 'Network request failed.');
    netErr.cause = error;
    throw netErr;
  }

  let data = res.data;
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    if ((data.type || '').includes('application/json')) {
      try {
        data = JSON.parse(await data.text());
      } catch {
        data = null;
      }
    } else {
      data = null;
    }
  }

  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const err = new Error(data.message || `Server responded with HTTP ${res.status}`);
    err.status = res.status;
    err.code = data.code;
    err.details = data.details;
    throw err;
  }

  const err = new Error(`Server responded with HTTP ${res.status}`);
  err.status = res.status;
  throw err;
}

/** Public Axios client for unauthenticated portal API calls. */
export const publicApi = axios.create({
  baseURL: API_BASE,
  timeout: 90_000,
});

/** Admin Axios client that automatically injects the active JWT Bearer token. */
export const adminApi = axios.create({
  baseURL: API_BASE,
  timeout: 30_000,
});

adminApi.interceptors.request.use((config) => {
  const isAttendancePortal =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/attendance');
  if (isAttendancePortal && typeof config.url === 'string') {
    if (config.url.startsWith('/admin/attendance')) {
      config.url = config.url.replace(/^\/admin\/attendance/, '/attendance');
    } else if (config.url === '/admin/participants') {
      config.url = '/attendance/participants';
    } else if (config.url.startsWith('/admin/reports/export-workbook')) {
      config.url = config.url.replace(/^\/admin\/reports\/export-workbook/, '/attendance/export');
    }
    return config;
  }
  const token = getAdminToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

publicApi.interceptors.response.use((res) => res, normalizeAxiosError);
adminApi.interceptors.response.use((res) => res, normalizeAxiosError);

/* ---------------- Public Endpoints ---------------- */

export async function registerParticipantApi(formData) {
  try {
    const { data } = await publicApi.post('/participants/register', formData, {
      timeout: 120_000,
    });
    return data;
  } catch (err) {
    if (!err?.status) {
      await new Promise((r) => setTimeout(r, 1200));
      try {
        const { data } = await publicApi.post('/participants/register', formData, {
          timeout: 120_000,
        });
        return data;
      } catch (retryErr) {
        if (!retryErr?.status) {
          throw new Error(
            'Connection interrupted while uploading your registration. Please check your internet signal and tap Confirm & Submit again.'
          );
        }
        throw retryErr;
      }
    }
    throw err;
  }
}

export async function downloadPdfBlob(pdfPathOrUrl, filename) {
  const rawUrl = pdfPathOrUrl.startsWith('http')
    ? pdfPathOrUrl
    : `${SERVER_ORIGIN}${pdfPathOrUrl}`;
  const fullUrl = appendLanguageQuery(rawUrl);
  const { data } = await publicApi.get(fullUrl, {
    baseURL: SERVER_ORIGIN,
    responseType: 'blob',
  });
  triggerBlobDownload(data, filename);
}

export async function fetchCurrentEvent() {
  const { data } = await publicApi.get('/events/current');
  return data;
}

export async function fetchSiteViews(increment = false, visitorId = '') {
  const { data } = increment
    ? await publicApi.post('/site-views', { visitorId })
    : await publicApi.get('/site-views');
  return data;
}

export async function fetchPublicRegistrationCount() {
  const { data } = await publicApi.get('/registrations/count');
  return data;
}

export async function fetchPublishedAnnouncements() {
  const { data } = await publicApi.get('/announcements');
  return data;
}

export async function fetchPublishedGallery(params = {}) {
  const { data } = await publicApi.get('/gallery', { params: cleanParams(params) });
  return data;
}

export async function fetchPublishedGalleryVideos(params = {}) {
  const { data } = await publicApi.get('/gallery/videos', { params: cleanParams(params) });
  return data;
}

export async function fetchFeaturedGalleryVideos() {
  const { data } = await publicApi.get('/gallery/videos/featured');
  return data;
}

export async function submitPublicQuery(payload) {
  const { data } = await publicApi.post('/queries', payload);
  return data;
}

export async function trackQueryAndCertificateByIdApi(uniqueId) {
  const { data } = await publicApi.post('/queries/track-by-id', { uniqueId });
  return data;
}

/* ---------------- Admin Endpoints ---------------- */

export async function adminLoginApi(credentials) {
  const { data } = await publicApi.post('/admin/auth/login', credentials);
  return data;
}

export async function adminLogoutApi() {
  const { data } = await adminApi.post('/admin/auth/logout');
  return data;
}

export async function adminPingSessionApi() {
  const { data } = await adminApi.post('/admin/auth/ping');
  return data;
}

export async function adminGetDashboard(params = {}) {
  const { data } = await adminApi.get('/admin/dashboard', { params: cleanParams(params) });
  return data;
}

export async function adminListParticipants(params = {}) {
  const { data } = await adminApi.get('/admin/participants', { params: cleanParams(params) });
  return data;
}

export async function adminGetParticipant(id) {
  const { data } = await adminApi.get(`/admin/participants/${id}`);
  return data;
}

export async function adminGetParticipantByUniqueId(participantId) {
  const { data } = await adminApi.get(
    `/admin/participants/unique/${encodeURIComponent(participantId)}`
  );
  return data;
}

export async function adminUpdateParticipant(id, payload) {
  const { data } = await adminApi.patch(`/admin/participants/${id}`, payload);
  return data;
}

async function adminFetchBlob(path) {
  const targetPath =
    path.includes('/pdf') || path.includes('registration-pdf')
      ? appendLanguageQuery(path)
      : path;
  const { data } = await adminApi.get(targetPath, {
    responseType: 'blob',
    timeout: 120_000,
  });
  return data;
}

export async function adminFetchBlobUrl(path) {
  const blob = await adminFetchBlob(path);
  return URL.createObjectURL(blob);
}

export async function adminDownloadBlob(path, filename) {
  const blob = await adminFetchBlob(path);
  triggerBlobDownload(blob, filename);
}

export function adminParticipantPhotoUrl(dbId) {
  const token = getAdminToken();
  return `${API_BASE}/admin/participants/${dbId}/photo?token=${encodeURIComponent(token)}`;
}

export async function adminMarkAttendanceApi(payload) {
  const { data } = await adminApi.post('/admin/attendance', payload);
  return data;
}

export async function adminListAttendanceApi(params = {}) {
  const { data } = await adminApi.get('/admin/attendance', { params: cleanParams(params) });
  return data;
}

export async function adminUpdateAttendanceApi(id, payload) {
  const { data } = await adminApi.patch(`/admin/attendance/${id}`, payload);
  return data;
}

export async function adminListQueriesApi(params = {}) {
  const { data } = await adminApi.get('/admin/queries', { params: cleanParams(params) });
  return data;
}

export async function adminUpdateQueryStatusApi(id, status) {
  const { data } = await adminApi.patch(`/admin/queries/${id}/status`, { status });
  return data;
}

export async function adminReplyQueryApi(id, message) {
  const { data } = await adminApi.post(`/admin/queries/${id}/reply`, { message });
  return data;
}

export async function adminListGalleryApi() {
  const { data } = await adminApi.get('/admin/gallery');
  return data;
}

export async function adminCreateGalleryApi(formData) {
  const { data } = await adminApi.post('/admin/gallery', formData);
  return data;
}

export async function adminUpdateGalleryApi(id, payload) {
  const { data } = await adminApi.patch(`/admin/gallery/${id}`, payload);
  return data;
}

export async function adminDeleteGalleryApi(id) {
  const { data } = await adminApi.delete(`/admin/gallery/${id}`);
  return data;
}

export async function adminListYoutubeVideosApi(params = {}) {
  const { data } = await adminApi.get('/gallery/videos/admin', {
    params: cleanParams(params),
  });
  return data;
}

export async function adminCreateYoutubeVideoApi(payload) {
  const { data } = await adminApi.post('/gallery/videos', payload);
  return data;
}

export async function adminUpdateYoutubeVideoApi(id, payload) {
  const { data } = await adminApi.put(`/gallery/videos/${id}`, payload);
  return data;
}

export async function adminToggleYoutubeVideoStatusApi(id, payload) {
  const { data } = await adminApi.patch(`/gallery/videos/${id}/status`, payload);
  return data;
}

export async function adminDeleteYoutubeVideoApi(id) {
  const { data } = await adminApi.delete(`/gallery/videos/${id}`);
  return data;
}

export async function adminListAnnouncementsApi() {
  const { data } = await adminApi.get('/admin/announcements');
  return data;
}

export async function adminCreateAnnouncementApi(payload) {
  const { data } = await adminApi.post('/admin/announcements', payload);
  return data;
}

export async function adminUpdateAnnouncementApi(id, payload) {
  const { data } = await adminApi.patch(`/admin/announcements/${id}`, payload);
  return data;
}

export async function adminDeleteAnnouncementApi(id) {
  const { data } = await adminApi.delete(`/admin/announcements/${id}`);
  return data;
}

export async function adminListEventsApi() {
  const { data } = await adminApi.get('/admin/events');
  return data;
}

export async function adminCreateEventApi(payload) {
  const { data } = await adminApi.post('/admin/events', payload);
  return data;
}

export async function adminUpdateEventApi(id, payload) {
  const { data } = await adminApi.patch(`/admin/events/${id}`, payload);
  return data;
}

export async function adminGetRegistrationCounterApi(eventCode = 'SN27') {
  const { data } = await adminApi.get('/admin/registration-counter', {
    params: { eventCode },
  });
  return data;
}

export async function adminUpdateRegistrationCounterApi(payload) {
  const { data } = await adminApi.put('/admin/registration-counter', payload);
  return data;
}

/* ---------------- Super Admin: Staff, Roles & Audit Logs ---------------- */

export async function adminChangePasswordApi(payload) {
  const { data } = await adminApi.patch('/admin/auth/password', payload);
  return data;
}

export async function adminListUsersApi() {
  const { data } = await adminApi.get('/admin/users');
  return data;
}

export async function adminCreateUserApi(payload) {
  const { data } = await adminApi.post('/admin/users', payload);
  return data;
}

export async function adminUpdateUserApi(id, payload) {
  const { data } = await adminApi.patch(`/admin/users/${id}`, payload);
  return data;
}

export async function adminListAuditLogsApi(params = {}) {
  const { data } = await adminApi.get('/admin/audit-logs', { params: cleanParams(params) });
  return data;
}

/* ---------------- Phase 4: Certificates & QR Verification ---------------- */

export async function verifyCertificatePublicApi(code) {
  const { data } = await publicApi.get(
    `/certificates/verify/${encodeURIComponent(code.trim())}`
  );
  return data;
}

export async function lookupParticipantCertificateApi(payload) {
  const { data } = await publicApi.post('/certificates/lookup', payload);
  return data;
}

export async function lookupRegistrationStatusApi(payload) {
  const { data } = await publicApi.post('/participants/status-lookup', payload);
  return data;
}

export async function trackQueryStatusApi(payload) {
  const { data } = await publicApi.post('/queries/track', payload);
  return data;
}

export async function adminListCertificatesApi(params = {}) {
  const { data } = await adminApi.get('/admin/certificates', { params: cleanParams(params) });
  return data;
}

export async function adminIssueCertificateApi(participantId) {
  const { data } = await adminApi.post('/admin/certificates/issue', { participantId });
  return data;
}

export async function adminIssueBulkCertificatesApi() {
  const { data } = await adminApi.post('/admin/certificates/issue-bulk');
  return data;
}

export async function adminUpdateCertificateStatusApi(id, payload) {
  const { data } = await adminApi.patch(`/admin/certificates/${id}/status`, payload);
  return data;
}

export async function adminGetCertificateTemplateApi() {
  const { data } = await adminApi.get('/admin/certificates/template');
  return data;
}

export async function adminFetchCertificateTemplatePdfBlobUrl() {
  const { data } = await adminApi.get(
    appendLanguageQuery('/admin/certificates/template/pdf'),
    { responseType: 'blob' }
  );
  return URL.createObjectURL(data);
}

export async function adminUploadCertificateTemplateApi(file) {
  const formData = new FormData();
  formData.append('certificatePdf', file);
  const { data } = await adminApi.post('/admin/certificates/template', formData);
  return data;
}

export async function adminResetCertificateTemplateApi() {
  const { data } = await adminApi.delete('/admin/certificates/template');
  return data;
}

export async function adminAddParticipantNoteApi(id, note) {
  const { data } = await adminApi.post(`/admin/participants/${id}/notes`, { note });
  return data;
}

export async function adminBulkActionParticipantsApi(payload) {
  const { data } = await adminApi.post('/admin/participants/bulk-action', payload);
  return data;
}

export async function adminMergeParticipantsApi(payload) {
  const { data } = await adminApi.post('/admin/participants/merge', payload);
  return data;
}

export async function adminQrCheckInApi(payload) {
  const { data } = await adminApi.post('/admin/attendance/qr-checkin', payload);
  return data;
}

export async function adminPreviewAttendanceExcelApi(formData) {
  const { data } = await adminApi.post('/admin/attendance/excel/preview', formData);
  return data;
}

export async function adminConfirmAttendanceExcelApi(payload) {
  const { data } = await adminApi.post('/admin/attendance/excel/confirm', payload);
  return data;
}

export async function adminBulkImportAttendanceApi(payload) {
  const { data } = await adminApi.post('/admin/attendance/bulk-import', payload);
  return data;
}

export async function adminRevokeParticipantQrApi(id, reason = 'Revoked by organizer') {
  const { data } = await adminApi.post(`/admin/participants/${id}/qr/revoke`, { reason });
  return data;
}

export async function adminRegenerateParticipantQrApi(id) {
  const { data } = await adminApi.post(`/admin/participants/${id}/qr/regenerate`);
  return data;
}

export async function adminListAttendanceAuditLogsApi() {
  const { data } = await adminApi.get('/admin/attendance/audit-logs');
  return data;
}

export async function adminUpdateCertificateTemplateConfigApi(payload) {
  const { data } = await adminApi.patch('/admin/certificates/template-config', payload);
  return data;
}

export async function adminUpdateCertificateApprovalApi(id, approvalStatus) {
  const { data } = await adminApi.patch(`/admin/certificates/${id}/approval`, {
    approvalStatus,
  });
  return data;
}

export async function adminReissueCertificateApi(id) {
  const { data } = await adminApi.post(`/admin/certificates/${id}/reissue`);
  return data;
}

export async function adminDistributeCertificatesEmailApi(payload) {
  const { data } = await adminApi.post('/admin/certificates/email-distribute', payload);
  return data;
}

export async function adminListEmailTemplatesApi() {
  const { data } = await adminApi.get('/admin/emails/templates');
  return data;
}

export async function adminCreateEmailTemplateApi(payload) {
  const { data } = await adminApi.post('/admin/emails/templates', payload);
  return data;
}

export async function adminUpdateEmailTemplateApi(id, payload) {
  const { data } = await adminApi.patch(`/admin/emails/templates/${id}`, payload);
  return data;
}

export async function adminDeleteEmailTemplateApi(id) {
  const { data } = await adminApi.delete(`/admin/emails/templates/${id}`);
  return data;
}

export async function adminPreviewEmailAudienceApi(payload) {
  const { data } = await adminApi.post('/admin/emails/preview-audience', payload);
  return data;
}

export async function adminSendTestEmailApi(payload) {
  const { data } = await adminApi.post('/admin/emails/test', payload);
  return data;
}

export async function adminSendBulkEmailApi(payload) {
  const { data } = await adminApi.post('/admin/emails/send', payload);
  return data;
}

export async function adminListEmailLogsApi(params = {}) {
  const { data } = await adminApi.get('/admin/emails/logs', {
    params: cleanParams(params),
  });
  return data;
}

export async function adminRetryEmailApi(id) {
  const { data } = await adminApi.post(`/admin/emails/logs/${id}/retry`);
  return data;
}

export async function adminMarkEmailBounceApi(id, bounceReason) {
  const { data } = await adminApi.post(`/admin/emails/logs/${id}/bounce`, { bounceReason });
  return data;
}
