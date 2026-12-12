import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Info,
  ShieldAlert,
  UserCheck,
  Award,
  RotateCcw,
  Upload,
  Trash2,
  ShieldCheck,
  Camera,
  Download,
  Loader2,
  FileText,
  ArrowLeft,
  Sparkles,
  MapPin,
  ChevronDown,
  QrCode,
  ExternalLink,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { INDIAN_STATES, STATE_DISTRICTS } from '../data/registrationData';
import {
  downloadPdfBlob,
  registerParticipantApi,
} from '../services/api';
import festivalLogo from '../assets/shankha-naadam-logo.jpg';

const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const INITIAL_FORM = {
  photoFile: null,
  photoPreview: '',
  surname: '',
  fullName: '',
  dob: '',
  age: '',
  gender: '',
  bloodGroup: '',
  aadhaar: '',
  mobile: '',
  email: '',
  physicallyFit: '',
  ownRisk: '',
  state: '',
  district: '',
  city: '',
  address: '',
  experienceLevel: '',
  yearsOfExperience: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  accommodationNeed: 'Not Required',
  registrationCategory: 'Individual',
  groupName: '',
  guardianName: '',
  travelMode: '',
  arrivalDate: '',
  consent: false,
  confirmConchAndId: false,
  confirmForestCurfew: false,
  confirmZeroPlastic: false,
};

const inputBaseClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#C49B43]/45 bg-white/95 px-3.5 py-2.5 text-sm text-[#361E13] shadow-[inset_0_1px_2px_rgba(70,30,25,0.04)] transition-all duration-200 placeholder:text-[#8A5A2A]/45 hover:border-[#C49B43] focus:border-[#C49B43] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#C49B43]/25';

