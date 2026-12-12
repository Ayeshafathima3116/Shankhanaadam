import React from 'react';
import { Award, CalendarDays, MapPin, Handshake } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';
import { EVENT_INFO_CARDS } from '../../data/eventData';

const CARD_ICONS = {
  event: Award,
  dates: CalendarDays,
  venue: MapPin,
  coordination: Handshake,
};

const CARD_THEMES = {
  event: {
    bar: 'from-[#71352D] via-[#C49B43] to-[#8A5A2A]',
    card: 'border-[#C49B43]/50 bg-gradient-to-br from-white via-[#FBF6ED] to-[#E8D5B5]/45',
    badge: 'bg-gradient-to-br from-[#71352D] to-[#461E19] text-[#F2DFB0] ring-1 ring-[#C49B43]/50',
  },
  dates: {
    bar: 'from-[#C49B43] via-[#DFB65D] to-[#8A5A2A]',
    card: 'border-[#C49B43]/50 bg-gradient-to-br from-white via-[#FBF6ED] to-[#F2E5CF]/65',
    badge: 'bg-gradient-to-br from-[#8A5A2A] to-[#C49B43] text-[#FBF6ED] ring-1 ring-[#E8D5B5]/55',
  },
  venue: {
    bar: 'from-[#8A5A2A] via-[#71352D] to-[#C49B43]',
    card: 'border-[#C49B43]/45 bg-gradient-to-br from-white via-[#FBF6ED] to-[#E8D5B5]/40',
    badge: 'bg-gradient-to-br from-[#5A2821] to-[#8A5A2A] text-[#F2DFB0] ring-1 ring-[#C49B43]/45',
  },
  coordination: {
    bar: 'from-[#461E19] via-[#71352D] to-[#C49B43]',
    card: 'border-[#C49B43]/50 bg-gradient-to-br from-white via-[#FBF6ED] to-[#E8D5B5]/55',
    badge: 'bg-gradient-to-br from-[#3B1A15] to-[#71352D] text-[#E0BE71] ring-1 ring-[#C49B43]/50',
  },
};

export default function EventInfoSection() {
  const { t } = useTranslation();

  return (
    <section
      id="event-details"
      className="section-padding scroll-mt-24 border-b border-[#C49B43]/35 bg-gradient-to-b from-[#F7F1E5] via-[#FBF6ED] to-[#F2E5CF]/60 bg-temple-lattice bg-lattice"
    >
      <div className="section-container">
        <SectionHeading
          eyebrow={t('eventDetails.infoHeading.eyebrow')}
          title={t('eventDetails.infoHeading.title')}
          subtitle={t('eventDetails.infoHeading.subtitle')}
        />

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {EVENT_INFO_CARDS.map((card, idx) => {
            const Icon = CARD_ICONS[card.id] || Award;
            const theme = CARD_THEMES[card.id] || CARD_THEMES.event;
            return (
              <article
                key={card.id}
                style={{ animationDelay: `${idx * 70}ms` }}
                className={`animate-fade-up group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:border-[#C49B43] hover:shadow-elevated ${theme.card}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${theme.bar}`}
                />

                <div>
                  <div className="flex items-start justify-between gap-3 pt-1">
                    <span className="font-display text-[11px] font-bold uppercase tracking-[0.18em] text-[#71352D]">
                      {t(`eventDetails.infoCards.${card.id}.label`, { defaultValue: card.label })}
                    </span>
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform duration-300 group-hover:scale-110 ${theme.badge}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-bold leading-snug text-[#361E13] transition-colors group-hover:text-[#71352D]">
                    {t(`eventDetails.infoCards.${card.id}.value`, { defaultValue: card.value })}
                  </h3>
                </div>

                <p className="mt-4 border-t border-[#C49B43]/30 pt-3.5 text-xs leading-relaxed text-[#4D2B1B]/80">
                  {t(`eventDetails.infoCards.${card.id}.note`, { defaultValue: card.note })}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
