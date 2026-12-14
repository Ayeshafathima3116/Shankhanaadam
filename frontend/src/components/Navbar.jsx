import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Calendar,
  CalendarCheck,
  MapPin,
  Sparkles,
  UserRound,
  ArrowRight,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NAV_LINKS } from '../data/siteMeta';
import festivalLogo from '../assets/shankha-naadam-logo.jpg';
import LanguageSelector from './LanguageSelector';
import AnnouncementTicker from './AnnouncementTicker';

const NAV_KEY_MAP = {
  '/': 'nav.home',
  '/about': 'nav.about',
  '/event-details': 'nav.eventDetails',
  '/certificate': 'nav.certificate',
  '/admin/login': 'nav.login',
  '/guidelines': 'nav.guidelines',
  '/gallery': 'nav.gallery',
  '/contact': 'nav.contact',
};

const NAVBAR_ITEMS = NAV_LINKS.filter((item) => item.to !== '/admin/login');

const MOBILE_EXTRA_ITEMS = [
  { key: 'footer.participantPortal', defaultLabel: 'Participant Portal', to: '/participant-portal' },
  { key: 'nav.attendance', defaultLabel: 'Attendance', to: '/attendance' },
];

function isNavItemActive(itemTo, pathname) {
  if (itemTo === '/') {
    return pathname === '/';
  }
  return pathname === itemTo;
}

