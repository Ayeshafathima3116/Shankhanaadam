import React from 'react';
import {
  Award,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

function HorizontalBarList({ title, subtitle, items = [], labelKey, valueKey, emptyText, accent = '#71352D' }) {
  const maxVal = Math.max(1, ...items.map((i) => Number(i[valueKey]) || 0));
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
      <span
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]"
        aria-hidden="true"
      />
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13] sm:text-sm">
          {title}
        </h3>
        {subtitle && <span className="text-[11px] font-medium text-[#8A5A2A]">{subtitle}</span>}
      </div>
      {items.length === 0 ? (
        <p className="py-6 text-center text-xs text-[#8A5A2A]/75">{emptyText}</p>
      ) : (
        <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {items.map((item, idx) => {
            const val = Number(item[valueKey]) || 0;
            const pct = Math.max(4, Math.round((val / maxVal) * 100));
            return (
              <div key={`${item[labelKey]}-${idx}`} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[#361E13]">{item[labelKey]}</span>
                  <span className="shrink-0 rounded-full bg-[#F7F1E5] px-2 py-0.5 font-bold text-[#71352D]">
                    {val}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8D5B5]/55">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: accent }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function RegistrationsTimeChart({ data = [] }) {
  const { t } = useTranslation();
  const maxVal = Math.max(1, ...data.map((d) => d.count));
  const width = 560;
  const height = 160;
  const padX = 24;
  const padY = 20;

  if (data.length === 0) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13] sm:text-sm">
          {t('admin.overview.charts.registrationsOverTime')}
        </h3>
        <p className="py-10 text-center text-xs text-[#8A5A2A]/75">
          {t('admin.overview.charts.noTimeSeries')}
        </p>
      </div>
    );
  }

  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (i / (data.length - 1)) * (width - padX * 2);
    const y = height - padY - (d.count / maxVal) * (height - padY * 2);
    return { x, y, ...d };
  });

  const polylinePts = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    `M ${points[0].x},${height - padY} ` +
    points.map((p) => `L ${p.x},${p.y}`).join(' ') +
    ` L ${points[points.length - 1].x},${height - padY} Z`;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
      <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13] sm:text-sm">
          {t('admin.overview.charts.registrationsOverTime')}
        </h3>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F1E5] px-2.5 py-0.5 text-[11px] font-bold text-[#71352D]">
          <TrendingUp className="h-3 w-3 text-[#C49B43]" />
          {t('admin.overview.charts.daysCount', { count: data.length })}
        </span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full min-w-[320px]">
          <defs>
            <linearGradient id="regAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C49B43" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F7F1E5" stopOpacity="0.05" />
            </linearGradient>
          </defs>
          <line
            x1={padX}
            y1={height - padY}
            x2={width - padX}
            y2={height - padY}
            stroke="#E8D5B5"
            strokeWidth="1.5"
          />
          <path d={areaPath} fill="url(#regAreaGrad)" />
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="#71352D"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePts}
            />
          )}
          {points.map((p) => (
            <g key={p.date}>
              <circle cx={p.x} cy={p.y} r="4.5" fill="#71352D" stroke="#F7F1E5" strokeWidth="1.5">
                <title>{t('admin.overview.charts.regCountTitle', { date: p.date, count: p.count })}</title>
              </circle>
              <text
                x={p.x}
                y={p.y - 8}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="700"
                fill="#361E13"
              >
                {p.count}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-1 flex items-center justify-between text-[10px] font-medium text-[#8A5A2A]">
        <span>{data[0]?.date}</span>
        <span>{data[data.length - 1]?.date}</span>
      </div>
    </div>
  );
}

export default function OverviewAnalyticsPanel({
  dashboard,
  loading,
  overviewFilters,
  onChangeFilter,
  onApplyFilters,
  onResetFilters,
}) {
  const { t } = useTranslation();

  if (loading && !dashboard) {
    return (
      <div className="mt-6 rounded-2xl border border-[#C49B43]/40 bg-white p-10 text-center text-sm text-[#8A5A2A]">
        {t('admin.overview.loading')}
      </div>
    );
  }
  if (!dashboard) return null;

  const s = dashboard.summary || {};
  const certProg = dashboard.certificateProgress || {
    eligible: s.certificateEligible || 0,
    issued: s.certificatesIssued || 0,
    pending: Math.max(0, (s.certificateEligible || 0) - (s.certificatesIssued || 0)),
    revoked: s.certificatesRevoked || 0,
  };
  const certPct =
    certProg.eligible > 0 ? Math.min(100, Math.round((certProg.issued / certProg.eligible) * 100)) : 0;

  const kpiCards = [
    { key: 'totalRegistrations', label: t('admin.overview.kpis.totalRegistrations'), value: s.totalRegistrations ?? 0, icon: Users, accent: 'from-[#71352D] to-[#8A5A2A]' },
    { key: 'todayRegistrations', label: t('admin.overview.kpis.todayRegistrations'), value: s.todayRegistrations ?? 0, icon: TrendingUp, accent: 'from-[#8A5A2A] to-[#C49B43]' },
    { key: 'verifiedRegistrations', label: t('admin.overview.kpis.verifiedRegistrations'), value: s.verifiedRegistrations ?? 0, icon: ShieldCheck, accent: 'from-[#71352D] to-[#C49B43]' },
    { key: 'pendingRegistrations', label: t('admin.overview.kpis.pendingRegistrations'), value: s.pendingRegistrations ?? 0, icon: Clock, accent: 'from-[#8A5A2A] to-[#71352D]' },
    { key: 'expectedParticipants', label: t('admin.overview.kpis.expectedParticipants'), value: s.totalExpectedParticipants ?? 0, icon: Users, accent: 'from-[#461E19] to-[#71352D]' },
    { key: 'checkedInParticipants', label: t('admin.overview.kpis.checkedInParticipants'), value: s.checkedInParticipants ?? 0, icon: UserCheck, accent: 'from-[#8A5A2A] to-[#C49B43]' },
    { key: 'day1Attendance', label: t('admin.overview.kpis.day1Attendance'), value: s.day1Attendance ?? 0, icon: CalendarCheck, accent: 'from-[#71352D] to-[#8A5A2A]' },
    { key: 'day2Attendance', label: t('admin.overview.kpis.day2Attendance'), value: s.day2Attendance ?? 0, icon: CalendarCheck, accent: 'from-[#8A5A2A] to-[#71352D]' },
    { key: 'bothDaysPresent', label: t('admin.overview.kpis.bothDaysPresent'), value: s.presentBothDaysCount ?? 0, icon: CheckCircle2, accent: 'from-[#71352D] to-[#C49B43]' },
    { key: 'oneDayOnly', label: t('admin.overview.kpis.oneDayOnly'), value: s.presentOneDayOnlyCount ?? 0, icon: Clock, accent: 'from-[#C49B43] to-[#8A5A2A]' },
    { key: 'absentBothDays', label: t('admin.overview.kpis.absentBothDays'), value: s.absentBothDaysCount ?? 0, icon: Users, accent: 'from-[#461E19] to-[#8A5A2A]' },
    { key: 'certificateEligible', label: t('admin.overview.kpis.certificateEligible'), value: s.certificateEligible ?? 0, icon: Award, accent: 'from-[#C49B43] to-[#8A5A2A]' },
    { key: 'certificatesIssued', label: t('admin.overview.kpis.certificatesIssued'), value: s.certificatesIssued ?? 0, icon: Award, accent: 'from-[#71352D] to-[#461E19]' },
    { key: 'certificatesDownloaded', label: t('admin.overview.kpis.certificatesDownloaded'), value: s.certificatesDownloadedTotal ?? 0, icon: Download, accent: 'from-[#8A5A2A] to-[#71352D]' },
  ];

  const regVsAtt = dashboard.registrationVsAttendance || [];
  const maxRegAtt = Math.max(
    1,
    ...regVsAtt.map((r) => Math.max(r.registered || 0, r.attended || 0))
  );

  return (
    <div className="admin-tab-panel mt-6 space-y-6">
      {/* Interactive Analytics Filter Bar */}
      <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-card sm:p-5">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#71352D]" />
          <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
            {t('admin.overview.filtersTitle')}
          </h2>
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <select
            value={overviewFilters.eventId}
            onChange={(e) => onChangeFilter('eventId', e.target.value)}
            className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none"
          >
            <option value="">{t('admin.overview.allEditions')}</option>
            {(dashboard.filterOptions?.events || []).map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.eventCode} ({ev.year})
              </option>
            ))}
          </select>

          <select
            value={overviewFilters.state}
            onChange={(e) => onChangeFilter('state', e.target.value)}
            className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none"
          >
            <option value="">{t('admin.overview.allStates')}</option>
            {(dashboard.filterOptions?.states || []).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={overviewFilters.registrationStatus}
            onChange={(e) => onChangeFilter('registrationStatus', e.target.value)}
            className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none"
          >
            <option value="">{t('admin.overview.allStatuses')}</option>
            <option value="Confirmed">{t('admin.overview.statuses.Confirmed')}</option>
            <option value="Pending Review">{t('admin.overview.statuses.Pending Review')}</option>
            <option value="Rejected">{t('admin.overview.statuses.Rejected')}</option>
            <option value="Cancelled">{t('admin.overview.statuses.Cancelled')}</option>
          </select>

          <label className="flex items-center gap-1.5 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-2 text-xs text-[#361E13] focus-within:border-[#C49B43] focus-within:bg-white">
            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#8A5A2A]">
              {t('admin.overview.dateFromLabel')}
            </span>
            <input
              type="date"
              value={overviewFilters.dateFrom}
              onChange={(e) => onChangeFilter('dateFrom', e.target.value)}
              aria-label={t('admin.overview.dateFromLabel')}
              className="min-w-0 flex-1 bg-transparent text-xs text-[#361E13] focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-1.5 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-2 text-xs text-[#361E13] focus-within:border-[#C49B43] focus-within:bg-white">
            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#8A5A2A]">
              {t('admin.overview.dateToLabel')}
            </span>
            <input
              type="date"
              value={overviewFilters.dateTo}
              onChange={(e) => onChangeFilter('dateTo', e.target.value)}
              aria-label={t('admin.overview.dateToLabel')}
              className="min-w-0 flex-1 bg-transparent text-xs text-[#361E13] focus:outline-none"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onApplyFilters}
              className="flex-1 rounded-xl bg-[#71352D] px-3 py-2 text-xs font-bold text-[#F7F1E5] hover:bg-[#5A2821]"
            >
              {t('admin.overview.apply')}
            </button>
            <button
              type="button"
              onClick={onResetFilters}
              title={t('admin.overview.resetTitle')}
              className="inline-flex items-center justify-center rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs font-semibold text-[#8A5A2A] hover:bg-[#E8D5B5]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 15 Live KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="relative overflow-hidden rounded-2xl border border-[#C49B43]/40 bg-gradient-to-br from-white via-[#F7F1E5]/70 to-[#E8D5B5]/45 p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card"
            >
              <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.accent}`} />
              <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A5A2A]">
                  {card.label}
                </p>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#71352D]/10 text-[#71352D]">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold text-[#361E13] sm:text-3xl">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RegistrationsTimeChart data={dashboard.registrationsOverTime || []} />

        {/* Certificate Issuance Progress */}
        <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13] sm:text-sm">
            {t('admin.overview.charts.certIssuanceProgress')}
          </h3>
          <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <circle cx="60" cy="60" r="48" fill="none" stroke="#E8D5B5" strokeWidth="12" />
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="none"
                  stroke="#71352D"
                  strokeWidth="12"
                  strokeDasharray={`${(certPct / 100) * 301.6} 301.6`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute text-center">
                <span className="block font-display text-2xl font-extrabold text-[#361E13]">
                  {certPct}%
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A5A2A]">
                  {t('admin.overview.charts.issuedBadge')}
                </span>
              </div>
            </div>
            <div className="grid flex-1 grid-cols-2 gap-2.5 w-full text-xs">
              <div className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#8A5A2A]">
                  {t('admin.overview.charts.eligible')}
                </span>
                <span className="font-display text-xl font-bold text-[#361E13]">{certProg.eligible}</span>
              </div>
              <div className="rounded-xl border border-[#C49B43]/50 bg-[#F7F1E5] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#8A5A2A]">
                  {t('admin.overview.charts.issued')}
                </span>
                <span className="font-display text-xl font-bold text-[#71352D]">{certProg.issued}</span>
              </div>
              <div className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#8A5A2A]">
                  {t('admin.overview.charts.pending')}
                </span>
                <span className="font-display text-xl font-bold text-[#8A5A2A]">{certProg.pending}</span>
              </div>
              <div className="rounded-xl border border-[#71352D]/30 bg-[#F7F1E5] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#71352D]">
                  {t('admin.overview.charts.revoked')}
                </span>
                <span className="font-display text-xl font-bold text-[#71352D]">{certProg.revoked}</span>
              </div>
              <div className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#8A5A2A]">
                  {t('admin.overview.charts.notEligible')}
                </span>
                <span className="font-display text-xl font-bold text-[#361E13]">
                  {certProg.notEligible ?? s.notYetEligibleCount ?? 0}
                </span>
              </div>
              <div className="rounded-xl border border-[#C49B43]/50 bg-[#F7F1E5] p-3">
                <span className="block text-[10px] font-bold uppercase text-[#8A5A2A]">
                  {t('admin.overview.charts.downloads')}
                </span>
                <span className="font-display text-xl font-bold text-[#71352D]">
                  {dashboard.downloadedTotal ?? s.certificatesDownloadedTotal ?? 0}
                </span>
              </div>
            </div>
          </div>
        </div>

        <HorizontalBarList
          title={t('admin.overview.charts.byState')}
          subtitle={t('admin.overview.charts.statesCount', { count: (dashboard.byState || []).length })}
          items={dashboard.byState || []}
          labelKey="state"
          valueKey="count"
          emptyText={t('admin.overview.charts.noStateRecords')}
          accent="#71352D"
        />

        <HorizontalBarList
          title={t('admin.overview.charts.topDistricts')}
          subtitle={t('admin.overview.charts.geographicalReach')}
          items={(dashboard.byDistrict || []).slice(0, 12).map((d) => ({
            label: `${d.district} (${d.state})`,
            count: d.count,
          }))}
          labelKey="label"
          valueKey="count"
          emptyText={t('admin.overview.charts.noDistrictRecords')}
          accent="#8A5A2A"
        />

        <HorizontalBarList
          title={t('admin.overview.charts.categoryDist')}
          subtitle={t('admin.overview.charts.experienceLevel')}
          items={dashboard.categoryDistribution || []}
          labelKey="category"
          valueKey="count"
          emptyText={t('admin.overview.charts.noCategoryData')}
          accent="#C49B43"
        />

        {/* Day-wise Attendance + Registration vs Attendance */}
        <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13] sm:text-sm">
            {t('admin.overview.charts.dayWiseAttendance')}
          </h3>
          <div className="mt-3 space-y-2">
            {(dashboard.dayWiseAttendance || []).length === 0 ? (
              <p className="text-xs text-[#8A5A2A]/75">{t('admin.overview.charts.noAttendanceYet')}</p>
            ) : (
              dashboard.dayWiseAttendance.map((d) => (
                <div
                  key={d.date}
                  className="flex items-center justify-between rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[#361E13]">{d.date}</span>
                  <span className="rounded-full bg-[#71352D] px-2.5 py-0.5 font-bold text-[#F7F1E5]">
                    {t('admin.overview.charts.presentCount', { count: d.count })}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
            <span className="rounded-full border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-1 font-bold text-[#71352D]">
              {t('admin.overview.charts.qrScans', { count: s.qrAttendanceCount ?? 0 })}
            </span>
            <span className="rounded-full border border-[#E8D5B5] bg-[#F7F1E5] px-2.5 py-1 font-bold text-[#8A5A2A]">
              {t('admin.overview.charts.manual', { count: s.manualAttendanceCount ?? 0 })}
            </span>
            <span className="rounded-full border border-[#C49B43]/50 bg-[#F7F1E5] px-2.5 py-1 font-bold text-[#361E13]">
              {t('admin.overview.charts.excelImport', { count: s.excelAttendanceCount ?? 0 })}
            </span>
          </div>

          <div className="mt-4 border-t border-[#E8D5B5] pt-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#8A5A2A]">
              {t('admin.overview.charts.regVsCheckedIn')}
            </p>
            <div className="space-y-2.5">
              {regVsAtt.slice(0, 5).map((row) => (
                <div key={row.state} className="space-y-1 text-xs">
                  <div className="flex justify-between font-medium text-[#361E13]">
                    <span>{row.state}</span>
                    <span className="text-[11px] text-[#8A5A2A]">
                      {t('admin.overview.charts.checkedInRatio', {
                        attended: row.attended,
                        registered: row.registered,
                      })}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-[#E8D5B5]/50">
                      <div
                        className="h-full rounded-full bg-[#71352D]"
                        style={{ width: `${Math.max(3, (row.registered / maxRegAtt) * 100)}%` }}
                      />
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#E8D5B5]/50">
                      <div
                        className="h-full rounded-full bg-[#C49B43]"
                        style={{ width: `${row.attended > 0 ? Math.max(3, (row.attended / maxRegAtt) * 100) : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
