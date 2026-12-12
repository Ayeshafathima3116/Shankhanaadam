import React from 'react';
import {
  Users,
  Music,
  Landmark,
  Mountain,
  Trophy,
  HeartPulse,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';
import { EVENT_HIGHLIGHTS } from '../../data/eventData';

const HIGHLIGHT_ICONS = {
  'national-gathering': Users,
  'traditional-performances': Music,
  'cultural-heritage': Landmark,
  'srisailam-experience': Mountain,
  'limca-attempt': Trophy,
  'ayush-wellness': HeartPulse,
};

export default function HighlightsSection() {
  const { t } = useTranslation();

  return (
    <section
      id="highlights"
      className="relative overflow-hidden border-b border-[#C49B43]/40 bg-gradient-to-b from-[#461E19] via-[#5A2821] to-[#71352D] py-16 text-[#F7F1E5] sm:py-20 lg:py-24"
    >
      {/* Subtle Devotional Mandala & Dot-Lattice Atmospheric Layer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0 bg-temple-lattice bg-lattice opacity-25" />
        <div
          className="animate-sunrise-pulse absolute inset-x-0 top-0 h-56 blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse 65% 60% at 50% 0%, rgba(224, 190, 113, 0.2) 0%, transparent 80%)',
          }}
        />
        <svg
          viewBox="0 0 400 400"
          fill="none"
          className="animate-mandala-slow absolute -right-24 top-1/2 h-[420px] w-[420px] text-[#E8D5B5]/[0.07]"
        >
          <circle cx="200" cy="200" r="186" stroke="currentColor" strokeWidth="1" strokeDasharray="5 7" />
          <circle cx="200" cy="200" r="140" stroke="currentColor" strokeWidth="0.9" />
          {[0, 30, 60, 90, 120, 150].map((deg) => (
            <ellipse
              key={deg}
              cx="200"
              cy="200"
              rx="172"
              ry="40"
              stroke="currentColor"
              strokeWidth="0.8"
              transform={`rotate(${deg} 200 200)`}
            />
          ))}
        </svg>
      </div>

      <div className="section-container relative z-10">
        <SectionHeading
          eyebrow={t('eventDetails.highlightsHeading.eyebrow')}
          title={t('eventDetails.highlightsHeading.title')}
          subtitle={t('eventDetails.highlightsHeading.subtitle')}
          theme="dark"
        />

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {EVENT_HIGHLIGHTS.map((item, idx) => {
            const Icon = HIGHLIGHT_ICONS[item.id] || Users;
            const isProposed =
              item.id === 'limca-attempt' || item.id === 'ayush-wellness';

            return (
              <article
                key={item.id}
                style={{ animationDelay: `${idx * 65}ms` }}
                className="animate-fade-up group relative flex flex-col overflow-hidden rounded-2xl border border-[#C49B43]/35 bg-[#361E13]/65 p-6 shadow-[0_16px_38px_-14px_rgba(20,8,5,0.55)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:border-[#E0BE71]/70 hover:bg-[#461E19]/80"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#C49B43]/75 to-transparent opacity-60 transition-opacity group-hover:opacity-100"
                />

                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#C49B43]/45 bg-gradient-to-br from-[#71352D] to-[#5A2821] text-[#F2DFB0] shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                      isProposed
                        ? 'border border-[#C49B43]/60 bg-[#C49B43]/20 text-[#F2DFB0]'
                        : 'border border-[#E8D5B5]/30 bg-[#461E19]/80 text-[#E8D5B5]'
                    }`}
                  >
                    {t(`eventDetails.highlights.${item.id}.tag`, { defaultValue: item.tag })}
                  </span>
                </div>

                <h3 className="mt-5 font-display text-lg font-bold text-[#FBF6ED] transition-colors group-hover:text-[#F2DFB0]">
                  {t(`eventDetails.highlights.${item.id}.title`, { defaultValue: item.title })}
                </h3>

                <p className="mt-2.5 text-sm leading-relaxed text-[#E8D5B5]/85">
                  {t(`eventDetails.highlights.${item.id}.description`, {
                    defaultValue: item.description,
                  })}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
