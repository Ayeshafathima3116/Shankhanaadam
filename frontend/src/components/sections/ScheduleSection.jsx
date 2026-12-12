import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Info,
  Sparkles,
  UtensilsCrossed,
  Layers,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';
import {
  HOSPITALITY_INFO,
  PARALLEL_ACTIVITIES,
  SCHEDULE_DAYS,
} from '../../data/scheduleData';

const SESSION_ACCENTS = [
  {
    node: 'bg-gradient-to-br from-[#C49B43] to-[#8A5A2A] text-[#361E13] ring-4 ring-[#F2E5CF]',
    pill: 'border-[#C49B43]/55 bg-[#FBF6ED] text-[#71352D]',
    card: 'hover:border-[#C49B43] hover:bg-gradient-to-r hover:from-[#FBF6ED] hover:to-[#E8D5B5]/35',
  },
  {
    node: 'bg-gradient-to-br from-[#71352D] to-[#461E19] text-[#F2DFB0] ring-4 ring-[#F2E5CF]',
    pill: 'border-[#71352D]/35 bg-[#71352D]/[0.08] text-[#71352D]',
    card: 'hover:border-[#71352D]/55 hover:bg-gradient-to-r hover:from-[#FBF6ED] hover:to-[#E8D5B5]/30',
  },
  {
    node: 'bg-gradient-to-br from-[#8A5A2A] to-[#5F3B19] text-[#F7F1E5] ring-4 ring-[#F2E5CF]',
    pill: 'border-[#8A5A2A]/40 bg-[#E8D5B5]/45 text-[#4D2B1B]',
    card: 'hover:border-[#8A5A2A]/65 hover:bg-gradient-to-r hover:from-[#FBF6ED] hover:to-[#E8D5B5]/35',
  },
];

