import React from 'react';
import { Compass, Sparkles, Trees, Landmark } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';
import { SRISAILAM_PILLARS } from '../../data/aboutData';

const PILLAR_ICONS = {
  spiritual: Sparkles,
  cultural: Landmark,
  tourism: Trees,
  traditions: Compass,
};

export default function SrisailamSection() {
  const { t } = useTranslation();

  return (
    <section id="srisailam" className="section-padding bg-white">
      <div className="section-container">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={t('about.srisailam.eyebrow')}
              title={t('about.srisailam.title')}
              align="left"
            />
            <p className="mt-5 text-base leading-relaxed text-navy-900/80">
              {t('about.srisailam.p1')}
            </p>
            <p className="mt-4 text-base leading-relaxed text-navy-900/80">
              {t('about.srisailam.p2')}
            </p>

            <div className="mt-6 rounded-2xl border border-gold-300/50 bg-ivory-50 p-4 text-xs leading-relaxed text-navy-900/75">
              <strong>{t('about.srisailam.visitorNoteLabel')}</strong>{' '}
              {t('about.srisailam.visitorNote')}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
            {SRISAILAM_PILLARS.map((pillar) => {
              const Icon = PILLAR_ICONS[pillar.id] || Landmark;
              return (
                <article
                  key={pillar.id}
                  className="rounded-2xl border border-ivory-200 bg-ivory-50 p-6 transition-all duration-300 hover:border-gold-400 hover:shadow-card"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-950 text-gold-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-navy-950">
                    {t(`about.srisailam.pillars.${pillar.id}.title`, {
                      defaultValue: pillar.title,
                    })}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-navy-900/75">
                    {t(`about.srisailam.pillars.${pillar.id}.description`, {
                      defaultValue: pillar.description,
                    })}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
