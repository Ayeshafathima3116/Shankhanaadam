import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Users, Volume2, VolumeX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import heroArtwork from '../../../BackgroundImage.jpeg';
import templeBgImage from '../../assets/srisailam-temple-hero-bg.jpg';
import { fetchPublicRegistrationCount } from '../../services/api';

const FESTIVAL_START_MS = Date.parse('2027-01-05T06:00:00+05:30');

function getRemainingTime(targetMs) {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
  };
}

const SOFT_DAWN_ORBS = [
  { left: '8%', top: '22%', delay: '0s', duration: '9s', size: 'h-3 w-3' },
  { left: '19%', top: '76%', delay: '1.6s', duration: '8.5s', size: 'h-2.5 w-2.5' },
  { left: '38%', top: '16%', delay: '2.8s', duration: '10s', size: 'h-3.5 w-3.5' },
  { left: '53%', top: '82%', delay: '0.9s', duration: '8.8s', size: 'h-2.5 w-2.5' },
  { left: '72%', top: '14%', delay: '2.2s', duration: '9.4s', size: 'h-3 w-3' },
  { left: '91%', top: '28%', delay: '1.1s', duration: '8.2s', size: 'h-3.5 w-3.5' },
];

const OMKAR_AUDIO_SRC = '/audio/shrishailam_omkar_15min.mp3';

let sharedAudioInstance = null;
let sharedPauseTimer = null;

function getSharedOmkarAudio() {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioInstance) {
    const audio = new Audio(OMKAR_AUDIO_SRC);
    audio.loop = true;
    audio.preload = 'auto';
    audio.playsInline = true;
    audio.muted = false;
    audio.volume = 1;
    audio.load();
    sharedAudioInstance = audio;
  }
  return sharedAudioInstance;
}

