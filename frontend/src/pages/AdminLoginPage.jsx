import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  adminLoginApi,
  getAdminToken,
  setAdminSession,
} from '../services/api';
import { ConchMark } from '../components/SectionHeading';
import LoginToast from '../components/admin/LoginToast';
import festivalLogo from '../assets/shankha-naadam-logo.jpg';
import templeBgImage from '../assets/temple/srisailam-mass-shankhanaadam.jpg';
import '../styles/adminLogin.css';

const REMEMBER_EMAIL_KEY = 'sn27_remembered_admin_email';

const PARTICLES = [
  { top: '12%', left: '8%', size: 'h-1.5 w-1.5', color: 'bg-[#F7F1E5]/75', delay: '0s' },
  { top: '26%', left: '22%', size: 'h-1 w-1', color: 'bg-[#E8D5B5]/80', delay: '1.1s' },
  { top: '68%', left: '14%', size: 'h-2 w-2', color: 'bg-[#C49B43]/60', delay: '2.2s' },
  { top: '82%', left: '34%', size: 'h-1.5 w-1.5', color: 'bg-[#F2DFB0]/70', delay: '0.7s' },
  { top: '18%', left: '46%', size: 'h-1 w-1', color: 'bg-[#E8D5B5]/80', delay: '1.8s' },
  { top: '76%', left: '88%', size: 'h-1.5 w-1.5', color: 'bg-[#F7F1E5]/65', delay: '2.6s' },
  { top: '14%', left: '82%', size: 'h-1 w-1', color: 'bg-[#C49B43]/75', delay: '0.9s' },
];

const BOKEH_ORBS = [
  { left: '10%', top: '38%', delay: '0.5s', duration: '9.4s', size: 'h-4 w-4' },
  { left: '42%', top: '14%', delay: '2.0s', duration: '8.8s', size: 'h-3.5 w-3.5' },
  { left: '66%', top: '84%', delay: '1.3s', duration: '9.8s', size: 'h-5 w-5' },
  { left: '91%', top: '34%', delay: '2.8s', duration: '8.6s', size: 'h-3.5 w-3.5' },
];

