import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  Mail,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminDistributeCertificatesEmailApi,
  adminDownloadBlob,
  adminFetchBlobUrl,
  adminFetchCertificateTemplatePdfBlobUrl,
  adminGetCertificateTemplateApi,
  adminIssueBulkCertificatesApi,
  adminIssueCertificateApi,
  adminListCertificatesApi,
  adminReissueCertificateApi,
  adminResetCertificateTemplateApi,
  adminRetryEmailApi,
  adminUpdateCertificateApprovalApi,
  adminUpdateCertificateStatusApi,
  adminUploadCertificateTemplateApi,
} from '../../services/api';
import PinchZoomPdfPreview from './PinchZoomPdfPreview';

export default function CertificatesPanel({ onToast, onAuthError }) {
  const { t } = useTranslation();
  const [subTab, setSubTab] = useState('registry'); // 'registry' | 'template'
  const [data, setData] = useState({
    items: [],
    failedDeliveries: [],
    summary: {
      eligibleAttendedCount: 0,
      issuedCount: 0,
      revokedCount: 0,
      failedDeliveryCount: 0,
      pendingIssuanceCount: 0,
    },
  });
  const [distributingEmail, setDistributingEmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [singleParticipantId, setSingleParticipantId] = useState('');
  const [issuing, setIssuing] = useState(false);
  const [rowIssuingId, setRowIssuingId] = useState('');
  const [bulkIssuing, setBulkIssuing] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  // Certificate PDF Template management + popup preview state
  const fileInputRef = useRef(null);
  const [templateInfo, setTemplateInfo] = useState(null);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewBlobUrl, setPreviewBlobUrl] = useState('');
  const [previewMeta, setPreviewMeta] = useState(null);
  const [rowViewingId, setRowViewingId] = useState('');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const revokePreviewUrl = useCallback((url) => {
    if (url) URL.revokeObjectURL(url);
  }, []);

  useEffect(() => {
    return () => {
      revokePreviewUrl(previewBlobUrl);
    };
  }, [previewBlobUrl, revokePreviewUrl]);

  const closePreviewModal = useCallback(() => {
    setIsPreviewOpen(false);
  }, []);

  useEffect(() => {
    if (!isPreviewOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closePreviewModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPreviewOpen, closePreviewModal]);

  const loadTemplateInfo = useCallback(async () => {
    setTemplateLoading(true);
    try {
      const res = await adminGetCertificateTemplateApi();
      setTemplateInfo(res.data);
    } catch (err) {
      onAuthError(err);
    } finally {
      setTemplateLoading(false);
    }
  }, [onAuthError]);

  const loadCertificates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminListCertificatesApi({ search, status: statusFilter });
      setData(res.data);
    } catch (err) {
      onAuthError(err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, onAuthError]);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  useEffect(() => {
    if (subTab === 'template') {
      loadTemplateInfo();
    }
  }, [subTab, loadTemplateInfo]);

  const handleViewCertificatePdf = async () => {
    setPreviewLoading(true);
    try {
      const objectUrl = await adminFetchCertificateTemplatePdfBlobUrl();
      setPreviewMeta(null);
      setPreviewBlobUrl((prev) => {
        revokePreviewUrl(prev);
        return objectUrl;
      });
      setIsPreviewOpen(true);
    } catch (err) {
      onAuthError(err);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleViewParticipantCertificate = async (cert) => {
    if (!cert?.certificateNumber || !cert?.pdfDownloadToken) return;
    setRowViewingId(cert.participantId || cert.certificateNumber);
    try {
      const objectUrl = await adminFetchBlobUrl(
        `/certificates/${cert.certificateNumber}/pdf?token=${encodeURIComponent(
          cert.pdfDownloadToken
        )}`
      );
      const fullName = `${cert.participant?.surname || ''} ${
        cert.participant?.fullName || ''
      }`
        .replace(/\s+/g, ' ')
        .trim();
      setPreviewMeta({
        title: cert.certificateNumber,
        subtitle: fullName
          ? `${fullName}${cert.participantId ? ` • ${cert.participantId}` : ''}`
          : cert.participantId || '',
        downloadName: `ShankhaNaadam-${cert.certificateNumber}.pdf`,
      });
      setPreviewBlobUrl((prev) => {
        revokePreviewUrl(prev);
        return objectUrl;
      });
      setIsPreviewOpen(true);
    } catch (err) {
      onAuthError(err);
    } finally {
      setRowViewingId('');
    }
  };

  const handleReuploadFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      onToast('error', t('admin.certificates.template.invalidPdfToast'));
      return;
    }

    setUploadingPdf(true);
    try {
      const res = await adminUploadCertificateTemplateApi(file);
      setTemplateInfo(res.data);
      onToast(
        'success',
        res.message || 'Certificate PDF uploaded successfully for participants.'
      );
      if (isPreviewOpen || previewBlobUrl) {
        const refreshedUrl = await adminFetchCertificateTemplatePdfBlobUrl();
        setPreviewBlobUrl((prev) => {
          revokePreviewUrl(prev);
          return refreshedUrl;
        });
      }
    } catch (err) {
      onAuthError(err);
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleResetDefaultPdf = async () => {
    setUploadingPdf(true);
    try {
      const res = await adminResetCertificateTemplateApi();
      setTemplateInfo(res.data);
      onToast('success', res.message || 'Restored default auto-generated Certificate PDF.');
      if (isPreviewOpen || previewBlobUrl) {
        const refreshedUrl = await adminFetchCertificateTemplatePdfBlobUrl();
        setPreviewBlobUrl((prev) => {
          revokePreviewUrl(prev);
          return refreshedUrl;
        });
      }
    } catch (err) {
      onAuthError(err);
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleIssueSingle = async (e) => {
    e.preventDefault();
    if (!singleParticipantId.trim()) return;
    setIssuing(true);
    try {
      const res = await adminIssueCertificateApi(singleParticipantId.trim());
      onToast(
        'success',
        t('admin.certificates.issuedToast', {
          certNo: res.data.certificateNumber,
          id: res.data.participantId,
        })
      );
      setSingleParticipantId('');
      loadCertificates();
    } catch (err) {
      onAuthError(err);
    } finally {
      setIssuing(false);
    }
  };

  const handleBulkIssue = async () => {
    setBulkIssuing(true);
    setBulkResult(null);
    try {
      const res = await adminIssueBulkCertificatesApi();
      const summary = {
        issued: res.data.issuedCount,
        skipped: res.data.skippedCount,
      };
      setBulkResult(summary);
      onToast('success', t('admin.certificates.bulkToast', summary));
      loadCertificates();
    } catch (err) {
      onAuthError(err);
    } finally {
      setBulkIssuing(false);
    }
  };

  const handleIssueParticipantRow = async (participantId) => {
    if (!participantId) return;
    setRowIssuingId(participantId);
    try {
      const res = await adminIssueCertificateApi(participantId);
      onToast(
        'success',
        t('admin.certificates.issuedToast', {
          certNo: res.data.certificateNumber,
          id: res.data.participantId,
        })
      );
      loadCertificates();
    } catch (err) {
      onAuthError(err);
    } finally {
      setRowIssuingId('');
    }
  };

  const handleToggleRevoke = async (cert) => {
    const certId = cert.certificateId || cert._id;
    const nextStatus = cert.status === 'Issued' ? 'Revoked' : 'Issued';
    try {
      await adminUpdateCertificateStatusApi(certId, {
        status: nextStatus,
        revokeReason: nextStatus === 'Revoked' ? 'Revoked by organizer review' : '',
      });
      onToast(
        'success',
        t('admin.certificates.statusToast', {
          certNo: cert.certificateNumber,
          status: nextStatus,
        })
      );
      loadCertificates();
    } catch (err) {
      onAuthError(err);
    }
  };

  const handleReissue = async (cert) => {
    const certId = cert.certificateId || cert._id;
    try {
      const res = await adminReissueCertificateApi(certId);
      onToast('success', `Reissued as ${res.data.certificateNumber} (Rev ${res.data.revision}).`);
      loadCertificates();
    } catch (err) {
      onAuthError(err);
    }
  };

  const handleToggleApproval = async (cert) => {
    const certId = cert.certificateId || cert._id;
    const nextApproval =
      cert.approvalStatus === 'Pending Approval' ? 'Approved' : 'Pending Approval';
    try {
      await adminUpdateCertificateApprovalApi(certId, nextApproval);
      onToast('success', `Approval updated to ${nextApproval}.`);
      loadCertificates();
    } catch (err) {
      onAuthError(err);
    }
  };

  const handleBulkEmailCertificates = async () => {
    setDistributingEmail(true);
    try {
      const res = await adminDistributeCertificatesEmailApi({});
      onToast(
        'success',
        `Distributed certificate emails: ${res.data.sentCount} sent, ${res.data.failedCount} failed.`
      );
      loadCertificates();
    } catch (err) {
      onAuthError(err);
    } finally {
      setDistributingEmail(false);
    }
  };

  const copyVerifyLink = (cert) => {
    const url = `${window.location.origin}/verify-certificate/${cert.verificationCode}`;
    navigator.clipboard?.writeText(url);
    onToast('success', t('admin.certificates.copiedToast', { certNo: cert.certificateNumber }));
  };

  return (
    <div className="mt-6 space-y-5 sm:space-y-6">
      {/* Sub-Tabs inside Certificate Section */}
      <div
        role="tablist"
        aria-label="Certificate management sections"
        className="grid grid-cols-2 gap-2 border-b border-gold-300/40 pb-3 sm:flex sm:flex-wrap"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'registry'}
          onClick={() => setSubTab('registry')}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full px-3 py-2 text-[11px] font-bold uppercase tracking-wider transition sm:px-4 sm:text-xs ${
            subTab === 'registry'
              ? 'bg-gradient-to-r from-maroon-900 via-maroon-800 to-navy-950 text-gold-200 shadow-sm'
              : 'border border-gold-300/60 bg-white text-navy-900 hover:border-gold-500 hover:bg-ivory-50'
          }`}
        >
          <Award className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t('admin.certificates.subTabs.registry')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'template'}
          onClick={() => setSubTab('template')}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full px-3 py-2 text-[11px] font-bold uppercase tracking-wider transition sm:px-4 sm:text-xs ${
            subTab === 'template'
              ? 'bg-gradient-to-r from-maroon-900 via-maroon-800 to-navy-950 text-gold-200 shadow-sm'
              : 'border border-gold-300/60 bg-white text-navy-900 hover:border-gold-500 hover:bg-ivory-50'
          }`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t('admin.certificates.subTabs.template')}</span>
        </button>
      </div>

      {subTab === 'template' ? (
        <div className="rounded-2xl border border-gold-300/60 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-300 bg-gold-100/70 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-maroon-900">
                {t('admin.certificates.template.badge')}
              </span>
              <h3 className="mt-2 font-display text-base font-bold text-navy-950 sm:text-lg">
                {t('admin.certificates.template.title')}
              </h3>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-navy-800/80">
                {t('admin.certificates.template.description')}
              </p>
            </div>

            {templateLoading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-maroon-800" />
            ) : (
              <span
                className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                  templateInfo?.hasCustomPdf
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-navy-950/10 text-navy-900'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {templateInfo?.hasCustomPdf
                    ? t('admin.certificates.template.customActive')
                    : t('admin.certificates.template.defaultActive')}
                </span>
              </span>
            )}
          </div>

          {templateInfo?.hasCustomPdf && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
              <p className="break-words">
                <strong>{t('admin.certificates.template.activeFile')}</strong> {templateInfo.originalName}{' '}
                <span className="text-emerald-800/80">
                  ({Math.max(1, Math.round((templateInfo.size || 0) / 1024))} KB)
                </span>
              </p>
              {templateInfo.uploadedAt && (
                <p className="mt-0.5 text-[11px] text-emerald-800/85">
                  {t('admin.certificates.template.uploadedBy', {
                    name: templateInfo.uploadedByName || 'Admin',
                    date: new Date(templateInfo.uploadedAt).toLocaleString('en-IN'),
                  })}
                </p>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleReuploadFileChange}
            className="hidden"
          />

          <div className="mt-5 grid grid-cols-1 gap-3 sm:mt-6 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              disabled={previewLoading}
              onClick={handleViewCertificatePdf}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-navy-950 px-6 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-gold-200 shadow-sm transition hover:bg-navy-800 disabled:opacity-60 sm:w-auto"
            >
              {previewLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              <span>
                {previewLoading
                  ? t('admin.certificates.template.loadingViewBtn')
                  : t('admin.certificates.template.viewBtn')}
              </span>
            </button>

            <button
              type="button"
              disabled={uploadingPdf}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-maroon-900 px-6 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-gold-200 shadow-sm transition hover:bg-maroon-800 disabled:opacity-60 sm:w-auto"
            >
              {uploadingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>
                {uploadingPdf
                  ? t('admin.certificates.template.uploadingBtn')
                  : t('admin.certificates.template.reuploadBtn')}
              </span>
            </button>

            {templateInfo?.hasCustomPdf && (
              <button
                type="button"
                disabled={uploadingPdf}
                onClick={handleResetDefaultPdf}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full border border-ivory-300 bg-ivory-50 px-4 py-2 text-xs font-semibold text-navy-900 transition hover:border-maroon-700/40 hover:bg-white disabled:opacity-60 sm:w-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('admin.certificates.template.restoreBtn')}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Palette-Unified KPI Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            {[
              {
                label: t('admin.certificates.kpis.eligible'),
                val: data.summary.eligibleAttendedCount,
                icon: Users,
                cardClass:
                  'border-[#C49B43]/55 bg-gradient-to-br from-white via-[#F7F1E5] to-[#E8D5B5]/60',
                barClass: 'from-[#C49B43] via-[#8A5A2A] to-[#71352D]',
                badgeClass: 'bg-[#E8D5B5] text-[#71352D] ring-1 ring-[#C49B43]/40',
                valClass: 'text-[#361E13]',
              },
              {
                label: t('admin.certificates.kpis.issued'),
                val: data.summary.issuedCount,
                icon: CheckCircle2,
                cardClass:
                  'border-[#C49B43]/55 bg-gradient-to-br from-white via-[#F7F1E5] to-[#E8D5B5]/50',
                barClass: 'from-[#8A5A2A] via-[#C49B43] to-[#71352D]',
                badgeClass: 'bg-[#C49B43]/25 text-[#361E13] ring-1 ring-[#C49B43]/40',
                valClass: 'text-[#361E13]',
              },
              {
                label: t('admin.certificates.kpis.pending'),
                val: data.summary.pendingIssuanceCount,
                icon: Sparkles,
                cardClass:
                  'border-[#C49B43]/55 bg-gradient-to-br from-white via-[#F7F1E5] to-[#E8D5B5]/70',
                barClass: 'from-[#8A5A2A] via-[#C49B43] to-[#E8D5B5]',
                badgeClass: 'bg-[#8A5A2A]/15 text-[#8A5A2A] ring-1 ring-[#8A5A2A]/25',
                valClass: 'text-[#361E13]',
              },
              {
                label: t('admin.certificates.kpis.revoked'),
                val: data.summary.revokedCount,
                icon: ShieldAlert,
                cardClass:
                  'border-[#71352D]/35 bg-gradient-to-br from-white via-[#F7F1E5] to-[#E8D5B5]/45',
                barClass: 'from-[#71352D] via-[#8A5A2A] to-[#C49B43]',
                badgeClass: 'bg-[#71352D]/15 text-[#71352D] ring-1 ring-[#71352D]/25',
                valClass: 'text-[#71352D]',
              },
            ].map(({ label, val, icon: KpiIcon, cardClass, barClass, badgeClass, valClass }) => (
              <div
                key={label}
                className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${cardClass}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${barClass}`}
                />
                <p className="pt-0.5 text-[10px] font-bold uppercase tracking-wider text-maroon-900/85 sm:text-[11px]">
                  {label}
                </p>
                <div className="mt-2 flex items-end justify-between gap-2">
                  <p className={`font-display text-xl font-extrabold tabular-nums sm:text-2xl ${valClass}`}>
                    {val}
                  </p>
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl sm:h-8 sm:w-8 ${badgeClass}`}
                  >
                    <KpiIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Batch + Individual Issuance + Email Distribution Controls */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Prominent One-Click Bulk Issuance Card */}
            <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/60 bg-gradient-to-br from-[#361E13] via-[#461E19] to-[#71352D] p-4 text-[#F7F1E5] shadow-card sm:p-5 lg:col-span-7">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#C49B43] via-[#E8D5B5] to-[#8A5A2A]"
              />
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/40 bg-[#C49B43]/15 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#E8D5B5]">
                    <Sparkles className="h-3 w-3 text-[#C49B43]" />
                    <span>{t('admin.certificates.batchBadge')}</span>
                  </span>
                  <h3 className="font-display text-base font-bold text-white sm:text-lg">
                    {t('admin.certificates.batchTitle')}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#E8D5B5]/85">
                    {t('admin.certificates.eligibilityNote')}
                  </p>

                  {/* Status Breakdown Pills */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#C49B43]/45 bg-[#8A5A2A]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#F7F1E5]">
                      <span>{t('admin.certificates.eligiblePill')}:</span>
                      <strong className="tabular-nums">{data.summary.eligibleAttendedCount}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E8D5B5]/40 bg-[#F7F1E5]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F7F1E5]">
                      <span>{t('admin.certificates.issuedPill')}:</span>
                      <strong className="tabular-nums">{data.summary.issuedCount}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#C49B43]/45 bg-[#C49B43]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#E8D5B5]">
                      <span>{t('admin.certificates.pendingPill')}:</span>
                      <strong className="tabular-nums">{data.summary.pendingIssuanceCount}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#F7F1E5]">
                      <span>1-Day / Not Eligible:</span>
                      <strong className="tabular-nums">{data.summary.notYetEligibleCount ?? 0}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E8D5B5]/40 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#F7F1E5]">
                      <span>Downloads:</span>
                      <strong className="tabular-nums">{data.summary.totalDownloadsCount ?? 0}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
                  <button
                    type="button"
                    disabled={bulkIssuing || issuing || data.summary.pendingIssuanceCount === 0}
                    onClick={handleBulkIssue}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#C49B43] to-[#E8D5B5] px-5 py-2 font-display text-xs font-extrabold uppercase tracking-wider text-[#361E13] shadow-lg transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    {bulkIssuing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Award className="h-4 w-4" />
                    )}
                    <span>
                      {t('admin.certificates.bulkBtn', {
                        count: data.summary.pendingIssuanceCount,
                      })}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={distributingEmail || data.summary.issuedCount === 0}
                    onClick={handleBulkEmailCertificates}
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full border border-[#C49B43]/60 bg-[#71352D] px-4 py-1.5 text-[11px] font-bold text-[#F7F1E5] hover:brightness-110 disabled:opacity-50 sm:w-auto"
                  >
                    {distributingEmail ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5 text-[#E8D5B5]" />
                    )}
                    <span>Bulk Email Certificates</span>
                  </button>

                  {data.summary.pendingIssuanceCount === 0 &&
                    data.summary.eligibleAttendedCount > 0 && (
                      <span className="inline-flex items-center justify-center gap-1 rounded-full border border-[#C49B43]/40 bg-[#C49B43]/15 px-3 py-1 text-[10px] font-semibold text-[#E8D5B5]">
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        <span>{t('admin.certificates.allIssuedBadge')}</span>
                      </span>
                    )}
                </div>
              </div>

              {bulkResult && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3.5 py-2 text-xs text-emerald-100">
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                    <span>{t('admin.certificates.bulkToast', bulkResult)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setBulkResult(null)}
                    aria-label="Dismiss"
                    className="rounded-full p-1 text-emerald-200 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Individual Participant Certificate Issuance Card */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-white via-ivory-50 to-indigo-50/70 p-4 shadow-sm sm:p-5 lg:col-span-5">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-navy-900 via-indigo-600 to-gold-500"
              />
              <div>
                <h3 className="font-display text-sm font-bold text-navy-950">
                  {t('admin.certificates.singleTitle')}
                </h3>
                <p className="mt-1 text-[11px] text-navy-700/75">
                  {t('admin.certificates.issuePlaceholder')}
                </p>
              </div>

              <form
                onSubmit={handleIssueSingle}
                className="mt-3 flex flex-col gap-2.5 sm:flex-row"
              >
                <input
                  type="text"
                  value={singleParticipantId}
                  onChange={(e) => setSingleParticipantId(e.target.value)}
                  placeholder={t('admin.certificates.issuePlaceholder')}
                  className="min-h-[44px] flex-1 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs uppercase text-navy-950 placeholder:text-navy-700/45 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <button
                  type="submit"
                  disabled={issuing || bulkIssuing}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-navy-950 via-indigo-900 to-maroon-900 px-4 py-2 text-xs font-bold text-gold-200 shadow-sm transition hover:opacity-95 disabled:opacity-60"
                >
                  {issuing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Award className="h-3.5 w-3.5" />
                  )}
                  <span>{t('admin.certificates.issueBtn')}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Present Participants Roster & Certificate Registry */}
          {(() => {
            const rosterItems = data.presentParticipants ?? data.items ?? [];
            const renderStatusBadge = (status) => {
              if (status === 'Issued') {
                return (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>{t('admin.certificates.issuedOption')}</span>
                  </span>
                );
              }
              if (status === 'Revoked') {
                return (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                    <ShieldAlert className="h-3 w-3" />
                    <span>{t('admin.certificates.revokedOption')}</span>
                  </span>
                );
              }
              if (status === 'Partial (1 Day)') {
                return (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                    <ShieldAlert className="h-3 w-3" />
                    <span>Partial (1/2 Days)</span>
                  </span>
                );
              }
              return (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                  <Sparkles className="h-3 w-3" />
                  <span>{t('admin.certificates.pendingOption')}</span>
                </span>
              );
            };

            return (
              <div className="overflow-hidden rounded-2xl border border-gold-300/60 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-ivory-200 bg-gradient-to-r from-ivory-50 via-white to-gold-50/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <h3 className="font-display text-sm font-bold text-navy-950">
                    {t('admin.certificates.rosterTitle', { count: rosterItems.length })}
                  </h3>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t('admin.certificates.searchPlaceholder')}
                      className="min-h-[40px] w-full rounded-xl border border-gold-300/60 bg-white px-3 py-1.5 text-xs focus:border-gold-500 focus:outline-none sm:w-64"
                    />
                    <div className="flex gap-2">
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="min-h-[40px] flex-1 rounded-xl border border-gold-300/60 bg-white px-3 py-1.5 text-xs sm:flex-none"
                      >
                        <option value="">{t('admin.certificates.allStatuses')}</option>
                        <option value="Pending">{t('admin.certificates.pendingOption')}</option>
                        <option value="Issued">{t('admin.certificates.issuedOption')}</option>
                        <option value="Revoked">{t('admin.certificates.revokedOption')}</option>
                      </select>
                      <button
                        type="button"
                        onClick={loadCertificates}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-navy-950 px-3 text-gold-200 hover:bg-navy-800"
                        aria-label={t('admin.certificates.searchPlaceholder')}
                      >
                        <Search className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Mobile Card Layout (< md) */}
                <div className="divide-y divide-ivory-200 md:hidden">
                  {loading ? (
                    <div className="py-10 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-maroon-800" />
                    </div>
                  ) : rosterItems.length === 0 ? (
                    <div className="p-6 text-center text-xs text-navy-700/70">
                      {t('admin.certificates.noPresentEmpty')}
                    </div>
                  ) : (
                    rosterItems.map((c) => {
                      const isPending = c.status !== 'Issued' && c.status !== 'Revoked';
                      const canIssue = isPending && c.eligibleForCertificate !== false;
                      const hasCert = Boolean(c.certificateNumber);
                      return (
                        <div key={`${c.participantId}_${c._id}`} className="space-y-3 p-4 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p
                                className={`font-display font-bold ${
                                  hasCert ? 'text-maroon-900' : 'text-amber-800'
                                }`}
                              >
                                {c.certificateNumber || t('admin.certificates.notIssuedYet')}
                              </p>
                              <p className="mt-0.5 font-semibold text-navy-950">
                                {c.participant?.surname} {c.participant?.fullName}
                              </p>
                              <p className="text-[11px] text-navy-700/75">
                                {c.participantId} &bull; {c.participant?.district},{' '}
                                {c.participant?.state}
                              </p>
                            </div>
                            {renderStatusBadge(c.status)}
                          </div>

                          <div className="rounded-xl bg-ivory-50 p-2.5 text-[11px]">
                            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-navy-700/65">
                              {t('admin.certificates.attendedMobileLabel')}
                            </span>
                            {(c.attendedDates || []).length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {(c.attendedDates || []).map((d) => (
                                  <span
                                    key={d}
                                    className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-900"
                                  >
                                    {d}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="font-medium text-navy-700/70">—</span>
                            )}
                          </div>

                          <div className={isPending ? 'flex' : 'grid grid-cols-2 gap-2'}>
                            {isPending ? (
                              canIssue ? (
                                <button
                                  type="button"
                                  disabled={
                                    rowIssuingId === c.participantId || bulkIssuing || issuing
                                  }
                                  onClick={() => handleIssueParticipantRow(c.participantId)}
                                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-gold-400 via-saffron-400 to-amber-300 px-3 py-1.5 text-[11px] font-bold text-navy-950 shadow-sm hover:from-gold-300 hover:to-saffron-300 disabled:opacity-60"
                                >
                                  {rowIssuingId === c.participantId ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Award className="h-3.5 w-3.5" />
                                  )}
                                  <span>{t('admin.certificates.issueNowBtn')}</span>
                                </button>
                              ) : (
                                <span className="inline-flex min-h-[36px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px] font-semibold text-slate-600">
                                  Requires Both Event Days
                                </span>
                              )
                            ) : (
                              <>
                                {c.status === 'Issued' && (
                                  <button
                                    type="button"
                                    disabled={
                                      rowViewingId === (c.participantId || c.certificateNumber)
                                    }
                                    onClick={() => handleViewParticipantCertificate(c)}
                                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-navy-200 bg-navy-50/80 px-3 py-1.5 text-[11px] font-semibold text-navy-950 hover:bg-navy-100 disabled:opacity-60"
                                  >
                                    {rowViewingId === (c.participantId || c.certificateNumber) ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin text-navy-800" />
                                    ) : (
                                      <Eye className="h-3.5 w-3.5 text-navy-800" />
                                    )}
                                    <span>{t('admin.certificates.viewBtn')}</span>
                                  </button>
                                )}
                                {c.status === 'Issued' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      adminDownloadBlob(
                                        `/certificates/${c.certificateNumber}/pdf?token=${encodeURIComponent(
                                          c.pdfDownloadToken
                                        )}`,
                                        `ShankhaNaadam-${c.certificateNumber}.pdf`
                                      )
                                    }
                                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-gold-400 bg-gold-50/70 px-3 py-1.5 text-[11px] font-semibold text-amber-950 hover:bg-gold-100"
                                  >
                                    <Download className="h-3.5 w-3.5 text-saffron-700" />
                                    <span>{t('admin.certificates.pdfBtn')}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => copyVerifyLink(c)}
                                  className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-1.5 text-[11px] font-semibold text-indigo-950 hover:bg-indigo-100"
                                >
                                  <Copy className="h-3.5 w-3.5 text-indigo-700" />
                                  <span>{t('admin.certificates.qrLinkBtn')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleRevoke(c)}
                                  className={`inline-flex min-h-[40px] items-center justify-center rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition ${
                                    c.status === 'Issued'
                                      ? 'border-rose-300 bg-rose-50/70 text-rose-900 hover:bg-rose-700 hover:text-white'
                                      : 'border-emerald-300 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-700 hover:text-white'
                                  }`}
                                >
                                  {c.status === 'Issued'
                                    ? t('admin.certificates.revoke')
                                    : t('admin.certificates.restore')}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-navy-950 text-[11px] uppercase tracking-wider text-gold-200">
                      <tr>
                        <th className="px-4 py-3">{t('admin.certificates.columns.certNo')}</th>
                        <th className="px-4 py-3">{t('admin.certificates.columns.participant')}</th>
                        <th className="px-4 py-3">
                          {t('admin.certificates.columns.attendedDates')}
                        </th>
                        <th className="px-4 py-3">{t('admin.certificates.columns.status')}</th>
                        <th className="px-4 py-3 text-right">
                          {t('admin.certificates.columns.actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ivory-200">
                      {loading ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center">
                            <Loader2 className="mx-auto h-5 w-5 animate-spin text-maroon-800" />
                          </td>
                        </tr>
                      ) : rosterItems.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-navy-700/70">
                            {t('admin.certificates.noPresentEmpty')}
                          </td>
                        </tr>
                      ) : (
                        rosterItems.map((c) => {
                          const isPending = c.status !== 'Issued' && c.status !== 'Revoked';
                          const canIssue = isPending && c.eligibleForCertificate !== false;
                          const hasCert = Boolean(c.certificateNumber);
                          return (
                            <tr
                              key={`${c.participantId}_${c._id}`}
                              className="transition hover:bg-ivory-50/80"
                            >
                              <td className="px-4 py-3 font-display font-bold">
                                {hasCert ? (
                                  <span className="text-maroon-900">{c.certificateNumber}</span>
                                ) : (
                                  <span className="text-[11px] font-semibold italic text-amber-800">
                                    {t('admin.certificates.notIssuedYet')}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-navy-950">
                                  {c.participant?.surname} {c.participant?.fullName}
                                </p>
                                <p className="text-[11px] text-navy-700/75">
                                  {c.participantId} &bull; {c.participant?.district},{' '}
                                  {c.participant?.state}
                                </p>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-1">
                                  {(c.attendedDates || []).map((d) => (
                                    <span
                                      key={d}
                                      className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-900"
                                    >
                                      {d}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="px-4 py-3">{renderStatusBadge(c.status)}</td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-2">
                                  {isPending ? (
                                    canIssue ? (
                                      <button
                                        type="button"
                                        disabled={
                                          rowIssuingId === c.participantId || bulkIssuing || issuing
                                        }
                                        onClick={() => handleIssueParticipantRow(c.participantId)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-gold-400 via-saffron-400 to-amber-300 px-3 py-1.5 text-[11px] font-bold text-navy-950 shadow-sm hover:from-gold-300 hover:to-saffron-300 disabled:opacity-60"
                                      >
                                        {rowIssuingId === c.participantId ? (
                                          <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                          <Award className="h-3 w-3" />
                                        )}
                                        <span>{t('admin.certificates.issueNowBtn')}</span>
                                      </button>
                                    ) : (
                                      <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                                        Needs 2/2 Days
                                      </span>
                                    )
                                  ) : (
                                    <>
                                      {c.status === 'Issued' && (
                                        <button
                                          type="button"
                                          disabled={
                                            rowViewingId ===
                                            (c.participantId || c.certificateNumber)
                                          }
                                          onClick={() => handleViewParticipantCertificate(c)}
                                          className="inline-flex items-center gap-1 rounded-lg border border-navy-200 bg-navy-50/80 px-2.5 py-1 text-[11px] font-semibold text-navy-950 hover:bg-navy-100 disabled:opacity-60"
                                        >
                                          {rowViewingId ===
                                          (c.participantId || c.certificateNumber) ? (
                                            <Loader2 className="h-3 w-3 animate-spin text-navy-800" />
                                          ) : (
                                            <Eye className="h-3 w-3 text-navy-800" />
                                          )}
                                          <span>{t('admin.certificates.viewBtn')}</span>
                                        </button>
                                      )}
                                      {c.status === 'Issued' && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            adminDownloadBlob(
                                              `/certificates/${c.certificateNumber}/pdf?token=${encodeURIComponent(
                                                c.pdfDownloadToken
                                              )}`,
                                              `ShankhaNaadam-${c.certificateNumber}.pdf`
                                            )
                                          }
                                          className="inline-flex items-center gap-1 rounded-lg border border-gold-400 bg-gold-50/70 px-2.5 py-1 text-[11px] font-semibold text-amber-950 hover:bg-gold-100"
                                        >
                                          <Download className="h-3 w-3 text-saffron-700" />
                                          <span>{t('admin.certificates.pdfBtn')}</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => copyVerifyLink(c)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#C49B43]/50 bg-[#F7F1E5] px-2.5 py-1 text-[11px] font-semibold text-[#361E13] hover:bg-[#E8D5B5]"
                                      >
                                        <Copy className="h-3 w-3 text-[#8A5A2A]" />
                                        <span>{t('admin.certificates.qrLinkBtn')}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleApproval(c)}
                                        className="rounded-lg border border-[#C49B43]/60 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#8A5A2A] hover:bg-[#F7F1E5]"
                                      >
                                        {c.approvalStatus === 'Pending Approval' ? 'Approve' : 'Approved'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleReissue(c)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#8A5A2A]/40 bg-[#F7F1E5] px-2.5 py-1 text-[11px] font-semibold text-[#361E13] hover:bg-[#E8D5B5]"
                                      >
                                        <RefreshCw className="h-3 w-3" />
                                        <span>Reissue</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleRevoke(c)}
                                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                          c.status === 'Issued'
                                            ? 'border-[#71352D]/40 bg-[#F7F1E5] text-[#71352D] hover:bg-[#71352D] hover:text-white'
                                            : 'border-[#8A5A2A]/40 bg-[#E8D5B5] text-[#361E13] hover:bg-[#8A5A2A] hover:text-white'
                                        }`}
                                      >
                                        {c.status === 'Issued'
                                          ? t('admin.certificates.revoke')
                                          : t('admin.certificates.restore')}
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Failed Certificate Email Delivery Reports */}
                {(data.failedDeliveries || []).length > 0 && (
                  <div className="border-t border-[#E8D5B5] bg-[#F7F1E5]/70 p-4">
                    <h4 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#71352D]">
                      <Mail className="h-4 w-4" />
                      Failed Certificate Delivery Reports ({data.failedDeliveries.length})
                    </h4>
                    <div className="mt-2.5 space-y-2 text-xs">
                      {data.failedDeliveries.map((fd) => (
                        <div
                          key={fd._id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#71352D]/30 bg-white px-3 py-2"
                        >
                          <div>
                            <p className="font-bold text-[#361E13]">
                              {fd.participantId} &bull; {fd.recipientEmail}
                            </p>
                            <p className="text-[11px] text-[#71352D]">
                              {fd.status}: {fd.bounceReason || fd.errorMessage}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminRetryEmailApi(fd._id);
                              loadCertificates();
                            }}
                            className="rounded-full bg-[#71352D] px-3 py-1 text-[11px] font-bold text-[#F7F1E5]"
                          >
                            Retry Email
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </>
      )}

      {/* Popup Modal for Viewing Certificate PDF */}
      {isPreviewOpen &&
        previewBlobUrl &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cert-pdf-modal-title"
            onClick={closePreviewModal}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-navy-950/85 p-2 backdrop-blur-sm sm:p-6"
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-2xl border border-gold-300/60 bg-white shadow-elevated sm:max-w-4xl sm:rounded-3xl"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2.5 border-b border-gold-300/30 bg-navy-950 px-3.5 py-2.5 text-ivory-50 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h4
                  id="cert-pdf-modal-title"
                  className="truncate font-display text-xs font-bold uppercase tracking-wider text-gold-200 sm:text-base"
                >
                  {previewMeta?.title || t('admin.certificates.template.previewTitle')}
                </h4>
                <p className="truncate text-[10px] text-ivory-200/75 sm:text-[11px]">
                  {previewMeta?.subtitle ||
                    (templateInfo?.hasCustomPdf && templateInfo?.originalName
                      ? templateInfo.originalName
                      : t('admin.certificates.template.defaultSubtitle'))}
                </p>
              </div>

              <button
                type="button"
                onClick={closePreviewModal}
                aria-label={t('admin.certificates.template.closePreview')}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gold-300/40 bg-white/10 text-gold-200 transition hover:bg-white/20 hover:text-white focus:outline-none focus:ring-2 focus:ring-gold-300 sm:h-9 sm:w-9"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Compact Mobile-Friendly Pinch-to-Zoom PDF Viewer */}
            <PinchZoomPdfPreview
              blobUrl={previewBlobUrl}
              title={t('admin.certificates.template.previewTitle')}
            />

            {/* Responsive Modal Footer (Mobile-friendly actions + Close button) */}
            <div className="flex flex-col gap-2 border-t border-ivory-200 bg-white px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3">
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <a
                  href={previewBlobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full border border-navy-900/20 bg-ivory-50 px-3 py-1.5 text-[11px] font-semibold text-navy-950 hover:bg-ivory-100 sm:min-h-[40px] sm:px-4 sm:text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t('admin.certificates.template.openTab')}</span>
                </a>
                <a
                  href={previewBlobUrl}
                  download={
                    previewMeta?.downloadName ||
                    templateInfo?.originalName ||
                    'ShankhaNaadam-Certificate.pdf'
                  }
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full bg-gold-400 px-3 py-1.5 text-[11px] font-bold text-navy-950 hover:bg-gold-300 sm:min-h-[40px] sm:px-4 sm:text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('admin.certificates.template.download')}</span>
                </a>
              </div>

              <button
                type="button"
                onClick={closePreviewModal}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-maroon-900 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gold-200 transition hover:bg-maroon-800 sm:min-h-[42px] sm:w-auto sm:px-5 sm:py-2 sm:text-xs"
              >
                <X className="h-3.5 w-3.5" />
                <span>{t('admin.certificates.template.closePreview')}</span>
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
