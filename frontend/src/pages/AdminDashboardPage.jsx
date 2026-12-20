import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Users,
  CalendarCheck,
  MessageSquare,
  Images,
  Megaphone,
  LogOut,
  Download,
  Search,
  Eye,
  X,
  CheckCircle2,
  Loader2,
  Trash2,
  Plus,
  Shield,
  KeyRound,
  Award,
  ChevronDown,
  Check,
  HeartPulse,
  ShieldCheck,
  UserCheck,
  Edit3,
  Calendar,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  ArrowUpDown,
  FileSpreadsheet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminBulkActionParticipantsApi,
  adminChangePasswordApi,
  adminCreateAnnouncementApi,
  adminCreateEventApi,
  adminDeleteAnnouncementApi,
  adminDownloadBlob,
  adminGetDashboard,
  adminGetParticipant,
  adminGetParticipantByUniqueId,
  adminListAnnouncementsApi,
  adminListAttendanceApi,
  adminListEventsApi,
  adminListParticipants,
  adminListQueriesApi,
  adminLogoutApi,
  adminMarkAttendanceApi,
  adminParticipantPhotoUrl,
  adminReplyQueryApi,
  adminUpdateAnnouncementApi,
  adminUpdateAttendanceApi,
  adminUpdateEventApi,
  adminUpdateParticipant,
  adminUpdateQueryStatusApi,
  clearAdminSession,
  getAdminToken,
  getStoredAdmin,
  SERVER_ORIGIN,
} from '../services/api';
import StaffManagementPanel from '../components/admin/StaffManagementPanel';
import CertificatesPanel from '../components/admin/CertificatesPanel';
import GalleryManagerPanel from '../components/admin/GalleryManagerPanel';
import OverviewAnalyticsPanel from '../components/admin/OverviewAnalyticsPanel';
import ParticipantProfileModal from '../components/admin/ParticipantProfileModal';
import RegistrationManagementPanel from '../components/admin/RegistrationManagementPanel';
import AttendanceManagementPanel from '../components/admin/AttendanceManagementPanel';
import XlExportPanel from '../components/admin/XlExportPanel';
import festivalLogo from '../assets/shankha-naadam-logo.jpg';
import '../styles/adminDashboard.css';

const TABS = [
  {
    id: 'overview',
    label: 'Overview & Reports',
    icon: BarChart3,
    roles: ['Super Admin', 'Registration Admin', 'Attendance Coordinator', 'Gallery Manager'],
  },
  {
    id: 'participants',
    label: 'Participants',
    icon: Users,
    roles: ['Super Admin', 'Registration Admin', 'Attendance Coordinator'],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    icon: CalendarCheck,
    roles: ['Super Admin', 'Registration Admin', 'Attendance Coordinator'],
  },
  {
    id: 'certificates',
    label: 'Certificates',
    icon: Award,
    roles: ['Super Admin', 'Registration Admin', 'Attendance Coordinator'],
  },
  {
    id: 'registrations',
    label: 'Registration & Exports',
    icon: Settings2,
    roles: ['Super Admin', 'Registration Admin'],
  },
  {
    id: 'xlExport',
    label: 'XL EXPORT',
    icon: FileSpreadsheet,
    roles: ['Super Admin', 'Registration Admin', 'Attendance Coordinator'],
  },
  {
    id: 'queries',
    label: 'Queries',
    icon: MessageSquare,
    roles: ['Super Admin', 'Registration Admin', 'Attendance Coordinator'],
  },
  {
    id: 'gallery',
    label: 'Gallery',
    icon: Images,
    roles: ['Super Admin', 'Gallery Manager'],
  },
  {
    id: 'operations',
    label: 'Announcements & Events',
    icon: Megaphone,
    roles: ['Super Admin', 'Registration Admin', 'Gallery Manager'],
  },
  {
    id: 'staff',
    label: 'Staff & Roles',
    icon: Shield,
    roles: ['Super Admin'],
  },
];

const INITIAL_FILTERS = {
  search: '',
  participantId: '',
  gender: '',
  exactAge: '',
  minAge: '',
  maxAge: '',
  state: '',
  district: '',
  sortBy: 'registrationDate',
  sortOrder: 'desc',
  page: 1,
  limit: 15,
};

const ALL_TABLE_COLUMNS = [
  { key: 'participantId', label: 'Registration ID' },
  { key: 'fullName', label: 'Full Name' },
  { key: 'mobileNumber', label: 'Mobile' },
  { key: 'email', label: 'Email' },
  { key: 'state', label: 'State' },
  { key: 'district', label: 'District' },
  { key: 'registrationDate', label: 'Reg. Date' },
  { key: 'registrationStatus', label: 'Status' },
  { key: 'experienceLevel', label: 'Category' },
  { key: 'attendanceStatus', label: 'Attendance' },
  { key: 'certificateStatus', label: 'Certificate' },
];

function createEmptyAnnForm() {
  return {
    title: '',
    message: '',
    category: 'General',
    priority: 'normal',
    isPublished: true,
    translations: {
      te: { title: '', message: '' },
      hi: { title: '', message: '' },
      kn: { title: '', message: '' },
      ta: { title: '', message: '' },
      mr: { title: '', message: '' },
    },
  };
}

function notifyBannerChanged() {
  window.dispatchEvent(new Event('sn27:announcements-changed'));
}

