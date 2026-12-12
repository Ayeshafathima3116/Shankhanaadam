import React from 'react';
import { Sparkles, Globe2, Landmark, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';
import { ABOUT_NARRATIVE, ABOUT_PILLARS } from '../../data/aboutData';
import srisailamDivineImg from '../../assets/srisailam-divine-heritage.jpg';
import srisailamBhramarambikaImg from '../../assets/srisailam-bhramarambika-legend.jpg';

const PILLAR_ICONS = {
  acoustic: Sparkles,
  fellowship: Users,
  exchange: Landmark,
  tourism: Globe2,
};

export default function AboutSection() {
  const { t } = useTranslation();
  const translatedParagraphs = t('about.narrative.paragraphs', { returnObjects: true });
  const paragraphs = Array.isArray(translatedParagraphs)
    ? translatedParagraphs
    : ABOUT_NARRATIVE.paragraphs;

  return (
    <section id="about" className="section-padding bg-ivory-50">
      <div className="section-container">
        {/* Narrative Content + Sacred Srisailam Artwork */}
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <SectionHeading
              eyebrow={t('about.narrative.eyebrow')}
              title={t('about.narrative.title')}
              align="left"
            />
            <div className="mt-6 space-y-4 text-base leading-relaxed text-navy-900/80">
              {paragraphs.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </div>

          <div className="space-y-5 lg:col-span-6">
            <figure className="group relative overflow-hidden rounded-3xl border border-[#C49B43]/55 bg-[#F7F1E5] p-2.5 shadow-[0_24px_54px_-18px_rgba(113,53,45,0.28)]">
              <div className="relative overflow-hidden rounded-2xl border border-[#E8D5B5]">
                <img
                  src={srisailamDivineImg}
                  alt="Lord Sri Mallikarjuna Swamy and Goddess Sri Bhramarambika Devi overlooking the sacred Srisailam Temple and Nallamala hills"
                  className="aspect-[16/9] w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#361E13]/85 via-[#361E13]/35 to-transparent"
                />
                <figcaption className="absolute inset-x-0 bottom-0 px-4 py-3 text-center">
                  <p className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#F7F1E5] sm:text-xs">
                    {t('common.teluguSubtitle')}
                  </p>
                </figcaption>
              </div>
            </figure>

            <figure className="group relative overflow-hidden rounded-3xl border border-[#C49B43]/55 bg-[#F7F1E5] p-2.5 shadow-[0_24px_54px_-18px_rgba(113,53,45,0.28)]">
              <div className="relative overflow-hidden rounded-2xl border border-[#E8D5B5]">
                <img
                  src={srisailamBhramarambikaImg}
                  alt="Goddess Sri Bhramarambika Devi manifesting as sacred bees (Bhramaras) beside the sanctum wall resonating with the sacred Shankha sound"
                  className="aspect-[6/5] w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#361E13]/85 via-[#361E13]/35 to-transparent"
                />
                <figcaption className="absolute inset-x-0 bottom-0 px-4 py-3 text-center">
                  <p className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-[#F7F1E5] sm:text-xs">
                    {t('about.banner.legendCaption')}
                  </p>
                </figcaption>
              </div>
            </figure>
          </div>
        </div>

        {/* Four Heritage Pillars */}
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
          {ABOUT_PILLARS.map((item) => {
            const Icon = PILLAR_ICONS[item.id] || Sparkles;
            return (
              <article key={item.id} className="heritage-card p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold-300/60 bg-maroon-900 text-gold-200">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-navy-950">
                  {t(`about.pillars.${item.id}.title`, { defaultValue: item.title })}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-navy-900/75">
                  {t(`about.pillars.${item.id}.text`, { defaultValue: item.text })}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
