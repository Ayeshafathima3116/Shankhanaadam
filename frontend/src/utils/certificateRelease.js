/**
 * Shared release schedule guard for participant certificate downloads.
 * Unlocks on 6 January 2027 at 12:00 PM IST.
 */
export const CERTIFICATE_DOWNLOAD_UNLOCK_ISO = '2027-01-06T12:00:00+05:30';
export const CERTIFICATE_DOWNLOAD_UNLOCK_MS = new Date(
  CERTIFICATE_DOWNLOAD_UNLOCK_ISO
).getTime();

export function isCertificateDownloadEnabled() {
  return Date.now() >= CERTIFICATE_DOWNLOAD_UNLOCK_MS;
}

export const CERTIFICATE_LOCK_BADGE = 'Opens 06 Jan 2027 • 12:00 PM';
export const CERTIFICATE_LOCK_MESSAGE =
  'Certificate download is disabled until 06 January 2027 at 12:00 PM IST.';
