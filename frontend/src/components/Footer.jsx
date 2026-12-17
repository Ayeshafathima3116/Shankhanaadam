import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Mail, MapPin, Phone, ShieldCheck, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import festivalLogo from '../assets/shankha-naadam-logo.jpg';
import footerHeritageBg from '../assets/srisailam-temple-hero-bg.jpg';
import { fetchSiteViews } from '../services/api';

const SOCIAL_CHANNELS = [
  {
    name: 'YouTube',
    href: 'https://www.youtube.com/@ShankhanaadamOfficial',
    hoverClass:
      'hover:border-[#FF0000] hover:bg-[#FF0000] hover:text-white hover:shadow-[0_8px_20px_-4px_rgba(255,0,0,0.55)]',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
        <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/shankhanaadamofficial/',
    hoverClass:
      'hover:border-[#DD2A7B] hover:bg-gradient-to-tr hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] hover:text-white hover:shadow-[0_8px_20px_-4px_rgba(221,42,123,0.55)]',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61597421906015',
    hoverClass:
      'hover:border-[#1877F2] hover:bg-[#1877F2] hover:text-white hover:shadow-[0_8px_20px_-4px_rgba(24,119,242,0.55)]',
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    ),
  },
];

export default function Footer() {
  const { t } = useTranslation();
  const [policyModal, setPolicyModal] = useState(null);
  const [siteViews, setSiteViews] = useState(null);

  useEffect(() => {
    let active = true;
    let visitorId = '';
    let alreadyCounted = false;
    try {
      visitorId = localStorage.getItem('sn27_visitor_id') || '';
      if (!visitorId) {
        visitorId =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem('sn27_visitor_id', visitorId);
      }
      alreadyCounted = localStorage.getItem('sn27_view_counted') === '1';
    } catch {
      alreadyCounted = false;
    }

    fetchSiteViews(!alreadyCounted, visitorId)
      .then((res) => {
        if (!alreadyCounted) {
          try {
            localStorage.setItem('sn27_view_counted', '1');
          } catch {
            // Ignore storage restrictions
          }
        }
        if (active && typeof res?.data?.views === 'number') {
          setSiteViews(res.data.views);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <footer className="relative overflow-hidden border-t-2 border-[#C49B43]/60 bg-[#3B1A15] text-[#F7F1E5]">
        {/* Temple Heritage Backdrop with Slow Ken Burns Motion & Warm Scrim */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={footerHeritageBg}
            alt=""
            className="animate-footer-kenburns h-full w-full object-cover object-center opacity-40 brightness-[0.65] contrast-[1.08]"
          />

          {/* Rich Mahogany-Maroon Gradient Overlay for Crisp Readability */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(110deg, rgba(42, 16, 12, 0.92) 0%, rgba(74, 30, 22, 0.82) 50%, rgba(34, 14, 11, 0.94) 100%)',
            }}
          />

          <div className="absolute inset-0 bg-temple-lattice bg-lattice opacity-20" />

          {/* Specular Top Hairline Glint */}
          <div
            className="animate-footer-glint absolute top-0 left-0 h-[2px] w-2/5"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(247, 241, 229, 0.95) 50%, transparent 100%)',
            }}
          />

          {/* Breathing Warm Radial Depth Spotlights */}
          <div
            className="animate-footer-glow absolute -left-20 -top-24 h-72 w-[30rem] rounded-full blur-3xl"
            style={{
              background:
                'radial-gradient(circle, rgba(196, 155, 67, 0.18) 0%, rgba(196, 155, 67, 0.04) 55%, transparent 80%)',
            }}
          />
          <div
            className="animate-footer-glow absolute -bottom-24 right-4 h-72 w-[28rem] rounded-full blur-3xl"
            style={{
              animationDelay: '-5.5s',
              background:
                'radial-gradient(circle, rgba(224, 190, 113, 0.14) 0%, rgba(196, 155, 67, 0.04) 55%, transparent 80%)',
            }}
          />
        </div>

        <div className="section-container relative z-10 py-8 sm:py-10">
          <div className="grid gap-7 md:grid-cols-12 md:items-center lg:gap-10">
            {/* Brand & Cultural Summary */}
            <div className="md:col-span-7">
              <div className="flex items-center gap-4">
                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#C49B43] bg-[#361E13] ring-4 ring-[#C49B43]/15 shadow-[0_8px_24px_-4px_rgba(196,155,67,0.45)] transition-transform duration-300 hover:scale-105">
                  <img
                    src={festivalLogo}
                    alt={t('common.eventTitle')}
                    className="h-full w-full scale-[1.04] rounded-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-extrabold tracking-[0.14em] text-[#F7F1E5] sm:text-xl">
                    {t('common.eventTitle')}
                  </h3>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E0BE71]">
                    {t('common.eventSubtitle')}
                  </p>
                </div>
              </div>

              <div className="my-3.5 h-[2px] w-24 rounded-full bg-gradient-to-r from-[#C49B43] via-[#E8D5B5]/65 to-transparent" />

              <p className="max-w-xl text-xs leading-relaxed text-[#E8D5B5]/90 sm:text-[13.5px]">
                {t('footer.description')}
              </p>
            </div>

            {/* Coordination Desk & Official Channels Card */}
            <div className="rounded-2xl border border-[#C49B43]/30 bg-gradient-to-br from-[#2B120E]/80 via-[#381913]/75 to-[#24100C]/85 p-5 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.55)] backdrop-blur-md transition-all duration-300 hover:border-[#C49B43]/55 md:col-span-5">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E0BE71]" aria-hidden="true" />
                <h4 className="font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#E0BE71]">
                  {t('footer.coordinationDesk')}
                </h4>
              </div>

              <ul className="mt-3.5 space-y-2.5 text-xs text-[#E8D5B5]/95 sm:text-[13px]">
                <li className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C49B43]/30 bg-[#C49B43]/10 text-[#E0BE71]">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <span>{t('common.venueFull')}</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C49B43]/30 bg-[#C49B43]/10 text-[#E0BE71]">
                    <Mail className="h-4 w-4" />
                  </span>
                  <a
                    href="mailto:shankhanaadamteam@gmail.com"
                    className="break-all font-medium text-[#F7F1E5] underline decoration-[#C49B43]/45 underline-offset-4 transition-colors hover:text-[#E0BE71]"
                  >
                    shankhanaadamteam@gmail.com
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C49B43]/30 bg-[#C49B43]/10 text-[#E0BE71]">
                    <Phone className="h-4 w-4" />
                  </span>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[#F7F1E5]">Chitte Sridhar</span>
                      <span aria-hidden="true" className="text-[#C49B43]/60">•</span>
                      <a
                        href="tel:9949625407"
                        className="font-medium text-[#F7F1E5] underline decoration-[#C49B43]/45 underline-offset-4 transition-colors hover:text-[#E0BE71]"
                      >
                        9949625407
                      </a>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-[#F7F1E5]">Jagadundari (Tamil)</span>
                      <span aria-hidden="true" className="text-[#C49B43]/60">•</span>
                      <a
                        href="tel:9840935650"
                        className="font-medium text-[#F7F1E5] underline decoration-[#C49B43]/45 underline-offset-4 transition-colors hover:text-[#E0BE71]"
                      >
                        98409 35650
                      </a>
                    </div>
                  </div>
                </li>
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#C49B43]/20 pt-3.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E0BE71]">
                  {t('footer.officialChannels')}
                </span>
                <div className="flex items-center gap-2.5">
                  {SOCIAL_CHANNELS.map((channel) => (
                    <a
                      key={channel.name}
                      href={channel.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={channel.name}
                      title={channel.name}
                      className={`group inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#C49B43]/45 bg-[#2A120E]/80 text-[#E8D5B5] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C49B43] ${channel.hoverClass}`}
                    >
                      <span className="transition-transform duration-300 group-hover:scale-110">
                        {channel.svg}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="gold-hairline my-6" />

          <div className="flex flex-col items-center justify-between gap-3 text-[11px] text-[#E8D5B5]/75 sm:flex-row">
            <p>{t('footer.copyright')}</p>
            <div className="flex flex-wrap items-center justify-center gap-3.5 sm:gap-5">
              <button
                type="button"
                onClick={() => setPolicyModal('privacy')}
                className="transition-colors hover:text-[#E0BE71]"
              >
                {t('footer.privacyPolicy')}
              </button>
              <button
                type="button"
                onClick={() => setPolicyModal('terms')}
                className="transition-colors hover:text-[#E0BE71]"
              >
                {t('footer.termsConditions')}
              </button>
              <Link
                to="/participant-portal"
                className="transition-colors hover:text-[#E0BE71]"
              >
                {t('footer.participantPortal')}
              </Link>
              <Link
                to="/verify-certificate"
                className="transition-colors hover:text-[#E0BE71]"
              >
                {t('footer.verifyCertificate')}
              </Link>
              <Link
                to="/admin/login"
                className="transition-colors hover:text-[#E0BE71]"
              >
                {t('footer.organizerPortal')}
              </Link>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-center">
            {siteViews !== null && (
              <div
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/35 bg-[#24100C]/70 px-3.5 py-1.5 text-[11.5px] font-medium text-[#E8D5B5] backdrop-blur-sm"
                aria-label={`Website Views: ${siteViews.toLocaleString('en-IN')}`}
              >
                <Eye className="h-3.5 w-3.5 text-[#E0BE71]" />
                <span>Views:</span>
                <span className="font-bold tabular-nums text-[#E0BE71]">
                  {siteViews.toLocaleString('en-IN')}
                </span>
              </div>
            )}
            <a
              href="https://www.gitsglobal.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-[#C49B43]/25 bg-[#24100C]/60 px-4 py-1.5 text-[11.5px] text-[#E8D5B5]/85 backdrop-blur-sm transition-all duration-300 hover:border-[#C49B43]/55 hover:bg-[#2F1510]/85 hover:text-[#F7F1E5]"
            >
              <span>{t('footer.designedBy')}</span>
              <span className="font-semibold text-[#E0BE71] underline decoration-[#C49B43]/50 underline-offset-4">
                Gupta Information Technology Softwares Pvt. Ltd.(GITS)
              </span>
            </a>
          </div>
        </div>
      </footer>

      {/* Lightweight Policy Modal */}
      {policyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-modal-title"
        >
          <div className="relative w-full max-w-lg rounded-2xl border border-gold-400/45 bg-ivory-50 p-6 text-navy-950 shadow-elevated sm:p-8">
            <button
              type="button"
              onClick={() => setPolicyModal(null)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-navy-800 hover:bg-ivory-200"
              aria-label={t('common.close')}
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2.5 text-maroon-800">
              <ShieldCheck className="h-5 w-5 text-gold-600" />
              <h3 id="policy-modal-title" className="font-display text-lg font-bold">
                {policyModal === 'privacy'
                  ? t('footer.privacyTitle')
                  : t('footer.termsTitle')}
              </h3>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-navy-900/80">
              {policyModal === 'privacy'
                ? t('footer.privacyBody')
                : t('footer.termsBody')}
            </p>

            <div className="mt-6 text-right">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="rounded-full bg-navy-900 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-ivory-50 hover:bg-navy-800"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
