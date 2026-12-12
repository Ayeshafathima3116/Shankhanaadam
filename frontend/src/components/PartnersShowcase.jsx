import React from 'react';
import { useTranslation } from 'react-i18next';
import { ORGANIZER_PARTNERS } from '../data/siteMeta';

export default function PartnersShowcase({ compact = false, title, subtitle }) {
  const { t } = useTranslation();

  return (
    <section
      className={`relative overflow-hidden border-y border-[#C49B43]/35 bg-gradient-to-b from-[#F7F1E5] via-[#FBF6ED] to-[#E8D5B5]/40 ${
        compact ? 'py-10 sm:py-12' : 'py-14 sm:py-16'
      }`}
      aria-label="Organizers and Sponsors"
    >
      <div className="section-container relative z-10">
        <div className="mx-auto max-w-3xl text-center">
          <p className="font-display text-[11px] font-bold uppercase tracking-[0.24em] text-[#8A5A2A]">
            {t('partners.eyebrow')}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold text-[#361E13] sm:text-3xl">
            {title || t('partners.title')}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#4D2B1B]/80 sm:text-sm">
            {subtitle || t('partners.subtitle')}
          </p>
          <div className="gold-hairline mx-auto mt-4 w-40" />
        </div>

        <div className="mt-9 grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5 lg:gap-5">
          {ORGANIZER_PARTNERS.map((partner) => {
            const partnerName = t(`partners.items.${partner.id}.name`, { defaultValue: partner.name });
            const partnerRole = t(`partners.items.${partner.id}.role`, { defaultValue: partner.role });
            const partnerSubtitle = t(`partners.items.${partner.id}.subtitle`, { defaultValue: partner.subtitle });
            return (
              <article
                key={partner.id}
                className="group relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border border-[#C49B43]/40 bg-gradient-to-b from-[#F7F1E5]/90 via-white to-[#F7F1E5]/85 p-4 text-center shadow-[0_10px_28px_-14px_rgba(113,53,45,0.18)] ring-1 ring-inset ring-[#E8D5B5]/70 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#C49B43] hover:shadow-[0_20px_40px_-15px_rgba(113,53,45,0.28)] sm:p-5 [&:last-child]:col-span-2 [&:last-child]:mx-auto [&:last-child]:w-full [&:last-child]:max-w-[calc(50%-0.4375rem)] sm:[&:last-child]:col-span-1 sm:[&:last-child]:max-w-none"
              >
                {/* Refined Top Gold Hairline Accent */}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-6 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#C49B43] to-transparent opacity-70 transition-all duration-300 group-hover:inset-x-0 group-hover:opacity-100"
                />

                {/* Framed Institutional Emblem */}
                <div className="relative mt-1 flex h-24 w-full max-w-[144px] items-center justify-center overflow-hidden rounded-2xl border border-[#E8D5B5] bg-white p-2 shadow-[0_6px_16px_-8px_rgba(113,53,45,0.18)] transition-transform duration-300 group-hover:scale-105 group-hover:border-[#C49B43]/70 sm:h-28 sm:max-w-[164px]">
                  <img
                    src={partner.logo}
                    alt={partnerName}
                    className="h-full w-full object-contain"
                  />
                </div>

                {/* Clean Hierarchy: Role Eyebrow + Divider + Title + Subtitle */}
                <div className="mt-4 flex w-full flex-1 flex-col items-center">
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#8A5A2A]">
                    {partnerRole}
                  </span>
                  <div className="my-2 h-px w-10 bg-gradient-to-r from-transparent via-[#C49B43]/80 to-transparent transition-all duration-300 group-hover:w-16" />
                  <h3 className="font-display text-xs font-bold leading-snug text-[#71352D] transition-colors group-hover:text-[#361E13] sm:text-sm">
                    {partnerName}
                  </h3>
                  <p className="mt-1 text-[10.5px] leading-snug text-[#4D2B1B]/75">
                    {partnerSubtitle}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