export default function AdminLoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const redirectTimerRef = useRef(null);

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberEmail, setRememberEmail] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formAlert, setFormAlert] = useState('');
  const [shakeCard, setShakeCard] = useState(false);
  const [toast, setToast] = useState(null);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const showToast = useCallback((type, title, message, duration = 4200) => {
    setToast({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      title,
      message,
      duration,
    });
  }, []);

  const triggerShake = useCallback(() => {
    setShakeCard(false);
    requestAnimationFrame(() => {
      setShakeCard(true);
    });
  }, []);

  const redirectParam = new URLSearchParams(location.search).get('redirect') || '';
  const safeRedirectTarget =
    redirectParam.startsWith('/') && !redirectParam.startsWith('//')
      ? redirectParam
      : '/admin';

  useEffect(() => {
    if (getAdminToken()) {
      navigate(safeRedirectTarget, { replace: true });
      return undefined;
    }
    const params = new URLSearchParams(location.search);
    if (params.get('reason') === 'timeout') {
      const msg = t('adminLogin.toasts.sessionTimeoutMsg');
      setFormAlert(msg);
      showToast('warning', t('adminLogin.toasts.sessionTimeoutTitle'), msg, 6000);
    }
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, [location.search, navigate, showToast, t]);

  const handleEmailChange = (e) => {
    setEmail(e.target.value);
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: '' }));
    }
    if (formAlert) setFormAlert('');
  };

  const handlePasswordChange = (e) => {
    setPassword(e.target.value);
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: '' }));
    }
    if (formAlert) setFormAlert('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || loginSuccess) return;

    const trimmedEmail = email.trim();
    const nextFieldErrors = {};

    if (!trimmedEmail) {
      nextFieldErrors.email = t('adminLogin.toasts.emailRequired');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextFieldErrors.email = t('adminLogin.toasts.emailInvalid');
    }

    if (!password) {
      nextFieldErrors.password = t('adminLogin.toasts.passwordRequired');
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setFormAlert(t('adminLogin.toasts.validationMsg'));
      triggerShake();
      showToast(
        'warning',
        t('adminLogin.toasts.validationTitle'),
        t('adminLogin.toasts.validationMsg'),
        3800
      );
      if (nextFieldErrors.email) {
        emailRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    setLoading(true);
    setFormAlert('');
    setFieldErrors({});

    try {
      const res = await adminLoginApi({ email: trimmedEmail, password });
      setAdminSession(res.data.token, res.data.admin);

      try {
        if (rememberEmail) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Ignore storage restrictions
      }

      setLoginSuccess(true);
      showToast(
        'success',
        t('adminLogin.toasts.successTitle'),
        t('adminLogin.toasts.successMsg', { name: res.data.admin?.name || 'Administrator' }),
        2400
      );

      redirectTimerRef.current = setTimeout(() => {
        navigate(safeRedirectTarget, { replace: true });
      }, 950);
    } catch (err) {
      triggerShake();
      const isNetworkFailure = !err.status;

      if (isNetworkFailure) {
        const netMsg = `${t('adminLogin.toasts.networkTitle')} ${t('adminLogin.toasts.networkMsg')}`;
        setFormAlert(netMsg);
        showToast(
          'network',
          t('adminLogin.toasts.networkTitle'),
          t('adminLogin.toasts.networkMsg'),
          4800
        );
      } else if (err.status === 401 || err.code === 'INVALID_CREDENTIALS') {
        setFormAlert(t('adminLogin.toasts.invalidCredsMsg'));
        showToast(
          'error',
          t('adminLogin.toasts.failedTitle'),
          t('adminLogin.toasts.invalidCredsMsg'),
          4500
        );
      } else {
        const fallbackMsg = err.message || t('adminLogin.toasts.authFailedFallback');
        setFormAlert(fallbackMsg);
        showToast('error', t('adminLogin.toasts.failedTitle'), fallbackMsg, 4500);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <LoginToast toast={toast} onDismiss={dismissToast} />

      <section
        aria-label="Administrator Login Portal"
        className="admin-login-backdrop relative flex min-h-[calc(100vh-6.5rem)] w-full items-center overflow-hidden px-3.5 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-14"
      >
        {/* Atmospheric Temple Sanctuary & Animated Devotional Light Effects */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={templeBgImage}
            alt=""
            className="h-full w-full scale-[1.02] object-cover object-center opacity-55 brightness-90 contrast-[1.05]"
          />

          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(125deg, rgba(44, 19, 13, 0.80) 0%, rgba(84, 37, 27, 0.58) 48%, rgba(58, 25, 20, 0.76) 100%)',
            }}
          />

          {/* Heritage Dot Lattice */}
          <div className="absolute inset-0 bg-temple-lattice bg-lattice opacity-30" />

          {/* Breathing Warm Ambient Halo Orbs */}
          <div
            className="admin-orb-a absolute -left-24 -top-24 h-80 w-80 rounded-full blur-3xl sm:h-[26rem] sm:w-[26rem]"
            style={{
              background:
                'radial-gradient(circle, rgba(232, 213, 181, 0.24) 0%, rgba(196, 155, 67, 0.12) 55%, transparent 75%)',
            }}
          />
          <div
            className="admin-orb-b absolute -bottom-28 right-0 h-80 w-80 rounded-full blur-3xl sm:h-[28rem] sm:w-[28rem]"
            style={{
              background:
                'radial-gradient(circle, rgba(196, 155, 67, 0.22) 0%, rgba(113, 53, 45, 0.34) 55%, transparent 75%)',
            }}
          />

          {/* Dual Counter-Rotating Sacred Lotus Mandalas */}
          <svg
            viewBox="0 0 400 400"
            fill="none"
            className="admin-mandala-spin absolute -left-28 top-1/2 hidden h-[34rem] w-[34rem] -translate-y-1/2 text-[#E8D5B5]/[0.1] lg:block"
          >
            <circle cx="200" cy="200" r="188" stroke="currentColor" strokeWidth="1" strokeDasharray="6 8" />
            <circle cx="200" cy="200" r="148" stroke="currentColor" strokeWidth="0.9" />
            {[0, 30, 60, 90, 120, 150].map((deg) => (
              <ellipse
                key={deg}
                cx="200"
                cy="200"
                rx="174"
                ry="44"
                stroke="currentColor"
                strokeWidth="0.75"
                transform={`rotate(${deg} 200 200)`}
              />
            ))}
          </svg>

          <svg
            viewBox="0 0 300 300"
            fill="none"
            className="admin-mandala-counter absolute -right-24 -top-20 hidden h-[24rem] w-[24rem] text-[#C49B43]/[0.12] sm:block"
          >
            <circle cx="150" cy="150" r="136" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
            <circle cx="150" cy="150" r="96" stroke="currentColor" strokeWidth="0.8" />
            {[0, 45, 90, 135].map((deg) => (
              <ellipse
                key={deg}
                cx="150"
                cy="150"
                rx="126"
                ry="32"
                stroke="currentColor"
                strokeWidth="0.75"
                transform={`rotate(${deg} 150 150)`}
              />
            ))}
          </svg>

          {/* Subtle Floating Diya Sparks & Golden Bokeh Lights */}
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className={`admin-particle rounded-full shadow-[0_0_8px_rgba(247, 241, 229,0.65)] ${p.size} ${p.color}`}
              style={{
                position: 'absolute',
                top: p.top,
                left: p.left,
                animationDelay: p.delay,
              }}
            />
          ))}

          {BOKEH_ORBS.map((orb, idx) => (
            <span
              key={`login-orb-${idx}`}
              style={{
                left: orb.left,
                top: orb.top,
                animationDelay: orb.delay,
                animationDuration: orb.duration,
                background:
                  'radial-gradient(circle, rgba(247, 241, 229, 0.78) 0%, rgba(224, 190, 113, 0.35) 55%, transparent 100%)',
                boxShadow: '0 0 12px 2px rgba(232, 213, 181, 0.25)',
              }}
              className={`animate-circle-light absolute rounded-full ${orb.size}`}
            />
          ))}
        </div>

        {/* Split-Screen Content Container */}
        <div className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-7 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          {/* LEFT SECTION: Sacred Heritage Identity & Command Overview */}
          <div className="admin-brand-enter min-w-0 text-ivory-50">
            <div className="flex items-center gap-3.5 sm:gap-4">
              {/* Circular Emblem with Breathing Aura & Orbit Ring */}
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center sm:h-[72px] sm:w-[72px]">
                <span
                  aria-hidden="true"
                  className="admin-glow-breath pointer-events-none absolute -inset-2 rounded-full bg-[radial-gradient(circle,rgba(242,223,176,0.55)_0%,rgba(196, 155, 67,0.22)_58%,transparent_78%)] blur-md"
                />
                <span
                  aria-hidden="true"
                  className="admin-mandala-spin pointer-events-none absolute -inset-1 rounded-full border border-dashed border-[#E8D5B5]/55"
                />
                <div className="relative z-10 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-[#C49B43] bg-[#71352D] shadow-[0_10px_28px_-6px_rgba(20,8,5,0.75)] sm:h-16 sm:w-16">
                  <img
                    src={festivalLogo}
                    alt={t('common.eventTitle')}
                    className="h-full w-full scale-[1.04] rounded-full object-cover"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#C49B43]/45 bg-[#361E13]/65 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#F2DFB0] shadow-sm backdrop-blur-md sm:text-[11px]">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E0BE71] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C49B43]" />
                  </span>
                  <span className="truncate">{t('adminLogin.badge')}</span>
                </div>
                <p className="mt-1.5 truncate text-[11px] font-medium text-[#E8D5B5]/85 sm:text-xs">
                  {t('common.coordination')}
                </p>
              </div>
            </div>

            {/* Brand Title & Subtitle */}
            <div className="mt-5 sm:mt-7">
              <h1 className="admin-stagger-1 font-display text-2xl font-extrabold tracking-[0.12em] drop-shadow-[0_3px_14px_rgba(20,8,5,0.65)] sm:text-4xl lg:text-[2.85rem] lg:leading-[1.12]">
                <span className="bg-gradient-to-r from-[#FBF6ED] via-[#F2DFB0] to-[#C49B43] bg-clip-text text-transparent">
                  {t('common.eventTitle')}
                </span>
              </h1>

              <p className="admin-stagger-2 mt-1.5 font-serif text-lg font-semibold tracking-wide text-[#F2DFB0] sm:mt-2 sm:text-2xl">
                {t('common.eventSubtitle')}
              </p>

              <p className="admin-stagger-2 mt-1 hidden font-telugu text-sm text-[#E8D5B5]/85 sm:block">
                {t('common.teluguTitle')} &bull; {t('common.teluguSubtitle')}
              </p>
            </div>

            {/* Venue & Dates Glass Pills */}
            <div className="admin-stagger-3 mt-4 flex flex-wrap items-center gap-2.5 text-xs text-[#F7F1E5] sm:mt-6 sm:gap-3 sm:text-sm">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#C49B43]/40 bg-[#361E13]/60 px-3.5 py-1.5 backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#E8D5B5]/65 sm:px-4 sm:py-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E0BE71] sm:h-4 sm:w-4" />
                <span>{t('common.venueShort')}</span>
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#C49B43]/40 bg-[#361E13]/60 px-3.5 py-1.5 backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#E8D5B5]/65 sm:px-4 sm:py-2">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#E0BE71] sm:h-4 sm:w-4" />
                <span>{t('common.dates')}</span>
              </span>
            </div>

            {/* Cultural Crest & Governance Showcase Card (Tablet & Desktop) */}
            <div className="admin-stagger-3 mt-7 hidden rounded-3xl border border-[#C49B43]/35 bg-gradient-to-br from-[#361E13]/75 via-[#4D241C]/68 to-[#5A2821]/65 p-6 shadow-[0_20px_50px_-14px_rgba(20,8,5,0.65)] backdrop-blur-xl sm:block">
              <div className="flex items-start gap-4">
                <div className="relative flex h-12 w-11 shrink-0 items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="admin-glow-breath pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(247, 241, 229,0.52)_0%,rgba(196, 155, 67,0.22)_54%,transparent_75%)] blur-[4px]"
                  />
                  <ConchMark className="relative z-10 h-11 w-10" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-[#F2DFB0]">
                    {t('adminLogin.governanceTitle')}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#E8D5B5]/85">
                    {t('adminLogin.governanceDesc')}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#C49B43]/25 pt-4 text-[11px]">
                <div className="rounded-xl border border-[#C49B43]/25 bg-[#361E13]/55 px-3 py-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#E0BE71]/60 hover:bg-[#461E19]/75">
                  <p className="font-display font-bold text-[#F2DFB0]">
                    {t('adminLogin.tiles.registryTitle')}
                  </p>
                  <p className="mt-0.5 text-[#E8D5B5]/80">
                    {t('adminLogin.tiles.registryDesc')}
                  </p>
                </div>
                <div className="rounded-xl border border-[#C49B43]/25 bg-[#361E13]/55 px-3 py-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#E0BE71]/60 hover:bg-[#461E19]/75">
                  <p className="font-display font-bold text-[#E0BE71]">
                    {t('adminLogin.tiles.opsTitle')}
                  </p>
                  <p className="mt-0.5 text-[#E8D5B5]/80">
                    {t('adminLogin.tiles.opsDesc')}
                  </p>
                </div>
                <div className="rounded-xl border border-[#C49B43]/25 bg-[#361E13]/55 px-3 py-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#E0BE71]/60 hover:bg-[#461E19]/75">
                  <p className="font-display font-bold text-[#F7F1E5]">
                    {t('adminLogin.tiles.certTitle')}
                  </p>
                  <p className="mt-0.5 text-[#E8D5B5]/80">
                    {t('adminLogin.tiles.certDesc')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT SECTION: Elevated Ivory & Gold Glass Login Card */}
          <div className="admin-card-enter w-full min-w-0">
            <div
              onAnimationEnd={() => setShakeCard(false)}
              className={`admin-gold-border-flow mx-auto w-full max-w-md rounded-3xl p-[1.5px] shadow-[0_28px_70px_-14px_rgba(20,8,5,0.82),0_0_32px_rgba(196, 155, 67,0.18)] lg:ml-auto lg:mr-0 ${
                shakeCard ? 'admin-card-shake' : ''
              }`}
            >
              <div className="overflow-hidden rounded-[calc(1.5rem-1.5px)] bg-[#FBF6ED]/[0.98] backdrop-blur-2xl">
                {/* Top Heritage Gradient Accent */}
                <div className="h-1.5 w-full bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]" />

                <div className="p-5 sm:p-8">
                  {/* Card Heading */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#C49B43]/55 bg-gradient-to-br from-[#71352D] via-[#5A2821] to-[#8A5A2A] text-[#F2DFB0] shadow-card sm:h-12 sm:w-12">
                        <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6" />
                      </div>
                      <div>
                        <h2 className="font-display text-xl font-extrabold tracking-wide text-[#361E13] sm:text-2xl">
                          {t('adminLogin.welcomeBack')}
                        </h2>
                        <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#71352D]">
                          {t('adminLogin.portalSubtitle')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="hidden items-center gap-1.5 rounded-full border border-[#C49B43]/40 bg-[#E8D5B5]/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#4D2B1B] sm:inline-flex">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#C49B43]" />
                        {t('adminLogin.secureBadge')}
                      </span>
                    </div>
                  </div>

                  {/* Inline Accessible Feedback Banner */}
                  {formAlert && (
                    <div
                      role="alert"
                      aria-live="assertive"
                      className="mt-5 rounded-xl border border-[#71352D]/35 bg-[#71352D]/[0.07] px-3.5 py-3 text-xs font-medium text-[#71352D]"
                    >
                      {formAlert}
                    </div>
                  )}

                  <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4 sm:space-y-5">
                    {/* Email Field */}
                    <div>
                      <label
                        htmlFor="admin-email"
                        className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#4D2B1B]"
                      >
                        {t('adminLogin.emailLabel')}
                      </label>
                      <div className="group relative mt-1.5">
                        <Mail
                          className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors duration-200 ${
                            fieldErrors.email
                              ? 'text-[#71352D]'
                              : 'text-[#8A5A2A]/65 group-focus-within:text-[#C49B43]'
                          }`}
                          aria-hidden="true"
                        />
                        <input
                          ref={emailRef}
                          id="admin-email"
                          name="email"
                          type="email"
                          autoComplete="username"
                          inputMode="email"
                          required
                          aria-invalid={Boolean(fieldErrors.email)}
                          aria-describedby={fieldErrors.email ? 'admin-email-error' : undefined}
                          value={email}
                          onChange={handleEmailChange}
                          placeholder={t('adminLogin.emailPlaceholder')}
                          className={`min-h-[48px] w-full rounded-xl border pl-10 pr-4 text-sm text-[#361E13] placeholder:text-[#4D2B1B]/40 transition-all duration-200 focus:outline-none focus:ring-4 ${
                            fieldErrors.email
                              ? 'border-[#71352D] bg-[#71352D]/[0.04] focus:border-[#71352D] focus:ring-[#71352D]/15'
                              : 'border-[#E8D5B5] bg-white/90 hover:border-[#C49B43]/75 focus:border-[#C49B43] focus:bg-white focus:ring-[#C49B43]/25'
                          }`}
                        />
                      </div>
                      {fieldErrors.email && (
                        <p id="admin-email-error" className="mt-1.5 text-xs font-medium text-[#71352D]">
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>

                    {/* Password Field */}
                    <div>
                      <label
                        htmlFor="admin-password"
                        className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#4D2B1B]"
                      >
                        {t('adminLogin.passwordLabel')}
                      </label>
                      <div className="group relative mt-1.5">
                        <Lock
                          className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors duration-200 ${
                            fieldErrors.password
                              ? 'text-[#71352D]'
                              : 'text-[#8A5A2A]/65 group-focus-within:text-[#C49B43]'
                          }`}
                          aria-hidden="true"
                        />
                        <input
                          ref={passwordRef}
                          id="admin-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          aria-invalid={Boolean(fieldErrors.password)}
                          aria-describedby={fieldErrors.password ? 'admin-password-error' : undefined}
                          value={password}
                          onChange={handlePasswordChange}
                          placeholder={t('adminLogin.passwordPlaceholder')}
                          className={`min-h-[48px] w-full rounded-xl border pl-10 pr-12 text-sm text-[#361E13] placeholder:text-[#4D2B1B]/40 transition-all duration-200 focus:outline-none focus:ring-4 ${
                            fieldErrors.password
                              ? 'border-[#71352D] bg-[#71352D]/[0.04] focus:border-[#71352D] focus:ring-[#71352D]/15'
                              : 'border-[#E8D5B5] bg-white/90 hover:border-[#C49B43]/75 focus:border-[#C49B43] focus:bg-white focus:ring-[#C49B43]/25'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? t('adminLogin.hidePassword')
                              : t('adminLogin.showPassword')
                          }
                          aria-pressed={showPassword}
                          className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#4D2B1B]/65 transition-all duration-200 hover:bg-[#E8D5B5]/45 hover:text-[#361E13] focus:outline-none focus:ring-2 focus:ring-[#C49B43]"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4 transition-transform duration-200" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4 transition-transform duration-200" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {fieldErrors.password && (
                        <p id="admin-password-error" className="mt-1.5 text-xs font-medium text-[#71352D]">
                          {fieldErrors.password}
                        </p>
                      )}
                    </div>

                    {/* Remember Email Option */}
                    <div className="flex items-center justify-between pt-0.5">
                      <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2.5 text-xs font-medium text-[#4D2B1B]/85 select-none">
                        <input
                          type="checkbox"
                          checked={rememberEmail}
                          onChange={(e) => setRememberEmail(e.target.checked)}
                          className="h-4 w-4 rounded border-[#E8D5B5] text-[#71352D] accent-[#71352D] focus:ring-2 focus:ring-[#C49B43]"
                        />
                        <span>{t('adminLogin.rememberEmail')}</span>
                      </label>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8A5A2A]/80">
                        <Sparkles className="h-3 w-3 text-[#C49B43]" aria-hidden="true" />
                        <span>{t('adminLogin.tabSession')}</span>
                      </span>
                    </div>

                    {/* Sign In Submit Button with Shimmer Effect */}
                    <button
                      type="submit"
                      disabled={loading || loginSuccess}
                      className={`admin-btn-shimmer group relative flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full border border-[#C49B43]/45 px-6 py-3 font-display text-xs font-bold uppercase tracking-[0.18em] text-[#F7F1E5] shadow-[0_10px_24px_-6px_rgba(113,53,45,0.45)] transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-[#C49B43]/45 disabled:cursor-not-allowed ${
                        loginSuccess
                          ? 'bg-gradient-to-r from-[#8A5A2A] to-[#C49B43] text-[#F7F1E5] shadow-[0_14px_28px_-8px_rgba(196,155,67,0.5)]'
                          : 'bg-gradient-to-r from-[#71352D] via-[#8A5A2A] to-[#5A2821] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(113,53,45,0.5)] hover:brightness-110 active:translate-y-0 active:scale-[0.99] disabled:opacity-75 disabled:hover:translate-y-0'
                      }`}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-[#F2DFB0]" aria-hidden="true" />
                          <span>{t('adminLogin.authenticatingBtn')}</span>
                        </>
                      ) : loginSuccess ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-[#F7F1E5]" aria-hidden="true" />
                          <span>{t('adminLogin.authenticatedBtn')}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-[#F2DFB0]">{t('adminLogin.signInBtn')}</span>
                          <ArrowRight
                            className="h-4 w-4 text-[#E0BE71] transition-transform duration-200 group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Security Notice Footer */}
                  <div className="mt-6 rounded-2xl border border-[#C49B43]/40 bg-[#E8D5B5]/35 px-4 py-3 text-[11px] leading-relaxed text-[#4D2B1B]/85">
                    <div className="flex items-start gap-2.5">
                      <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#71352D]" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-[#361E13]">
                          {t('adminLogin.securityTitle')}
                        </p>
                        <p className="mt-0.5 text-[#4D2B1B]/75">
                          {t('adminLogin.securityDesc')}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
