import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  UserCheck,
  MessageSquare,
  Download,
  Award,
  Loader2,
  Lock,
  CalendarCheck,
  MapPin,
  Search,
  ShieldCheck,
  QrCode,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PageBanner from '../components/PageBanner';
import {
  downloadPdfBlob,
  lookupRegistrationStatusApi,
  trackQueryStatusApi,
} from '../services/api';
import {
  CERTIFICATE_LOCK_MESSAGE,
  isCertificateDownloadEnabled,
} from '../utils/certificateRelease';

export default function ParticipantPortalPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'query' ? 'query' : 'registration';
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'query' || t === 'registration') {
      setActiveTab(t);
    }
  }, [searchParams]);

  // Tab 1: Registration Status Lookup
  const [regForm, setRegForm] = useState({
    participantId: '',
    mobileNumber: '',
    dateOfBirth: '',
  });
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');
  const [regData, setRegData] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const certDownloadEnabled = isCertificateDownloadEnabled();

  // Tab 2: Query Tracker
  const [queryForm, setQueryForm] = useState({
    referenceNumber: searchParams.get('ref') || '',
    email: '',
  });
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState('');
  const [queryData, setQueryData] = useState(null);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const handleRegLookup = async (e) => {
    e.preventDefault();
    setRegLoading(true);
    setRegError('');
    setRegData(null);
    try {
      const res = await lookupRegistrationStatusApi({
        participantId: regForm.participantId.trim(),
        mobileNumber: regForm.mobileNumber.trim(),
        dateOfBirth: regForm.dateOfBirth,
      });
      setRegData(res.data);
    } catch (err) {
      setRegError(err.message || t('portal.reg.notFoundError'));
    } finally {
      setRegLoading(false);
    }
  };

  const handleQueryTrack = async (e) => {
    e.preventDefault();
    setQueryLoading(true);
    setQueryError('');
    setQueryData(null);
    try {
      const res = await trackQueryStatusApi({
        referenceNumber: queryForm.referenceNumber.trim(),
        email: queryForm.email.trim(),
      });
      setQueryData(res.data);
    } catch (err) {
      setQueryError(err.message || t('portal.query.notFoundError'));
    } finally {
      setQueryLoading(false);
    }
  };

  return (
    <>
      <PageBanner
        eyebrow={t('portal.banner.eyebrow')}
        title={t('portal.banner.title')}
        subtitle={t('portal.banner.subtitle')}
        currentPage={t('portal.banner.breadcrumb')}
      />

      <section className="section-padding bg-ivory-50">
        <div className="section-container">
          {/* Tab Switcher */}
          <div className="mx-auto flex max-w-2xl flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => switchTab('registration')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full border px-5 py-3 text-xs font-bold uppercase tracking-wider transition ${
                activeTab === 'registration'
                  ? 'border-maroon-900 bg-maroon-900 text-gold-200 shadow-card'
                  : 'border-gold-300/60 bg-white text-navy-900 hover:border-gold-500'
              }`}
            >
              <UserCheck className="h-4 w-4" />
              <span>{t('portal.tabs.registration')}</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('query')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full border px-5 py-3 text-xs font-bold uppercase tracking-wider transition ${
                activeTab === 'query'
                  ? 'border-maroon-900 bg-maroon-900 text-gold-200 shadow-card'
                  : 'border-gold-300/60 bg-white text-navy-900 hover:border-gold-500'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              <span>{t('portal.tabs.query')}</span>
            </button>
          </div>

          {/* TAB 1: REGISTRATION STATUS & SLIP RE-DOWNLOAD */}
          {activeTab === 'registration' && (
            <div className="mx-auto mt-8 grid max-w-4xl gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleRegLookup}
                className="heritage-card space-y-4 p-6 lg:col-span-5"
              >
                <h2 className="font-display text-lg font-bold text-navy-950">
                  {t('portal.reg.title')}
                </h2>
                <p className="text-xs text-navy-900/70">
                  {t('portal.reg.subtitle')}
                </p>

                {regError && (
                  <div
                    className="rounded-xl border border-maroon-700/40 bg-maroon-950/5 p-3 text-xs text-maroon-900"
                    role="alert"
                  >
                    {regError}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
                    {t('portal.reg.idLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={regForm.participantId}
                    onChange={(e) =>
                      setRegForm((p) => ({ ...p, participantId: e.target.value }))
                    }
                    placeholder={t('portal.reg.idPlaceholder')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 text-sm uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
                    {t('portal.reg.mobileLabel')}
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={regForm.mobileNumber}
                    onChange={(e) =>
                      setRegForm((p) => ({
                        ...p,
                        mobileNumber: e.target.value.replace(/\D/g, ''),
                      }))
                    }
                    placeholder={t('portal.reg.mobilePlaceholder')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
                    {t('portal.reg.dobLabel')}
                  </label>
                  <input
                    type="date"
                    required
                    value={regForm.dateOfBirth}
                    onChange={(e) =>
                      setRegForm((p) => ({ ...p, dateOfBirth: e.target.value }))
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={regLoading}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-navy-950 px-6 text-xs font-bold uppercase tracking-wider text-gold-200 hover:bg-navy-800 disabled:opacity-70"
                >
                  {regLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>{t('portal.reg.submitBtn')}</span>
                </button>
              </form>

              <div className="lg:col-span-7">
                {regData ? (
                  <div className="overflow-hidden rounded-3xl border border-gold-400/60 bg-white shadow-elevated">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-navy-950 px-6 py-4 text-ivory-50">
                      <div>
                        <p className="flex flex-wrap items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.16em] text-gold-300">
                          <span>{t('portal.reg.idPrefix')}:</span>
                          <span className="rounded-lg border border-[#FFF2B2] bg-gradient-to-r from-[#FFE57F] via-[#FFD54F] to-[#FFC82C] px-2.5 py-0.5 text-sm font-extrabold tracking-wider text-[#520810] shadow-sm">
                            {regData.participantId}
                          </span>
                        </p>
                        <h3 className="mt-1 font-display text-xl font-bold">
                          {regData.surname} {regData.fullName}
                        </h3>
                      </div>
                      <span className="rounded-full border border-[#C49B43]/70 bg-[#71352D] px-3 py-1 text-xs font-bold text-[#F7F1E5]">
                        {regData.registrationStatus === 'Confirmed'
                          ? t('common.confirmed')
                          : regData.registrationStatus === 'Cancelled'
                            ? t('common.cancelled')
                            : regData.registrationStatus}
                      </span>
                    </div>

                    <div className="space-y-5 p-6">
                      <dl className="grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                            {t('portal.reg.ageGender')}
                          </dt>
                          <dd className="font-semibold text-navy-950">
                            {regData.age} {t('common.yrs')} &bull;{' '}
                            {t(`common.${String(regData.gender || '').toLowerCase()}`, {
                              defaultValue: regData.gender,
                            })}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                            {t('portal.reg.location')}
                          </dt>
                          <dd className="flex items-center gap-1 font-semibold text-navy-950">
                            <MapPin className="h-3.5 w-3.5 text-gold-600" />
                            <span>
                              {regData.city}, {regData.district}, {regData.state}
                            </span>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                            {t('portal.reg.experience')}
                          </dt>
                          <dd className="font-semibold text-navy-950">
                            {t(`registration.form.experienceOptions.${regData.experienceLevel}`, {
                              defaultValue: regData.experienceLevel,
                            })}{' '}
                            ({regData.yearsOfExperience} {t('common.yrs')})
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                            {t('portal.reg.accommodation')}
                          </dt>
                          <dd className="font-semibold text-navy-950">
                            {regData.accommodationNeed === 'Not Required'
                              ? t('common.notRequired')
                              : regData.accommodationNeed === 'Requested (Subject to Availability)'
                                ? t('common.accommodationRequested')
                                : regData.accommodationNeed}
                          </dd>
                        </div>
                      </dl>

                      {/* Verified Attendance Days & Certificate Eligibility */}
                      <div className="rounded-2xl border border-ivory-200 bg-ivory-50 p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-navy-950">
                            <CalendarCheck className="h-4 w-4 text-maroon-800" />
                            <span>{t('portal.reg.attendanceTitle')}</span>
                          </div>
                          {regData.certificateEligibility && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                regData.certificateEligibility.eligible
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {regData.certificateEligibility.eligible
                                ? t('portal.reg.daysVerified2')
                                : t('portal.reg.daysVerifiedCount', {
                                    count: regData.attendanceDays?.length || 0,
                                  })}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-navy-900/80">
                          {regData.attendanceDays?.length > 0
                            ? t('portal.reg.attendancePresent', {
                                days: regData.attendanceDays.join(', '),
                              })
                            : t('portal.reg.attendanceEmpty')}
                        </p>
                        {regData.certificateEligibility?.reasonMessage && (
                          <p className="text-[11px] font-medium text-[#71352D]">
                            {regData.certificateEligibility.reasonMessage}
                          </p>
                        )}
                      </div>

                      {/* Digital QR Pass Preview */}
                      {regData.qrImageDataUrl && (
                        <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#C49B43]/45 bg-gradient-to-br from-[#F7F1E5] via-white to-[#E8D5B5]/45 p-4 sm:flex-row">
                          <div className="flex items-center gap-3.5">
                            <img
                              src={regData.qrImageDataUrl}
                              alt={`QR Pass ${regData.participantId}`}
                              className="h-20 w-20 rounded-xl border border-[#C49B43] bg-white p-1 object-contain"
                            />
                            <div>
                              <p className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
                                <QrCode className="h-3.5 w-3.5 text-[#71352D]" />
                                <span>
                                  {t('portal.reg.qrPassTitle', {
                                    status: regData.qrStatus || 'Active',
                                  })}
                                </span>
                              </p>
                              <p className="mt-1 text-[11px] text-[#8A5A2A]">
                                {t('portal.reg.qrPassHint')}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const link = document.createElement('a');
                              link.href = regData.qrImageDataUrl;
                              link.download = `ShankhaNaadam-${regData.participantId}-QR-Pass.png`;
                              document.body.appendChild(link);
                              link.click();
                              link.remove();
                            }}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#8A5A2A] bg-white px-4 py-2 text-xs font-bold text-[#361E13] hover:bg-[#F7F1E5]"
                          >
                            <QrCode className="h-3.5 w-3.5 text-[#71352D]" />
                            <span>{t('portal.reg.downloadQrBtn')}</span>
                          </button>
                        </div>
                      )}

                      {/* Download Buttons */}
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <button
                          type="button"
                          disabled={downloadingPdf}
                          onClick={async () => {
                            setDownloadingPdf(true);
                            try {
                              await downloadPdfBlob(
                                regData.pdfDownloadUrl,
                                `ShankhaNaadam-${regData.participantId}-Registration.pdf`
                              );
                            } finally {
                              setDownloadingPdf(false);
                            }
                          }}
                          className="btn-gold flex-1"
                        >
                          {downloadingPdf ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          <span>{t('portal.reg.reDownloadPdf')}</span>
                        </button>

                        {regData.certificate && (() => {
                          const canDownloadCert =
                            certDownloadEnabled &&
                            regData.certificateEligibility?.eligible !== false &&
                            Boolean(regData.certificate.pdfDownloadUrl);
                          const lockTitle = !certDownloadEnabled
                            ? CERTIFICATE_LOCK_MESSAGE
                            : regData.certificateEligibility?.reasonMessage ||
                              'Certificate download requires both festival days attendance.';
                          return (
                            <button
                              type="button"
                              disabled={!canDownloadCert}
                              aria-disabled={!canDownloadCert}
                              title={!canDownloadCert ? lockTitle : undefined}
                              onClick={() => {
                                if (!canDownloadCert) return;
                                downloadPdfBlob(
                                  regData.certificate.pdfDownloadUrl,
                                  `ShankhaNaadam-${regData.certificate.certificateNumber}.pdf`
                                );
                              }}
                              className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 font-display text-xs font-bold uppercase tracking-wider transition ${
                                canDownloadCert
                                  ? 'bg-maroon-900 text-gold-200 hover:bg-maroon-800'
                                  : 'cursor-not-allowed border border-[#C49B43]/35 bg-[#E8D5B5]/70 text-[#71352D]/60'
                              }`}
                            >
                              {canDownloadCert ? (
                                <Award className="h-4 w-4" />
                              ) : (
                                <Lock className="h-4 w-4" aria-hidden="true" />
                              )}
                              <span>{t('portal.reg.certPdfBtn')}</span>
                            </button>
                          );
                        })()}
                      </div>
                      {regData.certificate &&
                        (!certDownloadEnabled || regData.certificateEligibility?.eligible === false) && (
                          <p className="text-xs font-medium text-[#71352D]">
                            {!certDownloadEnabled
                              ? CERTIFICATE_LOCK_MESSAGE
                              : regData.certificateEligibility?.reasonMessage}
                          </p>
                        )}
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-dashed border-gold-300 bg-white/70 p-8 text-center">
                    <ShieldCheck className="h-10 w-10 text-gold-600" />
                    <h3 className="mt-3 font-display text-lg font-bold text-navy-950">
                      {t('portal.reg.emptyTitle')}
                    </h3>
                    <p className="mt-2 max-w-sm text-xs leading-relaxed text-navy-900/75">
                      {t('portal.reg.emptyBody')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: QUERY TRACKER */}
          {activeTab === 'query' && (
            <div className="mx-auto mt-8 grid max-w-4xl gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleQueryTrack}
                className="heritage-card space-y-4 p-6 lg:col-span-5"
              >
                <h2 className="font-display text-lg font-bold text-navy-950">
                  {t('portal.query.title')}
                </h2>
                <p className="text-xs text-navy-900/70">
                  {t('portal.query.subtitle')}
                </p>

                {queryError && (
                  <div
                    className="rounded-xl border border-maroon-700/40 bg-maroon-950/5 p-3 text-xs text-maroon-900"
                    role="alert"
                  >
                    {queryError}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
                    {t('portal.query.refLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={queryForm.referenceNumber}
                    onChange={(e) =>
                      setQueryForm((p) => ({ ...p, referenceNumber: e.target.value }))
                    }
                    placeholder={t('portal.query.refPlaceholder')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 text-sm uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-navy-900">
                    {t('portal.query.emailLabel')}
                  </label>
                  <input
                    type="email"
                    required
                    value={queryForm.email}
                    onChange={(e) =>
                      setQueryForm((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder={t('portal.query.emailPlaceholder')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-3.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={queryLoading}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-maroon-900 px-6 text-xs font-bold uppercase tracking-wider text-gold-200 hover:bg-maroon-800 disabled:opacity-70"
                >
                  {queryLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>{t('portal.query.submitBtn')}</span>
                </button>

                <p className="text-center text-xs text-navy-900/70">
                  {t('portal.query.newQuestion')}{' '}
                  <Link to="/contact" className="font-semibold text-maroon-800 underline">
                    {t('portal.query.submitContactLink')}
                  </Link>
                </p>
              </form>

              <div className="lg:col-span-7">
                {queryData ? (
                  <div className="overflow-hidden rounded-3xl border border-gold-400/60 bg-white shadow-elevated">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-navy-950 px-6 py-4 text-ivory-50">
                      <div>
                        <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-gold-300">
                          {queryData.referenceNumber}
                        </p>
                        <h3 className="font-display text-lg font-bold">{queryData.subject}</h3>
                      </div>
                      <span className="rounded-full border border-gold-300/50 bg-maroon-900 px-3 py-1 text-xs font-bold text-gold-200">
                        {queryData.status}
                      </span>
                    </div>

                    <div className="space-y-4 p-6 text-sm">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                          {t('portal.query.yourQuery', {
                            date: new Date(queryData.submittedAt).toLocaleString('en-IN'),
                          })}
                        </p>
                        <p className="mt-1 rounded-xl bg-ivory-50 p-3.5 text-navy-900/85">
                          {queryData.description}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                          {t('portal.query.repliesTitle', {
                            count: queryData.replies?.length || 0,
                          })}
                        </p>
                        {queryData.replies?.length > 0 ? (
                          <div className="mt-2 space-y-2.5">
                            {queryData.replies.map((rep, idx) => (
                              <div
                                key={idx}
                                className="rounded-xl border border-gold-300/50 bg-gold-100/40 p-3.5"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <strong className="text-maroon-900">
                                    {rep.repliedByName}
                                  </strong>
                                  <span className="text-navy-700/70">
                                    {new Date(rep.repliedAt).toLocaleString('en-IN')}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-navy-950">{rep.message}</p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-1.5 text-xs text-navy-700/75">
                            {t('portal.query.noReplies')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-dashed border-gold-300 bg-white/70 p-8 text-center">
                    <MessageSquare className="h-10 w-10 text-maroon-800" />
                    <h3 className="mt-3 font-display text-lg font-bold text-navy-950">
                      {t('portal.query.emptyTitle')}
                    </h3>
                    <p className="mt-2 max-w-sm text-xs leading-relaxed text-navy-900/75">
                      {t('portal.query.emptyBody')}
                    </p>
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