export default function ScheduleSection() {
  const { t } = useTranslation();
  const [activeDay, setActiveDay] = useState(0);

  const translatedDays = t('schedule.days', { returnObjects: true });
  const days = Array.isArray(translatedDays) ? translatedDays : SCHEDULE_DAYS;

  const translatedParallel = t('schedule.parallel.items', { returnObjects: true });
  const parallelItems = Array.isArray(translatedParallel)
    ? translatedParallel
    : PARALLEL_ACTIVITIES;

  return (
    <section
      id="schedule"
      className="section-padding scroll-mt-24 bg-gradient-to-b from-[#F7F1E5] via-[#FBF6ED] to-[#F2E5CF]/55"
    >
      <div className="section-container">
        <SectionHeading
          eyebrow={t('schedule.heading.eyebrow')}
          title={t('schedule.heading.title')}
          subtitle={t('schedule.heading.subtitle')}
        />

        {/* Modern Day Selector Dock */}
        <div className="mx-auto mt-9 flex w-fit flex-wrap justify-center gap-2.5 rounded-2xl border border-[#C49B43]/40 bg-white/85 p-2 shadow-card backdrop-blur-md">
          {days.map((dayObj, index) => {
            const selected = activeDay === index;
            return (
              <button
                key={dayObj.day}
                type="button"
                onClick={() => setActiveDay(index)}
                className={`group flex items-center gap-3 rounded-xl border px-5 py-2.5 text-left transition-all duration-300 ${
                  selected
                    ? 'border-[#C49B43]/65 bg-gradient-to-r from-[#461E19] via-[#5A2821] to-[#71352D] text-[#F7F1E5] shadow-[0_8px_20px_-6px_rgba(113,53,45,0.5)]'
                    : 'border-transparent bg-[#FBF6ED] text-[#4D2B1B] hover:border-[#C49B43]/50 hover:bg-[#E8D5B5]/40'
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 ${
                    selected
                      ? 'bg-[#C49B43]/25 text-[#F2DFB0] ring-1 ring-[#C49B43]/45'
                      : 'bg-[#E8D5B5]/65 text-[#71352D]'
                  }`}
                >
                  <Calendar className="h-4 w-4" />
                </span>
                <div>
                  <span
                    className={`block font-display text-xs font-extrabold uppercase tracking-wider sm:text-sm ${
                      selected ? 'text-[#F2DFB0]' : 'text-[#361E13]'
                    }`}
                  >
                    {dayObj.day}
                  </span>
                  <span
                    className={`block text-[11px] font-medium ${
                      selected ? 'text-[#E8D5B5]/90' : 'text-[#8A5A2A]'
                    }`}
                  >
                    {dayObj.date}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Day Programme Timeline with Smooth Switch Animation */}
        <div className="mx-auto mt-8 max-w-3xl">
          {days.map((dayObj, idx) => {
            if (idx !== activeDay) return null;
            return (
              <div
                key={`${activeDay}-${dayObj.day}`}
                className="animate-fade-up relative overflow-hidden rounded-3xl border border-[#C49B43]/55 bg-white shadow-elevated"
              >
                <span
                  aria-hidden="true"
                  className="block h-1.5 w-full bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A]"
                />

                <div className="relative overflow-hidden border-b border-[#C49B43]/35 bg-gradient-to-r from-[#3B1A15] via-[#5A2821] to-[#71352D] px-5 py-5 text-[#F7F1E5] sm:px-8 sm:py-6">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-temple-lattice bg-lattice opacity-20"
                  />
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-[0.2em] text-[#E0BE71]">
                        <Sparkles className="h-3.5 w-3.5 text-[#F2DFB0]" />
                        <span>
                          {dayObj.day} &mdash; {dayObj.date}
                        </span>
                      </p>
                      <h3 className="mt-1.5 font-display text-lg font-bold text-white sm:text-2xl">
                        {dayObj.theme}
                      </h3>
                    </div>
                    <span className="rounded-full border border-[#C49B43]/45 bg-[#361E13]/65 px-3.5 py-1 text-[11px] font-medium text-[#F2DFB0] backdrop-blur-sm">
                      {dayObj.statusNote}
                    </span>
                  </div>
                </div>

                {/* Modern Split-Rail Executive Agenda Timeline */}
                <div className="relative bg-gradient-to-b from-[#FBF6ED]/55 via-white to-[#FBF6ED]/40 p-4 sm:p-8">
                  {/* Continuous Vertical Connector Spine aligned to Desktop Time-Rail Nodes */}
                  <div
                    aria-hidden="true"
                    className="absolute bottom-12 left-[49px] top-12 hidden w-[2px] bg-gradient-to-b from-[#C49B43] via-[#8A5A2A]/65 to-[#71352D] opacity-35 sm:block"
                  />

                  <div className="space-y-3.5 sm:space-y-4">
                    {dayObj.sessions.map((session, sIdx) => {
                      const accent = SESSION_ACCENTS[sIdx % SESSION_ACCENTS.length];
                      return (
                        <div
                          key={`${session.slot}-${session.title}`}
                          style={{ animationDelay: `${sIdx * 65}ms` }}
                          className="animate-fade-up group relative flex flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-5"
                        >
                          {/* Desktop Left Time Rail */}
                          <div className="hidden shrink-0 items-center gap-3 sm:flex sm:w-44">
                            <span
                              className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-xs font-extrabold shadow-sm transition-transform duration-300 group-hover:scale-110 ${accent.node}`}
                            >
                              {String(sIdx + 1).padStart(2, '0')}
                            </span>
                            <div className="min-w-0">
                              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-[#71352D]">
                                <Clock className="h-3.5 w-3.5 shrink-0 text-[#C49B43]" />
                                <span className="leading-snug">{session.slot}</span>
                              </div>
                            </div>
                          </div>

                          {/* Right Elevated Programme Card */}
                          <div className="relative flex-1 overflow-hidden rounded-2xl border border-[#E8D5B5]/90 bg-white p-4 pl-5 shadow-[0_6px_22px_-12px_rgba(70,30,25,0.14)] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-[#C49B43] group-hover:shadow-[0_14px_30px_-14px_rgba(113,53,45,0.22)] sm:p-5 sm:pl-6">
                            {/* Left Signature Accent Bar */}
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[#71352D] via-[#C49B43] to-[#8A5A2A] opacity-75 transition-opacity duration-300 group-hover:opacity-100"
                            />

                            {/* Mobile Compact Time Header */}
                            <div className="mb-2 flex items-center justify-between gap-2 sm:hidden">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-[11px] font-extrabold ${accent.node}`}
                                >
                                  {String(sIdx + 1).padStart(2, '0')}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#71352D]">
                                  <Clock className="h-3 w-3 text-[#C49B43]" />
                                  {session.slot}
                                </span>
                              </div>
                              <span
                                className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${accent.pill}`}
                              >
                                {session.status}
                              </span>
                            </div>

                            {/* Title & Status Badge Row */}
                            <div className="flex items-start justify-between gap-3">
                              <h4 className="font-display text-base font-bold leading-snug text-[#361E13] transition-colors duration-200 group-hover:text-[#71352D] sm:text-[17px]">
                                {session.title}
                              </h4>
                              <span
                                className={`hidden shrink-0 rounded-md border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline-flex ${accent.pill}`}
                              >
                                {session.status}
                              </span>
                            </div>

                            <p className="mt-1.5 text-sm leading-relaxed text-[#4D2B1B]/80">
                              {session.detail}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Hospitality Arrangements & Food Schedule Card */}
          <div className="animate-fade-up mt-7 rounded-2xl border border-[#C49B43]/55 bg-gradient-to-r from-[#FBF6ED] via-white to-[#E8D5B5]/45 p-5 shadow-card sm:p-6">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C49B43]/50 bg-gradient-to-br from-[#71352D] to-[#5A2821] text-[#F2DFB0] shadow-sm">
                <UtensilsCrossed className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#361E13] sm:text-lg">
                  {t('schedule.hospitality.title', { defaultValue: HOSPITALITY_INFO.title })}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#4D2B1B]/85">
                  {t('schedule.hospitality.detail', { defaultValue: HOSPITALITY_INFO.detail })}
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 border-t border-[#C49B43]/25 pt-4 sm:grid-cols-3">
              {(Array.isArray(t('schedule.hospitality.meals', { returnObjects: true }))
                ? t('schedule.hospitality.meals', { returnObjects: true })
                : HOSPITALITY_INFO.meals
              ).map((meal) => (
                <div
                  key={meal.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#C49B43]/35 bg-white/90 px-4 py-2.5 shadow-sm"
                >
                  <span className="font-display text-xs font-bold uppercase tracking-wider text-[#361E13]">
                    {meal.name}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#71352D]">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#C49B43]" />
                    {meal.time}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Parallel Activities (Tentative) 3-Card Showcase */}
          <div className="mt-10 rounded-3xl border border-[#C49B43]/45 bg-white/95 p-5 shadow-card sm:p-8">
            <div className="text-center">
              <p className="inline-flex items-center gap-1.5 font-display text-[11px] font-bold uppercase tracking-[0.2em] text-[#8A5A2A]">
                <Layers className="h-3.5 w-3.5 text-[#C49B43]" />
                <span>{t('schedule.parallel.eyebrow')}</span>
              </p>
              <h3 className="mt-1.5 font-display text-xl font-bold text-[#361E13] sm:text-2xl">
                {t('schedule.parallel.title')}
              </h3>
              <p className="mt-1.5 text-sm text-[#4D2B1B]/80">
                {t('schedule.parallel.subtitle')}
              </p>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {parallelItems.map((item, idx) => (
                <article
                  key={item.title}
                  style={{ animationDelay: `${idx * 70}ms` }}
                  className="animate-fade-up group relative overflow-hidden rounded-2xl border border-[#E8D5B5] bg-gradient-to-br from-[#FBF6ED] to-white p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#C49B43] hover:shadow-card"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#71352D] via-[#C49B43] to-[#8A5A2A] opacity-75 transition-opacity group-hover:opacity-100"
                  />
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#C49B43]/50 bg-[#71352D] font-display text-[11px] font-bold text-[#F2DFB0]">
                    {item.number || String(idx + 1).padStart(2, '0')}
                  </span>
                  <h4 className="mt-3 font-display text-base font-bold text-[#361E13] group-hover:text-[#71352D]">
                    {item.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4D2B1B]/80 sm:text-sm">
                    {item.detail}
                  </p>
                </article>
              ))}
            </div>
          </div>

          {/* Tentative Programme Notice Banner */}
          <div className="mt-7 flex items-start gap-3 rounded-2xl border border-[#C49B43]/50 bg-gradient-to-r from-[#461E19] via-[#5A2821] to-[#71352D] px-5 py-4 text-xs leading-relaxed text-[#F7F1E5] shadow-card sm:items-center sm:text-sm">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#C49B43]/25 text-[#F2DFB0] ring-1 ring-[#C49B43]/45">
              <Info className="h-3.5 w-3.5" />
            </span>
            <p>
              <strong className="text-[#F2DFB0]">{t('schedule.disclaimerLabel')}</strong>{' '}
              {t('schedule.disclaimerText')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