export default function Navbar() {
  const { t, i18n } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isEnglish = (i18n.language || 'en').split('-')[0] === 'en';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  const getNavLabel = (item) => (NAV_KEY_MAP[item.to] ? t(NAV_KEY_MAP[item.to]) : item.label);

  return (
    <div className="sticky top-0 z-50 w-full">
      {/* Single Unified Warm Ivory Heritage Header */}
      <header
        className={`relative z-20 border-b border-[#C49B43]/40 bg-[#F7F1E5]/[0.97] transition-shadow duration-300 ${
          scrolled ? 'shadow-[0_10px_28px_-10px_rgba(70,30,25,0.22)]' : ''
        }`}
      >
        <div className="mx-auto flex h-[76px] w-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5 lg:h-[84px] lg:px-6 xl:gap-3">
          {/* Circular Emblem + Festival Title */}
          <Link
            to="/"
            className="group flex min-w-0 shrink items-center gap-2.5 focus:outline-none sm:gap-3"
          >
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#C49B43] bg-[#71352D] shadow-md ring-2 ring-[#E8D5B5]/80 group-hover:shadow-[0_0_22px_rgba(196,155,67,0.65),0_10px_24px_-6px_rgba(113,53,45,0.5)] sm:h-14 sm:w-14 xl:h-16 xl:w-16">
              <img
                src={festivalLogo}
                alt=""
                aria-hidden="true"
                className="h-full w-full rounded-full object-cover"
              />
            </div>
            <div className="min-w-0 max-w-[185px] leading-tight sm:max-w-[240px] xl:max-w-[180px] 2xl:max-w-[250px]">
              <span
                className={`block truncate font-display text-[12.5px] font-extrabold text-[#361E13] sm:text-[13.5px] xl:text-[14px] ${
                  isEnglish ? 'tracking-[0.04em]' : 'tracking-normal'
                }`}
              >
                {t('common.eventTitle')}
              </span>
              <span
                className={`block truncate text-[8.5px] font-semibold text-[#8A5A2A] xl:text-[9px] ${
                  isEnglish ? 'uppercase tracking-[0.05em]' : 'tracking-normal'
                }`}
              >
                {t('common.venueShort')}
              </span>
            </div>
          </Link>

          {/* Centered Rounded Navigation Pill Track */}
          <nav
            className="hidden min-w-0 max-w-full flex-initial items-center gap-0.5 overflow-x-auto rounded-full border border-[#C49B43]/35 bg-[#E8D5B5]/55 px-1.5 py-1 shadow-inner [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:flex"
            aria-label="Main Navigation"
          >
            {NAVBAR_ITEMS.map((item) => {
              const active = isNavItemActive(item.to, location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`shrink-0 whitespace-nowrap rounded-full px-1.5 py-1.5 font-bold transition-all duration-200 2xl:px-2.5 ${
                    isEnglish
                      ? 'text-[9.5px] uppercase tracking-[0.04em] 2xl:text-[10.5px]'
                      : 'text-[9.5px] tracking-normal 2xl:text-[11px]'
                  } ${
                    active
                      ? 'bg-[#71352D] text-[#F7F1E5] shadow-sm'
                      : 'text-[#4D2B1B] hover:bg-[#F7F1E5] hover:text-[#71352D]'
                  }`}
                >
                  {getNavLabel(item)}
                </Link>
              );
            })}
          </nav>

          {/* Right Utility & CTA Cluster: Language, Admin Login, Register Now */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageSelector variant="desktop" />

            <Link
              to="/attendance"
              title="Attendance Check-In"
              className="hidden items-center gap-1 rounded-full border border-[#C49B43]/45 bg-[#E8D5B5]/45 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#71352D] transition-colors duration-200 hover:border-[#8A5A2A] hover:bg-[#E8D5B5] sm:inline-flex"
            >
              <CalendarCheck className="h-3.5 w-3.5 shrink-0 text-[#8A5A2A]" aria-hidden="true" />
              <span className="hidden xl:inline">{t('nav.attendance', { defaultValue: 'Attendance' })}</span>
            </Link>

            <Link
              to="/admin/login"
              title={t('nav.login')}
              className="hidden items-center gap-1 rounded-full border border-[#C49B43]/45 bg-[#E8D5B5]/45 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#71352D] transition-colors duration-200 hover:border-[#8A5A2A] hover:bg-[#E8D5B5] sm:inline-flex"
            >
              <UserRound className="h-3.5 w-3.5 shrink-0 text-[#8A5A2A]" aria-hidden="true" />
              <span className="hidden 2xl:inline">{t('nav.login')}</span>
            </Link>

            <button
              type="button"
              onClick={() => navigate('/register')}
              className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#C49B43]/50 bg-gradient-to-r from-[#71352D] to-[#8A5A2A] px-3 py-1.5 font-display text-[10px] font-bold text-[#F7F1E5] shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 sm:inline-flex 2xl:px-3.5 2xl:py-2 2xl:text-[10.5px] ${
                isEnglish ? 'uppercase tracking-[0.07em]' : 'tracking-normal'
              }`}
            >
              <Sparkles className="h-3 w-3 shrink-0 text-[#E8D5B5]" aria-hidden="true" />
              <span>{t('nav.registerNow')}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#C49B43]/45 bg-[#E8D5B5]/65 text-[#361E13] transition-colors duration-200 hover:bg-[#E8D5B5] xl:hidden"
              aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Dropdown Navigation */}
        {mobileOpen && (
          <div className="max-h-[calc(100vh-5rem)] overflow-y-auto border-t border-[#C49B43]/30 bg-[#5A2821] px-4 pb-5 pt-3 shadow-elevated xl:hidden">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C49B43]/25 bg-[#461E19]/70 px-3 py-2 text-[11px] text-[#E8D5B5]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#C49B43]" aria-hidden="true" />
                <span>{t('common.venueShort')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#C49B43]" aria-hidden="true" />
                <span>{t('nav.topDatesSummary')}</span>
              </span>
            </div>
            <nav
              className="flex flex-col divide-y divide-white/10 overflow-hidden rounded-xl border border-[#C49B43]/25 bg-white/[0.04]"
              aria-label="Mobile Navigation"
            >
              {NAVBAR_ITEMS.map((item) => {
                const active = isNavItemActive(item.to, location.pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`nav-mobile-btn flex min-h-[42px] items-center justify-between px-4 py-2.5 text-sm font-semibold tracking-wide ${
                      active ? 'nav-mobile-btn-active' : ''
                    }`}
                  >
                    <span>{getNavLabel(item)}</span>
                    <ArrowRight className="h-3.5 w-3.5 opacity-65" />
                  </Link>
                );
              })}

              {MOBILE_EXTRA_ITEMS.map((item) => {
                const active = isNavItemActive(item.to, location.pathname);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`nav-mobile-btn flex min-h-[42px] items-center justify-between px-4 py-2.5 text-sm font-semibold tracking-wide ${
                      active ? 'nav-mobile-btn-active' : ''
                    }`}
                  >
                    <span>{t(item.key, { defaultValue: item.defaultLabel })}</span>
                    <ArrowRight className="h-3.5 w-3.5 opacity-65" />
                  </Link>
                );
              })}

              <Link
                to="/admin/login"
                onClick={() => setMobileOpen(false)}
                className="nav-mobile-btn flex min-h-[42px] items-center justify-between px-4 py-2.5 text-sm font-semibold tracking-wide"
              >
                <span className="inline-flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-[#C49B43]" />
                  <span>{t('nav.login')}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 opacity-65" />
              </Link>
            </nav>

            <LanguageSelector variant="mobile" onSelect={() => setMobileOpen(false)} />

            <Link
              to="/register"
              className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C49B43] via-[#E8D5B5] to-[#C49B43] px-5 py-2.5 font-display text-xs font-bold uppercase tracking-[0.16em] text-[#361E13] shadow-gold transition-all hover:brightness-105"
              onClick={() => setMobileOpen(false)}
            >
              <span>{t('nav.registerCta')}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </header>

      {/* Fixed Scrollable Announcements Banner below Navbar on all subpages */}
      {location.pathname !== '/' && <AnnouncementTicker />}
    </div>
  );
}
