import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  QrCode,
  Search,
  ShieldCheck,
  ShieldAlert,
  Download,
  Award,
  Loader2,
  Lock,
  Calendar,
  MapPin,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PageBanner from '../components/PageBanner';
import {
  downloadPdfBlob,
  lookupParticipantCertificateApi,
  verifyCertificatePublicApi,
} from '../services/api';
import {
  CERTIFICATE_LOCK_BADGE,
  CERTIFICATE_LOCK_MESSAGE,
  isCertificateDownloadEnabled,
} from '../utils/certificateRelease';

export default function VerifyCertificatePage() {
  const { t } = useTranslation();
  const { code: routeCode } = useParams();
  const navigate = useNavigate();

  const [mode, setMode] = useState('verify'); // 'verify' | 'download'
  const [queryCode, setQueryCode] = useState(routeCode || '');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifyError, setVerifyError] = useState('');

  // Participant self-service download lookup
  const [lookupForm, setLookupForm] = useState({
    participantId: '',
    mobileNumber: '',
    dateOfBirth: '',
  });
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const certDownloadEnabled = isCertificateDownloadEnabled();

  const runVerification = useCallback(async (codeToVerify) => {
    const clean = String(codeToVerify || '').trim();
    if (!clean) return;
    setVerifying(true);
    setVerifyError('');
    setVerifyResult(null);
    try {
      const res = await verifyCertificatePublicApi(clean);
      setVerifyResult(res.data);
    } catch (err) {
      setVerifyError(
        err.message || t('verify.notVerifiedFallback')
      );
    } finally {
      setVerifying(false);
    }
  }, []);

  useEffect(() => {
    if (routeCode) {
      setMode('verify');
      setQueryCode(routeCode);
      runVerification(routeCode);
    }
  }, [routeCode, runVerification]);

  const handleVerifySubmit = (e) => {
    e.preventDefault();
    const clean = queryCode.trim().toUpperCase();
    if (!clean) return;
    navigate(`/verify-certificate/${encodeURIComponent(clean)}`);
  };

  const handleLookupSubmit = async (e) => {
    e.preventDefault();
    if (!certDownloadEnabled || lookupLoading) return;
    setLookupLoading(true);
    setLookupError('');
    setLookupResult(null);
    try {
      const res = await lookupParticipantCertificateApi({
        participantId: lookupForm.participantId.trim(),
        mobileNumber: lookupForm.mobileNumber.trim(),
        dateOfBirth: lookupForm.dateOfBirth,
      });
      setLookupResult(res.data);
    } catch (err) {
      setLookupError(err.message || t('verify.lookupErrorFallback'));
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <>
      <PageBanner
        eyebrow={t('verify.banner.eyebrow')}
        title={t('verify.banner.title')}
        subtitle={t('verify.banner.subtitle')}
        currentPage={t('verify.banner.breadcrumb')}
      />

      <section className="section-padding bg-ivory-50">
        <div className="section-container">
          {/* Mode Switcher */}
          <div className="mx-auto flex max-w-xl justify-center gap-3">
            <button
              type="button"
              onClick={() => setMode('verify')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full border px-5 py-3 text-xs font-bold uppercase tracking-wider transition ${
                mode === 'verify'
                  ? 'border-maroon-900 bg-maroon-900 text-gold-200 shadow-card'
                  : 'border-gold-300/60 bg-white text-navy-900 hover:border-gold-500'
              }`}
            >
              <QrCode className="h-4 w-4" />
              <span>{t('verify.modes.verify')}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('download')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full border px-5 py-3 text-xs font-bold uppercase tracking-wider transition ${
                mode === 'download'
                  ? 'border-maroon-900 bg-maroon-900 text-gold-200 shadow-card'
                  : 'border-gold-300/60 bg-white text-navy-900 hover:border-gold-500'
              }`}
            >
              <Download className="h-4 w-4" />
              <span>{t('verify.modes.download')}</span>
            </button>
          </div>

          {/* MODE 1: QR / CERTIFICATE VERIFICATION */}
          {mode === 'verify' && (
            <div className="mx-auto mt-8 max-w-3xl space-y-6">
              <form
                onSubmit={handleVerifySubmit}
                className="heritage-card flex flex-col gap-3 p-5 sm:flex-row sm:p-6"
              >
                <input
                  type="text"
                  value={queryCode}
                  onChange={(e) => setQueryCode(e.target.value)}
                  placeholder={t('verify.verifyPlaceholder')}
                  className="min-h-[46px] flex-1 rounded-xl border border-ivory-300 bg-ivory-50 px-4 text-sm uppercase text-navy-950 focus:border-gold-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={verifying}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-navy-950 px-6 text-xs font-bold uppercase tracking-wider text-gold-200 hover:bg-navy-800 disabled:opacity-70"
                >
                  {verifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>{t('verify.verifyBtn')}</span>
                </button>
              </form>

              {verifyError && (
                <div
                  className="rounded-2xl border border-maroon-700/40 bg-white p-6 text-center shadow-sm"
                  role="alert"
                >
                  <ShieldAlert className="mx-auto h-10 w-10 text-maroon-800" />
                  <h2 className="mt-3 font-display text-lg font-bold text-maroon-900">
                    {t('verify.notVerifiedTitle')}
                  </h2>
                  <p className="mt-1 text-sm text-navy-900/75">{verifyError}</p>
                </div>
              )}

              {verifyResult && (
                <article className="overflow-hidden rounded-3xl border border-gold-400/60 bg-white shadow-elevated">
                  <div
                    className={`flex items-center justify-between px-6 py-4 text-[#F7F1E5] ${
                      verifyResult.valid
                        ? 'bg-gradient-to-r from-[#8A5A2A] to-[#361E13]'
                        : 'bg-gradient-to-r from-[#461E19] to-[#71352D]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {verifyResult.valid ? (
                        <ShieldCheck className="h-7 w-7 text-[#C49B43]" />
                      ) : (
                        <ShieldAlert className="h-7 w-7 text-[#E8D5B5]" />
                      )}
                      <div>
                        <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-gold-200">
                          {verifyResult.valid
                            ? t('verify.authenticBadge')
                            : t('verify.statusLabel', { status: verifyResult.status })}
                        </p>
                        <h2 className="font-display text-xl font-bold">
                          {verifyResult.certificateNumber}
                        </h2>
                      </div>
                    </div>
                    <span className="rounded-full border border-gold-300/50 bg-navy-950/60 px-3 py-1 text-xs font-bold text-gold-200">
                      {verifyResult.status}
                    </span>
                  </div>

                  <div className="p-6 sm:p-8">
                    {!verifyResult.valid && verifyResult.revokeReason && (
                      <div className="mb-5 rounded-xl border border-maroon-700/35 bg-maroon-950/5 p-3.5 text-xs text-maroon-900">
                        <strong>{t('verify.revocationNotice')}</strong> {verifyResult.revokeReason}
                      </div>
                    )}

                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                          {t('verify.fields.name')}
                        </dt>
                        <dd className="mt-0.5 font-display text-lg font-bold text-navy-950">
                          {verifyResult.participantName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                          {t('verify.fields.id')}
                        </dt>
                        <dd className="mt-0.5 font-semibold text-navy-950">
                          {verifyResult.participantId}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                          {t('verify.fields.stateDistrict')}
                        </dt>
                        <dd className="mt-0.5 flex items-center gap-1.5 font-semibold text-navy-950">
                          <MapPin className="h-4 w-4 text-gold-600" />
                          <span>
                            {verifyResult.district}, {verifyResult.state}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                          {t('verify.fields.attendedDates')}
                        </dt>
                        <dd className="mt-0.5 flex items-center gap-1.5 font-semibold text-navy-950">
                          <Calendar className="h-4 w-4 text-gold-600" />
                          <span>{(verifyResult.attendedDates || []).join(', ')}</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                          {t('verify.fields.event')}
                        </dt>
                        <dd className="mt-0.5 font-semibold text-navy-950">
                          {verifyResult.eventName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                          {t('verify.fields.issuedDate')}
                        </dt>
                        <dd className="mt-0.5 font-semibold text-navy-950">
                          {new Date(verifyResult.issuedAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </article>
              )}
            </div>
          )}

          {/* MODE 2: SELF-SERVICE PARTICIPANT CERTIFICATE DOWNLOAD */}
          {mode === 'download' && (
            <div className="mx-auto mt-8 max-w-xl">
              <div className="heritage-card p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ivory-200 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-maroon-900 text-gold-200">
                      <Award className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-navy-950">
                        {t('verify.downloadTitle')}
                      </h2>
                      <p className="text-xs text-navy-900/70">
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

                {lookupError && (
                  <div
                    className="mt-4 rounded-xl border border-red-300 bg-red-50/90 p-3.5 text-xs font-medium text-red-600"
                    role="alert"
                  >
                    {lookupError}
                  </div>
                )}

                <form onSubmit={handleLookupSubmit} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-navy-900">
                      {t('verify.idLabel')}
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!certDownloadEnabled}
                      value={lookupForm.participantId}
                      onChange={(e) => {
                        setLookupForm((p) => ({ ...p, participantId: e.target.value }));
                        if (lookupError) setLookupError('');
                        if (lookupResult) setLookupResult(null);
                      }}
                      placeholder={t('verify.idPlaceholder')}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 text-sm uppercase disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-navy-900">
                      {t('verify.mobileLabel')}
                    </label>
                    <input
                      type="tel"
                      required
                      disabled={!certDownloadEnabled}
                      maxLength={10}
                      value={lookupForm.mobileNumber}
                      onChange={(e) => {
                        setLookupForm((p) => ({
                          ...p,
                          mobileNumber: e.target.value.replace(/\D/g, ''),
                        }));
                        if (lookupError) setLookupError('');
                        if (lookupResult) setLookupResult(null);
                      }}
                      placeholder={t('verify.mobilePlaceholder')}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-navy-900">
                      {t('verify.dobLabel')}
                    </label>
                    <input
                      type="date"
                      required
                      disabled={!certDownloadEnabled}
                      value={lookupForm.dateOfBirth}
                      onChange={(e) => {
                        setLookupForm((p) => ({ ...p, dateOfBirth: e.target.value }));
                        if (lookupError) setLookupError('');
                        if (lookupResult) setLookupResult(null);
                      }}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!certDownloadEnabled || lookupLoading}
                    aria-disabled={!certDownloadEnabled || lookupLoading}
                    title={!certDownloadEnabled ? CERTIFICATE_LOCK_MESSAGE : undefined}
                    className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 font-display text-xs font-bold uppercase tracking-[0.16em] transition ${
                      certDownloadEnabled
                        ? 'bg-maroon-900 text-gold-200 hover:bg-maroon-800 disabled:opacity-70'
                        : 'cursor-not-allowed border border-[#C49B43]/35 bg-[#E8D5B5]/70 text-[#71352D]/60'
                    }`}
                  >
                    {!certDownloadEnabled ? (
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    ) : lookupLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : null}
                    <span>{t('verify.findBtn')}</span>
                  </button>
                </form>

                {lookupResult && (
                  <div className="mt-6 rounded-2xl border border-[#C49B43]/60 bg-[#F7F1E5] p-4 text-sm">
                    <p className="font-display text-sm font-bold text-[#8A5A2A]">
                      {t('verify.certReady', { certNo: lookupResult.certificateNumber })}
                    </p>
                    <p className="mt-1 text-xs text-navy-900/80">
                      {lookupResult.participantName} &bull; {t('verify.attendedPrefix')}{' '}
                      {(lookupResult.attendedDates || []).join(', ')}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        downloadPdfBlob(
                          lookupResult.pdfDownloadUrl,
                          `ShankhaNaadam-${lookupResult.certificateNumber}.pdf`
                        )
                      }
                      className="btn-gold mt-4 w-full"
                    >
                      <Download className="h-4 w-4" />
                      <span>{t('verify.downloadPdfBtn')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
