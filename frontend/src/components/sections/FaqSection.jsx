import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';
import { FAQ_ITEMS } from '../../data/guidelinesData';

export default function FaqSection() {
  const { t } = useTranslation();
  const [openIndex, setOpenIndex] = useState(0);
  const translatedFaqs = t('guidelines.faqs', { returnObjects: true });
  const faqs = Array.isArray(translatedFaqs) ? translatedFaqs : FAQ_ITEMS;

  const toggleItem = (idx) => {
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <section id="faq" className="section-padding border-t border-ivory-200 bg-ivory-100/70">
      <div className="section-container">
        <SectionHeading
          eyebrow={t('guidelines.faqHeading.eyebrow')}
          title={t('guidelines.faqHeading.title')}
          subtitle={t('guidelines.faqHeading.subtitle')}
        />

        <div className="mx-auto mt-10 max-w-3xl space-y-3.5">
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <div
                key={item.question}
                className="overflow-hidden rounded-2xl border border-gold-300/50 bg-white shadow-sm transition-colors hover:border-gold-400"
              >
                <button
                  type="button"
                  onClick={() => toggleItem(idx)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left"
                >
                  <span className="font-display text-sm font-bold text-navy-950 sm:text-base">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-maroon-800 transition-transform duration-300 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div
                    id={panelId}
                    className="border-t border-ivory-200 bg-ivory-50/70 px-6 py-4 text-sm leading-relaxed text-navy-900/80"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
