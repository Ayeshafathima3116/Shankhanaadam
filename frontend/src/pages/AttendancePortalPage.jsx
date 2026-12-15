import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import AttendanceManagementPanel from '../components/admin/AttendanceManagementPanel';
import {
  adminDownloadBlob,
  adminListAttendanceApi,
  fetchCurrentEvent,
} from '../services/api';

export default function AttendancePortalPage() {
  const [events, setEvents] = useState([]);
  const [attRecords, setAttRecords] = useState([]);
  const [attFilterDate, setAttFilterDate] = useState('2027-01-05');
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ id: Date.now(), type, message });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleApiError = useCallback(
    (err) => {
      showToast('error', err?.message || 'Operation failed.');
    },
    [showToast]
  );

  const loadEvents = useCallback(async () => {
    try {
      const res = await fetchCurrentEvent();
      if (res?.data) {
        setEvents([res.data]);
      }
    } catch {
      // Optional event list
    }
  }, []);

  const loadAttendance = useCallback(async () => {
    try {
      const res = await adminListAttendanceApi({ date: attFilterDate });
      setAttRecords(res.data || []);
    } catch (err) {
      handleApiError(err);
    }
  }, [attFilterDate, handleApiError]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const handleExportReport = async (
    reportType = 'attendance',
    format = 'xlsx',
    includeSensitive = false,
    ids = []
  ) => {
    try {
      const params = new URLSearchParams({
        reportType,
        format,
        ...(includeSensitive ? { includeSensitive: 'true' } : {}),
        ...(ids.length > 0 ? { ids: ids.join(',') } : {}),
      });
      await adminDownloadBlob(
        `/admin/reports/export-workbook?${params.toString()}`,
        `ShankhaNaadam-${reportType}.${format}`
      );
      showToast('success', `Exported ${reportType} (${format.toUpperCase()}) successfully.`);
    } catch (err) {
      handleApiError(err);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F1E5] px-3 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {toast && (
          <div
            role="status"
            className={`fixed right-4 top-20 z-50 max-w-sm rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl ${
              toast.type === 'error'
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-emerald-300 bg-emerald-50 text-emerald-900'
            }`}
          >
            {toast.message}
          </div>
        )}

        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C49B43]/50 bg-gradient-to-r from-[#361E13] via-[#4D2B1B] to-[#361E13] px-5 py-4 text-[#F7F1E5] shadow-elevated">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C49B43]/60 bg-[#71352D]/80 text-[#E0BE71]">
              <CalendarCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-base font-bold tracking-wide sm:text-lg">
                Participant Attendance Check-In
              </h1>
              <p className="mt-0.5 text-xs text-[#E8D5B5]/85">
                Mark participant attendance via QR Scanner, Participant ID / Search, or Excel
              </p>
            </div>
          </div>
        </header>

        <AttendanceManagementPanel
          events={events}
          attRecords={attRecords}
          attFilterDate={attFilterDate}
          onChangeAttFilterDate={(val) => setAttFilterDate(val)}
          onReloadAttendance={loadAttendance}
          onExportReport={handleExportReport}
          onToast={showToast}
          onAuthError={handleApiError}
          showMethodC={false}
        />
      </div>
    </div>
  );
}
