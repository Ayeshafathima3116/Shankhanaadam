import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PageBanner from '../components/PageBanner';
import {
  downloadPdfBlob,
  lookupParticipantCertificateApi,
} from '../services/api';
import {
  CERTIFICATE_LOCK_BADGE,
  CERTIFICATE_LOCK_MESSAGE,
  isCertificateDownloadEnabled,
} from '../utils/certificateRelease';

export default function CertificatePage() {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    participantId: '',
    fullName: '',
    mobileNumber: '',
    dateOfBirth: '',
  });
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [certResult, setCertResult] = useState(null);
  const certDownloadEnabled = isCertificateDownloadEnabled();

  const handleFieldChange = (field, value) => {
    if (!certDownloadEnabled) return;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg('');
    if (certResult) setCertResult(null);
  };

  const handleFindCertificate = async (e) => {
    e.preventDefault();
    if (!certDownloadEnabled || loading) return;

    const participantId = form.participantId.trim().toUpperCase();
    const certificateName = form.fullName.trim();
    const mobileNumber = form.mobileNumber.replace(/\D/g, '');
    const dateOfBirth = form.dateOfBirth.trim();

    if (!participantId || certificateName.length < 2 || !/^\d{10}$/.test(mobileNumber) || !dateOfBirth) {
      setErrorMsg(
        'Participant ID, Full Name (minimum 2 characters), 10-digit Mobile Number, and Date of Birth are all required.'
      );
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setCertResult(null);

    try {
      const res = await lookupParticipantCertificateApi({
        participantId,
        certificateName,
        mobileNumber,
        dateOfBirth,
      });
      setCertResult(res.data);
    } catch (err) {
      setErrorMsg(err.message || t('verify.lookupErrorFallback'));
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!certResult?.pdfDownloadUrl || downloading) return;
    setDownloading(true);
    try {
      await downloadPdfBlob(
        certResult.pdfDownloadUrl,
        `ShankhaNaadam-${certResult.certificateNumber || 'Certificate'}.pdf`
      );
    } catch (err) {
      setErrorMsg(err.message || t('registration.sidebar.certDownloadError'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <PageBanner
        eyebrow={t('certificatePage.banner.eyebrow')}
        title={t('certificatePage.banner.title')}
        subtitle={t('certificatePage.banner.subtitle')}
        currentPage={t('certificatePage.banner.breadcrumb')}
      />

      <section className="section-padding bg-gradient-to-b from-ivory-50 via-[#fbf3df] to-ivory-100 bg-temple-lattice bg-lattice">
        <div className="section-container">
          <div className="mx-auto max-w-xl">
            <div className="relative overflow-hidden rounded-3xl border border-[#C49B43]/60 bg-[#FBF6ED] p-6 shadow-elevated sm:p-8">
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]"
              />

              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8D5B5] pb-4 pt-1">
                <div className="flex items-start gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#461E19] text-[#F2DFB0] shadow-sm">
                    <Award className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold uppercase tracking-wider text-[#361E13] sm:text-lg">
                      {t('verify.downloadTitle')}
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#4D2B1B]/75">
                      {t('verify.downloadSubtitle')}
                    </p>
                  </div>
                </div>
                {!certDownloadEnabled && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/50 bg-[#E8D5B5]/70 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#71352D]">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    <span>{t('verify.lockBadge', { defaultValue: CERTIFICATE_LOCK_BADGE })}</span>
                  </span>
                )}
              </div>

              {!certDownloadEnabled && (
                <div
                  className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#C49B43]/55 bg-[#E8D5B5]/45 p-3.5 text-xs font-semibold text-[#71352D]"
                  role="status"
                >
                  <Lock className="h-4 w-4 shrink-0 text-[#8A5A2A]" aria-hidden="true" />
                  <span>{t('verify.lockMessage', { defaultValue: CERTIFICATE_LOCK_MESSAGE })}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  className="mt-4 rounded-xl border border-red-300 bg-red-50/90 p-3.5 text-xs font-medium text-red-600"
                  role="alert"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleFindCertificate} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="cert-participant-id"
                    className="block text-xs font-bold uppercase tracking-wider text-[#361E13]"
                  >
                    {t('verify.idLabel')} <span className="text-[#C49B43]">*</span>
                  </label>
                  <input
                    id="cert-participant-id"
                    type="text"
                    required
                    disabled={!certDownloadEnabled}
                    value={form.participantId}
                    onChange={(e) => handleFieldChange('participantId', e.target.value)}
                    placeholder={t('verify.idPlaceholder')}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#C49B43]/50 bg-[#F7F1E5]/70 px-3.5 text-sm uppercase text-[#361E13] placeholder:text-[#8A5A2A]/50 focus:border-[#C49B43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C49B43]/30 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cert-full-name"
                    className="block text-xs font-bold uppercase tracking-wider text-[#361E13]"
                  >
                    FULL NAME <span className="font-semibold normal-case text-[#71352D]">(The same name will be printed on the certificate)</span> <span className="text-[#C49B43]">*</span>
                  </label>
                  <input
                    id="cert-full-name"
                    type="text"
                    required
                    disabled={!certDownloadEnabled}
                    value={form.fullName}
                    onChange={(e) =>
                      handleFieldChange('fullName', e.target.value.replace(/\d/g, ''))
                    }
                    placeholder="Enter your full name for certificate"
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#C49B43]/50 bg-[#F7F1E5]/70 px-3.5 text-sm text-[#361E13] placeholder:text-[#8A5A2A]/50 focus:border-[#C49B43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C49B43]/30 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cert-mobile-number"
                    className="block text-xs font-bold uppercase tracking-wider text-[#361E13]"
                  >
                    {t('verify.mobileLabel')} <span className="text-[#C49B43]">*</span>
                  </label>
                  <input
                    id="cert-mobile-number"
                    type="tel"
                    inputMode="numeric"
                    required
                    disabled={!certDownloadEnabled}
                    maxLength={10}
                    value={form.mobileNumber}
                    onChange={(e) =>
                      handleFieldChange('mobileNumber', e.target.value.replace(/\D/g, ''))
                    }
                    placeholder={t('verify.mobilePlaceholder')}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#C49B43]/50 bg-[#F7F1E5]/70 px-3.5 text-sm text-[#361E13] placeholder:text-[#8A5A2A]/50 focus:border-[#C49B43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C49B43]/30 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cert-dob"
                    className="block text-xs font-bold uppercase tracking-wider text-[#361E13]"
                  >
                    {t('verify.dobLabel')} <span className="text-[#C49B43]">*</span>
                  </label>
                  <input
                    id="cert-dob"
                    type="date"
                    required
                    disabled={!certDownloadEnabled}
                    value={form.dateOfBirth}
                    onChange={(e) => handleFieldChange('dateOfBirth', e.target.value)}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#C49B43]/50 bg-[#F7F1E5]/70 px-3.5 text-sm text-[#361E13] focus:border-[#C49B43] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C49B43]/30 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!certDownloadEnabled || loading}
                  aria-disabled={!certDownloadEnabled || loading}
                  title={!certDownloadEnabled ? CERTIFICATE_LOCK_MESSAGE : undefined}
                  className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 font-display text-xs font-bold uppercase tracking-[0.18em] transition ${
                    certDownloadEnabled
                      ? 'bg-[#461E19] text-[#F2DFB0] shadow-card hover:bg-[#5A2821] disabled:opacity-70'
                      : 'cursor-not-allowed border border-[#C49B43]/35 bg-[#E8D5B5]/70 text-[#71352D]/60'
                  }`}
                >
                  {!certDownloadEnabled ? (
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  ) : loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  <span>{t('verify.findBtn')}</span>
                </button>
              </form>

              {certResult && (
                <div className="mt-6 rounded-2xl border border-[#C49B43]/60 bg-white p-5 text-sm shadow-sm">
                  <div className="flex items-center gap-2 text-[#8A5A2A]">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#C49B43]" />
                    <p className="font-display text-sm font-bold text-[#71352D]">
                      {t('verify.certReady', { certNo: certResult.certificateNumber })}
                    </p>
                  </div>
                  <p className="mt-1.5 text-xs text-[#4D2B1B]/85">
                    {certResult.participantName} &bull; {t('verify.attendedPrefix')}{' '}
                    {(certResult.attendedDates || []).join(', ')}
                  </p>
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={handleDownloadPdf}
                    className="btn-gold mt-4 w-full"
                  >
                    {downloading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span>{t('verify.downloadPdfBtn')}</span>
                  </button>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8D5B5] pt-4 text-xs">
                <Link
                  to="/participant-portal"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#71352D] hover:text-[#361E13]"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{t('certificatePage.checkStatusCta')}</span>
                </Link>
                <Link
                  to="/verify-certificate"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#361E13] hover:text-[#71352D]"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#8A5A2A]" />
                  <span>{t('certificatePage.verifyQrCta')}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
