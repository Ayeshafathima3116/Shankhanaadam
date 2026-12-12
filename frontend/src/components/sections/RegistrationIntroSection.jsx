import React from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, FileCheck2, UserCheck, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading from '../SectionHeading';

const STEP_ICONS = [UserCheck, BadgeCheck, FileCheck2];

const STEP_THEMES = [
  {
    bar: 'from-[#C49B43] to-[#DFB65D]',
    iconBg: 'bg-gradient-to-br from-[#C49B43]/30 to-[#8A5A2A]/25 text-[#F2DFB0] ring-1 ring-[#C49B43]/50',
  },
  {
    bar: 'from-[#71352D] to-[#C49B43]',
    iconBg: 'bg-gradient-to-br from-[#71352D]/65 to-[#5A2821]/65 text-[#E8D5B5] ring-1 ring-[#C49B43]/45',
  },
  {
    bar: 'from-[#8A5A2A] to-[#E0BE71]',
    iconBg: 'bg-gradient-to-br from-[#8A5A2A]/45 to-[#C49B43]/25 text-[#F2DFB0] ring-1 ring-[#E8D5B5]/45',
  },
];

export default function RegistrationIntroSection() {
  const { t } = useTranslation();
  const regSteps = t('schedule.regIntro.steps', { returnObjects: true }) || [];

  return (
    <section
      id="registration"
      className="section-padding scroll-mt-24 bg-gradient-to-br from-[#5A2821] via-[#71352D] to-[#8A5A2A] text-[#F7F1E5]"
    >
      <div className="section-container">
        <div className="relative overflow-hidden rounded-3xl border border-[#C49B43]/45 bg-[#361E13]/75 p-7 shadow-elevated backdrop-blur-md sm:p-10 lg:p-12">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#C49B43] via-[#F2DFB0] to-[#8A5A2A]"
          />
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                eyebrow={t('schedule.regIntro.eyebrow')}
                title={t('schedule.regIntro.title')}
                subtitle={t('schedule.regIntro.subtitle')}
                align="left"
                theme="dark"
              />

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link to="/register" className="btn-gold">
                  <span>{t('schedule.regIntro.registerNow')}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/guidelines"
                  className="text-xs font-semibold uppercase tracking-[0.16em] text-[#F2DFB0] underline decoration-[#C49B43]/60 underline-offset-4 transition-colors hover:text-white"
                >
                  {t('schedule.regIntro.readGuidelines')}
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
              {Array.isArray(regSteps) &&
                regSteps.map((step, idx) => {
                  const Icon = STEP_ICONS[idx] || UserCheck;
                  const theme = STEP_THEMES[idx % STEP_THEMES.length];
                  return (
                    <article
                      key={step.title}
                      style={{ animationDelay: `${idx * 70}ms` }}
                      className="animate-fade-up relative overflow-hidden rounded-2xl border border-[#C49B43]/30 bg-[#461E19]/80 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#E0BE71]/65 hover:bg-[#5A2821]/85"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${theme.bar}`}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${theme.iconBg}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="font-display text-xs font-bold tracking-widest text-[#E0BE71]/70">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </div>
                      <h3 className="mt-4 font-display text-sm font-bold tracking-wide text-[#FBF6ED]">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#E8D5B5]/85">
                        {step.text}
                      </p>
                    </article>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
