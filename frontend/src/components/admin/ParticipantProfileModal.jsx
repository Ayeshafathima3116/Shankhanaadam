import React, { useState } from 'react';
import {
  Award,
  CalendarCheck,
  CheckCircle2,
  Download,
  Edit3,
  Loader2,
  Mail,
  MessageSquarePlus,
  QrCode,
  RefreshCw,
  Save,
  ShieldAlert,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminAddParticipantNoteApi,
  adminDownloadBlob,
  adminParticipantPhotoUrl,
  adminRegenerateParticipantQrApi,
  adminRevokeParticipantQrApi,
} from '../../services/api';

export default function ParticipantProfileModal({
  participant,
  onClose,
  onUpdateStatus,
  onSaveEdit,
  onVerifyAttendance,
  onToggleCertEligibility,
  onRefreshProfile,
  onToast,
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [qrUpdating, setQrUpdating] = useState(false);
  const [editForm, setEditForm] = useState(() => ({
    surname: participant?.surname || '',
    fullName: participant?.fullName || '',
    mobileNumber: participant?.mobileNumber || '',
    email: participant?.email || '',
    state: participant?.state || '',
    district: participant?.district || '',
    city: participant?.city || '',
    address: participant?.address || '',
    experienceLevel: participant?.experienceLevel || '',
    yearsOfExperience: participant?.yearsOfExperience ?? 0,
    accommodationNeed: participant?.accommodationNeed || 'Not Required',
    physicallyFit: participant?.physicallyFit || 'Yes',
    ownRiskDeclaration: participant?.ownRiskDeclaration || 'Yes',
  }));

  if (!participant) return null;

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveEdit(participant._id, editForm);
      setEditing(false);
      await onRefreshProfile(participant._id);
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setSavingNote(true);
    try {
      await adminAddParticipantNoteApi(participant._id, noteInput.trim());
      setNoteInput('');
      onToast('success', 'Admin note saved.');
      await onRefreshProfile(participant._id);
    } catch (err) {
      onToast('error', err.message || 'Could not save note.');
    } finally {
      setSavingNote(false);
    }
  };

  const attendanceHistory = participant.attendanceHistory || [];
  const emailHistory = participant.emailHistory || [];
  const auditHistory = participant.auditHistory || [];
  const adminNotes = participant.adminNotes || [];
  const cert = participant.certificate || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#361E13]/75 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border-2 border-[#C49B43]/70 bg-[#F7F1E5] shadow-2xl">
        {/* Top Temple Header */}
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#C49B43]/40 bg-gradient-to-r from-[#461E19] via-[#71352D] to-[#8A5A2A] px-5 py-4 text-[#F7F1E5]">
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#E8D5B5]">
              {t('admin.profileModal.eyebrow', { id: participant.participantId })}
            </p>
            <h3 className="font-display text-lg font-bold sm:text-xl">
              {participant.surname} {participant.fullName}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#C49B43]/70 bg-[#361E13]/60 px-3 py-1 text-[11px] font-bold text-[#E8D5B5]">
              {participant.registrationStatus}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#361E13]/50 p-1.5 text-[#F7F1E5] hover:bg-[#361E13]"
              aria-label={t('admin.profileModal.closeModal')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          {/* Quick Operations Action Bar */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#C49B43]/40 bg-white p-3.5 shadow-sm">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#8A5A2A]/40 bg-[#F7F1E5] px-3 py-1.5 text-xs font-bold text-[#361E13] hover:bg-[#E8D5B5]"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#8A5A2A]" />
              <span>
                {editing
                  ? t('admin.profileModal.cancelEdit')
                  : t('admin.profileModal.editDetails')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateStatus(participant._id, 'Confirmed')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#8A5A2A] px-3 py-1.5 text-xs font-bold text-[#F7F1E5] hover:brightness-110"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t('admin.profileModal.approve')}</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateStatus(participant._id, 'Rejected')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#71352D] px-3 py-1.5 text-xs font-bold text-[#F7F1E5] hover:brightness-110"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>{t('admin.profileModal.reject')}</span>
            </button>
            <button
              type="button"
              onClick={() => onVerifyAttendance(participant)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43] bg-[#E8D5B5]/70 px-3 py-1.5 text-xs font-bold text-[#361E13] hover:bg-[#E8D5B5]"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#71352D]" />
              <span>{t('admin.profileModal.verifyAttendance')}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onToggleCertEligibility(participant._id, participant.certificateEligible !== true)
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/70 bg-white px-3 py-1.5 text-xs font-bold text-[#8A5A2A] hover:bg-[#F7F1E5]"
            >
              <Award className="h-3.5 w-3.5" />
              <span>
                {participant.certificateEligible === true
                  ? t('admin.profileModal.clearCertOverride')
                  : t('admin.profileModal.markCertEligible')}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                adminDownloadBlob(
                  `/participants/${participant._id}/registration-pdf?token=${encodeURIComponent(
                    participant.pdfDownloadToken || ''
                  )}`,
                  `ShankhaNaadam-${participant.participantId}.pdf`
                )
              }
              className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#71352D] to-[#461E19] px-3.5 py-1.5 text-xs font-bold text-[#F7F1E5]"
            >
              <Download className="h-3.5 w-3.5 text-[#C49B43]" />
              <span>{t('admin.profileModal.recordPdf')}</span>
            </button>
          </div>

          {/* Photo + Registration & Contact Info OR Edit Form */}
          <div className="grid gap-5 md:grid-cols-12">
            <div className="flex flex-col items-center rounded-2xl border border-[#C49B43]/40 bg-white p-4 text-center md:col-span-4">
              <img
                src={adminParticipantPhotoUrl(participant._id)}
                alt={participant.fullName}
                className="h-44 w-36 rounded-xl border-2 border-[#C49B43] object-cover shadow-sm"
              />
              <p className="mt-3 font-display text-sm font-bold text-[#71352D]">
                {participant.participantId}
              </p>
              <p className="text-xs text-[#8A5A2A]">
                {t('admin.profileModal.registeredOn', {
                  date: new Date(participant.registrationDate).toLocaleString('en-IN'),
                })}
              </p>
              <div className="mt-3 w-full space-y-1.5 rounded-xl bg-[#F7F1E5] p-3 text-left text-xs">
                <p>
                  <strong>{t('admin.profileModal.accommodation')}</strong> {participant.accommodationNeed}
                </p>
                <p>
                  <strong>{t('admin.profileModal.physicallyFit')}</strong> {participant.physicallyFit}
                </p>
                <p>
                  <strong>{t('admin.profileModal.ownRisk')}</strong> {participant.ownRiskDeclaration}
                </p>
                <p>
                  <strong>{t('admin.profileModal.aadhaar')}</strong> {participant.aadhaarMasked}
                </p>
                <p>
                  <strong>{t('admin.profileModal.qrPass')}</strong>{' '}
                  <span
                    className={
                      participant.qrStatus === 'Revoked'
                        ? 'font-bold text-rose-700'
                        : 'font-bold text-emerald-800'
                    }
                  >
                    {participant.qrStatus || 'Active'}
                  </span>
                </p>
              </div>

              <div className="mt-3 flex w-full gap-2">
                {participant.qrStatus !== 'Revoked' && (
                  <button
                    type="button"
                    disabled={qrUpdating}
                    onClick={async () => {
                      setQrUpdating(true);
                      try {
                        await adminRevokeParticipantQrApi(participant._id);
                        onToast('success', `Revoked QR pass for ${participant.participantId}.`);
                        await onRefreshProfile(participant._id);
                      } catch (err) {
                        onToast('error', err.message || 'Could not revoke QR pass.');
                      } finally {
                        setQrUpdating(false);
                      }
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <QrCode className="h-3 w-3" />
                    <span>{t('admin.profileModal.revokeQr')}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={qrUpdating}
                  onClick={async () => {
                    setQrUpdating(true);
                    try {
                      await adminRegenerateParticipantQrApi(participant._id);
                      onToast('success', `Generated fresh QR pass for ${participant.participantId}.`);
                      await onRefreshProfile(participant._id);
                    } catch (err) {
                      onToast('error', err.message || 'Could not regenerate QR pass.');
                    } finally {
                      setQrUpdating(false);
                    }
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#C49B43]/60 bg-[#F7F1E5] px-2.5 py-1.5 text-[11px] font-bold text-[#71352D] hover:bg-[#E8D5B5] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${qrUpdating ? 'animate-spin' : ''}`} />
                  <span>{t('admin.profileModal.regenerateQr')}</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#C49B43]/40 bg-white p-5 md:col-span-8">
              {editing ? (
                <form onSubmit={handleSaveDetails} className="grid gap-3 sm:grid-cols-2 text-xs">
                  {[
                    ['surname', t('admin.profileModal.fields.surname')],
                    ['fullName', t('admin.profileModal.fields.fullName')],
                    ['mobileNumber', t('admin.profileModal.fields.mobileNumber')],
                    ['email', t('admin.profileModal.fields.email')],
                    ['state', t('admin.profileModal.fields.state')],
                    ['district', t('admin.profileModal.fields.district')],
                    ['city', t('admin.profileModal.fields.city')],
                    ['experienceLevel', t('admin.profileModal.fields.experienceLevel')],
                  ].map(([k, lbl]) => (
                    <div key={k}>
                      <label className="mb-1 block font-bold text-[#8A5A2A]">{lbl}</label>
                      <input
                        type="text"
                        value={editForm[k]}
                        onChange={(e) => setEditForm((f) => ({ ...f, [k]: e.target.value }))}
                        className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
                      />
                    </div>
                  ))}
                  <div>
                    <label className="mb-1 block font-bold text-[#8A5A2A]">
                      {t('admin.profileModal.fields.accommodationNeed')}
                    </label>
                    <select
                      value={editForm.accommodationNeed}
                      onChange={(e) =>
                        setEditForm((f) => ({ ...f, accommodationNeed: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
                    >
                      <option value="Not Required">{t('admin.profileModal.notRequired')}</option>
                      <option value="Requested (Subject to Availability)">
                        {t('admin.profileModal.requestedAccommodation')}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-[#8A5A2A]">
                      {t('admin.profileModal.fields.yearsOfExperience')}
                    </label>
                    <input
                      type="number"
                      value={editForm.yearsOfExperience}
                      onChange={(e) =>
                        setEditForm((f) => ({ ...f, yearsOfExperience: Number(e.target.value) }))
                      }
                      className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-bold text-[#8A5A2A]">
                      {t('admin.profileModal.fields.address')}
                    </label>
                    <input
                      type="text"
                      value={editForm.address}
                      onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
                      className="w-full rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-2 text-[#361E13]"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#71352D] px-5 py-2 text-xs font-bold text-[#F7F1E5]"
                    >
                      {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      <span>{t('admin.profileModal.saveChanges')}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <dl className="grid gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="font-bold uppercase text-[#8A5A2A]">
                      {t('admin.profileModal.labels.fullName')}
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-[#361E13]">
                      {participant.surname} {participant.fullName}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase text-[#8A5A2A]">
                      {t('admin.profileModal.labels.ageGender')}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#361E13]">
                      {participant.age} {t('admin.profileModal.labels.yrs')} &bull; {participant.gender}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase text-[#8A5A2A]">
                      {t('admin.profileModal.labels.mobile')}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#361E13]">{participant.mobileNumber}</dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase text-[#8A5A2A]">
                      {t('admin.profileModal.labels.email')}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#361E13]">{participant.email}</dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase text-[#8A5A2A]">
                      {t('admin.profileModal.labels.location')}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#361E13]">
                      {participant.state} / {participant.district} / {participant.city}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase text-[#8A5A2A]">
                      {t('admin.profileModal.labels.categoryExp')}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#361E13]">
                      {participant.experienceLevel} ({participant.yearsOfExperience}{' '}
                      {t('admin.profileModal.labels.yrs')})
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-bold uppercase text-[#8A5A2A]">
                      {t('admin.profileModal.labels.address')}
                    </dt>
                    <dd className="mt-0.5 text-[#361E13]">{participant.address}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="font-bold uppercase text-[#8A5A2A]">
                      {t('admin.profileModal.labels.emergencyContact')}
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#361E13]">
                      {participant.emergencyContactName} ({participant.emergencyContactPhone})
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </div>

          {/* Attendance & Certificate History */}
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-[#C49B43]/40 bg-white p-4">
              <h4 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
                <CalendarCheck className="h-4 w-4 text-[#71352D]" />
                {t('admin.profileModal.attHistoryTitle')}
              </h4>
              <div className="mt-3 space-y-2 text-xs">
                {attendanceHistory.length === 0 ? (
                  <p className="text-[#8A5A2A]">{t('admin.profileModal.noAtt')}</p>
                ) : (
                  attendanceHistory.map((a) => (
                    <div key={a._id} className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-2.5">
                      <div className="flex justify-between font-bold text-[#361E13]">
                        <span>{a.attendanceDate}</span>
                        <span className="text-[#71352D]">{a.status}</span>
                      </div>
                      <p className="text-[11px] text-[#8A5A2A]">
                        {t('admin.profileModal.byPrefix')} {a.markedByName}{' '}
                        {a.notes ? `• ${a.notes}` : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#C49B43]/40 bg-white p-4">
              <h4 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
                <Award className="h-4 w-4 text-[#C49B43]" />
                {t('admin.profileModal.certStatusTitle')}
              </h4>
              {cert ? (
                <div className="mt-3 space-y-2 rounded-xl border border-[#C49B43]/60 bg-[#F7F1E5] p-3 text-xs">
                  <p className="font-display font-bold text-[#71352D]">{cert.certificateNumber}</p>
                  <p>
                    {t('admin.profileModal.status')} <strong>{cert.status}</strong> &bull;{' '}
                    {t('admin.profileModal.approval')}{' '}
                    <strong>{cert.approvalStatus || 'Approved'}</strong>
                  </p>
                  <p>
                    {t('admin.profileModal.emailDelivery')} {cert.emailDeliveryStatus || 'Not Sent'}
                  </p>
                  {cert.status === 'Issued' && (
                    <button
                      type="button"
                      onClick={() =>
                        adminDownloadBlob(
                          `/certificates/${cert.certificateNumber}/pdf?token=${encodeURIComponent(
                            cert.pdfDownloadToken
                          )}`,
                          `ShankhaNaadam-${cert.certificateNumber}.pdf`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-[#71352D] px-3 py-1 text-[11px] font-bold text-[#F7F1E5]"
                    >
                      <Download className="h-3 w-3" />
                      {t('admin.profileModal.downloadCertPdf')}
                    </button>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#8A5A2A]">
                  {t('admin.profileModal.noCertYet')}{' '}
                  <strong>
                    {participant.certificateEligible === true
                      ? t('admin.profileModal.markedEligible')
                      : participant.certificateEligible === false
                        ? t('admin.profileModal.withheld')
                        : t('admin.profileModal.autoAttendance')}
                  </strong>
                </p>
              )}
            </div>
          </div>

          {/* Email Communication History & Admin Notes */}
          <div className="grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-[#C49B43]/40 bg-white p-4">
              <h4 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
                <Mail className="h-4 w-4 text-[#8A5A2A]" />
                {t('admin.profileModal.emailHistoryTitle')}
              </h4>
              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto text-xs">
                {emailHistory.length === 0 ? (
                  <p className="text-[#8A5A2A]">{t('admin.profileModal.noEmails')}</p>
                ) : (
                  emailHistory.map((em) => (
                    <div key={em._id} className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-2.5">
                      <div className="flex justify-between gap-2 font-semibold text-[#361E13]">
                        <span className="truncate">{em.subject}</span>
                        <span className="shrink-0 text-[#71352D]">{em.status}</span>
                      </div>
                      <p className="text-[10px] text-[#8A5A2A]">
                        {new Date(em.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#C49B43]/40 bg-white p-4">
              <h4 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
                <MessageSquarePlus className="h-4 w-4 text-[#71352D]" />
                {t('admin.profileModal.adminNotesTitle')}
              </h4>
              <form onSubmit={handleAddNote} className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={t('admin.profileModal.notePlaceholder')}
                  className="flex-1 rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] px-3 py-1.5 text-xs text-[#361E13]"
                />
                <button
                  type="submit"
                  disabled={savingNote}
                  className="rounded-xl bg-[#71352D] px-3 py-1.5 text-xs font-bold text-[#F7F1E5]"
                >
                  {savingNote ? '...' : t('admin.profileModal.addBtn')}
                </button>
              </form>
              <div className="mt-3 max-h-36 space-y-2 overflow-y-auto text-xs">
                {adminNotes.length === 0 ? (
                  <p className="text-[#8A5A2A]">{t('admin.profileModal.noNotes')}</p>
                ) : (
                  [...adminNotes].reverse().map((n, i) => (
                    <div key={i} className="rounded-xl border border-[#E8D5B5] bg-[#F7F1E5] p-2.5">
                      <p className="text-[#361E13]">{n.note}</p>
                      <p className="mt-0.5 text-[10px] text-[#8A5A2A]">
                        {n.addedByName} &bull; {new Date(n.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Audit History */}
          <div className="rounded-2xl border border-[#C49B43]/40 bg-white p-4">
            <h4 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
              <ShieldAlert className="h-4 w-4 text-[#71352D]" />
              {t('admin.profileModal.auditHistoryTitle')}
            </h4>
            <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs">
              {auditHistory.length === 0 ? (
                <p className="text-[#8A5A2A]">{t('admin.profileModal.noAudit')}</p>
              ) : (
                auditHistory.map((log) => (
                  <div
                    key={log._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F7F1E5] px-3 py-1.5"
                  >
                    <span className="font-medium text-[#361E13]">
                      <strong className="text-[#71352D]">{log.action}:</strong> {log.summary}
                    </span>
                    <span className="text-[10px] text-[#8A5A2A]">
                      {log.actorEmail || log.actorName} &bull;{' '}
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
