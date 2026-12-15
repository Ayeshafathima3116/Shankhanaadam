import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  QrCode,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminBulkImportAttendanceApi,
  adminConfirmAttendanceExcelApi,
  adminListParticipants,
  adminMarkAttendanceApi,
  adminPreviewAttendanceExcelApi,
  adminQrCheckInApi,
  adminUpdateAttendanceApi,
} from '../../services/api';

const METHOD_BADGE = {
  qr: { key: 'qr', cls: 'bg-[#71352D]/12 text-[#71352D] border-[#71352D]/30' },
  manual: { key: 'manual', cls: 'bg-[#8A5A2A]/12 text-[#8A5A2A] border-[#8A5A2A]/30' },
  excel: { key: 'excel', cls: 'bg-[#C49B43]/25 text-[#361E13] border-[#C49B43]/50' },
};

export default function AttendanceManagementPanel({
  events = [],
  attRecords = [],
  attFilterDate,
  onChangeAttFilterDate,
  onReloadAttendance,
  onExportReport,
  onToast,
  onAuthError,
  showMethodC = true,
}) {
  const { t } = useTranslation();
  const [selectedEventCode, setSelectedEventCode] = useState(events[0]?.eventCode || 'SN27');
  const [attDate, setAttDate] = useState('2027-01-05');
  const [qrInput, setQrInput] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [lastScanResult, setLastScanResult] = useState(null);

  // Camera QR Scanner state (cross-browser via jsQR)
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const scanLockRef = useRef(false);
  const [cameraActive, setCameraActive] = useState(false);

  // Method B: Manual ID & Search check-in
  const [manualIdInput, setManualIdInput] = useState('');
  const [manualLoading, setManualLoading] = useState(false);
  const [lastManualResult, setLastManualResult] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Method C: Excel two-step import + text/CSV fallback
  const [excelPreview, setExcelPreview] = useState(null);
  const [excelPreviewLoading, setExcelPreviewLoading] = useState(false);
  const [excelConfirmLoading, setExcelConfirmLoading] = useState(false);
  const [excelCommitSummary, setExcelCommitSummary] = useState(null);
  const [bulkText, setBulkText] = useState('');
  const [bulkImporting, setBulkImporting] = useState(false);

  useEffect(() => {
    if (events.length > 0 && !events.some((e) => e.eventCode === selectedEventCode)) {
      const activeEv = events.find((e) => e.isActive) || events[0];
      if (activeEv?.eventCode) setSelectedEventCode(activeEv.eventCode);
    }
  }, [events, selectedEventCode]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    scanLockRef.current = false;
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const processQrCheckIn = useCallback(
    async (payload) => {
      if (!payload?.trim()) return;
      setQrLoading(true);
      setLastScanResult(null);
      try {
        const res = await adminQrCheckInApi({
          qrPayload: payload.trim(),
          attendanceDate: attDate,
          eventCode: selectedEventCode,
        });
        const participant = res.data?.participant || null;
        setLastScanResult({
          ok: true,
          alreadyCheckedIn: Boolean(res.alreadyCheckedIn),
          attendanceDate: attDate,
          participant,
          message: res.alreadyCheckedIn
            ? `${participant?.participantId} is already checked in for ${attDate}.`
            : `Checked in ${participant?.participantId} (${participant?.fullName}) for ${attDate}.`,
        });
        onToast(
          'success',
          res.alreadyCheckedIn
            ? `${participant?.participantId} is already checked in for ${attDate}.`
            : `Checked in ${participant?.participantId} (${participant?.fullName}) for ${attDate}.`
        );
        setQrInput('');
        await onReloadAttendance();
      } catch (err) {
        setLastScanResult({
          ok: false,
          attendanceDate: attDate,
          message: err.message || 'QR check-in failed.',
        });
        onToast('error', err.message || 'QR check-in failed.');
      } finally {
        setQrLoading(false);
      }
    },
    [attDate, selectedEventCode, onReloadAttendance, onToast]
  );

  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return undefined;

    let cancelled = false;
    const videoEl = videoRef.current;
    videoEl.srcObject = streamRef.current;
    videoEl.muted = true;
    videoEl.setAttribute('playsinline', 'true');
    videoEl.setAttribute('autoplay', 'true');

    const tryPlay = () => {
      videoEl.play().catch(() => {});
    };
    videoEl.onloadedmetadata = tryPlay;
    tryPlay();

    const scanFrame = () => {
      if (cancelled || !streamRef.current || !videoRef.current) return;
      const vid = videoRef.current;

      if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0 && !scanLockRef.current) {
        if (!canvasRef.current) {
          canvasRef.current = document.createElement('canvas');
        }
        const canvas = canvasRef.current;
        if (canvas.width !== vid.videoWidth || canvas.height !== vid.videoHeight) {
          canvas.width = vid.videoWidth;
          canvas.height = vid.videoHeight;
        }
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'attemptBoth',
          });
          if (decoded?.data) {
            scanLockRef.current = true;
            const scannedValue = decoded.data.trim();
            setQrInput(scannedValue);
            stopCamera();
            processQrCheckIn(scannedValue);
            return;
          }
        }
      }

      if (!cancelled && streamRef.current) {
        rafRef.current = requestAnimationFrame(scanFrame);
      }
    };

    rafRef.current = requestAnimationFrame(scanFrame);

    return () => {
      cancelled = true;
      videoEl.onloadedmetadata = null;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, processQrCheckIn, stopCamera]);

  const handleQrPhotoCapture = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const imgUrl = URL.createObjectURL(file);
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = imgUrl;
      });
      URL.revokeObjectURL(imgUrl);

      const maxSide = 1400;
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (!decoded?.data) {
        onToast('error', 'No QR code detected in the captured photo. Please try again closer and clearer.');
        return;
      }
      const scannedValue = decoded.data.trim();
      setQrInput(scannedValue);
      await processQrCheckIn(scannedValue);
    } catch {
      onToast('error', 'Unable to read QR code from photo.');
    }
  };

  const startCameraScan = async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      onToast(
        'error',
        'Camera access is not supported in this browser or requires HTTPS. Paste the QR code below.'
      );
      return;
    }

    stopCamera();
    try {
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      scanLockRef.current = false;
      setCameraActive(true);
    } catch (err) {
      onToast(
        'error',
        err?.name === 'NotAllowedError'
          ? 'Camera permission was denied. Please allow camera access in your browser settings.'
          : err?.message || 'Could not access camera.'
      );
      stopCamera();
    }
  };

  const handleManualIdSubmit = async (e) => {
    e.preventDefault();
    const cleanedId = manualIdInput.trim().toUpperCase();
    if (!cleanedId) return;
    setManualLoading(true);
    setLastManualResult(null);
    try {
      const res = await adminMarkAttendanceApi({
        participantId: cleanedId,
        attendanceDate: attDate,
        eventCode: selectedEventCode,
        status: 'Present',
        notes: 'Manual Participant ID desk check-in',
      });
      const participant = res.data?.participant || { participantId: cleanedId };
      setLastManualResult({
        ok: true,
        alreadyCheckedIn: Boolean(res.alreadyCheckedIn),
        participant,
        message: res.alreadyCheckedIn
          ? `${cleanedId} was already marked Present for ${attDate}.`
          : `Marked ${cleanedId} Present for ${attDate}.`,
      });
      onToast(
        'success',
        res.alreadyCheckedIn
          ? `${cleanedId} already marked Present for ${attDate}.`
          : `Marked ${cleanedId} Present for ${attDate}.`
      );
      setManualIdInput('');
      await onReloadAttendance();
    } catch (err) {
      setLastManualResult({
        ok: false,
        message: err.message || 'Manual check-in failed.',
      });
      onToast('error', err.message || 'Manual check-in failed.');
    } finally {
      setManualLoading(false);
    }
  };

  const handleSearchCheckInLookup = async (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setSearching(true);
    try {
      const res = await adminListParticipants({ search: searchTerm.trim(), limit: 10 });
      setSearchResults(res.data?.items || []);
    } catch (err) {
      onAuthError(err);
    } finally {
      setSearching(false);
    }
  };

  const handleDirectCheckIn = async (participantId) => {
    try {
      const res = await adminMarkAttendanceApi({
        participantId,
        attendanceDate: attDate,
        eventCode: selectedEventCode,
        status: 'Present',
        notes: 'Search-based desk check-in',
      });
      onToast(
        'success',
        res.alreadyCheckedIn
          ? `${participantId} is already Present for ${attDate}.`
          : `Marked ${participantId} Present for ${attDate}.`
      );
      await onReloadAttendance();
    } catch (err) {
      onToast('error', err.message || 'Check-in failed.');
    }
  };

  const handleExcelFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.txt')) {
      const text = await file.text();
      setBulkText(text);
      return;
    }

    setExcelPreviewLoading(true);
    setExcelCommitSummary(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('attendanceDate', attDate);
      formData.append('eventCode', selectedEventCode);
      const res = await adminPreviewAttendanceExcelApi(formData);
      setExcelPreview(res.data);
      onToast(
        'success',
        `Preview ready: ${res.data.summary.matchedCount} new, ${res.data.summary.alreadyCheckedInCount} already checked in.`
      );
    } catch (err) {
      setExcelPreview(null);
      onToast('error', err.message || 'Failed to parse attendance spreadsheet.');
    } finally {
      setExcelPreviewLoading(false);
    }
  };

  const handleConfirmExcelImport = async () => {
    if (!excelPreview) return;
    const readyEntries = (excelPreview.preview?.matchedReady || []).map((row) => ({
      participantId: row.participantId,
      rowNumber: row.rowNumber,
      status: 'Present',
    }));
    const dupCount = excelPreview.summary?.duplicateCount || 0;
    const unknownIds = (excelPreview.preview?.unknownIds || []).map((u) => u.participantId);
    const invalidRows = excelPreview.preview?.invalidRows || [];

    if (readyEntries.length === 0) {
      onToast('error', 'No new valid participant rows to import from this sheet.');
      return;
    }

    setExcelConfirmLoading(true);
    try {
      const res = await adminConfirmAttendanceExcelApi({
        attendanceDate: excelPreview.attendanceDate,
        eventCode: excelPreview.eventCode,
        filename: excelPreview.filename,
        entries: readyEntries,
        totalRowsInFile: excelPreview.summary?.totalRows || readyEntries.length,
        unknownIds,
        invalidRowsCount: invalidRows.length,
        duplicateRowsCount: dupCount,
      });
      setExcelCommitSummary(res.data);
      setExcelPreview(null);
      onToast(
        'success',
        `Imported ${res.data.created + res.data.updated} attendance records from ${res.data.filename}.`
      );
      await onReloadAttendance();
    } catch (err) {
      onToast('error', err.message || 'Failed to confirm Excel import.');
    } finally {
      setExcelConfirmLoading(false);
    }
  };

  const handleBulkImportSubmit = async () => {
    const tokens = bulkText
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s && !s.toLowerCase().startsWith('participant'));
    if (tokens.length === 0) {
      onToast('error', 'Paste or upload at least one Participant ID.');
      return;
    }
    setBulkImporting(true);
    try {
      const res = await adminBulkImportAttendanceApi({
        attendanceDate: attDate,
        eventCode: selectedEventCode,
        entries: tokens.map((id) => ({ participantId: id, status: 'Present' })),
      });
      setExcelCommitSummary(res.data);
      onToast(
        'success',
        `Bulk import complete: ${res.data.created} created, ${res.data.updated} updated, ${res.data.skipped} skipped.`
      );
      setBulkText('');
      await onReloadAttendance();
    } catch (err) {
      onToast('error', err.message || 'Bulk import failed.');
    } finally {
      setBulkImporting(false);
    }
  };

  const handleToggleCorrection = async (rec) => {
    const nextStatus = rec.status === 'Present' ? 'Revoked' : 'Present';
    try {
      await adminUpdateAttendanceApi(rec._id, {
        status: nextStatus,
        notes: `Authorized desk correction to ${nextStatus}`,
      });
      onToast('success', `Updated ${rec.participantId} on ${rec.attendanceDate} to ${nextStatus}.`);
      await onReloadAttendance();
    } catch (err) {
      onToast('error', err.message || 'Could not update attendance.');
    }
  };

  return (
    <div className="admin-tab-panel mt-6 space-y-6">
      {/* Shared Event Edition & Day Context Bar */}
      <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-sm sm:px-5 sm:py-3.5">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
              {t('admin.attendance.sessionBarTitle')}
            </p>
            <p className="text-[11px] text-[#8A5A2A]">
              {t('admin.attendance.sessionBarHint')}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            {events.length > 0 && (
              <select
                value={selectedEventCode}
                onChange={(e) => setSelectedEventCode(e.target.value)}
                aria-label="Event Edition"
                className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs font-bold text-[#361E13] sm:w-auto sm:py-1.5"
              >
                {events.map((ev) => (
                  <option key={ev._id || ev.eventCode} value={ev.eventCode}>
                    {ev.eventCode} ({ev.year || '2027'})
                  </option>
                ))}
              </select>
            )}
            <select
              value={attDate}
              onChange={(e) => setAttDate(e.target.value)}
              aria-label="Event Day"
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs font-bold text-[#361E13] sm:w-auto sm:py-1.5"
            >
              <option value="2027-01-05">{t('admin.attendance.day1Label')}</option>
              <option value="2027-01-06">{t('admin.attendance.day2Label')}</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Method A (QR) + Method B (Manual/Search) + Method C (Excel Import) */}
        <div className="min-w-0 space-y-5 lg:col-span-5">
          {/* Method A: QR Scanner Desk */}
          <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-card sm:p-5">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
                <QrCode className="h-4 w-4 text-[#71352D]" />
                {t('admin.attendance.methodATitle')}
              </h2>
              <span className="rounded-full bg-[#F7F1E5] px-2.5 py-0.5 text-[10px] font-bold text-[#71352D]">
                {attDate}
              </span>
            </div>

            {cameraActive && (
              <div className="relative mt-3 overflow-hidden rounded-xl border-2 border-[#C49B43] bg-black">
                <video ref={videoRef} className="h-56 w-full object-cover" muted playsInline autoPlay />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-36 w-36 rounded-2xl border-2 border-[#F2DFB0]/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                </div>
                <p className="bg-[#461E19]/90 py-1.5 text-center text-[11px] font-semibold text-[#F7F1E5]">
                  Point camera at participant QR pass to mark attendance automatically
                </p>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                processQrCheckIn(qrInput);
              }}
              className="mt-3 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder={t('admin.attendance.qrPlaceholder')}
                className="min-w-0 flex-1 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13]"
              />
              <button
                type="submit"
                disabled={qrLoading}
                className="w-full shrink-0 rounded-xl bg-[#71352D] px-3.5 py-2 text-xs font-bold text-[#F7F1E5] disabled:opacity-50 sm:w-auto"
              >
                {qrLoading ? '...' : t('admin.attendance.scanCheckInBtn')}
              </button>
            </form>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={cameraActive ? stopCamera : startCameraScan}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43] bg-[#F7F1E5] px-3 py-1.5 text-[11px] font-bold text-[#361E13] hover:bg-[#E8D5B5]"
              >
                <Camera className="h-3.5 w-3.5 text-[#71352D]" />
                <span>
                  {cameraActive
                    ? t('admin.attendance.stopCamera')
                    : t('admin.attendance.openCamera')}
                </span>
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E8D5B5] bg-white px-3 py-1.5 text-[11px] font-bold text-[#71352D] hover:bg-[#F7F1E5]">
                <QrCode className="h-3.5 w-3.5" />
                <span>Scan via Camera Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleQrPhotoCapture}
                  className="hidden"
                />
              </label>
            </div>

            {lastScanResult && (
              <div
                className={`mt-3 rounded-xl border p-3 text-xs ${
                  lastScanResult.ok
                    ? 'border-emerald-300 bg-emerald-50/75 text-emerald-950'
                    : 'border-rose-300 bg-rose-50/75 text-rose-950'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    {lastScanResult.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                    )}
                    <div>
                      <p className="font-bold">{lastScanResult.message}</p>
                      {lastScanResult.participant && (
                        <p className="mt-0.5 text-[11px] opacity-85">
                          {lastScanResult.participant.surname} {lastScanResult.participant.fullName} &bull;{' '}
                          {lastScanResult.participant.participantId} &bull; {t('admin.attendance.statusPrefix')}{' '}
                          {lastScanResult.participant.registrationStatus}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLastScanResult(null)}
                    aria-label="Clear scan result"
                    className="rounded p-0.5 opacity-60 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Method B: Manual ID & Search-based Check-In */}
          <div className="relative space-y-4 overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-card sm:p-5">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#8A5A2A] via-[#C49B43] to-[#71352D]" />
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
                <KeyRound className="h-4 w-4 text-[#8A5A2A]" />
                {t('admin.attendance.methodBTitle')}
              </h3>
              <form onSubmit={handleManualIdSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={manualIdInput}
                  onChange={(e) => setManualIdInput(e.target.value)}
                  placeholder={t('admin.attendance.manualIdPlaceholder')}
                  className="min-w-0 flex-1 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs uppercase placeholder:normal-case text-[#361E13]"
                />
                <button
                  type="submit"
                  disabled={manualLoading}
                  className="w-full shrink-0 rounded-xl bg-[#71352D] px-3.5 py-2 text-xs font-bold text-[#F7F1E5] disabled:opacity-50 sm:w-auto"
                >
                  {manualLoading ? '...' : t('admin.attendance.markPresentBtn')}
                </button>
              </form>
              {lastManualResult && (
                <p
                  className={`mt-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                    lastManualResult.ok
                      ? 'bg-emerald-50 text-emerald-900'
                      : 'bg-rose-50 text-rose-900'
                  }`}
                >
                  {lastManualResult.message}
                </p>
              )}
            </div>

            <div className="border-t border-[#E8D5B5]/70 pt-3">
              <form onSubmit={handleSearchCheckInLookup} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t('admin.attendance.searchPlaceholder')}
                  className="min-w-0 flex-1 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13]"
                />
                <button
                  type="submit"
                  disabled={searching}
                  className="inline-flex w-full shrink-0 items-center justify-center gap-1 rounded-xl bg-[#8A5A2A] px-3.5 py-2 text-xs font-bold text-[#F7F1E5] sm:w-auto"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{searching ? '...' : t('admin.attendance.findBtn')}</span>
                </button>
              </form>
              {searchResults.length > 0 && (
                <div className="mt-3 max-h-48 space-y-2 overflow-y-auto text-xs">
                  {searchResults.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#361E13]">
                          {p.participantId} &bull; {p.surname} {p.fullName}
                        </p>
                        <p className="text-[10px] text-[#8A5A2A]">
                          {p.mobileNumber} &bull; {p.district}, {p.state}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDirectCheckIn(p.participantId)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#71352D] px-3 py-1 text-[10px] font-bold text-[#F7F1E5]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {t('admin.attendance.presentBtn')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Method C: Excel (.xlsx / .csv) Two-Step Attendance Import */}
          {showMethodC && (
          <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
                <FileSpreadsheet className="h-4 w-4 text-[#71352D]" />
                {t('admin.attendance.methodCTitle')}
              </h3>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#C49B43] bg-[#F7F1E5] px-3 py-1 text-[10px] font-bold text-[#71352D] hover:bg-[#E8D5B5]">
                {excelPreviewLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Upload className="h-3 w-3" />
                )}
                <span>{t('admin.attendance.uploadExcelBtn')}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt"
                  onChange={handleExcelFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {excelPreview && (
              <div className="mt-3 space-y-3 rounded-xl border border-[#C49B43]/60 bg-[#F7F1E5] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#361E13]">
                      {t('admin.attendance.previewTitle', { filename: excelPreview.filename })}
                    </p>
                    <p className="text-[10px] text-[#8A5A2A]">
                      {excelPreview.eventCode} &bull; {excelPreview.attendanceDate} &bull;{' '}
                      {t('admin.attendance.dataRows', { count: excelPreview.summary.totalRows })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExcelPreview(null)}
                    className="rounded p-1 text-[#71352D] hover:bg-white/60"
                    aria-label="Discard preview"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                  <div className="rounded-lg bg-emerald-100/80 p-1.5 text-emerald-950">
                    <strong className="block text-sm">{excelPreview.summary.matchedCount}</strong>
                    {t('admin.attendance.ready')}
                  </div>
                  <div className="rounded-lg bg-amber-100/80 p-1.5 text-amber-950">
                    <strong className="block text-sm">
                      {excelPreview.summary.alreadyCheckedInCount}
                    </strong>
                    {t('admin.attendance.alreadyIn')}
                  </div>
                  <div className="rounded-lg bg-rose-100/80 p-1.5 text-rose-950">
                    <strong className="block text-sm">
                      {excelPreview.summary.unknownCount +
                        excelPreview.summary.invalidCount +
                        excelPreview.summary.duplicateCount}
                    </strong>
                    {t('admin.attendance.issuesDup')}
                  </div>
                </div>

                {(excelPreview.summary.unknownCount > 0 ||
                  excelPreview.summary.invalidCount > 0 ||
                  excelPreview.summary.duplicateCount > 0) && (
                  <p className="text-[10px] text-[#71352D]">
                    {t('admin.attendance.issuesBreakdown', {
                      unknown: excelPreview.summary.unknownCount,
                      invalid: excelPreview.summary.invalidCount,
                      dup: excelPreview.summary.duplicateCount,
                    })}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={excelConfirmLoading || excelPreview.summary.matchedCount === 0}
                    onClick={handleConfirmExcelImport}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#71352D] py-2 text-xs font-bold text-[#F7F1E5] disabled:opacity-50"
                  >
                    {excelConfirmLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#C49B43]" />
                    )}
                    <span>
                      {t('admin.attendance.confirmImportBtn', {
                        count: excelPreview.summary.matchedCount,
                      })}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {excelCommitSummary && (
              <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50/75 p-3 text-[11px] text-emerald-950">
                <p className="font-bold">
                  {t('admin.attendance.importSummary')}{' '}
                  {excelCommitSummary.filename ? `(${excelCommitSummary.filename})` : ''}
                </p>
                <p className="mt-1">
                  {t('admin.attendance.importStats', {
                    total: excelCommitSummary.totalProcessed,
                    created: excelCommitSummary.created,
                    updated: excelCommitSummary.updated,
                    already: excelCommitSummary.alreadyCheckedIn ?? 0,
                    skipped: excelCommitSummary.skipped,
                  })}
                </p>
                {excelCommitSummary.importBatchId && (
                  <p className="mt-0.5 text-[10px] opacity-80">
                    {t('admin.attendance.batchId', { id: excelCommitSummary.importBatchId })}
                  </p>
                )}
              </div>
            )}

            <textarea
              rows={2}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={t('admin.attendance.pastePlaceholder')}
              className="mt-3 w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-2.5 text-xs text-[#361E13]"
            />
            <button
              type="button"
              disabled={bulkImporting}
              onClick={handleBulkImportSubmit}
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#71352D] to-[#8A5A2A] py-2 text-xs font-bold text-[#F7F1E5] disabled:opacity-50"
            >
              {bulkImporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{t('admin.attendance.importPastedBtn', { date: attDate })}</span>
            </button>
          </div>
          )}
        </div>

        {/* Right Column: Register */}
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-card sm:p-5">
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#8A5A2A] via-[#C49B43] to-[#71352D]" />
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#361E13]">
                  {t('admin.attendance.dayWiseRegisterTitle')}
                </h2>
                <span className="rounded-full border border-[#C49B43]/40 bg-[#F7F1E5] px-2.5 py-0.5 text-[10px] font-bold text-[#71352D]">
                  {t('admin.attendance.entriesPill', { count: attRecords.length })}
                </span>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <select
                  value={attFilterDate}
                  onChange={(e) => onChangeAttFilterDate(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-1.5 text-xs font-medium text-[#361E13] sm:flex-none"
                >
                  <option value="">{t('admin.attendance.allDates')}</option>
                  <option value="2027-01-05">{t('admin.attendance.day1Label')}</option>
                  <option value="2027-01-06">{t('admin.attendance.day2Label')}</option>
                </select>
                <button
                  type="button"
                  onClick={() => onExportReport('attendance', 'xlsx')}
                  className="inline-flex items-center gap-1 rounded-full bg-[#71352D] px-3 py-1.5 text-[11px] font-bold text-[#F7F1E5]"
                >
                  <FileSpreadsheet className="h-3 w-3 text-[#C49B43]" />
                  {t('admin.attendance.xlsx')}
                </button>
                <button
                  type="button"
                  onClick={() => onExportReport('attendance', 'csv')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#C49B43] bg-[#F7F1E5] px-3 py-1.5 text-[11px] font-bold text-[#361E13]"
                >
                  <Download className="h-3 w-3" />
                  {t('admin.attendance.csv')}
                </button>
              </div>
            </div>

            {/* Mobile Card View (< md) */}
            <div className="mt-4 space-y-2.5 md:hidden">
              {attRecords.length === 0 ? (
                <div className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5]/50 py-8 text-center text-xs text-[#8A5A2A]">
                  {t('admin.attendance.empty')}
                </div>
              ) : (
                attRecords.map((rec) => {
                  const methodMeta = METHOD_BADGE[rec.method] || METHOD_BADGE.manual;
                  return (
                    <div
                      key={rec._id}
                      className="rounded-xl border border-[#E8D5B5] bg-[#FBF6ED]/60 p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display font-bold text-[#71352D]">{rec.participantId}</p>
                          <p className="truncate font-semibold text-[#361E13]">
                            {rec.participant?.surname} {rec.participant?.fullName}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            rec.status === 'Present'
                              ? 'bg-[#C49B43]/25 text-[#361E13]'
                              : 'bg-[#71352D]/15 text-[#71352D]'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8D5B5]/70 pt-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2 text-[#8A5A2A]">
                          <span className="font-semibold text-[#361E13]">{rec.attendanceDate}</span>
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${methodMeta.cls}`}
                          >
                            {t(`admin.attendance.methods.${methodMeta.key}`)}
                          </span>
                          <span>{rec.markedByName}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleCorrection(rec)}
                          className="rounded-lg border border-[#C49B43]/60 bg-white px-2.5 py-1 text-[10px] font-bold text-[#71352D] hover:bg-[#E8D5B5]"
                        >
                          {rec.status === 'Present'
                            ? t('admin.attendance.revoke')
                            : t('admin.attendance.restorePresent')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table View (>= md) */}
            <div className="mt-4 hidden max-h-[34rem] overflow-auto rounded-xl border border-[#E8D5B5] md:block">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#461E19] text-[10px] uppercase tracking-wider text-[#E8D5B5]">
                  <tr>
                    <th className="px-3 py-2.5">{t('admin.attendance.columns.participant')}</th>
                    <th className="px-3 py-2.5">{t('admin.attendance.columns.date')}</th>
                    <th className="px-3 py-2.5">{t('admin.attendance.colMethod')}</th>
                    <th className="px-3 py-2.5">{t('admin.attendance.columns.status')}</th>
                    <th className="px-3 py-2.5">{t('admin.attendance.colVerifiedBy')}</th>
                    <th className="px-3 py-2.5 text-right">{t('admin.attendance.colCorrection')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8D5B5]/60">
                  {attRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#8A5A2A]">
                        {t('admin.attendance.empty')}
                      </td>
                    </tr>
                  ) : (
                    attRecords.map((rec) => {
                      const methodMeta = METHOD_BADGE[rec.method] || METHOD_BADGE.manual;
                      return (
                        <tr key={rec._id} className="hover:bg-[#F7F1E5]/60">
                          <td className="px-3 py-2">
                            <p className="font-display font-bold text-[#71352D]">
                              {rec.participantId}
                            </p>
                            <p className="text-[11px] text-[#361E13]">
                              {rec.participant?.surname} {rec.participant?.fullName}
                            </p>
                          </td>
                          <td className="px-3 py-2 font-medium text-[#361E13]">
                            {rec.attendanceDate}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${methodMeta.cls}`}
                            >
                              {t(`admin.attendance.methods.${methodMeta.key}`)}
                            </span>
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                rec.status === 'Present'
                                  ? 'bg-[#C49B43]/25 text-[#361E13]'
                                  : 'bg-[#71352D]/15 text-[#71352D]'
                              }`}
                            >
                              {rec.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-[#8A5A2A]">{rec.markedByName}</td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleCorrection(rec)}
                              className="rounded-lg border border-[#C49B43]/60 bg-[#F7F1E5] px-2.5 py-1 text-[10px] font-bold text-[#71352D] hover:bg-[#E8D5B5]"
                            >
                              {rec.status === 'Present'
                                ? t('admin.attendance.revoke')
                                : t('admin.attendance.restorePresent')}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
