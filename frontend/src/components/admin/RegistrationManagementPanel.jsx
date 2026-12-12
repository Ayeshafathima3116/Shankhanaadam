import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GitMerge,
  Loader2,
  Save,
  Settings2,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminListParticipants,
  adminMergeParticipantsApi,
  adminUpdateEventApi,
  adminUpdateParticipant,
} from '../../services/api';

function toDateInput(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function RegistrationManagementPanel({
  events = [],
  currentAdmin,
  onRefreshEvents,
  onExportReport,
  onToast,
  onAuthError,
}) {
  const { t } = useTranslation();
  const activeEvent = events.find((e) => e.isCurrent) || events[0] || null;
  const [savingConfig, setSavingConfig] = useState(false);
  const [pendingList, setPendingList] = useState([]);
  const [loadingPending, setLoadingPending] = useState(false);
  const [mergeForm, setMergeForm] = useState({ primaryId: '', duplicateId: '', reason: '' });
  const [merging, setMerging] = useState(false);
  const [includeSensitive, setIncludeSensitive] = useState(false);

  const [config, setConfig] = useState({
    registrationEnabled: true,
    requireAdminApproval: false,
    maxParticipants: 0,
    registrationOpenDate: '',
    registrationCloseDate: '',
    venue: '',
    eventDatesText: '',
    status: 'open',
    formFields: [],
  });

  useEffect(() => {
    if (!activeEvent) return;
    setConfig({
      registrationEnabled: activeEvent.registrationEnabled !== false,
      requireAdminApproval: Boolean(activeEvent.requireAdminApproval),
      maxParticipants: activeEvent.maxParticipants || 0,
      registrationOpenDate: toDateInput(activeEvent.registrationOpenDate),
      registrationCloseDate: toDateInput(activeEvent.registrationCloseDate),
      venue: activeEvent.venue || '',
      eventDatesText: (activeEvent.eventDatesList || []).join(', '),
      status: activeEvent.status || 'open',
      formFields: Array.isArray(activeEvent.formFields) ? activeEvent.formFields : [],
    });
  }, [activeEvent]);

  const loadPendingRegistrations = async () => {
    setLoadingPending(true);
    try {
      const res = await adminListParticipants({ registrationStatus: 'Pending Review', limit: 50 });
      setPendingList(res.data?.items || []);
    } catch (err) {
      onAuthError(err);
    } finally {
      setLoadingPending(false);
    }
  };

  useEffect(() => {
    loadPendingRegistrations();
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!activeEvent) return;
    setSavingConfig(true);
    try {
      const eventDatesList = config.eventDatesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await adminUpdateEventApi(activeEvent._id, {
        registrationEnabled: config.registrationEnabled,
        requireAdminApproval: config.requireAdminApproval,
        maxParticipants: Number(config.maxParticipants) || 0,
        registrationOpenDate: config.registrationOpenDate || null,
        registrationCloseDate: config.registrationCloseDate || null,
        venue: config.venue,
        status: config.status,
        eventDatesList,
        formFields: config.formFields,
      });
      onToast('success', t('admin.registrations.savedToast'));
      await onRefreshEvents();
    } catch (err) {
      onToast('error', err.message || 'Could not update configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handlePendingDecision = async (id, registrationStatus) => {
    try {
      await adminUpdateParticipant(id, { registrationStatus });
      onToast('success', `Registration updated to ${registrationStatus}.`);
      await loadPendingRegistrations();
    } catch (err) {
      onToast('error', err.message || 'Action failed.');
    }
  };

  const handleMerge = async (e) => {
    e.preventDefault();
    if (!mergeForm.primaryId.trim() || !mergeForm.duplicateId.trim()) return;
    setMerging(true);
    try {
      const res = await adminMergeParticipantsApi(mergeForm);
      onToast(
        'success',
        `Merged ${res.data.duplicateId} into ${res.data.primaryId} (${res.data.movedAttendance} attendance record(s) transferred).`
      );
      setMergeForm({ primaryId: '', duplicateId: '', reason: '' });
      await loadPendingRegistrations();
    } catch (err) {
      onToast('error', err.message || 'Merge failed.');
    } finally {
      setMerging(false);
    }
  };

  const toggleFieldFlag = (idx, prop) => {
    setConfig((prev) => ({
      ...prev,
      formFields: prev.formFields.map((f, i) => (i === idx ? { ...f, [prop]: !f[prop] } : f)),
    }));
  };

  const reportOptions = [
    { type: 'comprehensive', label: t('admin.registrations.reports.comprehensive') },
    { type: 'participants', label: t('admin.registrations.reports.participants') },
    { type: 'attendance', label: t('admin.registrations.reports.attendance') },
    { type: 'certificates', label: t('admin.registrations.reports.certificates') },
    { type: 'state-wise', label: t('admin.registrations.reports.state-wise') },
    { type: 'day-wise', label: t('admin.registrations.reports.day-wise') },
    { type: 'accommodation', label: t('admin.registrations.reports.accommodation') },
  ];

  return (
    <div className="admin-tab-panel mt-6 space-y-6">
      {/* Registration Controls & Event Configuration */}
      <form
        onSubmit={handleSaveConfig}
        className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8D5B5] pb-3">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-[#71352D]" />
            <h2 className="font-display text-base font-bold text-[#361E13]">
              {t('admin.registrations.configTitle', { code: activeEvent?.eventCode || 'SN27' })}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={savingConfig || !activeEvent}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#71352D] to-[#8A5A2A] px-4 py-1.5 text-xs font-bold text-[#F7F1E5] shadow-sm hover:brightness-110 disabled:opacity-60"
            >
              {savingConfig ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>{t('admin.registrations.saveSettings')}</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <label className="flex items-center justify-between rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-3 font-bold text-[#361E13]">
            <span>{t('admin.registrations.enablePublicReg')}</span>
            <input
              type="checkbox"
              checked={config.registrationEnabled}
              onChange={(e) => setConfig((c) => ({ ...c, registrationEnabled: e.target.checked }))}
              className="h-4 w-4 accent-[#71352D]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-3 font-bold text-[#361E13]">
            <span>{t('admin.registrations.requireAdminApproval')}</span>
            <input
              type="checkbox"
              checked={config.requireAdminApproval}
              onChange={(e) => setConfig((c) => ({ ...c, requireAdminApproval: e.target.checked }))}
              className="h-4 w-4 accent-[#71352D]"
            />
          </label>

          <div>
            <label className="mb-1 block font-bold text-[#8A5A2A]">
              {t('admin.registrations.editionStatus')}
            </label>
            <select
              value={config.status}
              onChange={(e) => setConfig((c) => ({ ...c, status: e.target.value }))}
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
            >
              {['upcoming', 'open', 'ongoing', 'completed', 'archived'].map((st) => (
                <option key={st} value={st}>
                  {t(`admin.operations.eventStatuses.${st}`, { defaultValue: st })}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#8A5A2A]">
              {t('admin.registrations.participantLimit')}
            </label>
            <input
              type="number"
              min="0"
              value={config.maxParticipants}
              onChange={(e) => setConfig((c) => ({ ...c, maxParticipants: e.target.value }))}
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#8A5A2A]">
              {t('admin.registrations.openDate')}
            </label>
            <input
              type="date"
              value={config.registrationOpenDate}
              onChange={(e) => setConfig((c) => ({ ...c, registrationOpenDate: e.target.value }))}
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#8A5A2A]">
              {t('admin.registrations.closeDate')}
            </label>
            <input
              type="date"
              value={config.registrationCloseDate}
              onChange={(e) => setConfig((c) => ({ ...c, registrationCloseDate: e.target.value }))}
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#8A5A2A]">
              {t('admin.registrations.eventDatesLabel')}
            </label>
            <input
              type="text"
              value={config.eventDatesText}
              onChange={(e) => setConfig((c) => ({ ...c, eventDatesText: e.target.value }))}
              placeholder="2027-01-05, 2027-01-06"
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
            />
          </div>

          <div>
            <label className="mb-1 block font-bold text-[#8A5A2A]">
              {t('admin.registrations.venueLabel')}
            </label>
            <input
              type="text"
              value={config.venue}
              onChange={(e) => setConfig((c) => ({ ...c, venue: e.target.value }))}
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
            />
          </div>
        </div>

        {/* Configurable Form Fields Matrix */}
        {config.formFields.length > 0 && (
          <div className="mt-5 border-t border-[#E8D5B5] pt-4">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
              {t('admin.registrations.formFieldsTitle')}
            </h3>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              {config.formFields.map((field, idx) => (
                <div
                  key={field.key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2"
                >
                  <span className="truncate font-semibold text-[#361E13]">{field.label}</span>
                  <div className="flex shrink-0 items-center gap-2 text-[10px]">
                    <label className="inline-flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={field.enabled !== false}
                        onChange={() => toggleFieldFlag(idx, 'enabled')}
                        className="accent-[#8A5A2A]"
                      />
                      {t('admin.registrations.showFlag')}
                    </label>
                    <label className="inline-flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={field.required !== false}
                        onChange={() => toggleFieldFlag(idx, 'required')}
                        className="accent-[#71352D]"
                      />
                      {t('admin.registrations.reqFlag')}
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Pending / Incomplete Approval Queue + Controlled Duplicate Merge */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card lg:col-span-7">
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
              {t('admin.registrations.pendingQueueTitle', { count: pendingList.length })}
            </h3>
            <button
              type="button"
              onClick={loadPendingRegistrations}
              className="text-xs font-bold text-[#71352D] underline"
            >
              {t('admin.registrations.refresh')}
            </button>
          </div>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto text-xs">
            {loadingPending ? (
              <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-[#71352D]" />
            ) : pendingList.length === 0 ? (
              <p className="py-6 text-center text-[#8A5A2A]">
                {t('admin.registrations.noPending')}
              </p>
            ) : (
              pendingList.map((p) => (
                <div
                  key={p._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-3"
                >
                  <div>
                    <p className="font-display font-bold text-[#71352D]">
                      {p.participantId} &bull; {p.surname} {p.fullName}
                    </p>
                    <p className="text-[11px] text-[#8A5A2A]">
                      {p.state} / {p.district} &bull; {p.mobileNumber}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePendingDecision(p._id, 'Confirmed')}
                      className="inline-flex items-center gap-1 rounded-full bg-[#8A5A2A] px-3 py-1 text-[11px] font-bold text-[#F7F1E5]"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {t('admin.registrations.approve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePendingDecision(p._id, 'Rejected')}
                      className="inline-flex items-center gap-1 rounded-full bg-[#71352D] px-3 py-1 text-[11px] font-bold text-[#F7F1E5]"
                    >
                      <XCircle className="h-3 w-3" />
                      {t('admin.registrations.reject')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Controlled Duplicate Merge */}
        <form
          onSubmit={handleMerge}
          className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card lg:col-span-5"
        >
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
          <div className="flex items-center gap-2">
            <GitMerge className="h-4 w-4 text-[#71352D]" />
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
              {t('admin.registrations.mergeTitle')}
            </h3>
          </div>
          <p className="mt-1 text-[11px] text-[#8A5A2A]">
            {t('admin.registrations.mergeHint')}
          </p>
          <div className="mt-3 space-y-2.5 text-xs">
            <input
              type="text"
              placeholder={t('admin.registrations.primaryIdPlaceholder')}
              value={mergeForm.primaryId}
              onChange={(e) => setMergeForm((f) => ({ ...f, primaryId: e.target.value }))}
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 uppercase placeholder:normal-case text-[#361E13]"
              required
            />
            <input
              type="text"
              placeholder={t('admin.registrations.duplicateIdPlaceholder')}
              value={mergeForm.duplicateId}
              onChange={(e) => setMergeForm((f) => ({ ...f, duplicateId: e.target.value }))}
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 uppercase placeholder:normal-case text-[#361E13]"
              required
            />
            <input
              type="text"
              placeholder={t('admin.registrations.reasonPlaceholder')}
              value={mergeForm.reason}
              onChange={(e) => setMergeForm((f) => ({ ...f, reason: e.target.value }))}
              className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
            />
            <button
              type="submit"
              disabled={merging}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#71352D] to-[#461E19] py-2 text-xs font-bold text-[#F7F1E5]"
            >
              {merging ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GitMerge className="h-3.5 w-3.5" />}
              <span>{t('admin.registrations.executeMerge')}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Section G: Excel & CSV Reports Export Center */}
      <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-5 shadow-card">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8D5B5] pb-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#71352D]" />
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#361E13]">
              {t('admin.registrations.exportCenterTitle')}
            </h3>
          </div>
          {currentAdmin?.role === 'Super Admin' ? (
            <label className="inline-flex items-center gap-2 rounded-full border border-[#71352D]/30 bg-[#F7F1E5] px-3 py-1 text-[11px] font-bold text-[#71352D]">
              <input
                type="checkbox"
                checked={includeSensitive}
                onChange={(e) => setIncludeSensitive(e.target.checked)}
                className="accent-[#71352D]"
              />
              <span>{t('admin.registrations.includeSensitive')}</span>
            </label>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8A5A2A]">
              <ShieldAlert className="h-3.5 w-3.5" />
              {t('admin.registrations.sensitiveExcluded')}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {reportOptions.map((rep) => (
            <div
              key={rep.type}
              className="flex flex-col justify-between rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-3.5"
            >
              <p className="text-xs font-bold text-[#361E13]">{rep.label}</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => onExportReport(rep.type, 'xlsx', includeSensitive)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-[#71352D] px-2.5 py-1.5 text-[11px] font-bold text-[#F7F1E5] hover:bg-[#5A2821]"
                >
                  <FileSpreadsheet className="h-3 w-3 text-[#C49B43]" />
                  {t('admin.registrations.xlsx')}
                </button>
                <button
                  type="button"
                  onClick={() => onExportReport(rep.type, 'csv', includeSensitive)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-[#C49B43] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#361E13] hover:bg-[#E8D5B5]"
                >
                  <Download className="h-3 w-3 text-[#8A5A2A]" />
                  {t('admin.registrations.csv')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