export default function AdminDashboardPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [admin] = useState(() => getStoredAdmin());
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setMobileMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [mobileMenuOpen]);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });

  // Overview
  const [dashboard, setDashboard] = useState(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [overviewFilters, setOverviewFilters] = useState({
    eventId: '',
    state: '',
    registrationStatus: '',
    dateFrom: '',
    dateTo: '',
  });

  // Participants (8+ filters, sorting, column visibility, bulk selection)
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [participantsData, setParticipantsData] = useState({
    items: [],
    pagination: { page: 1, total: 0, totalPages: 1 },
    filterOptions: { states: [], districts: [], categories: [] },
  });
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [visibleColumns, setVisibleColumns] = useState(() =>
    ALL_TABLE_COLUMNS.map((c) => c.key)
  );
  const [showColMenu, setShowColMenu] = useState(false);
  const colMenuRef = useRef(null);

  useEffect(() => {
    if (!showColMenu) return undefined;
    const handleOutside = (e) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target)) {
        setShowColMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setShowColMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showColMenu]);

  // Attendance
  const [attLookupId, setAttLookupId] = useState('');
  const [attFoundParticipant, setAttFoundParticipant] = useState(null);
  const [attDate, setAttDate] = useState('2027-01-05');
  const [attNotes, setAttNotes] = useState('');
  const [attRecords, setAttRecords] = useState([]);
  const [attFilterDate, setAttFilterDate] = useState('');

  // Queries
  const [queries, setQueries] = useState([]);
  const [queryStatusFilter, setQueryStatusFilter] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});

  // Announcements & Events
  const [announcements, setAnnouncements] = useState([]);
  const [editingAnnId, setEditingAnnId] = useState('');
  const [showAnnTranslations, setShowAnnTranslations] = useState(false);
  const annTitleInputRef = useRef(null);
  const [annForm, setAnnForm] = useState(createEmptyAnnForm);
  const [events, setEvents] = useState([]);
  const [eventForm, setEventForm] = useState({
    eventName: '',
    eventCode: '',
    year: 2028,
    startDate: '2028-01-05',
    endDate: '2028-01-06',
    venue: 'Srisailam, Andhra Pradesh, India',
    status: 'upcoming',
    isCurrent: false,
  });

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const handleAuthError = useCallback(
    (err) => {
      if (err?.status === 401) {
        clearAdminSession();
        const reasonQuery = err?.code === 'SESSION_TIMEOUT' ? '?reason=timeout' : '';
        navigate(`/admin/login${reasonQuery}`, { replace: true });
      } else {
        showToast('error', err?.message || 'Operation failed.');
      }
    },
    [navigate, showToast]
  );

  useEffect(() => {
    if (!getAdminToken()) {
      navigate('/admin/login', { replace: true });
    }
  }, [navigate]);

  const loadDashboard = useCallback(
    async (override = null) => {
      setLoadingDash(true);
      try {
        const res = await adminGetDashboard(override || overviewFilters);
        setDashboard(res.data);
      } catch (err) {
        handleAuthError(err);
      } finally {
        setLoadingDash(false);
      }
    },
    [overviewFilters, handleAuthError]
  );

  const loadParticipants = useCallback(
    async (overrideFilters = null) => {
      setLoadingParticipants(true);
      try {
        const res = await adminListParticipants(overrideFilters || filters);
        setParticipantsData(res.data);
        setSelectedIds([]);
      } catch (err) {
        handleAuthError(err);
      } finally {
        setLoadingParticipants(false);
      }
    },
    [filters, handleAuthError]
  );

  const loadAttendance = useCallback(async () => {
    try {
      const res = await adminListAttendanceApi({ date: attFilterDate });
      setAttRecords(res.data || []);
    } catch (err) {
      handleAuthError(err);
    }
  }, [attFilterDate, handleAuthError]);

  const loadQueries = useCallback(async () => {
    try {
      const res = await adminListQueriesApi({ status: queryStatusFilter });
      setQueries(res.data || []);
    } catch (err) {
      handleAuthError(err);
    }
  }, [queryStatusFilter, handleAuthError]);

  const loadOperations = useCallback(async () => {
    try {
      const [annRes, evRes] = await Promise.all([
        adminListAnnouncementsApi(),
        adminListEventsApi(),
      ]);
      setAnnouncements(annRes.data || []);
      setEvents(evRes.data || []);
    } catch (err) {
      handleAuthError(err);
    }
  }, [handleAuthError]);

  useEffect(() => {
    if (!getAdminToken()) return;
    if (activeTab === 'overview') loadDashboard();
    if (activeTab === 'participants') loadParticipants();
    if (activeTab === 'attendance') loadAttendance();
    if (activeTab === 'queries') loadQueries();
    if (activeTab === 'operations' || activeTab === 'registrations') loadOperations();
  }, [
    activeTab,
    loadDashboard,
    loadParticipants,
    loadAttendance,
    loadQueries,
    loadOperations,
  ]);

  const handleExportReport = async (
    reportType = 'participants',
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
      if (activeTab === 'participants') {
        Object.entries(filters).forEach(([k, v]) => {
          if (v !== '' && v !== undefined && !['page', 'limit', 'sortBy', 'sortOrder'].includes(k)) {
            params.set(k, String(v));
          }
        });
      }
      await adminDownloadBlob(
        `/admin/reports/export-workbook?${params.toString()}`,
        `ShankhaNaadam-${reportType}.${format}`
      );
      showToast('success', `Exported ${reportType} (${format.toUpperCase()}) successfully.`);
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    try {
      const res = await adminBulkActionParticipantsApi({ ids: selectedIds, action });
      showToast(
        'success',
        `Bulk action "${action}" completed (${res.data.affected} updated).`
      );
      await loadParticipants();
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleSort = (columnKey) => {
    const nextOrder =
      filters.sortBy === columnKey && filters.sortOrder === 'asc' ? 'desc' : 'asc';
    const next = { ...filters, sortBy: columnKey, sortOrder: nextOrder, page: 1 };
    setFilters(next);
    loadParticipants(next);
  };

  const refreshProfileModal = async (participantId) => {
    try {
      const res = await adminGetParticipant(participantId);
      setSelectedParticipant(res.data);
      loadParticipants();
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleLogout = async () => {
    try {
      await adminLogoutApi();
    } catch {
      // ignore
    }
    clearAdminSession();
    navigate('/admin/login', { replace: true });
  };

  const handleFilterChange = (name, value) => {
    setFilters((prev) => {
      const updated = { ...prev, [name]: value, page: 1 };
      if (name === 'state') updated.district = '';
      return updated;
    });
  };

  const handleExportParticipants = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    try {
      const qs = new URLSearchParams(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined)
      ).toString();
      await adminDownloadBlob(
        `/admin/participants/export${qs ? `?${qs}` : ''}`,
        `ShankhaNaadam-Participants.xlsx`
      );
      showToast('success', t('admin.toasts.excelSuccess'));
    } catch (err) {
      handleAuthError(err);
    } finally {
      setExportingExcel(false);
    }
  };

  const handleLookupForAttendance = async (e) => {
    e.preventDefault();
    if (!attLookupId.trim()) return;
    try {
      const res = await adminGetParticipantByUniqueId(attLookupId.trim());
      setAttFoundParticipant(res.data);
    } catch (err) {
      setAttFoundParticipant(null);
      handleAuthError(err);
    }
  };

  const handleMarkAttendance = async () => {
    if (!attFoundParticipant) return;
    try {
      await adminMarkAttendanceApi({
        participantId: attFoundParticipant.participantId,
        attendanceDate: attDate,
        status: 'Present',
        notes: attNotes,
      });
      showToast(
        'success',
        t('admin.attendance.markedToast', {
          id: attFoundParticipant.participantId,
          date: attDate,
        })
      );
      setAttNotes('');
      loadAttendance();
    } catch (err) {
      handleAuthError(err);
    }
  };

  return (
    <div className="min-h-[80vh] bg-gradient-to-b from-[#F7F1E5] via-[#FBF6ED] to-[#F2E5CF]/45 py-6 sm:py-8">
      <div className="section-container">
        {/* Admin Top Command Header */}
        <div className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-gradient-to-r from-[#3B1A15] via-[#5A2821] to-[#71352D] p-4 text-[#F7F1E5] shadow-[0_18px_42px_-12px_rgba(59,26,21,0.55)] sm:flex-row sm:items-center sm:p-6">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute inset-0 bg-temple-lattice bg-lattice opacity-20" />
            <svg
              viewBox="0 0 240 240"
              fill="none"
              className="animate-mandala-slow absolute -right-12 top-1/2 h-56 w-56 text-[#E8D5B5]/[0.09]"
            >
              <circle cx="120" cy="120" r="108" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
              <circle cx="120" cy="120" r="76" stroke="currentColor" strokeWidth="0.9" />
              {[0, 45, 90, 135].map((deg) => (
                <ellipse
                  key={deg}
                  cx="120"
                  cy="120"
                  rx="100"
                  ry="24"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  transform={`rotate(${deg} 120 120)`}
                />
              ))}
            </svg>
          </div>

          <div className="relative z-10 flex min-w-0 items-center gap-3.5">
            <div className="hidden h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#C49B43] bg-[#461E19] shadow-sm sm:flex">
              <img
                src={festivalLogo}
                alt={t('common.eventTitle')}
                className="h-full w-full scale-[1.04] rounded-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[10px] font-bold uppercase tracking-[0.2em] text-[#E0BE71] sm:text-[11px]">
                {t('admin.header.eyebrow')}
              </p>
              <h1 className="mt-1 font-display text-lg font-bold leading-snug text-white sm:text-2xl">
                {t('admin.header.welcome', { name: admin?.name || 'Administrator' })}
              </h1>
              <p className="mt-0.5 truncate text-[11px] text-[#E8D5B5]/85 sm:text-xs">
                {t('admin.header.roleLabel')}{' '}
                <span className="font-semibold text-[#F2DFB0]">{admin?.role}</span> &bull;{' '}
                {admin?.email}
              </p>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPwForm({ currentPassword: '', newPassword: '' });
                setPwModalOpen(true);
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#C49B43]/45 bg-[#361E13]/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#F7F1E5] backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E8D5B5] hover:bg-[#4D2B1B] sm:px-4 sm:py-2 sm:text-[11px]"
            >
              <KeyRound className="h-3 w-3 shrink-0 text-[#E0BE71] sm:h-3.5 sm:w-3.5" />
              <span>{t('admin.header.changePassword')}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#C49B43]/60 bg-gradient-to-r from-[#C49B43] to-[#D7AE5A] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#361E13] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:px-4 sm:py-2 sm:text-[11px]"
            >
              <LogOut className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span>{t('admin.header.signOut')}</span>
            </button>
          </div>
        </div>

        {/* Toast Alert */}
        {toast && (
          <div
            className={`mt-4 rounded-xl border px-4 py-3 text-xs font-semibold sm:text-sm ${toast.type === 'error'
              ? 'border-[#71352D]/40 bg-[#71352D]/10 text-[#71352D]'
              : 'border-[#C49B43]/60 bg-[#F7F1E5] text-[#361E13]'
              }`}
            role="status"
          >
            {toast.text}
          </div>
        )}

        {/* Navigation Tabs (Role-Filtered): Pretty Dropdown on Mobile, Pill Bar on Tablet/Desktop */}
        {(() => {
          const visibleTabs = TABS.filter(
            (tab) => !admin?.role || tab.roles.includes(admin.role)
          );
          const currentTabObj = visibleTabs.find((t) => t.id === activeTab) || visibleTabs[0];
          const CurrentTabIcon = currentTabObj?.icon || BarChart3;

          return (
            <>
              {/* Mobile Custom Dropdown (< md) */}
              <div ref={mobileMenuRef} className="relative z-30 mt-5 md:hidden">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={mobileMenuOpen}
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#C49B43]/55 bg-gradient-to-r from-[#461E19] via-[#5A2821] to-[#71352D] px-4 py-3 text-left text-[#F7F1E5] shadow-card transition active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-[#C49B43]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C49B43]/45 bg-[#361E13]/65 text-[#E0BE71]">
                      <CurrentTabIcon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E8D5B5]/85">
                        {t('admin.header.sectionLabel')}
                      </span>
                      <span className="block truncate font-display text-sm font-bold tracking-wide text-white">
                        {t(`admin.tabs.${currentTabObj?.id}`, {
                          defaultValue: currentTabObj?.label,
                        })}
                      </span>
                    </div>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#C49B43]/35 bg-white/10 text-[#F2DFB0]">
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${mobileMenuOpen ? 'rotate-180' : ''
                        }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {mobileMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Admin dashboard sections"
                    className="animate-fade-up absolute left-0 right-0 mt-2 overflow-hidden rounded-2xl border border-[#C49B43]/60 bg-[#FBF6ED]/98 p-1.5 shadow-elevated backdrop-blur-xl"
                  >
                    <div className="max-h-[60vh] space-y-1 overflow-y-auto">
                      {visibleTabs.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setActiveTab(tab.id);
                              setMobileMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold tracking-wide transition-all duration-200 ${active
                              ? 'bg-gradient-to-r from-[#71352D] via-[#5A2821] to-[#8A5A2A] text-[#F2DFB0] shadow-sm'
                              : 'text-[#4D2B1B] hover:bg-[#E8D5B5]/45'
                              }`}
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${active
                                  ? 'bg-[#C49B43]/25 text-[#F2DFB0]'
                                  : 'bg-[#E8D5B5]/65 text-[#71352D]'
                                  }`}
                              >
                                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                              <span className="truncate">
                                {t(`admin.tabs.${tab.id}`, { defaultValue: tab.label })}
                              </span>
                            </span>
                            {active && (
                              <Check className="h-4 w-4 shrink-0 text-[#E0BE71]" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Desktop / Tablet Segmented Glass Pill Dock (>= md) */}
              <div className="mt-6 hidden rounded-2xl border border-[#C49B43]/40 bg-gradient-to-r from-[#FBF6ED] via-[#F2E5CF]/70 to-[#FBF6ED] p-2 shadow-[0_10px_28px_-12px_rgba(113,53,45,0.2)] backdrop-blur-md md:flex md:flex-wrap md:gap-2">
                {visibleTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`group relative inline-flex items-center gap-2 overflow-hidden rounded-xl border px-3.5 py-2 text-xs font-bold tracking-wide transition-all duration-300 ${active
                        ? 'scale-[1.01] border-[#C49B43]/65 bg-gradient-to-r from-[#71352D] via-[#5A2821] to-[#8A5A2A] text-[#F7F1E5] shadow-[0_8px_18px_-6px_rgba(113,53,45,0.5)]'
                        : 'border-[#E8D5B5] bg-white/85 text-[#4D2B1B] hover:-translate-y-0.5 hover:border-[#C49B43]/75 hover:bg-white hover:text-[#71352D] hover:shadow-sm'
                        }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-all duration-300 ${active
                          ? 'bg-[#C49B43]/25 text-[#F2DFB0] ring-1 ring-[#C49B43]/45'
                          : 'bg-[#E8D5B5]/60 text-[#71352D] group-hover:scale-105 group-hover:bg-[#C49B43]/20'
                          }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span>{t(`admin.tabs.${tab.id}`, { defaultValue: tab.label })}</span>
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#F2DFB0] to-transparent"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          );
        })()}

        {/* TAB 1: OVERVIEW & ANALYTICS REPORTS */}
        {activeTab === 'overview' && (
          <OverviewAnalyticsPanel
            dashboard={dashboard}
            loading={loadingDash}
            overviewFilters={overviewFilters}
            onChangeFilter={(k, v) => setOverviewFilters((prev) => ({ ...prev, [k]: v }))}
            onApplyFilters={() => loadDashboard(overviewFilters)}
            onResetFilters={() => {
              const reset = {
                eventId: '',
                state: '',
                registrationStatus: '',
                dateFrom: '',
                dateTo: '',
              };
              setOverviewFilters(reset);
              loadDashboard(reset);
            }}
          />
        )}

        {/* TAB 2: PARTICIPANT MANAGEMENT */}
        {activeTab === 'participants' && (
          <div key="participants" className="admin-tab-panel mt-6 space-y-5">
            <div className="relative z-20 overflow-visible rounded-2xl border border-[#C49B43]/45 bg-white/95 p-5 shadow-card">
              <span
                className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]"
                aria-hidden="true"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8D5B5]/70 pb-3">
                <h2 className="font-display text-base font-bold text-[#361E13]">
                  {t('admin.participants.title')}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div ref={colMenuRef} className="relative">
                    <button
                      type="button"
                      aria-expanded={showColMenu}
                      onClick={() => setShowColMenu((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/60 bg-[#F7F1E5] px-3 py-1.5 text-xs font-semibold text-[#361E13] hover:bg-[#E8D5B5]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#8A5A2A]" />
                      <span>{t('admin.participants.columnsBtn', { count: visibleColumns.length })}</span>
                    </button>
                    {showColMenu && (
                      <div className="absolute left-0 z-50 mt-2 max-h-80 w-56 overflow-y-auto rounded-2xl border border-[#C49B43] bg-white p-3.5 shadow-2xl sm:left-auto sm:right-0">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#8A5A2A]">
                          {t('admin.participants.toggleColumns')}
                        </p>
                        <div className="space-y-1.5 text-xs">
                          {ALL_TABLE_COLUMNS.map((col) => (
                            <label key={col.key} className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-[#361E13] hover:bg-[#F7F1E5]">
                              <input
                                type="checkbox"
                                checked={visibleColumns.includes(col.key)}
                                onChange={() =>
                                  setVisibleColumns((prev) =>
                                    prev.includes(col.key)
                                      ? prev.filter((k) => k !== col.key)
                                      : [...prev, col.key]
                                  )
                                }
                                className="accent-[#71352D]"
                              />
                              <span>
                                {t(`admin.participants.tableColumns.${col.key}`, {
                                  defaultValue: col.label,
                                })}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFilters(INITIAL_FILTERS);
                      loadParticipants(INITIAL_FILTERS);
                    }}
                    className="rounded-full border border-[#E8D5B5] bg-[#F7F1E5] px-3.5 py-1.5 text-xs font-semibold text-[#4D2B1B] transition-colors hover:border-[#C49B43] hover:bg-[#E8D5B5]/45"
                  >
                    {t('admin.participants.resetFilters')}
                  </button>
                  <button
                    type="button"
                    disabled={exportingExcel}
                    onClick={handleExportParticipants}
                    className="admin-action-shimmer inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#71352D] to-[#5A2821] px-4 py-1.5 text-xs font-bold text-[#F7F1E5] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-60"
                  >
                    {exportingExcel ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-3.5 w-3.5 text-[#C49B43]" />
                    )}
                    <span>
                      {exportingExcel
                        ? t('admin.participants.exportingExcel')
                        : t('admin.participants.exportXlsx')}
                    </span>
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  placeholder={t('admin.participants.filters.id')}
                  value={filters.participantId}
                  onChange={(e) => handleFilterChange('participantId', e.target.value)}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs uppercase placeholder:normal-case text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  placeholder={t('admin.participants.filters.keyword')}
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none"
                />
                <select
                  value={filters.gender}
                  onChange={(e) => handleFilterChange('gender', e.target.value)}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none"
                >
                  <option value="">{t('admin.participants.filters.genderAll')}</option>
                  <option value="Male">{t('common.male')}</option>
                  <option value="Female">{t('common.female')}</option>
                  <option value="Other">{t('common.other')}</option>
                </select>
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="number"
                    placeholder={t('admin.participants.filters.exactAge')}
                    value={filters.exactAge}
                    onChange={(e) => handleFilterChange('exactAge', e.target.value)}
                    className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2 py-2 text-xs text-[#361E13]"
                  />
                  <input
                    type="number"
                    placeholder={t('admin.participants.filters.minAge')}
                    value={filters.minAge}
                    onChange={(e) => handleFilterChange('minAge', e.target.value)}
                    className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2 py-2 text-xs text-[#361E13]"
                  />
                  <input
                    type="number"
                    placeholder={t('admin.participants.filters.maxAge')}
                    value={filters.maxAge}
                    onChange={(e) => handleFilterChange('maxAge', e.target.value)}
                    className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2 py-2 text-xs text-[#361E13]"
                  />
                </div>

                <select
                  value={filters.state}
                  onChange={(e) => handleFilterChange('state', e.target.value)}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13]"
                >
                  <option value="">{t('admin.participants.filters.stateAll')}</option>
                  {(participantsData.filterOptions?.states || []).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <select
                  value={filters.district}
                  onChange={(e) => handleFilterChange('district', e.target.value)}
                  className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13]"
                >
                  <option value="">{t('admin.participants.filters.districtAll')}</option>
                  {(participantsData.filterOptions?.districts || []).map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => loadParticipants()}
                  className="admin-action-shimmer inline-flex items-center justify-center gap-2 rounded-xl border border-[#C49B43]/40 bg-gradient-to-r from-[#461E19] via-[#5A2821] to-[#71352D] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F7F1E5] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:col-span-2"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{t('admin.participants.filters.applyBtn')}</span>
                </button>
              </div>

              {/* Bulk Selection Action Bar */}
              {selectedIds.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C49B43] bg-[#F7F1E5] px-4 py-2.5 text-xs">
                  <span className="font-bold text-[#71352D]">
                    {t('admin.participants.selectedCount', { count: selectedIds.length })}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBulkAction('approve')}
                      className="rounded-full bg-[#8A5A2A] px-3 py-1 font-bold text-[#F7F1E5]"
                    >
                      {t('admin.participants.bulk.approve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkAction('reject')}
                      className="rounded-full bg-[#71352D] px-3 py-1 font-bold text-[#F7F1E5]"
                    >
                      {t('admin.participants.bulk.reject')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkAction('verify-attendance')}
                      className="rounded-full border border-[#8A5A2A] bg-white px-3 py-1 font-bold text-[#361E13]"
                    >
                      {t('admin.profileModal.verifyAttendance')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkAction('mark-certificate-eligible')}
                      className="rounded-full border border-[#C49B43] bg-white px-3 py-1 font-bold text-[#8A5A2A]"
                    >
                      {t('admin.participants.bulk.markCertEligible')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportReport('participants', 'xlsx', false, selectedIds)}
                      className="rounded-full bg-[#361E13] px-3 py-1 font-bold text-[#E8D5B5]"
                    >
                      {t('admin.participants.bulk.exportSelected')}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Table */}
            <div className="overflow-hidden rounded-2xl border border-[#C49B43]/40 bg-white shadow-card">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#C49B43]/30 bg-gradient-to-r from-[#3B1A15] via-[#5A2821] to-[#71352D] text-[10.5px] uppercase tracking-wider text-[#F7F1E5]">
                    <tr>
                      <th className="px-3 py-3">
                        <input
                          type="checkbox"
                          aria-label="Select all visible participants"
                          checked={
                            participantsData.items.length > 0 &&
                            selectedIds.length === participantsData.items.length
                          }
                          onChange={(e) =>
                            setSelectedIds(
                              e.target.checked ? participantsData.items.map((p) => p._id) : []
                            )
                          }
                          className="accent-[#C49B43]"
                        />
                      </th>
                      {ALL_TABLE_COLUMNS.filter((c) => visibleColumns.includes(c.key)).map((col) => {
                        const sortable = [
                          'participantId',
                          'fullName',
                          'state',
                          'district',
                          'registrationDate',
                          'registrationStatus',
                          'experienceLevel',
                        ].includes(col.key);
                        return (
                          <th key={col.key} className="whitespace-nowrap px-3 py-3">
                            {sortable ? (
                              <button
                                type="button"
                                onClick={() => handleSort(col.key)}
                                className="inline-flex items-center gap-1 hover:text-[#E8D5B5]"
                              >
                                <span>
                                  {t(`admin.participants.tableColumns.${col.key}`, {
                                    defaultValue: col.label,
                                  })}
                                </span>
                                <ArrowUpDown className="h-3 w-3 opacity-75" />
                              </button>
                            ) : (
                              t(`admin.participants.tableColumns.${col.key}`, {
                                defaultValue: col.label,
                              })
                            )}
                          </th>
                        );
                      })}
                      <th className="whitespace-nowrap px-3 py-3 text-right">
                        {t('admin.participants.actionsHeader')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8D5B5]/55">
                    {loadingParticipants ? (
                      <tr>
                        <td colSpan={visibleColumns.length + 2} className="py-10 text-center">
                          <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#71352D]" />
                        </td>
                      </tr>
                    ) : participantsData.items.length === 0 ? (
                      <tr>
                        <td colSpan={visibleColumns.length + 2} className="py-10 text-center text-[#8A5A2A]">
                          {t('admin.participants.empty')}
                        </td>
                      </tr>
                    ) : (
                      participantsData.items.map((p) => (
                        <tr key={p._id} className="hover:bg-[#F7F1E5]/70">
                          <td className="px-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(p._id)}
                              onChange={(e) =>
                                setSelectedIds((prev) =>
                                  e.target.checked
                                    ? [...prev, p._id]
                                    : prev.filter((id) => id !== p._id)
                                )
                              }
                              className="accent-[#71352D]"
                            />
                          </td>
                          {visibleColumns.includes('participantId') && (
                            <td className="whitespace-nowrap px-3 py-2.5 font-display font-bold text-[#71352D]">
                              {p.participantId}
                            </td>
                          )}
                          {visibleColumns.includes('fullName') && (
                            <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-[#361E13]">
                              {p.surname} {p.fullName}
                            </td>
                          )}
                          {visibleColumns.includes('mobileNumber') && (
                            <td className="whitespace-nowrap px-3 py-2.5">{p.mobileNumber}</td>
                          )}
                          {visibleColumns.includes('email') && (
                            <td className="px-3 py-2.5 text-[11px] text-[#8A5A2A]">{p.email}</td>
                          )}
                          {visibleColumns.includes('state') && (
                            <td className="whitespace-nowrap px-3 py-2.5">{p.state}</td>
                          )}
                          {visibleColumns.includes('district') && (
                            <td className="whitespace-nowrap px-3 py-2.5">{p.district}</td>
                          )}
                          {visibleColumns.includes('registrationDate') && (
                            <td className="whitespace-nowrap px-3 py-2.5">
                              {new Date(p.registrationDate).toLocaleDateString('en-IN')}
                            </td>
                          )}
                          {visibleColumns.includes('registrationStatus') && (
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  p.registrationStatus === 'Confirmed'
                                    ? 'bg-[#C49B43]/25 text-[#361E13]'
                                    : p.registrationStatus === 'Pending Review'
                                      ? 'bg-[#E8D5B5] text-[#8A5A2A]'
                                      : 'bg-[#71352D]/15 text-[#71352D]'
                                }`}
                              >
                                {p.registrationStatus}
                              </span>
                            </td>
                          )}
                          {visibleColumns.includes('experienceLevel') && (
                            <td className="px-3 py-2.5 text-[11px]">{p.experienceLevel}</td>
                          )}
                          {visibleColumns.includes('attendanceStatus') && (
                            <td className="whitespace-nowrap px-3 py-2.5 text-[11px] font-medium text-[#8A5A2A]">
                              {p.attendanceStatus || t('admin.participants.notCheckedIn')}
                            </td>
                          )}
                          {visibleColumns.includes('certificateStatus') && (
                            <td className="whitespace-nowrap px-3 py-2.5">
                              <span className="rounded-full bg-[#F7F1E5] px-2 py-0.5 text-[10px] font-bold text-[#71352D]">
                                {p.certificateStatus || t('admin.participants.pendingCert')}
                              </span>
                            </td>
                          )}
                          <td className="whitespace-nowrap px-3 py-2.5 text-right space-x-1">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const res = await adminGetParticipant(p._id);
                                  setSelectedParticipant(res.data);
                                } catch (err) {
                                  handleAuthError(err);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#C49B43] bg-[#F7F1E5] px-2.5 py-1 text-[11px] font-semibold text-[#361E13] hover:bg-[#E8D5B5]"
                            >
                              <Eye className="h-3 w-3" />
                              <span>{t('admin.participants.profileBtn')}</span>
                            </button>
                            <button
                              type="button"
                              title={t('admin.participants.downloadPdfTitle')}
                              onClick={async () => {
                                try {
                                  await adminDownloadBlob(
                                    `/participants/${p._id}/registration-pdf?token=${encodeURIComponent(
                                      p.pdfDownloadToken || ''
                                    )}`,
                                    `ShankhaNaadam-${p.participantId}.pdf`
                                  );
                                } catch (err) {
                                  handleAuthError(err);
                                }
                              }}
                              className="inline-flex items-center rounded-lg border border-[#8A5A2A]/40 bg-white p-1 text-[#71352D] hover:bg-[#F7F1E5]"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-[#E8D5B5] px-4 py-3 text-xs">
                <span>
                  {t('admin.participants.totalShowing', {
                    total: participantsData.pagination.total,
                    page: participantsData.pagination.page,
                    totalPages: participantsData.pagination.totalPages,
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={filters.page <= 1}
                    onClick={() => {
                      const next = { ...filters, page: filters.page - 1 };
                      setFilters(next);
                      loadParticipants(next);
                    }}
                    className="rounded border border-[#C49B43] px-3 py-1 disabled:opacity-40"
                  >
                    {t('common.prev')}
                  </button>
                  <span>
                    {participantsData.pagination.page} / {participantsData.pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={filters.page >= participantsData.pagination.totalPages}
                    onClick={() => {
                      const next = { ...filters, page: filters.page + 1 };
                      setFilters(next);
                      loadParticipants(next);
                    }}
                    className="rounded border border-[#C49B43] px-3 py-1 disabled:opacity-40"
                  >
                    {t('common.next')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ATTENDANCE MANAGEMENT */}
        {activeTab === 'attendance' && (
          <AttendanceManagementPanel
            events={dashboard?.filterOptions?.events || []}
            attRecords={attRecords}
            attFilterDate={attFilterDate}
            onChangeAttFilterDate={(val) => setAttFilterDate(val)}
            onReloadAttendance={loadAttendance}
            onExportReport={handleExportReport}
            onToast={showToast}
            onAuthError={handleAuthError}
          />
        )}

        {/* TAB 4: QUERIES */}
        {activeTab === 'queries' && (
          <div key="queries" className="admin-tab-panel mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#361E13]">
                {t('admin.queries.title')}
              </h2>
              <select
                value={queryStatusFilter}
                onChange={(e) => setQueryStatusFilter(e.target.value)}
                className="rounded-xl border border-[#C49B43]/45 bg-white px-3 py-2 text-xs font-semibold text-[#361E13] focus:border-[#C49B43] focus:outline-none"
              >
                <option value="">{t('admin.queries.allStatuses')}</option>
                {['Open', 'In Progress', 'Answered', 'Closed'].map((s) => (
                  <option key={s} value={s}>
                    {t(`admin.queries.statuses.${s}`, { defaultValue: s })}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              {queries.map((q) => (
                <div
                  key={q._id}
                  className="relative overflow-hidden rounded-2xl border border-[#C49B43]/40 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card"
                >
                  <span className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#71352D] via-[#C49B43] to-[#8A5A2A]" aria-hidden="true" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-display text-xs font-bold text-maroon-800">
                        {q.referenceNumber}
                      </span>{' '}
                      {q.participantId && (
                        <span className="ml-2 rounded bg-navy-950 px-2 py-0.5 text-[10px] text-gold-200">
                          {q.participantId}
                        </span>
                      )}
                      <h3 className="mt-1 font-display text-base font-bold text-navy-950">
                        {q.subject}
                      </h3>
                      <p className="text-xs text-navy-700/70">
                        {t('admin.queries.from')} {q.name} ({q.email})
                      </p>
                    </div>

                    <select
                      value={q.status}
                      onChange={async (e) => {
                        try {
                          await adminUpdateQueryStatusApi(q._id, e.target.value);
                          loadQueries();
                        } catch (err) {
                          handleAuthError(err);
                        }
                      }}
                      className="rounded-xl border border-gold-300 bg-ivory-50 px-3 py-1.5 text-xs font-semibold"
                    >
                      {['Open', 'In Progress', 'Answered', 'Closed'].map((s) => (
                        <option key={s} value={s}>
                          {t(`admin.queries.statuses.${s}`, { defaultValue: s })}
                        </option>
                      ))}
                    </select>
                  </div>

                  <p className="mt-3 text-sm text-navy-900/85">{q.description}</p>

                  {q.replies?.length > 0 && (
                    <div className="mt-3 space-y-1.5 rounded-xl bg-ivory-50 p-3 text-xs">
                      {q.replies.map((r, i) => (
                        <p key={i}>
                          <strong>{r.repliedByName}:</strong> {r.message}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={replyDrafts[q._id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [q._id]: e.target.value }))
                      }
                      placeholder={t('admin.queries.replyPlaceholder')}
                      className="flex-1 rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const msg = replyDrafts[q._id];
                        if (!msg) return;
                        try {
                          await adminReplyQueryApi(q._id, msg);
                          setReplyDrafts((prev) => ({ ...prev, [q._id]: '' }));
                          loadQueries();
                          showToast('success', t('admin.queries.replyToast'));
                        } catch (err) {
                          handleAuthError(err);
                        }
                      }}
                      className="rounded-xl bg-maroon-900 px-4 py-2 text-xs font-bold text-gold-200"
                    >
                      {t('admin.queries.sendReply')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: GALLERY MANAGER (Photos & YouTube Videos) */}
        {activeTab === 'gallery' && (
          <div key="gallery" className="admin-tab-panel">
            <GalleryManagerPanel onToast={showToast} onAuthError={handleAuthError} />
          </div>
        )}

        {/* TAB 6: ANNOUNCEMENTS & EVENTS */}
        {activeTab === 'operations' && (
          <div key="operations" className="admin-tab-panel mt-6 grid gap-6 lg:grid-cols-2">
            {/* Announcements & Scroll Banner Manager */}
            <div className="relative min-w-0 space-y-4 overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-card sm:p-5">
              <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" aria-hidden="true" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-navy-950">
                  {t('admin.operations.announcementsTitle')}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {!announcements.some((a) => a.category === 'Venue') && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await adminCreateAnnouncementApi({
                            title: 'EVENT DATES & VENUE',
                            message: '05–06 January 2027 • Srisailam, Andhra Pradesh, India',
                            category: 'Venue',
                            priority: 'important',
                            isPublished: true,
                            translations: {
                              en: {
                                title: 'EVENT DATES & VENUE',
                                message: '05–06 January 2027 • Srisailam, Andhra Pradesh, India',
                              },
                              te: {
                                title: 'ఉత్సవ తేదీలు & వేదిక',
                                message: '05–06 జనవరి 2027 • శ్రీశైలం, ఆంధ్రప్రదేశ్, భారతదేశం',
                              },
                              hi: {
                                title: 'महोत्सव तिथियाँ एवं स्थान',
                                message: '05–06 जनवरी 2027 • श्रीशैलम, आंध्र प्रदेश, भारत',
                              },
                              kn: {
                                title: 'ಉತ್ಸವ ದಿನಾಂಕಗಳು ಮತ್ತು ಸ್ಥಳ',
                                message: '05–06 ಜನವರಿ 2027 • ಶ್ರೀಶೈಲಂ, ಆಂಧ್ರಪ್ರದೇಶ, ಭಾರತ',
                              },
                              ta: {
                                title: 'நிகழ்வு தேதிகள் & இடம்',
                                message: '05–06 ஜனவரி 2027 • ஸ்ரீசைலம், ஆந்திரப் பிரதேசம், இந்தியா',
                              },
                              mr: {
                                title: 'महोत्सव तारखा व स्थळ',
                                message: '05–06 जानेवारी 2027 • श्रीशैलम, आंध्र प्रदेश, भारत',
                              },
                            },
                          });
                          showToast('success', t('admin.operations.createdToast'));
                          await loadOperations();
                          notifyBannerChanged();
                        } catch (err) {
                          handleAuthError(err);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-gold-400/70 bg-ivory-50 px-3 py-1 text-[11px] font-semibold text-navy-900 hover:bg-gold-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t('admin.operations.restoreDefaultBannerBtn')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAnnId('');
                      setShowAnnTranslations(false);
                      setAnnForm(createEmptyAnnForm());
                      annTitleInputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-navy-950 px-3 py-1 text-[11px] font-bold text-gold-200 hover:bg-navy-900"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{t('admin.operations.addToBannerBtn')}</span>
                  </button>
                  {editingAnnId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAnnId('');
                        setShowAnnTranslations(false);
                        setAnnForm(createEmptyAnnForm());
                      }}
                      className="text-xs font-semibold text-maroon-800 hover:underline"
                    >
                      {t('admin.operations.cancelEdit')}
                    </button>
                  )}
                </div>
              </div>

              {/* Live Scroll Banner Preview */}
              <div className="overflow-hidden rounded-xl border border-[#C49B43]/60 bg-gradient-to-r from-[#F7F1E5] via-[#E8D5B5] to-[#F7F1E5] p-3 text-[#361E13] shadow-sm">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#71352D]">
                  <span>{t('admin.operations.livePreviewLabel')}</span>
                  <span className="rounded-full bg-[#71352D]/10 px-2 py-0.5 text-[#71352D]">
                    {t('admin.operations.liveCountText', {
                      count: announcements.filter((a) => a.isPublished).length,
                    })}
                  </span>
                </div>
                {announcements.some((a) => a.isPublished) ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                    {announcements
                      .filter((a) => a.isPublished)
                      .map((a) => {
                        const activeLang = (i18n.language || 'en').split('-')[0];
                        const localized = a.translations?.[activeLang];
                        return (
                          <span key={a._id} className="inline-flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#71352D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F7F1E5]">
                              {a.category === 'Venue' ? (
                                <Calendar className="h-2.5 w-2.5 shrink-0 text-[#E8D5B5]" />
                              ) : (
                                <Megaphone className="h-2.5 w-2.5 shrink-0 text-[#E8D5B5]" />
                              )}
                              <span>{localized?.title || a.title}</span>
                            </span>
                            <span className="font-semibold text-[#361E13]">
                              {localized?.message || a.message}
                            </span>
                            <span className="text-[#C49B43]">✦</span>
                          </span>
                        );
                      })}
                  </div>
                ) : (
                  <p className="text-xs text-[#8A5A2A]">
                    {t('admin.operations.emptyBannerPreview')}
                  </p>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const cleanedTranslations = {};
                    ['te', 'hi', 'kn', 'ta', 'mr'].forEach((langCode) => {
                      const entry = annForm.translations?.[langCode];
                      if (entry?.title?.trim() || entry?.message?.trim()) {
                        cleanedTranslations[langCode] = {
                          title: (entry.title || '').trim(),
                          message: (entry.message || '').trim(),
                        };
                      }
                    });
                    const payload = {
                      title: annForm.title,
                      message: annForm.message,
                      category: annForm.category,
                      priority: annForm.priority,
                      isPublished: annForm.isPublished,
                      ...(Object.keys(cleanedTranslations).length > 0
                        ? { translations: cleanedTranslations }
                        : {}),
                    };

                    if (editingAnnId) {
                      await adminUpdateAnnouncementApi(editingAnnId, payload);
                      showToast('success', t('admin.operations.updatedToast'));
                    } else {
                      await adminCreateAnnouncementApi(payload);
                      showToast('success', t('admin.operations.createdToast'));
                    }
                    setEditingAnnId('');
                    setShowAnnTranslations(false);
                    setAnnForm(createEmptyAnnForm());
                    await loadOperations();
                    notifyBannerChanged();
                  } catch (err) {
                    handleAuthError(err);
                  }
                }}
                className={`space-y-2.5 rounded-xl border p-3.5 transition-colors ${
                  editingAnnId
                    ? 'border-gold-400 bg-gold-50/35'
                    : 'border-ivory-200 bg-ivory-50/40'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.12em] text-maroon-900">
                  <span>
                    {editingAnnId
                      ? t('admin.operations.editingBannerBadge')
                      : t('admin.operations.addToBannerBtn')}
                  </span>
                </div>
                <input
                  ref={annTitleInputRef}
                  type="text"
                  required
                  minLength={3}
                  placeholder={t('admin.operations.annTitlePlaceholder')}
                  value={annForm.title}
                  onChange={(e) => setAnnForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  required
                  minLength={5}
                  placeholder={t('admin.operations.annMsgPlaceholder')}
                  value={annForm.message}
                  onChange={(e) => setAnnForm((p) => ({ ...p, message: e.target.value }))}
                  className="w-full rounded-xl border border-ivory-300 bg-white px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-navy-700">
                      {t('admin.operations.categoryLabel')}
                    </span>
                    <select
                      value={annForm.category}
                      onChange={(e) =>
                        setAnnForm((p) => ({ ...p, category: e.target.value }))
                      }
                      className="w-full rounded-xl border border-ivory-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="General">General</option>
                      <option value="Venue">Venue / Dates</option>
                      <option value="Schedule">Schedule</option>
                      <option value="Registration">Registration</option>
                      <option value="Advisory">Advisory</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-navy-700">
                      {t('admin.operations.priorityLabel')}
                    </span>
                    <select
                      value={annForm.priority}
                      onChange={(e) =>
                        setAnnForm((p) => ({ ...p, priority: e.target.value }))
                      }
                      className="w-full rounded-xl border border-ivory-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="normal">{t('admin.operations.priorityNormal')}</option>
                      <option value="important">{t('admin.operations.priorityImportant')}</option>
                    </select>
                  </label>
                </div>

                <div className="rounded-xl border border-gold-300/45 bg-white p-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowAnnTranslations((v) => !v)}
                    className="flex w-full items-center justify-between font-semibold text-maroon-900"
                  >
                    <span>{t('admin.operations.annTranslationsToggle')}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        showAnnTranslations ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <p className="mt-1 text-[10px] text-navy-700/75">
                    {t('admin.operations.annTranslationsHint')}
                  </p>
                  {showAnnTranslations && (
                    <div className="mt-2.5 space-y-2">
                      {[
                        { code: 'te', label: 'తెలుగు (Telugu)' },
                        { code: 'hi', label: 'हिन्दी (Hindi)' },
                        { code: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
                        { code: 'ta', label: 'தமிழ் (Tamil)' },
                        { code: 'mr', label: 'मराठी (Marathi)' },
                      ].map(({ code, label }) => (
                        <div key={code} className="space-y-1 rounded-lg border border-ivory-200 bg-ivory-50/70 p-2">
                          <span className="block text-[10px] font-bold text-navy-800">{label}</span>
                          <input
                            type="text"
                            placeholder={t('admin.operations.annTitlePlaceholder')}
                            value={annForm.translations?.[code]?.title || ''}
                            onChange={(e) =>
                              setAnnForm((p) => ({
                                ...p,
                                translations: {
                                  ...p.translations,
                                  [code]: {
                                    ...p.translations?.[code],
                                    title: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full rounded-lg border border-ivory-200 bg-white px-2.5 py-1 text-[11px]"
                          />
                          <input
                            type="text"
                            placeholder={t('admin.operations.annMsgPlaceholder')}
                            value={annForm.translations?.[code]?.message || ''}
                            onChange={(e) =>
                              setAnnForm((p) => ({
                                ...p,
                                translations: {
                                  ...p.translations,
                                  [code]: {
                                    ...p.translations?.[code],
                                    message: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full rounded-lg border border-ivory-200 bg-white px-2.5 py-1 text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={annForm.isPublished}
                      onChange={(e) =>
                        setAnnForm((p) => ({ ...p, isPublished: e.target.checked }))
                      }
                    />
                    <span>{t('admin.operations.publishImmediate')}</span>
                  </label>
                  <button
                    type="submit"
                    className="w-full rounded-full bg-maroon-900 px-4 py-2 text-xs font-bold text-gold-200 hover:bg-maroon-800 sm:w-auto sm:py-1.5"
                  >
                    {editingAnnId
                      ? t('admin.operations.saveNoticeBtn')
                      : t('admin.operations.createNoticeBtn')}
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {announcements.map((a) => {
                  const activeLang = (i18n.language || 'en').split('-')[0];
                  const localized = a.translations?.[activeLang];
                  const isEditingThis = editingAnnId === a._id;
                  return (
                    <div
                      key={a._id}
                      className={`rounded-xl border p-3 text-xs transition-colors ${
                        isEditingThis
                          ? 'border-gold-400 bg-gold-50/40'
                          : 'border-ivory-200 bg-ivory-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-navy-800 ring-1 ring-ivory-300">
                              {a.category === 'Venue' ? (
                                <Calendar className="h-2.5 w-2.5 text-maroon-800" />
                              ) : (
                                <Megaphone className="h-2.5 w-2.5 text-maroon-800" />
                              )}
                              {a.category || 'General'}
                            </span>
                            {a.priority === 'important' && (
                              <span className="rounded-full bg-maroon-900 px-2 py-0.5 text-[10px] font-bold text-gold-200">
                                {t('admin.operations.priorityImportant')}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                a.isPublished
                                  ? 'bg-[#C49B43]/25 text-[#361E13]'
                                  : 'bg-[#E8D5B5] text-[#71352D]'
                              }`}
                            >
                              {a.isPublished
                                ? t('admin.operations.liveBadge')
                                : t('admin.operations.draftBadge')}
                            </span>
                          </div>
                          <p className="font-bold text-navy-950">
                            {localized?.title || a.title}
                          </p>
                          <p className="mt-0.5 text-navy-800/80">
                            {localized?.message || a.message}
                          </p>
                        </div>
                        <div className="flex w-full shrink-0 flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAnnId(a._id);
                              setShowAnnTranslations(true);
                              setAnnForm({
                                title: a.title || '',
                                message: a.message || '',
                                category: a.category || 'General',
                                priority: a.priority || 'normal',
                                isPublished: Boolean(a.isPublished),
                                translations: {
                                  te: {
                                    title: a.translations?.te?.title || '',
                                    message: a.translations?.te?.message || '',
                                  },
                                  hi: {
                                    title: a.translations?.hi?.title || '',
                                    message: a.translations?.hi?.message || '',
                                  },
                                  kn: {
                                    title: a.translations?.kn?.title || '',
                                    message: a.translations?.kn?.message || '',
                                  },
                                  ta: {
                                    title: a.translations?.ta?.title || '',
                                    message: a.translations?.ta?.message || '',
                                  },
                                  mr: {
                                    title: a.translations?.mr?.title || '',
                                    message: a.translations?.mr?.message || '',
                                  },
                                },
                              });
                              annTitleInputRef.current?.focus();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C49B43]/50 bg-[#F7F1E5] px-2.5 py-1 text-[11px] font-semibold text-[#8A5A2A] hover:bg-[#E8D5B5]/50"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>{t('admin.operations.editBtn')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateAnnouncementApi(a._id, {
                                isPublished: !a.isPublished,
                              });
                              await loadOperations();
                              notifyBannerChanged();
                            }}
                            className="rounded-lg border border-ivory-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-navy-900 hover:bg-ivory-100"
                          >
                            {a.isPublished
                              ? t('admin.operations.unpublish')
                              : t('admin.operations.publish')}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminDeleteAnnouncementApi(a._id);
                              if (editingAnnId === a._id) {
                                setEditingAnnId('');
                                setAnnForm(createEmptyAnnForm());
                              }
                              showToast('success', t('admin.operations.deletedToast'));
                              await loadOperations();
                              notifyBannerChanged();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#71352D]/35 bg-[#F7F1E5] px-2.5 py-1 text-[11px] font-semibold text-[#71352D] hover:bg-[#71352D]/10"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>{t('admin.operations.deleteBtn')}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Events Management */}
            <div className="relative space-y-4 overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
              <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#8A5A2A] via-[#C49B43] to-[#71352D]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#361E13]">
                {t('admin.operations.eventsTitle')}
              </h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await adminCreateEventApi(eventForm);
                    showToast('success', t('admin.operations.eventCreatedToast'));
                    loadOperations();
                  } catch (err) {
                    handleAuthError(err);
                  }
                }}
                className="space-y-2.5 border-b border-ivory-200 pb-4 text-xs"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder={t('admin.operations.eventNamePlaceholder')}
                    value={eventForm.eventName}
                    onChange={(e) =>
                      setEventForm((p) => ({ ...p, eventName: e.target.value }))
                    }
                    className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2"
                  />
                  <input
                    type="text"
                    required
                    placeholder={t('admin.operations.eventCodePlaceholder')}
                    value={eventForm.eventCode}
                    onChange={(e) =>
                      setEventForm((p) => ({ ...p, eventCode: e.target.value }))
                    }
                    className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2 uppercase"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    placeholder={t('admin.operations.yearPlaceholder')}
                    value={eventForm.year}
                    onChange={(e) => setEventForm((p) => ({ ...p, year: e.target.value }))}
                    className="rounded-xl border border-ivory-300 bg-ivory-50 px-3 py-2"
                  />
                  <input
                    type="date"
                    value={eventForm.startDate}
                    onChange={(e) =>
                      setEventForm((p) => ({ ...p, startDate: e.target.value }))
                    }
                    className="rounded-xl border border-ivory-300 bg-ivory-50 px-2 py-2"
                  />
                  <input
                    type="date"
                    value={eventForm.endDate}
                    onChange={(e) =>
                      setEventForm((p) => ({ ...p, endDate: e.target.value }))
                    }
                    className="rounded-xl border border-ivory-300 bg-ivory-50 px-2 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-full bg-navy-950 px-4 py-2 font-bold text-gold-200"
                >
                  {t('admin.operations.createEventBtn')}
                </button>
              </form>

              <div className="space-y-2.5">
                {events.map((ev) => (
                  <div
                    key={ev._id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-ivory-50 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-navy-950">
                        {ev.eventCode} &bull; {ev.eventName}
                      </p>
                      <p className="text-navy-700/75">
                        {t('admin.operations.yearLabel')} {ev.year} &bull; {t('admin.operations.statusLabel')}{' '}
                        {t(`admin.operations.eventStatuses.${ev.status}`, { defaultValue: ev.status })}{' '}
                        {ev.isCurrent ? `• ${t('admin.operations.activeEdition')}` : ''}
                      </p>
                    </div>
                    <select
                      value={ev.status}
                      onChange={async (e) => {
                        await adminUpdateEventApi(ev._id, { status: e.target.value });
                        loadOperations();
                      }}
                      className="rounded border bg-white px-2 py-1"
                    >
                      {['upcoming', 'open', 'ongoing', 'completed', 'archived'].map((st) => (
                        <option key={st} value={st}>
                          {t(`admin.operations.eventStatuses.${st}`, { defaultValue: st })}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: STAFF & ROLES (Super Admin) */}
        {activeTab === 'staff' && (
          <div key="staff" className="admin-tab-panel">
            <StaffManagementPanel
              currentAdmin={admin}
              onToast={showToast}
              onAuthError={handleAuthError}
            />
          </div>
        )}

        {/* TAB 8: PARTICIPATION CERTIFICATES */}
        {activeTab === 'certificates' && (
          <div key="certificates" className="admin-tab-panel">
            <CertificatesPanel onToast={showToast} onAuthError={handleAuthError} />
          </div>
        )}

        {/* TAB 9: REGISTRATION CONTROL & EXCEL/CSV EXPORT CENTER */}
        {activeTab === 'registrations' && (
          <RegistrationManagementPanel
            events={events}
            currentAdmin={admin}
            onRefreshEvents={loadOperations}
            onExportReport={handleExportReport}
            onToast={showToast}
            onAuthError={handleAuthError}
          />
        )}

        {/* TAB 10: CUSTOM XL EXPORT */}
        {activeTab === 'xlExport' && (
          <XlExportPanel onToast={showToast} onAuthError={handleAuthError} />
        )}
      </div>

      {/* Change Own Password Modal */}
      {pwModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-gold-400/50 bg-white p-6 shadow-elevated">
            <button
              type="button"
              onClick={() => setPwModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 hover:bg-ivory-100"
              aria-label={t('common.close')}
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="font-display text-lg font-bold text-navy-950">
              {t('admin.pwModal.title')}
            </h3>
            <p className="mt-1 text-xs text-navy-700/75">{admin?.email}</p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await adminChangePasswordApi(pwForm);
                  setPwModalOpen(false);
                  showToast('success', t('admin.pwModal.updatedToast'));
                } catch (err) {
                  handleAuthError(err);
                }
              }}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
                  {t('admin.pwModal.currentLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={pwForm.currentPassword}
                  onChange={(e) =>
                    setPwForm((p) => ({ ...p, currentPassword: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
                  {t('admin.pwModal.newLabel')}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={pwForm.newPassword}
                  onChange={(e) =>
                    setPwForm((p) => ({ ...p, newPassword: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwModalOpen(false)}
                  className="rounded-full border px-4 py-2 text-xs font-semibold"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-maroon-900 px-5 py-2 text-xs font-bold text-gold-200 hover:bg-maroon-800"
                >
                  {t('admin.pwModal.submitBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Participant Profile Modal */}
      {selectedParticipant && (
        <ParticipantProfileModal
          participant={selectedParticipant}
          onClose={() => setSelectedParticipant(null)}
          onUpdateStatus={async (id, registrationStatus) => {
            try {
              await adminUpdateParticipant(id, { registrationStatus });
              showToast('success', `Status updated to ${registrationStatus}.`);
              await refreshProfileModal(id);
            } catch (err) {
              handleAuthError(err);
            }
          }}
          onSaveEdit={async (id, payload) => {
            try {
              await adminUpdateParticipant(id, payload);
              showToast('success', 'Participant details updated.');
              await refreshProfileModal(id);
            } catch (err) {
              handleAuthError(err);
            }
          }}
          onVerifyAttendance={async (p) => {
            try {
              await adminMarkAttendanceApi({
                participantId: p.participantId,
                attendanceDate: '2027-01-05',
                status: 'Present',
                notes: 'Verified from Participant Profile',
              });
              showToast('success', `Verified Day 1 attendance for ${p.participantId}.`);
              await refreshProfileModal(p._id);
            } catch (err) {
              handleAuthError(err);
            }
          }}
          onToggleCertEligibility={async (id, nextEligible) => {
            try {
              await adminUpdateParticipant(id, { certificateEligible: nextEligible });
              showToast(
                'success',
                nextEligible ? 'Marked eligible for certificate.' : 'Certificate override cleared.'
              );
              await refreshProfileModal(id);
            } catch (err) {
              handleAuthError(err);
            }
          }}
          onRefreshProfile={refreshProfileModal}
          onToast={showToast}
        />
      )}
    </div>
  );
}
