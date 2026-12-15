import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import AttendanceManagementPanel from '../components/admin/AttendanceManagementPanel';
import {
  adminDownloadBlob,
  adminGetDashboard,
  adminListAttendanceApi,
  adminLoginApi,
  adminLogoutApi,
  clearAttendanceSession,
  getAttendanceToken,
  getStoredAttendanceUser,
  setAttendanceSession,
} from '../services/api';

const ALLOWED_ROLES = ['Super Admin', 'Registration Admin', 'Attendance Coordinator'];

export default function AttendancePortalPage() {
  const [token, setToken] = useState(() => getAttendanceToken());
  const [coordinator, setCoordinator] = useState(() => getStoredAttendanceUser());

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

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
        clearAttendanceSession();
        setToken('');
        setCoordinator(null);
        setLoginError('Session expired. Please sign in again.');
      } else {
        showToast('error', err?.message || 'Operation failed.');
      }
    },
    [showToast]
  );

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
    if (!token || !ALLOWED_ROLES.includes(coordinator?.role)) return;
    loadEvents();
  }, [token, coordinator?.role, loadEvents]);

  useEffect(() => {
    if (!token || !ALLOWED_ROLES.includes(coordinator?.role)) return;
    loadAttendance();
  }, [token, coordinator?.role, loadAttendance]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (loggingIn) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setLoginError('Please enter your coordinator email and password.');
      return;
    }

    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await adminLoginApi({ email: trimmedEmail, password });
      const user = res?.data?.admin;
      const jwtToken = res?.data?.token;
      if (!jwtToken || !user) {
        throw new Error('Invalid login response from server.');
      }
      if (!ALLOWED_ROLES.includes(user.role)) {
        setLoginError(
          `Account role "${user.role}" does not have attendance check-in access.`
        );
        return;
      }

      setAttendanceSession(jwtToken, user);
      setToken(jwtToken);
      setCoordinator(user);
      setPassword('');
      showToast('success', `Signed in as ${user.name} (${user.role}).`);
    } catch (err) {
      setLoginError(err?.message || 'Invalid coordinator credentials.');
    } finally {
      setLoggingIn(false);
    }
  };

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
      clearAttendanceSession();
      setToken('');
      setCoordinator(null);
      setAttRecords([]);
      setEvents([]);
    }
  };

  if (!token || !coordinator) {
    return (
      <div className="flex min-h-[calc(100vh-140px)] items-center justify-center bg-[#F7F1E5] px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-[#C49B43]/55 bg-white p-6 shadow-elevated sm:p-8">
          <div className="text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C49B43]/60 bg-gradient-to-br from-[#71352D] to-[#4D2B1B] text-[#E0BE71] shadow-sm">
              <CalendarCheck className="h-6 w-6" />
            </span>
            <h1 className="mt-4 font-display text-xl font-bold text-[#361E13]">
              Attendance Coordinator Login
            </h1>
            <p className="mt-1 text-xs text-[#4D2B1B]/75">
              Sign in with your Attendance Coordinator credentials to mark participant
              attendance via QR scan, Participant ID, or Excel.
            </p>
          </div>

          {loginError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="att-email"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#71352D]"
              >
                Coordinator Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A5A2A]" />
                <input
                  id="att-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="attendance@shankhanaadham.com"
                  className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5]/70 py-2.5 pl-10 pr-3.5 text-sm text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="att-password"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#71352D]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A5A2A]" />
                <input
                  id="att-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5]/70 py-2.5 pl-10 pr-10 text-sm text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A5A2A] hover:text-[#361E13]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#71352D] to-[#5A2821] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#F7F1E5] shadow-sm transition-all hover:brightness-110 disabled:opacity-60"
            >
              {loggingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In to Attendance Portal</span>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const hasAccess = ALLOWED_ROLES.includes(coordinator?.role);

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
                  {coordinator?.name || 'Coordinator'} ({coordinator?.role || 'Attendance Coordinator'})
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8D5B5]/30 bg-[#71352D] px-4 py-1.5 text-xs font-semibold text-[#F7F1E5] transition-colors hover:bg-[#5A2821]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Logout</span>
          </button>
        </header>

        {!hasAccess ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center text-[#361E13]">
            <ShieldAlert className="mx-auto h-8 w-8 text-amber-700" />
            <h2 className="mt-2 font-display text-base font-bold">
              Attendance Access Required
            </h2>
            <p className="mt-1 text-xs text-[#4D2B1B]/80">
              Your current role ({coordinator?.role}) does not have permission to mark participant attendance.
            </p>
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
