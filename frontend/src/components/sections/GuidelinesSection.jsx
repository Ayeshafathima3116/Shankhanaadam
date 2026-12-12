import React from 'react';
import { CheckCircle2, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';
import { GUIDELINES_SECTIONS } from '../../data/guidelinesData';

export default function GuidelinesSection() {
  const { t } = useTranslation();

  return (
    <section id="guidelines" className="section-padding bg-ivory-100/60">
      <div className="section-container">
        <SectionHeading
          eyebrow={t('guidelines.heading.eyebrow')}
          title={t('guidelines.heading.title')}
          subtitle={t('guidelines.heading.subtitle')}
        />

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {GUIDELINES_SECTIONS.map((group) => {
            const translatedItems = t(`guidelines.sections.${group.id}.items`, {
              returnObjects: true,
            });
            const items = Array.isArray(translatedItems) ? translatedItems : group.items;
            return (
              <article key={group.id} className="heritage-card p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ivory-200 pb-4">
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-5 w-5 text-maroon-800" />
                    <h3 className="font-display text-lg font-bold text-navy-950">
                      {t(`guidelines.sections.${group.id}.title`, { defaultValue: group.title })}
                    </h3>
                  </div>
                  <span className="rounded-full border border-gold-300 bg-gold-100 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-maroon-900">
                    {t(`guidelines.sections.${group.id}.status`, { defaultValue: group.status })}
                  </span>
                </div>

                <ul className="mt-4 space-y-3">
                  {items.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-navy-900/80"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
