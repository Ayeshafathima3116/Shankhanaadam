import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  FileCheck2,
  Images,
  Info,
  Mail,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import HeroSection from '../components/sections/HeroSection';
import ShankhaBlowingAnimation from '../components/ShankhaBlowingAnimation';
import SectionHeading from '../components/SectionHeading';
import PartnersShowcase from '../components/PartnersShowcase';
import {
  HOME_EXECUTIVE_PILLARS,
  HOME_PORTAL_CARDS,
} from '../data/homeData';

const CARD_ICONS = {
  about: BookOpen,
  'event-details': Info,
  schedule: CalendarDays,
  guidelines: FileCheck2,
  gallery: Images,
  contact: Mail,
};

const HARMONIC_BARS = [
  { h: 'h-3', delay: '0s' },
  { h: 'h-6', delay: '0.15s' },
  { h: 'h-9', delay: '0.3s' },
  { h: 'h-5', delay: '0.45s' },
  { h: 'h-10', delay: '0.6s' },
  { h: 'h-7', delay: '0.75s' },
  { h: 'h-4', delay: '0.9s' },
  { h: 'h-8', delay: '0.4s' },
  { h: 'h-5', delay: '0.2s' },
  { h: 'h-3', delay: '0.5s' },
];

export default function HomePage() {
  const { t } = useTranslation();
  const pillars = t('home.pillars', { returnObjects: true }) || HOME_EXECUTIVE_PILLARS;
  const resonanceStats = [
    {
      label: t('home.resonance.stats.datesLabel'),
      value: t('home.resonance.stats.datesValue'),
    },
    {
      label: t('home.resonance.stats.venueLabel'),
      value: t('home.resonance.stats.venueValue'),
    },
    {
      label: t('home.resonance.stats.scopeLabel'),
      value: t('home.resonance.stats.scopeValue'),
    },
    {
      label: t('home.resonance.stats.recordLabel'),
      value: t('home.resonance.stats.recordValue'),
    },
  ];

  return (
    <>
      {/* 1. Split Hero Showcase + Framed Artwork */}
      <HeroSection />

      {/* 2. Sacred Resonance Showcase */}
      <section
        id="festival-resonance"
        className="relative overflow-hidden border-y border-[#C49B43]/45 bg-gradient-to-b from-[#5A2821] via-[#71352D] to-[#6B4120] py-14 text-[#F7F1E5] sm:py-18"
      >
        <div
          className="pointer-events-none absolute inset-0 bg-temple-lattice bg-lattice opacity-30"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-8 lg:flex-row lg:gap-10 xl:gap-14">
            <div className="hidden shrink-0 lg:block">
              <ShankhaBlowingAnimation size="md" direction="right" />
            </div>

            <div className="mx-auto min-w-0 flex-1 max-w-2xl text-center">
              <div className="lg:hidden">
                <ShankhaBlowingAnimation size="sm" direction="right" />
              </div>

              <div className="mt-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.24em] text-gold-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t('home.resonance.eyebrow')}</span>
              </div>

              <h2 className="mt-2 font-display text-2xl font-bold tracking-wide text-ivory-50 sm:text-3xl lg:text-4xl">
                {t('home.resonance.title')}
              </h2>

              {/* Harmonic Acoustic Ripple Bars */}
              <div
                className="mx-auto mt-4 flex h-10 items-center justify-center gap-1.5"
                aria-hidden="true"
              >
                {HARMONIC_BARS.map((bar, idx) => (
                  <span
                    key={idx}
                    style={{ animationDelay: bar.delay }}
                    className={`animate-harmonic-bar w-1 rounded-full bg-gradient-to-t from-gold-600 via-gold-300 to-gold-100 ${bar.h}`}
                  />
                ))}
              </div>

              <p className="mt-4 text-sm leading-relaxed text-ivory-200/85 sm:text-base">
                {t('home.resonance.description')}
              </p>

              {/* Key Snapshot Grid */}
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {resonanceStats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#C49B43]/45 bg-[#461E19]/70 px-3 py-3.5 text-center backdrop-blur-sm transition-colors hover:border-[#E8D5B5]/75"
                  >
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-gold-300/85">
                      {stat.label}
                    </span>
                    <span className="mt-1 block font-display text-xs font-bold text-ivory-50 sm:text-sm">
                      {stat.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden shrink-0 lg:block">
              <ShankhaBlowingAnimation size="md" direction="left" />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Executive Overview Band (Gandham #E8D5B5 tint + Ivory #F7F1E5 cards) */}
      <section className="relative overflow-hidden border-b border-[#C49B43]/35 bg-[#E8D5B5]/45 py-14 sm:py-16">
        <div className="section-container">
          <div className="grid gap-6 md:grid-cols-3">
            {Array.isArray(pillars) &&
              pillars.map((pillar) => (
                <article
                  key={pillar.number}
                  className="group relative overflow-hidden rounded-2xl border border-[#C49B43]/40 bg-[#F7F1E5] p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#C49B43] hover:bg-white hover:shadow-card"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A] opacity-70 transition-opacity group-hover:opacity-100"
                  />
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#C49B43]/50 bg-[#71352D] font-display text-[11px] font-bold text-[#F7F1E5] shadow-sm">
                    {pillar.number}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-bold text-[#361E13] group-hover:text-[#71352D]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4D2B1B]/80">
                    {pillar.text}
                  </p>
                </article>
              ))}
          </div>
        </div>
      </section>

      {/* 4. Dedicated Portal Directory Grid (Separate Pages) */}
      <section className="section-padding bg-ivory-50 bg-temple-lattice bg-lattice">
        <div className="section-container">
          <SectionHeading
            eyebrow={t('home.directory.eyebrow')}
            title={t('home.directory.title')}
            subtitle={t('home.directory.subtitle')}
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {HOME_PORTAL_CARDS.map((card) => {
              const Icon = CARD_ICONS[card.id] || Info;
              return (
                <Link
                  key={card.id}
                  to={card.to}
                  className="heritage-card group relative flex flex-col justify-between overflow-hidden p-6"
                >
                  <div
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A] opacity-85 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />

                  <div>
                    <div className="flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#C49B43]/60 bg-[#71352D] text-[#E8D5B5] transition-transform duration-300 group-hover:scale-105">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-display text-xs font-bold tracking-widest text-navy-700/45">
                        {card.index}
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-lg font-bold text-navy-950 group-hover:text-maroon-900">
                      {t(`home.directory.cards.${card.id}.title`, { defaultValue: card.title })}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-navy-900/75">
                      {t(`home.directory.cards.${card.id}.summary`, { defaultValue: card.summary })}
                    </p>
                  </div>

                  <div className="mt-6 inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-maroon-800 group-hover:text-gold-700">
                    <span>
                      {t(`home.directory.cards.${card.id}.cta`, { defaultValue: card.cta })}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4B. Official Organizers & Institutional Sponsors */}
      <PartnersShowcase />

      {/* 5. Focused Participant Registration Callout */}
      <section className="relative overflow-hidden border-t border-[#C49B43]/45 bg-gradient-to-r from-[#71352D] via-[#7B432C] to-[#8A5A2A] py-14 text-[#F7F1E5]">
        <div
          aria-hidden="true"
          className="animate-sacred-glow pointer-events-none absolute -right-24 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-[#C49B43]/25 blur-3xl"
        />
        <div className="section-container relative z-10 flex flex-col items-center justify-between gap-6 text-center lg:flex-row lg:text-left">
          <div className="max-w-2xl">
            <p className="font-display text-xs font-bold uppercase tracking-[0.22em] text-gold-300">
              {t('home.callout.eyebrow')} &bull; {t('common.dates')}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
              {t('home.callout.title')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ivory-200/85 sm:text-base">
              {t('home.callout.description')}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3.5">
            <Link to="/register" className="btn-gold">
              <span>{t('home.callout.registerCta')}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/guidelines" className="btn-transparent-ivory">
              <span>{t('home.callout.guidelinesCta')}</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
