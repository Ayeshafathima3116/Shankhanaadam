import React, { useState } from 'react';
import {
  Check,
  CheckSquare,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Square,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { adminDownloadBlob } from '../../services/api';

const REGISTRATION_FORM_FIELDS = [
  { key: 'participantId', group: 'registration' },
  { key: 'surname', group: 'personal' },
  { key: 'fullName', group: 'personal' },
  { key: 'dateOfBirth', group: 'personal' },
  { key: 'age', group: 'personal' },
  { key: 'gender', group: 'personal' },
  { key: 'bloodGroup', group: 'personal' },
  { key: 'aadhaarMasked', group: 'personal' },
  { key: 'mobileNumber', group: 'contact' },
  { key: 'email', group: 'contact' },
  { key: 'state', group: 'location' },
  { key: 'district', group: 'location' },
  { key: 'city', group: 'location' },
  { key: 'address', group: 'location' },
  { key: 'experienceLevel', group: 'experience' },
  { key: 'yearsOfExperience', group: 'experience' },
  { key: 'emergencyContactName', group: 'contact' },
  { key: 'emergencyContactPhone', group: 'contact' },
  { key: 'accommodationNeed', group: 'logistics' },
  { key: 'physicallyFit', group: 'logistics' },
  { key: 'ownRiskDeclaration', group: 'logistics' },
  { key: 'registrationStatus', group: 'registration' },
  { key: 'registrationDate', group: 'registration' },
];

export default function XlExportPanel({ onToast, onAuthError }) {
  const { t } = useTranslation();
  const [selectedFields, setSelectedFields] = useState([]);
  const [downloading, setDownloading] = useState(false);

  const toggleField = (key) => {
    setSelectedFields((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const selectAll = () => {
    setSelectedFields(REGISTRATION_FORM_FIELDS.map((f) => f.key));
  };

  const clearAll = () => {
    setSelectedFields([]);
  };

  const handleExport = async () => {
    if (selectedFields.length === 0) {
      onToast('error', t('admin.xlExport.selectAtLeastOne'));
      return;
    }

    setDownloading(true);
    try {
      const dateStamp = new Date().toISOString().slice(0, 10);
      const query = encodeURIComponent(selectedFields.join(','));
      await adminDownloadBlob(
        `/admin/reports/export-custom-fields?fields=${query}`,
        `ShankhaNaadam-XL-Export-${dateStamp}.xlsx`
      );
      onToast('success', t('admin.xlExport.successToast', { count: selectedFields.length }));
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        onAuthError(err);
      } else {
        onToast('error', err?.message || t('admin.xlExport.failedToast'));
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div key="xl-export" className="admin-tab-panel mt-6 space-y-5">
      <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-white p-4 shadow-card sm:p-6">
        <span
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]"
          aria-hidden="true"
        />

        {/* Header & Quick Selection Controls */}
        <div className="flex flex-col gap-3 border-b border-[#E8D5B5]/70 pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C49B43]/45 bg-gradient-to-br from-[#71352D] to-[#461E19] text-[#F2DFB0] shadow-sm">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#361E13] sm:text-lg">
                {t('admin.xlExport.title')}
              </h2>
              <p className="mt-0.5 text-xs text-[#4D2B1B]/80">
                {t('admin.xlExport.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <span className="rounded-full border border-[#C49B43]/50 bg-[#F7F1E5] px-3 py-1 text-xs font-bold text-[#71352D]">
              {t('admin.xlExport.selectedBadge', {
                selected: selectedFields.length,
                total: REGISTRATION_FORM_FIELDS.length,
              })}
            </span>

            <button
              type="button"
              onClick={selectAll}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/60 bg-[#F7F1E5] px-3 py-1.5 text-xs font-semibold text-[#361E13] transition-colors hover:bg-[#E8D5B5]/60"
            >
              <CheckSquare className="h-3.5 w-3.5 text-[#71352D]" />
              <span>{t('admin.xlExport.selectAll')}</span>
            </button>

            <button
              type="button"
              onClick={clearAll}
              disabled={selectedFields.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8D5B5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4D2B1B] transition-colors hover:border-[#C49B43] hover:bg-[#F7F1E5] disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#8A5A2A]" />
              <span>{t('admin.xlExport.clearAll')}</span>
            </button>
          </div>
        </div>

        {/* Registration Form Field Selector Grid */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {REGISTRATION_FORM_FIELDS.map((field) => {
            const isSelected = selectedFields.includes(field.key);
            const label = t(`admin.xlExport.fields.${field.key}`);
            const groupLabel = t(`admin.xlExport.groups.${field.group}`);
            return (
              <button
                key={field.key}
                type="button"
                onClick={() => toggleField(field.key)}
                aria-pressed={isSelected}
                className={`group flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-200 ${
                  isSelected
                    ? 'border-[#C49B43] bg-gradient-to-r from-[#FBF6ED] to-[#E8D5B5]/55 shadow-sm ring-1 ring-[#C49B43]/40'
                    : 'border-[#E8D5B5] bg-[#F7F1E5]/45 hover:border-[#C49B43]/65 hover:bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                      isSelected
                        ? 'border-[#71352D] bg-[#71352D] text-[#F7F1E5]'
                        : 'border-[#C49B43]/65 bg-white text-transparent group-hover:border-[#71352D]/60'
                    }`}
                  >
                    {isSelected ? <Check className="h-3.5 w-3.5" /> : <Square className="h-3 w-3" />}
                  </span>
                  <span
                    className={`truncate text-xs font-bold ${
                      isSelected ? 'text-[#71352D]' : 'text-[#361E13]'
                    }`}
                  >
                    {label}
                  </span>
                </div>
                <span className="shrink-0 rounded-full border border-[#C49B43]/35 bg-white/80 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#8A5A2A]">
                  {groupLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Columns Preview + Download CTA */}
        <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-[#C49B43]/45 bg-gradient-to-r from-[#FBF6ED] via-white to-[#F7F1E5] p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A5A2A]">
              {t('admin.xlExport.previewHeading')}
            </p>
            {selectedFields.length === 0 ? (
              <p className="mt-1 text-xs text-[#4D2B1B]/75">
                {t('admin.xlExport.emptySelectionHint')}
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedFields.map((key, idx) => (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1 rounded-full border border-[#C49B43]/55 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#361E13]"
                  >
                    <span className="font-bold text-[#71352D]">{idx + 1}.</span>
                    <span>{t(`admin.xlExport.fields.${key}`)}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={downloading || selectedFields.length === 0}
            onClick={handleExport}
            className="admin-action-shimmer inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#461E19] via-[#5A2821] to-[#71352D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#F7F1E5] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#E0BE71]" />
            ) : (
              <Download className="h-4 w-4 text-[#E0BE71]" />
            )}
            <span>
              {downloading ? t('admin.xlExport.exportingBtn') : t('admin.xlExport.exportBtn')}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
