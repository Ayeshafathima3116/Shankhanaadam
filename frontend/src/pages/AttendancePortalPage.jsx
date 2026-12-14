import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import AttendanceManagementPanel from '../components/admin/AttendanceManagementPanel';
import {
  adminDownloadBlob,
  adminGetDashboard,
  adminListAttendanceApi,
  adminLogoutApi,
  clearAdminSession,
  getAdminToken,
  getStoredAdmin,
} from '../services/api';

const ALLOWED_ROLES = ['Super Admin', 'Registration Admin', 'Attendance Coordinator'];

export default function AttendancePortalPage() {
  const navigate = useNavigate();
  const [admin] = useState(() => getStoredAdmin());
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

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status === 401) {
        clearAdminSession();
        navigate('/admin/login?redirect=/attendance', { replace: true });
      } else {
        showToast('error', err?.message || 'Operation failed.');
      }
    },
    [navigate, showToast]
  );

  useEffect(() => {
    if (!getAdminToken()) {
      navigate('/admin/login?redirect=/attendance', { replace: true });
    }
  }, [navigate]);

  const loadEvents = useCallback(async () => {
    try {
      const res = await adminGetDashboard({});
      setEvents(res?.data?.filterOptions?.events || []);
    } catch (err) {
      handleAuthError(err);
    }
  }, [handleAuthError]);

  const loadAttendance = useCallback(async () => {
    try {
      const res = await adminListAttendanceApi({ date: attFilterDate });
      setAttRecords(res.data || []);
    } catch (err) {
      handleAuthError(err);
    }
  }, [attFilterDate, handleAuthError]);

  useEffect(() => {
    if (!getAdminToken() || !ALLOWED_ROLES.includes(admin?.role)) return;
    loadEvents();
  }, [admin?.role, loadEvents]);

  useEffect(() => {
    if (!getAdminToken() || !ALLOWED_ROLES.includes(admin?.role)) return;
    loadAttendance();
  }, [admin?.role, loadAttendance]);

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
      handleAuthError(err);
    }
  };

  const handleLogout = async () => {
    try {
      await adminLogoutApi();
    } catch {
      // Ignore network errors on logout
    } finally {
      clearAdminSession();
      navigate('/admin/login?redirect=/attendance', { replace: true });
    }
  };

  if (!getAdminToken()) {
    return null;
  }

  const hasAccess = ALLOWED_ROLES.includes(admin?.role);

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
                Attendance Check-In Portal
              </h1>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#E8D5B5]/85">
                <UserCheck className="h-3.5 w-3.5 text-[#E0BE71]" />
                <span>
                  {admin?.name || 'Coordinator'} ({admin?.role || 'Admin'})
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/55 bg-[#24100C]/60 px-3.5 py-1.5 text-xs font-semibold text-[#E8D5B5] transition-colors hover:bg-[#C49B43] hover:text-[#361E13]"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Full Admin</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8D5B5]/30 bg-[#71352D] px-3.5 py-1.5 text-xs font-semibold text-[#F7F1E5] transition-colors hover:bg-[#5A2821]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        {!hasAccess ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center text-[#361E13]">
            <ShieldAlert className="mx-auto h-8 w-8 text-amber-700" />
            <h2 className="mt-2 font-display text-base font-bold">
              Attendance Access Required
            </h2>
            <p className="mt-1 text-xs text-[#4D2B1B]/80">
              Your current role ({admin?.role}) does not have permission to mark participant attendance.
              Please sign in with an Attendance Coordinator, Registration Admin, or Super Admin account.
            </p>
            <Link
              to="/admin"
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#71352D] px-4 py-2 text-xs font-bold text-[#F7F1E5]"
            >
              Go to Admin Dashboard
            </Link>
          </div>
        ) : (
          <AttendanceManagementPanel
            events={events}
            attRecords={attRecords}
            attFilterDate={attFilterDate}
            onChangeAttFilterDate={(val) => setAttFilterDate(val)}
            onReloadAttendance={loadAttendance}
            onExportReport={handleExportReport}
            onToast={showToast}
            onAuthError={handleAuthError}
          />
        )}
      </div>
    </div>
  );
}
