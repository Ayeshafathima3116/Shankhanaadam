import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Mail,
  MapPin,
  Phone,
  Send,
  CheckCircle2,
  Loader2,
  Search,
  Award,
  MessageSquare,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';
import {
  submitPublicQuery,
  trackQueryAndCertificateByIdApi,
} from '../../services/api';

export default function ContactSection() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeMode, setActiveMode] = useState(
    searchParams.get('mode') === 'track' ? 'track' : 'submit'
  );

  const [form, setForm] = useState({
    participantId: '',
    name: '',
    email: '',
    mobileNumber: '',
    subject: '',
    description: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedRef, setSubmittedRef] = useState('');
  const [submittedParticipantId, setSubmittedParticipantId] = useState('');

  const [trackIdInput, setTrackIdInput] = useState(searchParams.get('id') || '');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackResult, setTrackResult] = useState(null);

  useEffect(() => {
    const modeParam = searchParams.get('mode');
    if (modeParam === 'track' || modeParam === 'submit') {
      setActiveMode(modeParam);
    }
  }, [searchParams]);

  const switchMode = (mode, prefillTrackId = '') => {
    setActiveMode(mode);
    const nextParams = new URLSearchParams(searchParams);
    if (mode === 'track') {
      nextParams.set('mode', 'track');
      if (prefillTrackId) {
        setTrackIdInput(prefillTrackId);
      }
    } else {
      nextParams.delete('mode');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleTrackByUniqueId = async (e, overrideId) => {
    if (e) e.preventDefault();
    const idToLookup = String(overrideId ?? trackIdInput).trim();
    if (!idToLookup) {
      setTrackError(t('contact.track.emptyError'));
      setTrackResult(null);
      return;
    }

    setTrackLoading(true);
    setTrackError('');
    setTrackResult(null);
    try {
      const res = await trackQueryAndCertificateByIdApi(idToLookup);
      setTrackResult(res.data);
    } catch (err) {
      setTrackError(err.message || t('contact.track.defaultError'));
    } finally {
      setTrackLoading(false);
    }
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = t('contact.form.errors.name');
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = t('contact.form.errors.email');
    }
    if (form.mobileNumber.trim() && !/^\d{10}$/.test(form.mobileNumber.trim())) {
      next.mobileNumber = t('contact.form.errors.mobile');
    }
    if (!form.subject.trim() || form.subject.trim().length < 3) {
      next.subject = t('contact.form.errors.subject');
    }
    if (!form.description.trim() || form.description.trim().length < 10) {
      next.description = t('contact.form.errors.description');
    }
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await submitPublicQuery({
        participantId: form.participantId.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        mobileNumber: form.mobileNumber.trim(),
        subject: form.subject.trim(),
        description: form.description.trim(),
      });
      setSubmittedRef(res.data?.referenceNumber || 'SUBMITTED');
      setSubmittedParticipantId(res.data?.participantId || form.participantId.trim());
    } catch (err) {
      setSubmitError(err.message || t('contact.form.errors.submitFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'mobileNumber' ? value.replace(/\D/g, '') : value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  return (
    <section id="contact" className="section-padding bg-white">
      <div className="section-container">
        <SectionHeading
          eyebrow={t('contact.heading.eyebrow')}
          title={t('contact.heading.title')}
          subtitle={t('contact.heading.subtitle')}
        />

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Coordination Desk Info + Quick Track Card */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-gold-300/50 bg-navy-950 p-6 text-ivory-50 sm:p-8">
              <h3 className="font-display text-lg font-bold text-gold-200">
                {t('contact.officeTitle')}
              </h3>
              <p className="mt-2 text-sm text-ivory-200/80">
                {t('contact.coordinatedWith', { coordination: t('common.coordination') })}
              </p>

              <div className="mt-6 space-y-5 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" />
                  <div>
                    <p className="font-semibold text-ivory-50">{t('contact.venueLabel')}</p>
                    <p className="text-ivory-200/80">{t('common.venueFull')}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" />
                  <div>
                    <p className="font-semibold text-ivory-50">{t('contact.emailLabel')}</p>
                    <p className="text-ivory-200/80">{t('common.emailPlaceholder')}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" />
                  <div>
                    <p className="font-semibold text-ivory-50">{t('contact.phoneLabel')}</p>
                    <p className="text-ivory-200/80">
                      Chitte Sridhar •{' '}
                      <a
                        href="tel:9949625407"
                        className="underline decoration-gold-300/50 underline-offset-4 transition hover:text-gold-200"
                      >
                        9949625407
                      </a>
                    </p>
                    <p className="mt-1 text-ivory-200/80">
                      Jagadundari (Tamil) •{' '}
                      <a
                        href="tel:9840935650"
                        className="underline decoration-gold-300/50 underline-offset-4 transition hover:text-gold-200"
                      >
                        98409 35650
                      </a>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="heritage-card p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-maroon-900/10 text-maroon-900">
                  <Search className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-display text-base font-bold text-navy-950">
                    {t('contact.quickTrackTitle')}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-navy-900/75">
                    {t('contact.quickTrackBody')}
                  </p>
                  <button
                    type="button"
                    onClick={() => switchMode('track')}
                    className="mt-3 inline-flex items-center gap-2 rounded-full bg-maroon-900 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-gold-200 transition hover:bg-maroon-800"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{t('contact.quickTrackBtn')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Panel: Submit Query OR Track Your Query & Certificate */}
          <div className="lg:col-span-7">
            <div className="heritage-card p-6 sm:p-8">
              {/* Option Toggle */}
              <div
                role="tablist"
                aria-label="Contact options"
                className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-gold-300/60 bg-ivory-50 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'submit'}
                  onClick={() => switchMode('submit')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                    activeMode === 'submit'
                      ? 'bg-maroon-900 text-gold-200 shadow-sm'
                      : 'text-navy-900 hover:bg-white'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{t('contact.tabs.submit')}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeMode === 'track'}
                  onClick={() => switchMode('track')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                    activeMode === 'track'
                      ? 'bg-maroon-900 text-gold-200 shadow-sm'
                      : 'text-navy-900 hover:bg-white'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>{t('contact.tabs.track')}</span>
                </button>
              </div>

              {activeMode === 'track' ? (
                <div className="space-y-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-navy-950">
                      {t('contact.track.title')}
                    </h3>
                    <p className="mt-1 text-xs text-navy-900/75">
                      {t('contact.track.subtitle')}
                    </p>
                  </div>

                  <form onSubmit={handleTrackByUniqueId} className="flex flex-col gap-3 sm:flex-row">
                    <div className="flex-1">
                      <label htmlFor="track-uniqueId" className="sr-only">
                        {t('contact.track.title')}
                      </label>
                      <input
                        id="track-uniqueId"
                        type="text"
                        value={trackIdInput}
                        onChange={(e) => setTrackIdInput(e.target.value)}
                        placeholder={t('contact.track.placeholder')}
                        className="min-h-[44px] w-full rounded-xl border border-ivory-300 bg-ivory-50 px-4 py-2.5 text-sm uppercase text-navy-950 focus:border-gold-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold-300/50"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={trackLoading}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-navy-950 px-6 text-xs font-bold uppercase tracking-wider text-gold-200 transition hover:bg-navy-800 disabled:opacity-70"
                    >
                      {trackLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      <span>
                        {trackLoading ? t('contact.track.checkingBtn') : t('contact.track.submitBtn')}
                      </span>
                    </button>
                  </form>

                  {trackError && (
                    <div
                      className="rounded-xl border border-maroon-700/40 bg-maroon-950/5 p-3.5 text-xs text-maroon-800"
                      role="alert"
                    >
                      {trackError}
                    </div>
                  )}

                  <div className="rounded-xl border border-gold-300/60 bg-gold-100/50 px-4 py-2.5 text-xs text-navy-900/85">
                    <strong>{t('contact.track.scheduleLabel')}</strong>{' '}
                    {t('contact.track.scheduleNote')}
                  </div>

                  {trackResult && (
                    <div className="space-y-5">
                      {/* Participant + Certificate Issued Status Card */}
                      <div className="overflow-hidden rounded-2xl border border-gold-400/60 bg-ivory-50/70">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-navy-950 px-5 py-3.5 text-ivory-50">
                          <div>
                            <p className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-gold-300">
                              {t('contact.track.uniqueIdPrefix')} {trackResult.uniqueId}
                            </p>
                            <h4 className="font-display text-base font-bold">
                              {trackResult.participant?.name || t('contact.track.queryRecordFallback')}
                            </h4>
                            {trackResult.participant && (
                              <p className="text-[11px] text-ivory-200/75">
                                {trackResult.participant.district}, {trackResult.participant.state}{' '}
                                &bull; {t('contact.track.registrationLabel')}{' '}
                                {trackResult.participant.registrationStatus}
                              </p>
                            )}
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${
                              trackResult.certificate?.issued
                                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/50'
                                : trackResult.certificate?.status === 'Revoked'
                                  ? 'bg-maroon-800 text-ivory-100 ring-1 ring-maroon-400/40'
                                  : 'bg-gold-500/20 text-gold-200 ring-1 ring-gold-300/50'
                            }`}
                          >
                            <Award className="h-3.5 w-3.5" />
                            <span>
                              {trackResult.certificate?.issued
                                ? t('contact.track.certSentBadge')
                                : trackResult.certificate?.status === 'Revoked'
                                  ? t('contact.track.certRevokedBadge')
                                  : t('contact.track.certPendingBadge')}
                            </span>
                          </span>
                        </div>

                        <div className="p-5 text-xs text-navy-900/85">
                          {trackResult.certificate?.issued ? (
                            <div className="space-y-1.5">
                              <p className="font-semibold text-emerald-900">
                                {t('contact.track.certSentMsg')}
                              </p>
                              <p>
                                {t('contact.track.certNoLabel')}{' '}
                                <strong className="text-navy-950">
                                  {trackResult.certificate.certificateNumber}
                                </strong>
                                {trackResult.certificate.issuedAt && (
                                  <span className="ml-2 text-navy-700/75">
                                    {t('contact.track.sentOn', {
                                      date: new Date(
                                        trackResult.certificate.issuedAt
                                      ).toLocaleDateString('en-IN'),
                                    })}
                                  </span>
                                )}
                              </p>
                              {trackResult.certificate.attendedDates?.length > 0 && (
                                <p>
                                  {t('contact.track.attendedDatesLabel')}{' '}
                                  <strong>
                                    {trackResult.certificate.attendedDates.join(', ')}
                                  </strong>
                                </p>
                              )}
                            </div>
                          ) : trackResult.certificate?.status === 'Revoked' ? (
                            <p className="text-maroon-900">
                              {t('contact.track.certRevokedMsg', {
                                certNo: trackResult.certificate.certificateNumber,
                                reason: trackResult.certificate.revokeReason
                                  ? ` — ${trackResult.certificate.revokeReason}`
                                  : '',
                              })}
                            </p>
                          ) : (
                            <p>{t('contact.track.certPendingMsg')}</p>
                          )}
                        </div>
                      </div>

                      {/* Queries & Organizer Replies */}
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <h4 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-navy-950">
                            <MessageSquare className="h-4 w-4 text-maroon-800" />
                            <span>
                              {t('contact.track.queriesHeading', {
                                count: trackResult.queries?.length || 0,
                              })}
                            </span>
                          </h4>
                        </div>

                        {trackResult.queries?.length > 0 ? (
                          <div className="space-y-4">
                            {trackResult.queries.map((q) => (
                              <div
                                key={q.referenceNumber}
                                className="rounded-2xl border border-gold-300/60 bg-white p-4 shadow-sm"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-ivory-200 pb-3">
                                  <div>
                                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-maroon-800">
                                      {q.referenceNumber}
                                    </span>
                                    <h5 className="font-display text-sm font-bold text-navy-950">
                                      {q.subject}
                                    </h5>
                                    <p className="text-[11px] text-navy-700/70">
                                      {t('contact.track.submittedLabel')}{' '}
                                      {new Date(q.submittedAt).toLocaleString('en-IN')}
                                    </p>
                                  </div>
                                  <span
                                    className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${
                                      q.status === 'Answered'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : q.status === 'Closed'
                                          ? 'bg-navy-900/10 text-navy-800'
                                          : 'bg-gold-100 text-maroon-900'
                                    }`}
                                  >
                                    {q.status}
                                  </span>
                                </div>

                                <p className="mt-3 rounded-xl bg-ivory-50 p-3 text-xs text-navy-900/85">
                                  {q.description}
                                </p>

                                <div className="mt-3">
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-maroon-800">
                                    {t('contact.track.repliesHeading', {
                                      count: q.replies?.length || 0,
                                    })}
                                  </p>
                                  {q.replies?.length > 0 ? (
                                    <div className="mt-2 space-y-2">
                                      {q.replies.map((rep, idx) => (
                                        <div
                                          key={idx}
                                          className="rounded-xl border border-gold-300/60 bg-gold-100/40 p-3 text-xs"
                                        >
                                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                                            <strong className="text-maroon-900">
                                              {rep.repliedByName}
                                            </strong>
                                            <span className="text-navy-700/70">
                                              {new Date(rep.repliedAt).toLocaleString('en-IN')}
                                            </span>
                                          </div>
                                          <p className="mt-1 text-navy-950">{rep.message}</p>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="mt-1.5 text-xs text-navy-700/75">
                                      {t('contact.track.noReplies')}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-dashed border-gold-300 bg-ivory-50/70 p-5 text-center text-xs text-navy-900/75">
                            <p>
                              {t('contact.track.noQueries', { id: trackResult.uniqueId })}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setForm((prev) => ({
                                  ...prev,
                                  participantId: trackResult.uniqueId,
                                }));
                                switchMode('submit');
                              }}
                              className="mt-3 rounded-full border border-maroon-800 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-maroon-900 hover:bg-maroon-900 hover:text-gold-200"
                            >
                              {t('contact.track.submitWithIdBtn')}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : submittedRef ? (
                <div className="py-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-bold text-navy-950">
                    {t('contact.form.submittedTitle')}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm text-navy-900/75">
                    {t('contact.form.submittedThankYou', { name: form.name })}
                  </p>
                  <div className="mt-4 inline-block rounded-xl border border-gold-400 bg-ivory-50 px-5 py-2.5">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-maroon-800">
                      {t('contact.form.refLabel')}
                    </span>
                    <span className="font-display text-lg font-extrabold text-navy-950">
                      {submittedRef}
                    </span>
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedRef('');
                        setSubmittedParticipantId('');
                        setForm({
                          participantId: '',
                          name: '',
                          email: '',
                          mobileNumber: '',
                          subject: '',
                          description: '',
                        });
                      }}
                      className="rounded-full bg-navy-950 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-gold-200 hover:bg-navy-800"
                    >
                      {t('contact.form.anotherBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const idForTrack = submittedParticipantId || submittedRef;
                        setSubmittedRef('');
                        switchMode('track', idForTrack);
                        handleTrackByUniqueId(null, idForTrack);
                      }}
                      className="rounded-full border border-maroon-800 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-maroon-900 hover:bg-maroon-900 hover:text-gold-200"
                    >
                      {t('contact.form.trackBtn')}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  {submitError && (
                    <div
                      className="rounded-xl border border-maroon-700/40 bg-maroon-950/5 p-3 text-xs text-maroon-800"
                      role="alert"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-name"
                        className="block text-xs font-semibold uppercase tracking-wider text-navy-900"
                      >
                        {t('contact.form.nameLabel')} <span className="text-maroon-700">*</span>
                      </label>
                      <input
                        id="contact-name"
                        name="name"
                        type="text"
                        value={form.name}
                        onChange={handleChange}
                        placeholder={t('contact.form.namePlaceholder')}
                        className="mt-1.5 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-4 py-2.5 text-sm text-navy-950 focus:border-gold-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold-300/50"
                      />
                      {errors.name && (
                        <p className="mt-1 text-xs text-maroon-700">{errors.name}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block text-xs font-semibold uppercase tracking-wider text-navy-900"
                      >
                        {t('contact.form.emailLabel')} <span className="text-maroon-700">*</span>
                      </label>
                      <input
                        id="contact-email"
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={handleChange}
                        placeholder={t('contact.form.emailPlaceholder')}
                        className="mt-1.5 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-4 py-2.5 text-sm text-navy-950 focus:border-gold-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold-300/50"
                      />
                      {errors.email && (
                        <p className="mt-1 text-xs text-maroon-700">{errors.email}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="contact-mobile"
                        className="block text-xs font-semibold uppercase tracking-wider text-navy-900"
                      >
                        {t('contact.form.mobileLabel')}
                      </label>
                      <input
                        id="contact-mobile"
                        name="mobileNumber"
                        type="tel"
                        maxLength={10}
                        value={form.mobileNumber}
                        onChange={handleChange}
                        placeholder={t('contact.form.mobilePlaceholder')}
                        className="mt-1.5 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-4 py-2.5 text-sm text-navy-950 focus:border-gold-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold-300/50"
                      />
                      {errors.mobileNumber && (
                        <p className="mt-1 text-xs text-maroon-700">{errors.mobileNumber}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contact-participantId"
                        className="block text-xs font-semibold uppercase tracking-wider text-navy-900"
                      >
                        {t('contact.form.participantIdLabel')}
                      </label>
                      <input
                        id="contact-participantId"
                        name="participantId"
                        type="text"
                        value={form.participantId}
                        onChange={handleChange}
                        placeholder={t('contact.form.participantIdPlaceholder')}
                        className="mt-1.5 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-4 py-2.5 text-sm uppercase text-navy-950 focus:border-gold-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold-300/50"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="contact-subject"
                      className="block text-xs font-semibold uppercase tracking-wider text-navy-900"
                    >
                      {t('contact.form.subjectLabel')} <span className="text-maroon-700">*</span>
                    </label>
                    <input
                      id="contact-subject"
                      name="subject"
                      type="text"
                      value={form.subject}
                      onChange={handleChange}
                      placeholder={t('contact.form.subjectPlaceholder')}
                      className="mt-1.5 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-4 py-2.5 text-sm text-navy-950 focus:border-gold-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold-300/50"
                    />
                    {errors.subject && (
                      <p className="mt-1 text-xs text-maroon-700">{errors.subject}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="contact-description"
                      className="block text-xs font-semibold uppercase tracking-wider text-navy-900"
                    >
                      {t('contact.form.descriptionLabel')} <span className="text-maroon-700">*</span>
                    </label>
                    <textarea
                      id="contact-description"
                      name="description"
                      rows={4}
                      value={form.description}
                      onChange={handleChange}
                      placeholder={t('contact.form.descriptionPlaceholder')}
                      className="mt-1.5 w-full rounded-xl border border-ivory-300 bg-ivory-50 px-4 py-2.5 text-sm text-navy-950 focus:border-gold-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold-300/50"
                    />
                    {errors.description && (
                      <p className="mt-1 text-xs text-maroon-700">{errors.description}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <p className="text-[11px] text-navy-900/60">
                      {t('contact.form.helper')}
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-full bg-maroon-900 px-6 py-2.5 font-display text-xs font-bold uppercase tracking-[0.16em] text-ivory-50 transition hover:bg-maroon-800 disabled:opacity-70"
                    >
                      {submitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-300" />
                      ) : (
                        <Send className="h-3.5 w-3.5 text-gold-300" />
                      )}
                      <span>
                        {submitting ? t('contact.form.submittingBtn') : t('contact.form.submitBtn')}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