function FormField({ label, id, required = false, error, hint, children }) {
  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className="block text-[11px] font-bold uppercase tracking-[0.13em] text-[#71352D] sm:text-xs"
      >
        {label} {required && <span className="text-[#C49B43]">*</span>}
      </label>
      {children}
      {hint && !error && (
        <p className="mt-1 text-[11px] leading-snug text-[#4D2B1B]/65">{hint}</p>
      )}
      {error && (
        <p className="mt-1 text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function computeAgeFromDob(dobString) {
  if (!dobString || !/^\d{4}-\d{2}-\d{2}$/.test(dobString)) return '';
  const year = Number(dobString.slice(0, 4));
  if (year < 1920 || year > 2025) return '';
  const dob = new Date(dobString);
  if (Number.isNaN(dob.getTime())) return '';
  const ref = new Date('2027-01-05');
  let age = ref.getFullYear() - dob.getFullYear();
  const m = ref.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? String(age) : '';
}

function maskAadhaar(digits) {
  const clean = digits.replace(/\D/g, '');
  if (clean.length !== 12) return clean;
  return `XXXX-XXXX-${clean.slice(8)}`;
}

export default function RegistrationPage() {
  const { t, i18n } = useTranslation();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  // stage: 'form' | 'preview' | 'confirmed'
  const [stage, setStage] = useState('form');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedData, setConfirmedData] = useState(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [pdfNotice, setPdfNotice] = useState('');
  const [validationWarning, setValidationWarning] = useState(null);

  // District suggestions state based on selected state
  const districtBoxRef = useRef(null);
  const [districtDropdownOpen, setDistrictDropdownOpen] = useState(false);
  const [highlightedDistrictIdx, setHighlightedDistrictIdx] = useState(-1);

  const stateDistrictList = useMemo(
    () => (form.state ? STATE_DISTRICTS[form.state] || [] : []),
    [form.state]
  );

  const filteredDistricts = useMemo(() => {
    if (!stateDistrictList.length) return [];
    const query = form.district.trim().toLowerCase();
    if (!query) return stateDistrictList;
    const prefixMatches = stateDistrictList.filter((d) =>
      d.toLowerCase().startsWith(query)
    );
    const partialMatches = stateDistrictList.filter(
      (d) => !d.toLowerCase().startsWith(query) && d.toLowerCase().includes(query)
    );
    return [...prefixMatches, ...partialMatches];
  }, [stateDistrictList, form.district]);

  useEffect(() => {
    if (!districtDropdownOpen) return undefined;
    const handleOutside = (e) => {
      if (districtBoxRef.current && !districtBoxRef.current.contains(e.target)) {
        setDistrictDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [districtDropdownOpen]);

  useEffect(() => {
    return () => {
      if (form.photoPreview) URL.revokeObjectURL(form.photoPreview);
    };
  }, [form.photoPreview]);

  const clearError = (field) => {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name === 'dob') {
      const derivedAge = computeAgeFromDob(value);
      setForm((prev) => ({
        ...prev,
        dob: value,
        age: derivedAge || prev.age,
      }));
      clearError('dob');
      if (derivedAge) clearError('age');
      return;
    }

    if (name === 'aadhaar' || name === 'mobile' || name === 'emergencyContactPhone') {
      const digitsOnly = value.replace(/\D/g, '');
      setForm((prev) => ({ ...prev, [name]: digitsOnly }));
      clearError(name);
      return;
    }

    if (name === 'state') {
      const nextList = STATE_DISTRICTS[value] || [];
      setForm((prev) => ({
        ...prev,
        state: value,
        district:
          prev.district && nextList.some((d) => d.toLowerCase() === prev.district.trim().toLowerCase())
            ? prev.district
            : '',
      }));
      setHighlightedDistrictIdx(-1);
      clearError('state');
      clearError('district');
      return;
    }

    if (name === 'district') {
      setForm((prev) => ({ ...prev, district: value }));
      setDistrictDropdownOpen(true);
      setHighlightedDistrictIdx(0);
      clearError('district');
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    clearError(name);
  };

  const handleSelectSuggestedDistrict = (districtName) => {
    setForm((prev) => ({ ...prev, district: districtName }));
    setDistrictDropdownOpen(false);
    setHighlightedDistrictIdx(-1);
    clearError('district');
  };

  const handleDistrictKeyDown = (e) => {
    if (!districtDropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setDistrictDropdownOpen(true);
      return;
    }
    if (!districtDropdownOpen || filteredDistricts.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedDistrictIdx((prev) =>
        prev < filteredDistricts.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedDistrictIdx((prev) =>
        prev > 0 ? prev - 1 : filteredDistricts.length - 1
      );
    } else if (e.key === 'Enter' && highlightedDistrictIdx >= 0) {
      e.preventDefault();
      handleSelectSuggestedDistrict(filteredDistricts[highlightedDistrictIdx]);
    } else if (e.key === 'Escape') {
      setDistrictDropdownOpen(false);
    }
  };

  const handleCustomSelect = (name, val) => {
    setForm((prev) => ({ ...prev, [name]: val }));
    clearError(name);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/png', 'image/jpeg'];
    const lowerName = file.name.toLowerCase();
    const hasValidExt =
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg');

    if ((file.type && !validTypes.includes(file.type)) || !hasValidExt) {
      setErrors((prev) => ({
        ...prev,
        photoFile: t('registration.form.validation.photoType'),
      }));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        photoFile: t('registration.form.validation.photoSize'),
      }));
      return;
    }

    if (form.photoPreview) URL.revokeObjectURL(form.photoPreview);
    const previewUrl = URL.createObjectURL(file);

    setForm((prev) => ({
      ...prev,
      photoFile: file,
      photoPreview: previewUrl,
    }));
    clearError('photoFile');
  };

  const handleRemovePhoto = () => {
    if (form.photoPreview) URL.revokeObjectURL(form.photoPreview);
    setForm((prev) => ({ ...prev, photoFile: null, photoPreview: '' }));
  };

  const validate = () => {
    const next = {};
    if (!form.photoFile) {
      next.photoFile = t('registration.form.validation.photoRequired');
    }
    if (!form.surname.trim()) {
      next.surname = t('registration.form.validation.surname');
    }
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      next.fullName = t('registration.form.validation.fullName');
    }
    if (!form.dob) {
      next.dob = t('registration.form.validation.dob');
    }

    const numericAge = Number(form.age);
    if (
      form.age === '' ||
      Number.isNaN(numericAge) ||
      !Number.isInteger(numericAge) ||
      numericAge < 10 ||
      numericAge > 120
    ) {
      next.age = t('registration.form.validation.age');
    }

    if (numericAge >= 10 && numericAge < 18 && !form.guardianName.trim()) {
      next.guardianName =
        'Accompanying adult or institutional coordinator name is required for participants under 18 years.';
    }

    if (form.registrationCategory === 'Group / Mandali' && !form.groupName.trim()) {
      next.groupName = 'Please enter your Group / Mandali or institution name.';
    }

    if (!form.gender) {
      next.gender = t('registration.form.validation.gender');
    }

    if (!/^\d{12}$/.test(form.aadhaar)) {
      next.aadhaar = t('registration.form.validation.aadhaar');
    }

    if (!/^\d{10}$/.test(form.mobile)) {
      next.mobile = t('registration.form.validation.mobile');
    }

    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = t('registration.form.validation.email');
    }

    if (!form.state) next.state = t('registration.form.validation.state');
    if (!form.district.trim()) next.district = t('registration.form.validation.district');
    if (!form.city.trim()) next.city = t('registration.form.validation.city');
    if (!form.address.trim() || form.address.trim().length < 8) {
      next.address = t('registration.form.validation.address');
    }

    if (!form.experienceLevel) {
      next.experienceLevel = t('registration.form.validation.experienceLevel');
    }
    if (
      form.yearsOfExperience === '' ||
      Number.isNaN(Number(form.yearsOfExperience)) ||
      Number(form.yearsOfExperience) < 0 ||
      Number(form.yearsOfExperience) > 100
    ) {
      next.yearsOfExperience = t('registration.form.validation.yearsOfExperience');
    }

    if (!form.emergencyContactName.trim()) {
      next.emergencyContactName = t('registration.form.validation.emergencyContactName');
    }
    if (!/^\d{10}$/.test(form.emergencyContactPhone)) {
      next.emergencyContactPhone = t('registration.form.validation.emergencyContactPhone');
    }

    if (!form.travelMode) {
      next.travelMode = 'Please select your mode of travel to Srisailam.';
    }
    if (!form.arrivalDate) {
      next.arrivalDate = 'Please select your expected arrival date.';
    }

    if (!form.confirmConchAndId) {
      next.confirmConchAndId =
        'Please confirm that you are carrying your own conch and valid government photo ID.';
    }
    if (!form.confirmForestCurfew) {
      next.confirmForestCurfew =
        'Please acknowledge the 9:00 PM - 6:00 AM NSTR forest gate curfew and 6:30 AM reporting window.';
    }
    if (!form.confirmZeroPlastic) {
      next.confirmZeroPlastic =
        "Please agree to follow Srisailam's Zero-Plastic Policy.";
    }

    if (!form.consent || form.physicallyFit !== 'Yes' || form.ownRisk !== 'Yes') {
      next.consent = t('registration.form.validation.consent');
    }
    return next;
  };

  const getFieldLabel = (fieldKey) => {
    const labelMap = {
      photoFile: t('registration.form.photoLabel'),
      surname: t('registration.form.surnameLabel'),
      fullName: t('registration.form.fullNameLabel'),
      dob: t('registration.form.dobLabel'),
      age: t('registration.form.ageLabel'),
      gender: t('registration.form.genderLabel'),
      aadhaar: t('registration.form.aadhaarLabel'),
      mobile: t('registration.form.mobileLabel'),
      email: t('registration.form.emailLabel'),
      state: t('registration.form.stateLabel'),
      district: t('registration.form.districtLabel'),
      city: t('registration.form.cityLabel'),
      address: t('registration.form.addressLabel'),
      experienceLevel: t('registration.form.experienceLevelLabel'),
      yearsOfExperience: t('registration.form.yearsExpLabel'),
      emergencyContactName: t('registration.form.emergencyNameLabel'),
      emergencyContactPhone: t('registration.form.emergencyPhoneLabel'),
      guardianName: 'Accompanying Adult / Institutional Coordinator',
      groupName: 'Group / Mandali Name',
      travelMode: 'Mode of Travel',
      arrivalDate: 'Expected Arrival Date',
      confirmConchAndId: 'Personal Conch & Photo ID Confirmation',
      confirmForestCurfew: 'NSTR Forest Curfew & Reporting Acknowledgement',
      confirmZeroPlastic: 'Zero-Plastic Policy Agreement',
      consent: t('registration.form.termsHeading', { defaultValue: 'Terms and Conditions' }),
    };
    return labelMap[fieldKey] || fieldKey;
  };

  const focusErrorField = (fieldKey) => {
    const targetIdMap = {
      photoFile: 'photo-upload-card',
      gender: 'gender-group',
      confirmConchAndId: 'mandatory-compliance-group',
      confirmForestCurfew: 'mandatory-compliance-group',
      confirmZeroPlastic: 'mandatory-compliance-group',
      physicallyFit: 'consent-group',
      ownRisk: 'consent-group',
      consent: 'consent-group',
    };
    const el = document.getElementById(targetIdMap[fieldKey] || fieldKey) || null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof el.focus === 'function') el.focus({ preventScroll: true });
    }
  };

  const handleCloseWarningModal = () => {
    const targetKey = validationWarning?.fieldKey;
    setValidationWarning(null);
    if (targetKey) {
      window.setTimeout(() => focusErrorField(targetKey), 60);
    }
  };

  const handleGoToPreview = (e) => {
    e.preventDefault();
    setSubmitError('');
    const validationErrors = validate();
    const errorKeys = Object.keys(validationErrors);
    if (errorKeys.length > 0) {
      setErrors(validationErrors);
      const firstKey = errorKeys[0];
      setValidationWarning({
        fieldKey: firstKey,
        fieldLabel: getFieldLabel(firstKey),
        message: validationErrors[firstKey],
        totalErrors: errorKeys.length,
      });
      return;
    }
    setErrors({});
    setValidationWarning(null);
    setStage('preview');
    window.scrollTo({ top: 140, behavior: 'smooth' });
  };

  const handleConfirmAndSubmit = async () => {
    if (submitting) return;
    if (
      form.physicallyFit !== 'Yes' ||
      form.ownRisk !== 'Yes' ||
      !form.consent ||
      !form.confirmConchAndId ||
      !form.confirmForestCurfew ||
      !form.confirmZeroPlastic
    ) {
      setErrors(validate());
      setStage('form');
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    setPdfNotice('');

    try {
      const payload = new FormData();
      payload.append('photo', form.photoFile);
      payload.append('surname', form.surname.trim());
      payload.append('fullName', form.fullName.trim());
      payload.append('dob', form.dob);
      payload.append('age', String(form.age));
      payload.append('gender', form.gender);
      payload.append('bloodGroup', form.bloodGroup || '');
      payload.append('aadhaar', form.aadhaar);
      payload.append('mobile', form.mobile);
      payload.append('email', form.email.trim());
      payload.append('physicallyFit', form.physicallyFit);
      payload.append('ownRisk', form.ownRisk);
      payload.append('state', form.state);
      payload.append('district', form.district.trim());
      payload.append('city', form.city.trim());
      payload.append('address', form.address.trim());
      payload.append('experienceLevel', form.experienceLevel);
      payload.append('yearsOfExperience', String(form.yearsOfExperience));
      payload.append('emergencyContactName', form.emergencyContactName.trim());
      payload.append('emergencyContactPhone', form.emergencyContactPhone);
      payload.append('accommodationNeed', form.accommodationNeed);
      payload.append('registrationCategory', form.registrationCategory);
      payload.append('groupName', form.groupName.trim());
      payload.append('guardianName', form.guardianName.trim());
      payload.append('travelMode', form.travelMode);
      payload.append('arrivalDate', form.arrivalDate);
      payload.append('confirmConchAndId', String(form.confirmConchAndId));
      payload.append('confirmForestCurfew', String(form.confirmForestCurfew));
      payload.append('confirmZeroPlastic', String(form.confirmZeroPlastic));
      payload.append('consent', String(form.consent));
      payload.append('lang', i18n.language || 'en');

      const response = await registerParticipantApi(payload);
      const saved = response.data;
      setConfirmedData(saved);
      setStage('confirmed');
      window.scrollTo({ top: 140, behavior: 'smooth' });

      // Automatically trigger final PDF download using generated unique ID
      if (saved.pdfDownloadUrl) {
        setPdfDownloading(true);
        try {
          await downloadPdfBlob(
            saved.pdfDownloadUrl,
            `ShankhaNaadam-${saved.participantId}-Registration.pdf`
          );
          setPdfNotice(t('registration.confirmed.autoDownloaded'));
        } catch (pdfErr) {
          setPdfNotice(
            t('registration.confirmed.autoDownloadIssue', {
              id: saved.participantId,
              error: pdfErr.message,
            })
          );
        } finally {
          setPdfDownloading(false);
        }
      }
    } catch (err) {
      const detailText =
        Array.isArray(err.details) && err.details.length > 0
          ? err.details
              .map((d) => d.message)
              .filter(Boolean)
              .join(' ')
          : '';
      const baseMsg = err.message || t('registration.preview.submitErrorFallback');
      setSubmitError(detailText ? `${baseMsg} (${detailText})` : baseMsg);
      if (Array.isArray(err.details) && err.details.length > 0) {
        const mapped = {};
        err.details.forEach((d) => {
          if (d.field) mapped[d.field] = d.message;
        });
        setErrors((prev) => ({ ...prev, ...mapped }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadQrPass = () => {
    if (!confirmedData?.qrImageDataUrl) return;
    const link = document.createElement('a');
    link.href = confirmedData.qrImageDataUrl;
    link.download = `ShankhaNaadam-${confirmedData.participantId}-QR-Pass.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleManualPdfDownload = async () => {
    if (!confirmedData?.pdfDownloadUrl || pdfDownloading) return;
    setPdfDownloading(true);
    setPdfNotice('');
    try {
      await downloadPdfBlob(
        confirmedData.pdfDownloadUrl,
        `ShankhaNaadam-${confirmedData.participantId}-Registration.pdf`
      );
      setPdfNotice(t('registration.confirmed.manualDownloadSuccess'));
    } catch (err) {
      setPdfNotice(t('registration.confirmed.manualDownloadFailed', { error: err.message }));
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleReset = () => {
    if (form.photoPreview) URL.revokeObjectURL(form.photoPreview);
    setForm(INITIAL_FORM);
    setErrors({});
    setSubmitError('');
    setConfirmedData(null);
    setPdfNotice('');
    setStage('form');
  };

  return (
    <section className="relative min-h-[82vh] overflow-hidden bg-gradient-to-b from-[#F7F1E5] via-[#FBF6ED] to-[#E8D5B5]/65 py-8 sm:py-12 lg:py-16">
      {/* Devotional Ambient Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0 bg-temple-lattice bg-lattice opacity-25" />
        <div
          className="animate-sunrise-pulse absolute -left-24 top-6 h-96 w-96 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(196, 155, 67, 0.2) 0%, rgba(232, 213, 181, 0.12) 60%, transparent 80%)',
          }}
        />
        <div
          className="animate-sunrise-pulse absolute -right-24 bottom-10 h-96 w-96 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(113, 53, 45, 0.14) 0%, rgba(196, 155, 67, 0.08) 60%, transparent 80%)',
          }}
        />
        <svg
          viewBox="0 0 400 400"
          fill="none"
          className="animate-mandala-slow absolute -right-32 top-20 hidden h-[420px] w-[420px] text-[#C49B43]/[0.1] lg:block"
        >
          <circle cx="200" cy="200" r="188" stroke="currentColor" strokeWidth="1" strokeDasharray="5 8" />
          <circle cx="200" cy="200" r="142" stroke="currentColor" strokeWidth="0.9" />
          {[0, 30, 60, 90, 120, 150].map((deg) => (
            <ellipse
              key={deg}
              cx="200"
              cy="200"
              rx="174"
              ry="42"
              stroke="currentColor"
              strokeWidth="0.8"
              transform={`rotate(${deg} 200 200)`}
            />
          ))}
        </svg>
      </div>

      <div className="section-container relative z-10">
        <div className="grid items-start gap-7 lg:grid-cols-12 lg:gap-9">
          {/* Desktop Sticky Devotional Info Rail */}
          <aside className="animate-fade-up space-y-4 lg:sticky lg:top-28 lg:col-span-4">
            <div className="relative overflow-hidden rounded-3xl border border-[#C49B43]/55 bg-gradient-to-br from-[#3B1A15] via-[#5A2821] to-[#71352D] p-5 text-[#F7F1E5] shadow-[0_22px_50px_-14px_rgba(59,26,21,0.55)] sm:p-6">
              <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#C49B43] via-[#F2DFB0] to-[#8A5A2A]" />
              <div className="flex items-center gap-3">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#C49B43] bg-[#461E19] shadow-sm">
                  <img
                    src={festivalLogo}
                    alt={t('common.eventTitle')}
                    className="h-full w-full scale-[1.04] rounded-full object-cover"
                  />
                </div>
                <div>
                  <span className="block font-display text-[10px] font-bold uppercase tracking-[0.2em] text-[#E0BE71]">
                    {t('common.eventTitle')} &bull; 2027
                  </span>
                  <h2 className="font-display text-base font-bold text-[#FBF6ED] sm:text-lg">
                    {t('registration.sidebar.workflowTitle')}
                  </h2>
                </div>
              </div>
              <ul className="mt-5 space-y-3 text-xs leading-relaxed text-[#E8D5B5]/90 sm:text-sm">
                <li className="flex items-start gap-3 rounded-xl border border-[#C49B43]/20 bg-[#361E13]/45 p-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C49B43]/20 text-[#F2DFB0]">
                    <UserCheck className="h-3.5 w-3.5" />
                  </span>
                  <span>{t('registration.sidebar.step1')}</span>
                </li>
                <li className="flex items-start gap-3 rounded-xl border border-[#C49B43]/20 bg-[#361E13]/45 p-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C49B43]/20 text-[#F2DFB0]">
                    <FileText className="h-3.5 w-3.5" />
                  </span>
                  <span>{t('registration.sidebar.step2')}</span>
                </li>
                <li className="flex items-start gap-3 rounded-xl border border-[#C49B43]/20 bg-[#361E13]/45 p-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#C49B43]/20 text-[#F2DFB0]">
                    <Award className="h-3.5 w-3.5" />
                  </span>
                  <span>{t('registration.sidebar.step3')}</span>
                </li>
              </ul>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-[#C49B43]/45 bg-gradient-to-br from-[#FBF6ED] to-[#E8D5B5]/65 p-4 text-xs leading-relaxed text-[#361E13] shadow-card sm:p-5">
              <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#71352D]">
                <Info className="h-4 w-4 shrink-0 text-[#C49B43]" />
                <span>{t('registration.sidebar.noticeTitle')}</span>
              </div>
              <p className="mt-1.5 text-[#4D2B1B]/85">
                {t('registration.sidebar.noticeBody')}
              </p>
              <Link
                to="/participant-portal"
                className="mt-3 inline-block font-display text-[11px] font-bold uppercase tracking-wider text-[#71352D] underline decoration-[#C49B43] underline-offset-4 transition-colors hover:text-[#361E13]"
              >
                {t('registration.sidebar.alreadyRegisteredLink')}
              </Link>
            </div>
          </aside>

          {/* Main Interactive Devotional Form Card */}
          <div className="animate-fade-up lg:col-span-8" style={{ animationDelay: '0.08s' }}>
            <div className="overflow-hidden rounded-3xl border border-[#C49B43]/60 bg-white/95 shadow-[0_24px_60px_-15px_rgba(70,30,25,0.2)] backdrop-blur-sm">
              <div className="h-2 w-full bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />

              {/* Devotional 3-Step Progress Header */}
              <div className="border-b border-[#C49B43]/35 bg-gradient-to-r from-[#FBF6ED] via-[#F2E5CF]/65 to-[#FBF6ED] px-4 py-3.5 sm:px-8">
                <div className="grid grid-cols-3 gap-2 text-center sm:gap-4">
                  {[
                    { key: 'form', step: 1, label: t('registration.stepper.step1') },
                    { key: 'preview', step: 2, label: t('registration.stepper.step2') },
                    { key: 'confirmed', step: 3, label: t('registration.stepper.step3') },
                  ].map((s) => {
                    const stepOrder = { form: 1, preview: 2, confirmed: 3 };
                    const currentStep = stepOrder[stage] || 1;
                    const isDone = currentStep > s.step;
                    const isCurrent = currentStep === s.step;
                    return (
                      <div
                        key={s.key}
                        className={`rounded-xl border px-2 py-2.5 text-[10px] font-bold uppercase tracking-wider transition-all duration-300 sm:px-3 sm:text-xs ${isCurrent
                          ? 'border-[#C49B43] bg-gradient-to-r from-[#71352D] via-[#5A2821] to-[#8A5A2A] text-[#F2DFB0] shadow-card'
                          : isDone
                            ? 'border-[#C49B43]/70 bg-[#E8D5B5]/65 text-[#361E13]'
                            : 'border-[#E8D5B5] bg-white/85 text-[#4D2B1B]/65'
                          }`}
                      >
                        {s.label}
                      </div>
                    );
                  })}
                </div>
              </div>

                <div className="p-5 sm:p-8 lg:p-10">
                  {/* STAGE 3: CONFIRMED REGISTRATION & PDF DOWNLOAD */}
                  {stage === 'confirmed' && confirmedData && (
                    <div className="animate-fade-up">
                      <div className="flex flex-col gap-4 rounded-2xl border border-[#C49B43]/55 bg-gradient-to-r from-[#F7F1E5] via-white to-[#E8D5B5]/65 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                        <div className="flex items-center gap-3 text-[#71352D]">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#71352D] to-[#8A5A2A] text-[#F7F1E5] shadow-sm">
                            <CheckCircle2 className="h-7 w-7 text-[#E8D5B5]" />
                          </div>
                          <div>
                            <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#8A5A2A]">
                              {t('registration.confirmed.eyebrow')}
                            </p>
                            <h2 className="font-display text-xl font-bold text-navy-950 sm:text-2xl">
                              {t('registration.confirmed.welcome', {
                                name: `${confirmedData.surname} ${confirmedData.fullName}`,
                              })}
                            </h2>
                          </div>
                        </div>

                        <div className="rounded-2xl border-2 border-[#FFD24C] bg-gradient-to-br from-[#71352D] via-[#5A2821] to-[#8A5A2A] px-5 py-3 text-center shadow-[0_10px_28px_-8px_rgba(196,155,67,0.55)]">
                          <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFE89E]">
                            {t('registration.confirmed.idLabel')}
                          </span>
                          <span className="mt-1.5 inline-block rounded-xl border border-[#FFF2B2] bg-gradient-to-r from-[#FFE57F] via-[#FFD54F] to-[#FFC82C] px-4 py-1 font-display text-xl font-extrabold tracking-wider text-[#520810] shadow-sm">
                            {confirmedData.participantId}
                          </span>
                        </div>
                      </div>

                      {pdfNotice && (
                        <div className="mt-5 rounded-xl border border-[#C49B43]/60 bg-[#F7F1E5] p-4 text-xs leading-relaxed text-[#361E13] sm:text-sm">
                          {pdfNotice}
                        </div>
                      )}

                      <dl className="mt-6 grid gap-4 rounded-2xl border border-[#E8D5B5] bg-gradient-to-br from-[#F7F1E5]/70 via-white to-[#E8D5B5]/35 p-4 text-sm sm:grid-cols-2 sm:p-6">
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-saffron-600">
                            {t('registration.confirmed.nameGenderLabel')}
                          </dt>
                          <dd className="mt-0.5 font-semibold text-navy-950">
                            {confirmedData.surname} {confirmedData.fullName} (
                            {t(`common.${String(confirmedData.gender || '').toLowerCase()}`, {
                              defaultValue: confirmedData.gender,
                            })}
                            )
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-saffron-600">
                            {t('registration.confirmed.ageStatusLabel')}
                          </dt>
                          <dd className="mt-0.5 font-semibold text-navy-950">
                            {confirmedData.age} {t('common.years')} &bull;{' '}
                            {confirmedData.registrationStatus === 'Confirmed'
                              ? t('common.confirmed')
                              : confirmedData.registrationStatus}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-saffron-600">
                            {t('registration.confirmed.mobileEmailLabel')}
                          </dt>
                          <dd className="mt-0.5 break-all font-semibold text-navy-950">
                            {confirmedData.mobileNumber} &bull; {confirmedData.email}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-saffron-600">
                            {t('registration.confirmed.locationLabel')}
                          </dt>
                          <dd className="mt-0.5 font-semibold text-navy-950">
                            {confirmedData.city}, {confirmedData.district}, {confirmedData.state}
                          </dd>
                        </div>
                      </dl>

                      {/* Digital Attendance QR Pass Card */}
                      {confirmedData.qrImageDataUrl && (
                        <div className="mt-5 flex flex-col items-center gap-4 rounded-2xl border border-[#C49B43]/55 bg-gradient-to-br from-[#F7F1E5] via-white to-[#E8D5B5]/45 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                          <div className="flex flex-col items-center gap-4 sm:flex-row">
                            <div className="shrink-0 rounded-xl border-2 border-[#C49B43] bg-white p-2 shadow-sm">
                              <img
                                src={confirmedData.qrImageDataUrl}
                                alt={`Attendance QR Pass for ${confirmedData.participantId}`}
                                className="h-28 w-28 object-contain sm:h-32 sm:w-32"
                              />
                            </div>
                            <div className="text-center sm:text-left">
                              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/40 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#71352D]">
                                <QrCode className="h-3 w-3 text-[#C49B43]" />
                                <span>
                                  {t('registration.confirmed.qrBadge', {
                                    status: confirmedData.qrStatus || 'Active',
                                  })}
                                </span>
                              </div>
                              <p className="mt-2 text-xs font-semibold text-[#361E13] sm:text-sm">
                                {t('registration.confirmed.qrHint1')}
                              </p>
                              <p className="mt-1 text-[11px] text-[#8A5A2A]">
                                {t('registration.confirmed.qrHint2')}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleDownloadQrPass}
                            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#8A5A2A] bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#361E13] transition hover:bg-[#F7F1E5]"
                          >
                            <QrCode className="h-3.5 w-3.5 text-[#71352D]" />
                            <span>{t('registration.confirmed.downloadQrBtn')}</span>
                          </button>
                        </div>
                      )}

                      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                        <button
                          type="button"
                          onClick={handleManualPdfDownload}
                          disabled={pdfDownloading}
                          className="btn-gold min-h-[46px] flex-1 sm:flex-initial"
                        >
                          {pdfDownloading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          <span>
                            {pdfDownloading
                              ? t('registration.confirmed.generatingBtn')
                              : t('registration.confirmed.downloadBtn')}
                          </span>
                        </button>

                        <Link
                          to="/participant-portal"
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#71352D] bg-[#71352D] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#F7F1E5] transition hover:bg-[#5A2821]"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-[#C49B43]" />
                          <span>{t('registration.confirmed.portalBtn')}</span>
                        </Link>

                        <button
                          type="button"
                          onClick={handleReset}
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#8A5A2A] bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#361E13] transition hover:bg-[#F7F1E5]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{t('registration.confirmed.anotherBtn')}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STAGE 2: PREVIEW DETAILS & DEVOTIONAL SLIP PREVIEW (NO ID GENERATED YET) */}
                  {stage === 'preview' && (
                    <div className="animate-fade-up space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8D5B5] pb-4">
                        <div>
                          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-saffron-600">
                            {t('registration.preview.eyebrow')}
                          </p>
                          <h2 className="mt-1 font-display text-xl font-bold text-navy-950 sm:text-2xl">
                            {t('registration.preview.title')}
                          </h2>
                        </div>
                        <span className="rounded-full border border-[#C49B43]/70 bg-[#E8D5B5]/70 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#71352D]">
                          {t('registration.preview.pendingBadge')}
                        </span>
                      </div>

                      {/* Devotional A4 Slip Visual Preview */}
                      <div className="rounded-2xl border-4 border-double border-[#C49B43]/80 bg-gradient-to-b from-[#F7F1E5] to-[#E8D5B5]/55 p-4 shadow-card sm:p-6">
                        <div className="flex flex-col items-center justify-between gap-4 rounded-xl bg-gradient-to-r from-[#5A2821] via-[#71352D] to-[#8A5A2A] p-4 text-center text-[#F7F1E5] sm:flex-row sm:text-left">
                          <div className="flex items-center gap-3">
                            <img
                              src={festivalLogo}
                              alt={t('common.eventTitle')}
                              className="h-12 w-12 rounded-full border border-[#C49B43] bg-[#3B1A15] object-cover ring-2 ring-[#E8D5B5]/60"
                            />
                            <div>
                              <p className="font-display text-sm font-bold tracking-[0.14em] text-gold-200 sm:text-base">
                                {t('common.eventTitle')} &bull; 2027
                              </p>
                              <p className="text-[11px] text-ivory-200/85">
                                {t('common.dates')} &bull; {t('common.venueShort')}
                              </p>
                            </div>
                          </div>
                          <div className="rounded-lg border border-[#C49B43]/60 bg-white/10 px-3 py-1.5 text-center backdrop-blur-sm">
                            <span className="block text-[9px] uppercase tracking-widest text-[#E8D5B5]">
                              {t('registration.preview.pendingIdLabel')}
                            </span>
                            <span className="font-display text-xs font-bold text-white">
                              {t('registration.preview.pendingIdVal')}
                            </span>
                          </div>
                        </div>

                        <div className="mt-5 flex flex-col-reverse gap-5 sm:flex-row">
                          <dl className="grid flex-1 gap-3 text-xs sm:grid-cols-2 sm:text-sm">
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                {t('registration.preview.fields.name')}
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {form.surname} {form.fullName}
                              </dd>
                            </div>
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                {t('registration.preview.fields.dobAge')}
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {form.dob} ({form.age} {t('common.yrs')})
                              </dd>
                            </div>
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                {t('registration.preview.fields.genderAadhaar')}
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {t(`common.${String(form.gender || '').toLowerCase()}`, {
                                  defaultValue: form.gender,
                                })}{' '}
                                &bull; {maskAadhaar(form.aadhaar)}
                              </dd>
                            </div>
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                {t('registration.preview.fields.mobileEmail')}
                              </dt>
                              <dd className="break-all font-semibold text-navy-950">
                                {form.mobile} &bull; {form.email}
                              </dd>
                            </div>
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                {t('registration.preview.fields.location')}
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {form.city}, {form.district}, {form.state}
                              </dd>
                            </div>
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                {t('registration.preview.fields.experience')}
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {t(`registration.form.experienceOptions.${form.experienceLevel}`, {
                                  defaultValue: form.experienceLevel,
                                })}{' '}
                                ({form.yearsOfExperience} {t('common.yrs')})
                              </dd>
                            </div>
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                {t('registration.preview.fields.declarations')}
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {t('registration.preview.fitLabel')}:{' '}
                                {form.physicallyFit === 'Yes' ? t('common.yes') : t('common.no')}{' '}
                                &bull; {t('registration.preview.ownRiskLabel')}:{' '}
                                {form.ownRisk === 'Yes' ? t('common.yes') : t('common.no')}
                              </dd>
                            </div>
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                {t('registration.preview.fields.emergency')}
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {form.emergencyContactName} ({form.emergencyContactPhone})
                              </dd>
                            </div>
                            {form.bloodGroup && (
                              <div>
                                <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                  {t('registration.preview.fields.bloodGroup')}
                                </dt>
                                <dd className="font-semibold text-navy-950">
                                  {form.bloodGroup}
                                </dd>
                              </div>
                            )}
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                Category
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {form.registrationCategory}
                                {form.registrationCategory === 'Group / Mandali' && form.groupName
                                  ? ` — ${form.groupName}`
                                  : ''}
                              </dd>
                            </div>
                            {form.guardianName && (
                              <div>
                                <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                  Accompanying Adult / Coordinator
                                </dt>
                                <dd className="font-semibold text-navy-950">
                                  {form.guardianName}
                                </dd>
                              </div>
                            )}
                            <div>
                              <dt className="font-bold uppercase tracking-wider text-saffron-600">
                                Travel &amp; Arrival
                              </dt>
                              <dd className="font-semibold text-navy-950">
                                {form.travelMode} • Arriving {form.arrivalDate}
                              </dd>
                            </div>
                          </dl>

                          {form.photoPreview && (
                            <div className="mx-auto shrink-0 text-center sm:mx-0">
                              <img
                                src={form.photoPreview}
                                alt={t('registration.preview.photoPreview')}
                                className="h-32 w-28 rounded-xl border-2 border-[#C49B43] bg-white object-cover shadow-sm"
                              />
                              <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider text-maroon-800">
                                {t('registration.preview.photoPreview')}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {submitError && (
                        <div
                          className="rounded-xl border border-[#71352D]/40 bg-[#71352D]/10 p-4 text-sm font-medium text-[#71352D] shadow-sm"
                          role="alert"
                        >
                          <div className="flex items-start gap-2.5">
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-maroon-800" />
                            <span>{submitError}</span>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col-reverse gap-3 border-t border-[#E8D5B5] pt-5 sm:flex-row sm:justify-between">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => {
                            setSubmitError('');
                            setStage('form');
                          }}
                          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#8A5A2A] bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#361E13] transition hover:bg-[#F7F1E5]"
                        >
                          <ArrowLeft className="h-4 w-4" />
                          <span>{t('registration.preview.backBtn')}</span>
                        </button>

                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleConfirmAndSubmit}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8A5A2A] via-[#71352D] to-[#361E13] px-8 py-3 font-display text-xs font-bold uppercase tracking-[0.16em] text-[#F7F1E5] shadow-card transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {submitting ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>{t('registration.preview.submittingBtn')}</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-4 w-4 text-[#C49B43]" />
                              <span>{t('registration.preview.confirmBtn')}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STAGE 1: REGISTRATION FORM */}
                  {stage === 'form' && (
                    <form onSubmit={handleGoToPreview} noValidate className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gold-300/45 pb-4">
                        <div>
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-saffron-600">
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>{t('registration.form.deskBadge')}</span>
                          </div>
                          <h2 className="mt-0.5 font-display text-xl font-bold text-navy-950 sm:text-2xl">
                            {t('registration.form.title')}
                          </h2>
                          <p className="mt-1 text-xs text-navy-900/70 sm:text-sm">
                            {t('registration.form.requiredNote')}
                          </p>
                        </div>
                      </div>

                      {/* Section 1: Personal, Photo & Eligibility */}
                      <fieldset className="space-y-5 rounded-2xl border border-[#C49B43]/45 bg-gradient-to-b from-[#FBF6ED] to-[#F2E5CF]/45 p-4 shadow-sm sm:p-6">
                        <legend className="flex items-center gap-2.5 rounded-full border border-[#C49B43]/55 bg-white px-3.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-[#71352D] shadow-sm sm:text-sm">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#71352D] to-[#8A5A2A] text-[11px] text-[#F2DFB0]">
                            1
                          </span>
                          <span>{t('registration.form.section1')}</span>
                        </legend>

                        {/* Participant Photo Upload (PNG / JPG) */}
                        <div
                          id="photo-upload-card"
                          className="rounded-2xl border-2 border-dashed border-[#C49B43]/55 bg-gradient-to-r from-[#F7F1E5] via-[#E8D5B5]/45 to-[#F7F1E5] p-4 sm:p-5"
                        >
                          <div className="flex flex-col items-center gap-4 sm:flex-row">
                            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-gold-400 bg-white shadow-gold">
                              {form.photoPreview ? (
                                <img
                                  src={form.photoPreview}
                                  alt={t('registration.preview.photoPreview')}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Camera className="h-8 w-8 text-saffron-600/60" />
                              )}
                            </div>

                            <div className="flex-1 text-center sm:text-left">
                              <label
                                htmlFor="photoFile"
                                className="block text-xs font-bold uppercase tracking-wider text-maroon-900"
                              >
                                {t('registration.form.photoLabel')}{' '}
                                <span className="text-saffron-600">*</span>
                              </label>
                              <p className="mt-1 text-xs text-navy-900/70">
                                {t('registration.form.photoHint')}
                              </p>

                              <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                                <label
                                  htmlFor="photoFile"
                                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-saffron-600 to-maroon-900 px-4 py-2 text-xs font-semibold text-gold-100 shadow-sm transition hover:brightness-110"
                                >
                                  <Upload className="h-3.5 w-3.5" />
                                  <span>
                                    {form.photoFile
                                      ? t('registration.form.changePhoto')
                                      : t('registration.form.choosePhoto')}
                                  </span>
                                </label>
                                <input
                                  id="photoFile"
                                  name="photoFile"
                                  type="file"
                                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                                  onChange={handlePhotoUpload}
                                  className="sr-only"
                                />

                                {form.photoFile && (
                                  <button
                                    type="button"
                                    onClick={handleRemovePhoto}
                                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-maroon-700/40 bg-white px-3.5 py-2 text-xs font-semibold text-maroon-800 hover:bg-maroon-900 hover:text-white"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>{t('registration.form.removePhoto')}</span>
                                  </button>
                                )}
                              </div>

                              {form.photoFile && (
                                <p className="mt-2 text-[11px] font-medium text-[#8A5A2A]">
                                  {t('registration.form.selectedPhoto', {
                                    name: form.photoFile.name,
                                    size: (form.photoFile.size / 1024).toFixed(0),
                                  })}
                                </p>
                              )}
                              {errors.photoFile && (
                                <p className="mt-2 text-xs font-medium text-red-600" role="alert">
                                  {errors.photoFile}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Surname & Full Name */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            label={t('registration.form.surnameLabel')}
                            id="surname"
                            required
                            error={errors.surname}
                          >
                            <input
                              id="surname"
                              name="surname"
                              type="text"
                              value={form.surname}
                              onChange={handleChange}
                              placeholder={t('registration.form.surnamePlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>

                          <FormField
                            label={t('registration.form.fullNameLabel')}
                            id="fullName"
                            required
                            error={errors.fullName}
                          >
                            <input
                              id="fullName"
                              name="fullName"
                              type="text"
                              value={form.fullName}
                              onChange={handleChange}
                              placeholder={t('registration.form.fullNamePlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>
                        </div>

                        {/* DOB, Age, Gender */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
                          <div className="lg:col-span-4">
                            <FormField
                              label={t('registration.form.dobLabel')}
                              id="dob"
                              required
                              error={errors.dob}
                            >
                              <input
                                id="dob"
                                name="dob"
                                type="date"
                                max="2017-01-05"
                                min="1907-01-01"
                                value={form.dob}
                                onChange={handleChange}
                                className={inputBaseClass}
                              />
                            </FormField>
                          </div>

                          <div className="lg:col-span-3">
                            <FormField
                              label={t('registration.form.ageLabel')}
                              id="age"
                              required
                              error={errors.age}
                              hint={t('registration.form.ageHint')}
                            >
                              <input
                                id="age"
                                name="age"
                                type="number"
                                inputMode="numeric"
                                min="10"
                                max="120"
                                value={form.age}
                                onChange={handleChange}
                                placeholder={t('registration.form.agePlaceholder')}
                                className={inputBaseClass}
                              />
                            </FormField>
                          </div>

                          <div id="gender-group" className="sm:col-span-2 lg:col-span-5">
                            <span className="block text-[11px] font-bold uppercase tracking-[0.13em] text-maroon-900 sm:text-xs">
                              {t('registration.form.genderLabel')} <span className="text-saffron-600">*</span>
                            </span>
                            <div className="mt-1.5 grid grid-cols-3 gap-2">
                              {['Male', 'Female', 'Other'].map((g) => {
                                const active = form.gender === g;
                                return (
                                  <button
                                    key={g}
                                    type="button"
                                    onClick={() => handleCustomSelect('gender', g)}
                                    aria-pressed={active}
                                    className={`min-h-[46px] rounded-xl border text-xs font-bold transition-all ${active
                                      ? 'border-[#71352D] bg-gradient-to-r from-[#71352D] via-[#8A5A2A] to-[#C49B43] text-[#F7F1E5] shadow-gold'
                                      : 'border-gold-300/75 bg-white text-navy-900 hover:border-saffron-500/70 hover:bg-ivory-50'
                                      }`}
                                  >
                                    {t(`common.${g.toLowerCase()}`, { defaultValue: g })}
                                  </button>
                                );
                              })}
                            </div>
                            {errors.gender && (
                              <p className="mt-1 text-xs font-medium text-red-600" role="alert">
                                {errors.gender}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Aadhaar, Mobile & Email */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          <FormField
                            label={t('registration.form.aadhaarLabel')}
                            id="aadhaar"
                            required
                            error={errors.aadhaar}
                            hint={t('registration.form.aadhaarHint')}
                          >
                            <input
                              id="aadhaar"
                              name="aadhaar"
                              type="text"
                              inputMode="numeric"
                              maxLength={12}
                              value={form.aadhaar}
                              onChange={handleChange}
                              placeholder={t('registration.form.aadhaarPlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>

                          <FormField
                            label={t('registration.form.mobileLabel')}
                            id="mobile"
                            required
                            error={errors.mobile}
                          >
                            <input
                              id="mobile"
                              name="mobile"
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              value={form.mobile}
                              onChange={handleChange}
                              placeholder={t('registration.form.mobilePlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>

                          <FormField
                            label={t('registration.form.emailLabel')}
                            id="email"
                            required
                            error={errors.email}
                          >
                            <input
                              id="email"
                              name="email"
                              type="email"
                              value={form.email}
                              onChange={handleChange}
                              placeholder={t('registration.form.emailPlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            label="Registration Category"
                            id="registrationCategory"
                            required
                            hint="Bring your own clean, functional Shankha (conch); conches are not provided at the venue."
                          >
                            <select
                              id="registrationCategory"
                              name="registrationCategory"
                              value={form.registrationCategory}
                              onChange={handleChange}
                              className={inputBaseClass}
                            >
                              <option value="Individual">Individual</option>
                              <option value="Group / Mandali">Group / Mandali</option>
                            </select>
                          </FormField>

                          {form.registrationCategory === 'Group / Mandali' && (
                            <FormField
                              label="Group / Mandali / Institution Name"
                              id="groupName"
                              required
                              error={errors.groupName}
                            >
                              <input
                                id="groupName"
                                name="groupName"
                                type="text"
                                value={form.groupName}
                                onChange={handleChange}
                                placeholder="Enter Mandali or institution name"
                                className={inputBaseClass}
                              />
                            </FormField>
                          )}

                          {(Number(form.age) > 0 && Number(form.age) < 18) || form.guardianName ? (
                            <FormField
                              label="Accompanying Adult / Institutional Coordinator"
                              id="guardianName"
                              required={Number(form.age) > 0 && Number(form.age) < 18}
                              error={errors.guardianName}
                              hint="Mandatory for participants under 18 years of age."
                            >
                              <input
                                id="guardianName"
                                name="guardianName"
                                type="text"
                                value={form.guardianName}
                                onChange={handleChange}
                                placeholder="Full name of accompanying parent, guardian, or coordinator"
                                className={inputBaseClass}
                              />
                            </FormField>
                          ) : null}
                        </div>
                      </fieldset>

                      {/* Section 2: Residential Location */}
                      <fieldset className="space-y-4 rounded-2xl border border-[#C49B43]/45 bg-gradient-to-b from-[#FBF6ED] to-[#F2E5CF]/45 p-4 shadow-sm sm:p-6">
                        <legend className="flex items-center gap-2.5 rounded-full border border-[#C49B43]/55 bg-white px-3.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-[#71352D] shadow-sm sm:text-sm">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#5A2821] to-[#8A5A2A] text-[11px] text-[#F2DFB0]">
                            2
                          </span>
                          <span>{t('registration.form.section2')}</span>
                        </legend>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          <FormField
                            label={t('registration.form.stateLabel')}
                            id="state"
                            required
                            error={errors.state}
                          >
                            <select
                              id="state"
                              name="state"
                              value={form.state}
                              onChange={handleChange}
                              className={inputBaseClass}
                            >
                              <option value="">{t('registration.form.statePlaceholder')}</option>
                              {INDIAN_STATES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </FormField>

                          <FormField
                            label={t('registration.form.districtLabel')}
                            id="district"
                            required
                            error={errors.district}
                            hint={
                              form.state
                                ? t('registration.form.districtHintSelected', {
                                    count: stateDistrictList.length,
                                    state: form.state,
                                  })
                                : t('registration.form.districtHintEmpty')
                            }
                          >
                            <div ref={districtBoxRef} className="relative">
                              <input
                                id="district"
                                name="district"
                                type="text"
                                autoComplete="off"
                                role="combobox"
                                aria-autocomplete="list"
                                aria-expanded={districtDropdownOpen && Boolean(form.state)}
                                value={form.district}
                                onFocus={() => setDistrictDropdownOpen(true)}
                                onChange={handleChange}
                                onKeyDown={handleDistrictKeyDown}
                                placeholder={
                                  form.state
                                    ? t('registration.form.districtPlaceholderSelected', {
                                        state: form.state,
                                      })
                                    : t('registration.form.districtPlaceholderEmpty')
                                }
                                className={`${inputBaseClass} pr-9`}
                              />
                              <button
                                type="button"
                                tabIndex={-1}
                                aria-label="Toggle district suggestions"
                                onClick={() => setDistrictDropdownOpen((prev) => !prev)}
                                className="absolute right-2.5 top-[calc(50%+3px)] -translate-y-1/2 text-maroon-800/60 hover:text-maroon-900"
                              >
                                <ChevronDown
                                  className={`h-4 w-4 transition-transform ${districtDropdownOpen ? 'rotate-180' : ''
                                    }`}
                                />
                              </button>

                              {districtDropdownOpen && (
                                <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-2xl border border-gold-400/75 bg-white shadow-elevated">
                                  {!form.state ? (
                                    <div className="px-3.5 py-3 text-xs text-navy-800/75">
                                      {t('registration.form.districtNeedState')}
                                    </div>
                                  ) : filteredDistricts.length === 0 ? (
                                    <div className="px-3.5 py-3 text-xs text-navy-800/75">
                                      {t('registration.form.districtNoMatch', { state: form.state })}
                                    </div>
                                  ) : (
                                    <>
                                      <div className="flex items-center justify-between border-b border-ivory-200 bg-gradient-to-r from-[#fff8ea] to-[#fcf1dc] px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-maroon-900">
                                        <span className="flex items-center gap-1">
                                          <MapPin className="h-3 w-3 text-saffron-600" />
                                          <span>
                                            {t('registration.form.districtListHeader', {
                                              state: form.state,
                                            })}
                                          </span>
                                        </span>
                                        <span>{filteredDistricts.length}</span>
                                      </div>
                                      <ul
                                        role="listbox"
                                        aria-label={`District suggestions for ${form.state}`}
                                        className="max-h-52 divide-y divide-ivory-100 overflow-y-auto p-1"
                                      >
                                        {filteredDistricts.map((dist, idx) => {
                                          const isSelected =
                                            form.district.trim().toLowerCase() === dist.toLowerCase();
                                          const isHighlighted = idx === highlightedDistrictIdx;
                                          return (
                                            <li key={dist}>
                                              <button
                                                type="button"
                                                role="option"
                                                aria-selected={isSelected}
                                                onMouseDown={(ev) => {
                                                  ev.preventDefault();
                                                  handleSelectSuggestedDistrict(dist);
                                                }}
                                                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition ${isSelected
                                                  ? 'bg-gradient-to-r from-maroon-900 to-saffron-600 font-bold text-gold-100'
                                                  : isHighlighted
                                                    ? 'bg-gold-100 text-navy-950'
                                                    : 'text-navy-900 hover:bg-ivory-100'
                                                  }`}
                                              >
                                                <span>{dist}</span>
                                                {isSelected && (
                                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                                )}
                                              </button>
                                            </li>
                                          );
                                        })}
                                      </ul>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </FormField>

                          <FormField
                            label={t('registration.form.cityLabel')}
                            id="city"
                            required
                            error={errors.city}
                          >
                            <input
                              id="city"
                              name="city"
                              type="text"
                              value={form.city}
                              onChange={handleChange}
                              placeholder={t('registration.form.cityPlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>
                        </div>

                        <FormField
                          label={t('registration.form.addressLabel')}
                          id="address"
                          required
                          error={errors.address}
                        >
                          <textarea
                            id="address"
                            name="address"
                            rows={2}
                            value={form.address}
                            onChange={handleChange}
                            placeholder={t('registration.form.addressPlaceholder')}
                            className={inputBaseClass}
                          />
                        </FormField>
                      </fieldset>

                      {/* Section 3: Conch-Blowing Experience & Support */}
                      <fieldset className="space-y-4 rounded-2xl border border-[#C49B43]/45 bg-gradient-to-b from-[#FBF6ED] to-[#F2E5CF]/45 p-4 shadow-sm sm:p-6">
                        <legend className="flex items-center gap-2.5 rounded-full border border-[#C49B43]/55 bg-white px-3.5 py-1 font-display text-xs font-bold uppercase tracking-wider text-[#71352D] shadow-sm sm:text-sm">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#8A5A2A] to-[#71352D] text-[11px] text-[#F2DFB0]">
                            3
                          </span>
                          <span>{t('registration.form.section3')}</span>
                        </legend>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            label={t('registration.form.experienceLevelLabel')}
                            id="experienceLevel"
                            required
                            error={errors.experienceLevel}
                          >
                            <select
                              id="experienceLevel"
                              name="experienceLevel"
                              value={form.experienceLevel}
                              onChange={handleChange}
                              className={inputBaseClass}
                            >
                              <option value="">{t('registration.form.experiencePlaceholder')}</option>
                              <option value="Beginner / First-Time Participant">
                                {t('registration.form.experienceOptions.Beginner / First-Time Participant')}
                              </option>
                              <option value="Experienced Traditional Practitioner">
                                {t('registration.form.experienceOptions.Experienced Traditional Practitioner')}
                              </option>
                              <option value="Temple / Vaidika Ceremonial Performer">
                                {t('registration.form.experienceOptions.Temple / Vaidika Ceremonial Performer')}
                              </option>
                              <option value="Cultural / Ensemble Artist">
                                {t('registration.form.experienceOptions.Cultural / Ensemble Artist')}
                              </option>
                              <option value="Devotional Enthusiast (Regular Practice)">
                                {t('registration.form.experienceOptions.Devotional Enthusiast (Regular Practice)')}
                              </option>
                            </select>
                          </FormField>

                          <FormField
                            label={t('registration.form.yearsExpLabel')}
                            id="yearsOfExperience"
                            required
                            error={errors.yearsOfExperience}
                          >
                            <input
                              id="yearsOfExperience"
                              name="yearsOfExperience"
                              type="number"
                              inputMode="numeric"
                              min="0"
                              max="100"
                              value={form.yearsOfExperience}
                              onChange={handleChange}
                              placeholder={t('registration.form.yearsExpPlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            label={t('registration.form.emergencyNameLabel')}
                            id="emergencyContactName"
                            required
                            error={errors.emergencyContactName}
                          >
                            <input
                              id="emergencyContactName"
                              name="emergencyContactName"
                              type="text"
                              value={form.emergencyContactName}
                              onChange={handleChange}
                              placeholder={t('registration.form.emergencyNamePlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>

                          <FormField
                            label={t('registration.form.emergencyPhoneLabel')}
                            id="emergencyContactPhone"
                            required
                            error={errors.emergencyContactPhone}
                          >
                            <input
                              id="emergencyContactPhone"
                              name="emergencyContactPhone"
                              type="tel"
                              inputMode="numeric"
                              maxLength={10}
                              value={form.emergencyContactPhone}
                              onChange={handleChange}
                              placeholder={t('registration.form.emergencyPhonePlaceholder')}
                              className={inputBaseClass}
                            />
                          </FormField>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            label={t('registration.form.bloodGroupLabel')}
                            id="bloodGroup"
                            hint={t('registration.form.bloodGroupHint')}
                          >
                            <select
                              id="bloodGroup"
                              name="bloodGroup"
                              value={form.bloodGroup}
                              onChange={handleChange}
                              className={inputBaseClass}
                            >
                              <option value="">
                                {t('registration.form.bloodGroupPlaceholder')}
                              </option>
                              {BLOOD_GROUP_OPTIONS.map((bg) => (
                                <option key={bg} value={bg}>
                                  {bg}
                                </option>
                              ))}
                            </select>
                          </FormField>

                          <FormField
                            label="Accommodation Arrangement"
                            id="accommodationNeed"
                            hint="Specify if you require local accommodation support."
                          >
                            <select
                              id="accommodationNeed"
                              name="accommodationNeed"
                              value={form.accommodationNeed}
                              onChange={handleChange}
                              className={inputBaseClass}
                            >
                              <option value="Not Required">Not Required</option>
                              <option value="Requested (Subject to Availability)">
                                Requested (Subject to Availability)
                              </option>
                            </select>
                          </FormField>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField
                            label="Mode of Travel"
                            id="travelMode"
                            required
                            error={errors.travelMode}
                            hint="Used for parking & local shuttle planning."
                          >
                            <select
                              id="travelMode"
                              name="travelMode"
                              value={form.travelMode}
                              onChange={handleChange}
                              className={inputBaseClass}
                            >
                              <option value="">Select mode of travel</option>
                              <option value="Private Car">Private Car</option>
                              <option value="Organized Bus">Organized Bus</option>
                              <option value="Public Transport">Public Transport</option>
                            </select>
                          </FormField>

                          <FormField
                            label="Expected Arrival Date in Srisailam"
                            id="arrivalDate"
                            required
                            error={errors.arrivalDate}
                            hint="Clear Mannanur / Dornala checkposts before 8:30 PM."
                          >
                            <input
                              id="arrivalDate"
                              name="arrivalDate"
                              type="date"
                              value={form.arrivalDate}
                              onChange={handleChange}
                              className={inputBaseClass}
                            />
                          </FormField>
                        </div>

                        {/* NSTR Forest Curfew, Health & Reporting Cutoffs Notice */}
                        <div className="rounded-xl border border-[#C49B43]/50 bg-[#fff9ec] p-4 text-xs leading-relaxed text-[#4D2B1B]/90">
                          <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#71352D]">
                            NSTR Forest Curfew, Health &amp; Venue Advisories
                          </p>
                          <ul className="mt-2 list-disc space-y-1 pl-4">
                            <li>
                              <strong>NSTR Checkpost Curfew (9:00 PM – 6:00 AM):</strong> Clear
                              Mannanur (Telangana) or Dornala (AP) checkposts before{' '}
                              <strong>8:30 PM</strong> on the eve of the event; no nighttime entry
                              is permitted.
                            </li>
                            <li>
                              <strong>Respiratory &amp; Cardiac Advisory:</strong> Collective conch
                              blowing requires sustained breath exertion. Individuals with severe
                              asthma, uncontrolled hypertension, recent surgery, or cardiac
                              conditions must consult a physician beforehand and inform the team upon
                              arrival.
                            </li>
                            <li>
                              <strong>Zero-Plastic &amp; Reporting Cutoffs:</strong> Single-use
                              plastic is strictly prohibited (carry reusable steel/copper bottles).
                              Wear traditional attire with warm winter layers (15°C–18°C). No spot
                              registration; present QR pass by <strong>6:30 AM</strong> for sector
                              wrist-bands (chutes lock at <strong>7:45 AM</strong>).
                            </li>
                          </ul>
                        </div>
                      </fieldset>

                  {/* 3 Mandatory Event Compliance Checkboxes */}
                  <div
                    id="mandatory-compliance-group"
                    className={`space-y-3 rounded-2xl border p-4 shadow-sm transition sm:p-5 ${
                      errors.confirmConchAndId ||
                      errors.confirmForestCurfew ||
                      errors.confirmZeroPlastic
                        ? 'border-maroon-700/65 bg-maroon-950/[0.04]'
                        : 'border-[#C49B43]/55 bg-gradient-to-r from-[#fffdf7] to-[#fcf4e3]'
                    }`}
                  >
                    <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#71352D] sm:text-[13px]">
                      Mandatory Participant Confirmations <span className="text-[#C49B43]">*</span>
                    </p>

                    <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[#361E13]/90 sm:text-[13px]">
                      <input
                        type="checkbox"
                        checked={form.confirmConchAndId}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, confirmConchAndId: e.target.checked }));
                          clearError('confirmConchAndId');
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C49B43] accent-[#71352D]"
                      />
                      <span>
                        I confirm that I am carrying my own conch and valid government photo ID
                        matching my registration details.
                      </span>
                    </label>
                    {errors.confirmConchAndId && (
                      <p className="text-xs font-medium text-red-600" role="alert">
                        {errors.confirmConchAndId}
                      </p>
                    )}

                    <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[#361E13]/90 sm:text-[13px]">
                      <input
                        type="checkbox"
                        checked={form.confirmForestCurfew}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, confirmForestCurfew: e.target.checked }));
                          clearError('confirmForestCurfew');
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C49B43] accent-[#71352D]"
                      />
                      <span>
                        I acknowledge the 9:00 PM - 6:00 AM NSTR forest gate curfew and will arrive
                        in Srisailam prior to the 6:30 AM reporting window.
                      </span>
                    </label>
                    {errors.confirmForestCurfew && (
                      <p className="text-xs font-medium text-red-600" role="alert">
                        {errors.confirmForestCurfew}
                      </p>
                    )}

                    <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-[#361E13]/90 sm:text-[13px]">
                      <input
                        type="checkbox"
                        checked={form.confirmZeroPlastic}
                        onChange={(e) => {
                          setForm((prev) => ({ ...prev, confirmZeroPlastic: e.target.checked }));
                          clearError('confirmZeroPlastic');
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C49B43] accent-[#71352D]"
                      />
                      <span>
                        I agree to strictly follow Srisailam&apos;s Zero-Plastic Policy and will not
                        carry single-use plastic bottles or bags to the venue.
                      </span>
                    </label>
                    {errors.confirmZeroPlastic && (
                      <p className="text-xs font-medium text-red-600" role="alert">
                        {errors.confirmZeroPlastic}
                      </p>
                    )}
                  </div>

                  {/* Unified Declarations & Consent Checkbox */}
                  <div
                    id="consent-group"
                    className={`rounded-2xl border p-4 shadow-sm transition sm:p-5 ${
                      errors.consent
                        ? 'border-maroon-700/65 bg-maroon-950/[0.04]'
                        : 'border-[#C49B43]/55 bg-gradient-to-r from-[#fffdf7] to-[#fcf4e3]'
                    }`}
                  >
                    <label className="flex cursor-pointer items-start gap-3.5 text-xs leading-relaxed text-[#361E13]/90 sm:text-sm">
                      <input
                        type="checkbox"
                        name="consent"
                        checked={form.consent && form.physicallyFit === 'Yes' && form.ownRisk === 'Yes'}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setForm((prev) => ({
                            ...prev,
                            consent: checked,
                            physicallyFit: checked ? 'Yes' : '',
                            ownRisk: checked ? 'Yes' : '',
                          }));
                          clearError('consent');
                          clearError('physicallyFit');
                          clearError('ownRisk');
                        }}
                        className="mt-1 h-5 w-5 shrink-0 rounded border-[#C49B43] text-[#71352D] accent-[#71352D] focus:ring-[#C49B43]"
                      />
                      <span className="flex-1 space-y-2">
                        <span className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-[#71352D] sm:text-[14px]">
                          <ShieldCheck className="h-4 w-4 text-[#C49B43]" />
                          <span>
                            {t('registration.form.termsHeading', {
                              defaultValue: 'Terms and Conditions',
                            })}
                          </span>
                          <span className="text-[#C49B43]">*</span>
                        </span>
                        <ul className="list-disc space-y-1.5 pl-4 text-xs font-normal leading-relaxed text-[#4D2B1B]/90 sm:text-[13px]">
                          <li>
                            <span className="font-bold text-[#71352D]">
                              {t('registration.form.physicallyFitLabel')}:
                            </span>{' '}
                            {t('registration.form.physicallyFitHelper')}
                          </li>
                          <li>
                            <span className="font-bold text-[#71352D]">
                              {t('registration.form.ownRiskLabel')}:
                            </span>{' '}
                            {t('registration.form.ownRiskHelper')}
                          </li>
                          <li>{t('registration.form.consentText')}</li>
                        </ul>
                      </span>
                    </label>
                    {errors.consent && (
                      <p className="mt-2.5 text-xs font-medium text-red-600" role="alert">
                        {errors.consent}
                      </p>
                    )}
                  </div>

                        <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-[#C49B43]/35 pt-5 sm:flex-row sm:items-center">
                          <p className="text-center text-xs text-[#4D2B1B]/70 sm:text-left">
                            {t('registration.form.nextHint')}
                          </p>
                          <button
                            type="submit"
                            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[#C49B43]/50 bg-gradient-to-r from-[#71352D] via-[#5A2821] to-[#8A5A2A] px-8 py-3 font-display text-xs font-bold uppercase tracking-[0.18em] text-[#F2DFB0] shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:w-auto"
                          >
                            <Sparkles className="h-4 w-4 text-[#E0BE71]" />
                            <span>{t('registration.form.previewBtn')}</span>
                          </button>
                        </div>
                    </form>
                  )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Required Field Validation Warning Pop-up */}
      {validationWarning && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f0e0a]/65 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="validation-warning-title"
          onClick={handleCloseWarningModal}
        >
          <div
            className="animate-fade-up relative w-full max-w-md overflow-hidden rounded-3xl border border-[#C49B43]/70 bg-[#F7F1E5] shadow-[0_24px_60px_-15px_rgba(31,14,10,0.55)]"
            onClick={(e) => e.stopPropagation()}
          >
            <span
              aria-hidden="true"
              className="block h-1.5 w-full bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]"
            />
            <div className="p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#C49B43]/55 bg-[#71352D] text-[#F2DFB0] shadow-sm">
                    <ShieldAlert className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-display text-[10px] font-bold uppercase tracking-[0.2em] text-[#8A5A2A]">
                      {t('registration.form.validationModal.eyebrow')}
                    </p>
                    <h3
                      id="validation-warning-title"
                      className="font-display text-base font-bold text-[#361E13] sm:text-lg"
                    >
                      {validationWarning.fieldLabel}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCloseWarningModal}
                  aria-label="Close warning"
                  className="rounded-full p-1.5 text-[#8A5A2A] transition hover:bg-[#E8D5B5]/60 hover:text-[#361E13]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-[#C49B43]/40 bg-white/90 px-4 py-3.5 text-sm font-medium leading-relaxed text-red-600">
                {validationWarning.message}
              </div>

              {validationWarning.totalErrors > 1 && (
                <p className="mt-3 text-xs font-medium text-[#8A5A2A]">
                  {validationWarning.totalErrors - 1 === 1
                    ? t('registration.form.validationModal.otherSingle')
                    : t('registration.form.validationModal.otherPlural', {
                        count: validationWarning.totalErrors - 1,
                      })}
                </p>
              )}

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={handleCloseWarningModal}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[#C49B43]/55 bg-gradient-to-r from-[#71352D] via-[#5A2821] to-[#8A5A2A] px-6 py-2 font-display text-xs font-bold uppercase tracking-[0.16em] text-[#F2DFB0] shadow-card transition hover:brightness-110"
                >
                  {t('registration.form.validationModal.fillBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