export default function HeroSection() {
  const { t, i18n } = useTranslation();
  const isEnglish = (i18n.language || 'en').split('-')[0] === 'en';
  const [countdown, setCountdown] = useState(() => getRemainingTime(FESTIVAL_START_MS));
  const [isPlaying, setIsPlaying] = useState(() => {
    const existing = sharedAudioInstance;
    return Boolean(existing && !existing.paused);
  });
  const [soundBtnVisible, setSoundBtnVisible] = useState(true);
  const [registrationCount, setRegistrationCount] = useState(null);
  const soundBtnRef = useRef(null);
  const userStoppedRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetchPublicRegistrationCount()
      .then((res) => {
        if (active && typeof res?.data?.count === 'number') {
          setRegistrationCount(res.data.count);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getRemainingTime(FESTIVAL_START_MS));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Hide sound icon when scrolling down below the hero; show again near top
  useEffect(() => {
    const onScroll = () => setSoundBtnVisible(window.scrollY <= 320);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const attemptPlaySync = useCallback(() => {
    const audio = getSharedOmkarAudio();
    if (!audio || userStoppedRef.current) return null;
    audio.loop = true;
    audio.muted = false;
    audio.volume = 1;
    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlaying(!audio.paused);
          })
          .catch(() => {
            setIsPlaying(false);
          });
      }
      return playPromise;
    } catch {
      setIsPlaying(false);
      return null;
    }
  }, []);

  // Autoplay looped sacred Omkar chant on entering Home; mobile-ready synchronous unlock on first tap/key
  useEffect(() => {
    const audio = getSharedOmkarAudio();
    if (!audio) return undefined;

    if (sharedPauseTimer) {
      window.clearTimeout(sharedPauseTimer);
      sharedPauseTimer = null;
    }

    const syncState = () => setIsPlaying(!audio.paused && !audio.muted);
    audio.addEventListener('play', syncState);
    audio.addEventListener('playing', syncState);
    audio.addEventListener('pause', syncState);
    audio.addEventListener('volumechange', syncState);
    syncState();

    let listenersAttached = false;
    const unlockEvents = ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'pointerup', 'click', 'keydown'];
    const removeUnlockListeners = () => {
      if (!listenersAttached) return;
      listenersAttached = false;
      unlockEvents.forEach((evt) => window.removeEventListener(evt, handleFirstInteraction, true));
    };

    const addUnlockListeners = () => {
      if (listenersAttached) return;
      listenersAttached = true;
      unlockEvents.forEach((evt) => window.addEventListener(evt, handleFirstInteraction, true));
    };

    const handleFirstInteraction = (event) => {
      if (soundBtnRef.current && soundBtnRef.current.contains(event.target)) {
        removeUnlockListeners();
        return;
      }
      if (userStoppedRef.current) {
        removeUnlockListeners();
        return;
      }
      const p = attemptPlaySync();
      if (p && typeof p.then === 'function') {
        p.then(
          () => removeUnlockListeners(),
          () => {
            // Keep listeners active until a trusted activation gesture succeeds
          }
        );
      } else {
        removeUnlockListeners();
      }
    };

    if (!userStoppedRef.current && (audio.paused || audio.muted)) {
      const p = attemptPlaySync();
      if (p && typeof p.then === 'function') {
        p.then(
          () => {},
          () => {
            if (!userStoppedRef.current) {
              // Start muted playback so audio buffers immediately, then unmute on first touch/click/key
              audio.muted = true;
              audio.play().catch(() => {});
              addUnlockListeners();
            }
          }
        );
      }
    }

    return () => {
      removeUnlockListeners();
      audio.removeEventListener('play', syncState);
      audio.removeEventListener('playing', syncState);
      audio.removeEventListener('pause', syncState);
      audio.removeEventListener('volumechange', syncState);
      // Defer pause slightly so React StrictMode double-mounts keep buffering/playing seamlessly
      sharedPauseTimer = window.setTimeout(() => {
        audio.pause();
      }, 150);
    };
  }, [attemptPlaySync]);

  const handleToggleSound = () => {
    const audio = getSharedOmkarAudio();
    if (!audio) return;
    if (!audio.paused) {
      userStoppedRef.current = true;
      audio.pause();
      setIsPlaying(false);
    } else {
      userStoppedRef.current = false;
      attemptPlaySync();
    }
  };

  const metaItems = [
    {
      icon: Calendar,
      title: t('home.hero.daysTitle'),
      subtitle: t('home.hero.daysSub'),
    },
    {
      icon: Users,
      title: t('home.hero.gatheringTitle'),
      subtitle: t('home.hero.gatheringSub'),
    },
    {
      icon: MapPin,
      title: t('home.hero.venueTitle'),
      subtitle: t('home.hero.venueSub'),
    },
  ];

  const countdownUnits = [
    { value: countdown.days, label: t('home.hero.countdownDays') },
    { value: countdown.hours, label: t('home.hero.countdownHours') },
    { value: countdown.mins, label: t('home.hero.countdownMins') },
    { value: countdown.secs, label: t('home.hero.countdownSecs') },
  ];

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-[#3B1D14] text-[#F7F1E5]"
      aria-label="Shankhanaadham Hero Showcase"
    >
      {/* Full-Bleed Temple Dawn Atmosphere Background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <img
          src={templeBgImage}
          alt=""
          className="h-full w-full object-cover object-top opacity-80 brightness-[0.90] contrast-[1.04] saturate-[1.04]"
        />

        {/* Subtle Warm Temple Dawn Gradient Wash (keeps ~80% background image visible & text legible) */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(44, 21, 13, 0.64) 0%, rgba(72, 36, 21, 0.42) 48%, rgba(110, 62, 33, 0.25) 78%, rgba(68, 28, 22, 0.45) 100%)',
          }}
        />

        {/* Gentle Golden Sunrise Bloom behind Temple Gopuram */}
        <div
          className="animate-sunrise-pulse absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 52% 62% at 37% 32%, rgba(229, 174, 72, 0.36) 0%, rgba(196, 155, 67, 0.14) 55%, transparent 80%)',
          }}
        />

        {/* Subtle Floating Golden Light Orbs */}
        {SOFT_DAWN_ORBS.map((orb, idx) => (
          <span
            key={idx}
            style={{
              left: orb.left,
              top: orb.top,
              animationDelay: orb.delay,
              animationDuration: orb.duration,
              background:
                'radial-gradient(circle, rgba(247, 241, 229, 0.85) 0%, rgba(224, 190, 113, 0.45) 50%, transparent 100%)',
              boxShadow: '0 0 10px 2px rgba(232, 213, 181, 0.32)',
            }}
            className={`animate-circle-light absolute rounded-full ${orb.size}`}
          />
        ))}
      </div>

      {/* Asymmetric Split Showcase Container: Vertically Centered inside Hero */}
      <div className="section-container relative z-10 w-full py-14 sm:py-16 lg:py-20 xl:py-24">
        <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-9 xl:gap-10">
          {/* Text Column: Below Artwork on Mobile (order-2), Left Column on Desktop (lg:order-1) */}
          <div className="animate-fade-up order-2 min-w-0 text-center lg:order-1 lg:col-span-6 lg:text-left">
            <p
              className={`text-xs font-semibold text-[#E5BE67] sm:text-sm ${
                isEnglish ? 'tracking-wide' : 'leading-relaxed tracking-normal'
              }`}
            >
              {t('home.hero.topEyebrow')}
            </p>

            <h1
              className={`mt-2.5 font-display font-extrabold drop-shadow-[0_3px_14px_rgba(20,8,5,0.65)] sm:mt-3 ${
                isEnglish
                  ? 'uppercase leading-[1.14] tracking-[0.04em]'
                  : 'space-y-1.5 leading-[1.45] tracking-normal'
              }`}
            >
              <span
                className={`block text-[#FBF6ED] ${
                  isEnglish
                    ? 'py-0.5 text-[26px] sm:text-4xl lg:text-[42px] xl:text-[46px]'
                    : 'py-1 text-[26px] leading-[1.42] sm:text-4xl lg:text-[38px] xl:text-[42px]'
                }`}
              >
                {t('home.hero.titleLine1')}
              </span>
              <span
                className={`block bg-gradient-to-r from-[#F2DFB0] via-[#E0BE71] to-[#C49B43] bg-clip-text text-transparent ${
                  isEnglish
                    ? 'mt-1 py-1 text-[28px] tracking-[0.05em] sm:text-4xl lg:text-[46px] xl:text-[52px]'
                    : 'py-1.5 text-[28px] leading-[1.45] tracking-normal sm:text-4xl lg:text-[40px] xl:text-[46px]'
                }`}
              >
                {t('home.hero.titleLine2')}
              </span>
            </h1>

            <p className="mx-auto mt-3.5 max-w-lg text-sm leading-relaxed text-[#F7F1E5]/90 sm:mt-4 sm:text-base lg:mx-0">
              {t('home.hero.subtitleLine')}
            </p>

            {/* Three Event Highlights with Translucent Square Icon Badges */}
            <div className="mt-6 grid grid-cols-1 gap-3.5 text-left sm:grid-cols-3 sm:gap-4">
              {metaItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-2.5 rounded-xl border border-[#C49B43]/20 bg-[#361E13]/40 px-3 py-2.5 backdrop-blur-sm lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#C49B43]/35 bg-[#361E13]/65 text-[#E0BE71] backdrop-blur-sm">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className={`min-w-0 ${isEnglish ? 'leading-snug' : 'leading-[1.45]'}`}>
                      <p className="text-xs font-bold leading-snug text-[#FBF6ED]">{item.title}</p>
                      <p className="mt-1 break-words text-[11px] leading-relaxed text-[#E8D5B5]/85">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dual Action Buttons */}
            <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center lg:justify-start sm:gap-3.5">
              <Link
                to="/register"
                className={`inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-[#DFB65D] via-[#D0A248] to-[#C49B43] px-7 py-3.5 font-display text-xs font-bold text-[#2B160C] shadow-[0_10px_25px_-6px_rgba(196, 155, 67,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#E8D5B5] ${
                  isEnglish ? 'uppercase tracking-[0.14em]' : 'leading-snug tracking-normal'
                }`}
              >
                {t('home.hero.registerNowCta')}
              </Link>

              <Link
                to="/event-details#schedule"
                className={`inline-flex items-center justify-center rounded-lg border border-[#E8D5B5]/35 bg-[#2A150E]/65 px-7 py-3.5 font-display text-xs font-bold text-[#F7F1E5] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E8D5B5]/70 hover:bg-[#4D2B1B]/75 focus:outline-none focus:ring-2 focus:ring-[#C49B43] ${
                  isEnglish ? 'uppercase tracking-[0.14em]' : 'leading-snug tracking-normal'
                }`}
              >
                {t('home.hero.viewScheduleCta')}
              </Link>
            </div>

            {/* Countdown & Highlighted Live Total Registrations Side by Side */}
            <div className="mt-7 flex flex-col items-center gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-center lg:justify-start">
              <div>
                <p
                  className={`text-[11px] font-semibold text-[#E8D5B5]/85 ${
                    isEnglish ? 'uppercase tracking-[0.2em]' : 'leading-relaxed tracking-normal'
                  }`}
                >
                  {t('home.hero.countdownEyebrow')}
                </p>

                <div className="mt-2.5 grid grid-cols-4 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-2.5 lg:justify-start">
                  {countdownUnits.map((unit) => (
                    <div
                      key={unit.label}
                      className="flex flex-col items-center justify-center rounded-xl border border-[#C49B43]/35 bg-[#532620]/85 px-2 py-2.5 text-center shadow-[0_8px_20px_rgba(20,8,5,0.45)] backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#C49B43]/70 sm:min-w-[68px] sm:px-2.5"
                    >
                      <span className="font-display text-xl font-bold leading-none tabular-nums text-[#FBF6ED] sm:text-[26px]">
                        {unit.value}
                      </span>
                      <span
                        className={`mt-1.5 text-[9.5px] font-bold text-[#D8AA4C] ${
                          isEnglish
                            ? 'uppercase tracking-[0.12em]'
                            : 'leading-normal tracking-normal sm:text-[10.5px]'
                        }`}
                      >
                        {unit.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {registrationCount !== null && (
                <div
                  className="inline-flex items-center gap-3 rounded-xl border-2 border-[#E0BE71]/75 bg-gradient-to-r from-[#5A201A]/95 via-[#71352D]/95 to-[#4D2B1B]/95 px-4 py-2.5 shadow-[0_12px_30px_-6px_rgba(224,190,113,0.45)] backdrop-blur-md"
                  aria-label={`Total Registrations: ${registrationCount.toLocaleString('en-IN')}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E0BE71]/60 bg-[#2A100D]/80 text-[#E0BE71] shadow-inner">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F2DFB0]">
                        Total Registrations
                      </span>
                    </div>
                    <p className="mt-1 font-display text-xl font-extrabold leading-none tabular-nums text-[#FFF7E2] sm:text-[26px]">
                      {registrationCount.toLocaleString('en-IN')}
                      <span className="ml-1.5 text-[11px] font-semibold tracking-normal text-[#E0BE71]">
                        Devotees
                      </span>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Framed Artwork Card: Top on Mobile (order-1), Right Column on Desktop (lg:order-2) */}
          <div
            className="animate-fade-up relative order-1 min-w-0 lg:order-2 lg:col-span-6"
            style={{ animationDelay: '0.1s' }}
          >
            {/* Radiant Rotating Sunrise Effect & Golden Dawn Corona behind Home Image */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-visible"
            >
              <div
                className="animate-sunrise-rays absolute left-1/2 top-1/2 h-[420px] w-[420px] rounded-full opacity-65 sm:h-[620px] sm:w-[620px] xl:h-[720px] xl:w-[720px]"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(247, 241, 229, 0.26) 0deg 7deg, transparent 7deg 22deg)',
                  maskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 12%, rgba(0,0,0,0.5) 48%, transparent 74%)',
                  WebkitMaskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 12%, rgba(0,0,0,0.5) 48%, transparent 74%)',
                }}
              />
              <div
                className="animate-sunrise-pulse absolute -inset-6 rounded-3xl blur-2xl sm:-inset-8"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(247, 241, 229, 0.42) 0%, rgba(224, 190, 113, 0.26) 40%, rgba(196, 155, 67, 0.1) 66%, transparent 82%)',
                }}
              />
            </div>

            <div className="relative rounded-2xl border border-[#C49B43]/55 bg-[#3D1D14]/88 p-2 shadow-[0_26px_65px_-12px_rgba(15,6,3,0.85),0_0_38px_rgba(196, 155, 67,0.16)] backdrop-blur-sm sm:p-3">
              <div className="overflow-hidden rounded-xl border border-[#E8D5B5]/25 bg-[#2A120C]">
                <img
                  src={heroArtwork}
                  alt={t('home.hero.artworkAlt')}
                  className="block h-auto max-h-[430px] w-full object-cover brightness-[1.03] contrast-[1.03] saturate-[1.04] xl:max-h-[470px]"
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 px-1 pb-0.5 sm:mt-2.5 sm:gap-2 sm:px-1.5">
                <span className="font-telugu text-[10.5px] text-[#E8D5B5]/90 sm:text-xs">
                  {t('common.teluguSubtitle')}
                </span>
                <span className="font-display text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#D8AA4C] sm:text-[11px] sm:tracking-[0.18em]">
                  {t('home.hero.frameCaptionRight')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Sound Toggle Button (visible at top, hides on scroll down; mobile + desktop) */}
      <button
        ref={soundBtnRef}
        type="button"
        onClick={handleToggleSound}
        aria-label={isPlaying ? t('home.hero.audioStop') : t('home.hero.audioPlay')}
        title={isPlaying ? t('home.hero.audioStop') : t('home.hero.audioPlay')}
        aria-pressed={isPlaying}
        aria-hidden={!soundBtnVisible}
        tabIndex={soundBtnVisible ? 0 : -1}
        className={`fixed bottom-5 right-4 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C49B43]/75 bg-gradient-to-br from-[#5A2821] via-[#71352D] to-[#3B1A15] text-[#F7F1E5] shadow-[0_10px_25px_rgba(20,8,5,0.55),0_0_18px_rgba(196, 155, 67,0.35)] backdrop-blur-md transition-all duration-300 hover:scale-105 hover:border-[#F2DFB0] focus:outline-none focus:ring-2 focus:ring-[#C49B43] md:bottom-auto md:right-4 md:top-1/2 md:h-12 md:w-12 md:-translate-y-1/2 ${
          soundBtnVisible
            ? 'pointer-events-auto scale-100 opacity-100'
            : 'pointer-events-none scale-90 opacity-0'
        }`}
      >
        {isPlaying && (
          <span
            aria-hidden="true"
            className="animate-ping pointer-events-none absolute inset-0 rounded-full border border-[#C49B43]/55 opacity-60"
          />
        )}
        {isPlaying ? (
          <Volume2 className="relative z-10 h-5 w-5 text-[#E8C57B]" aria-hidden="true" />
        ) : (
          <VolumeX className="relative z-10 h-5 w-5 text-[#E8D5B5]/85" aria-hidden="true" />
        )}
      </button>
    </section>
  );
}
