import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PageBanner from '../components/PageBanner';
import EventInfoSection from '../components/sections/EventInfoSection';
import HighlightsSection from '../components/sections/HighlightsSection';
import ScheduleSection from '../components/sections/ScheduleSection';
import RegistrationIntroSection from '../components/sections/RegistrationIntroSection';
import PartnersShowcase from '../components/PartnersShowcase';

export default function EventDetailsPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageBanner
        eyebrow={t('eventDetails.banner.eyebrow')}
        title={t('eventDetails.banner.title')}
        subtitle={t('eventDetails.banner.subtitle')}
        currentPage={t('eventDetails.banner.breadcrumb')}
      />

      <EventInfoSection />
      <PartnersShowcase compact />
      <HighlightsSection />
      <ScheduleSection />
      <RegistrationIntroSection />

      <div className="border-t border-[#C49B43]/35 bg-gradient-to-r from-[#3B1A15] via-[#5A2821] to-[#461E19] py-6 text-center">
        <Link
          to="/guidelines"
          className="group inline-flex items-center gap-2 rounded-full border border-[#C49B43]/45 bg-[#361E13]/65 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#F2DFB0] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#E8D5B5] hover:bg-[#71352D] hover:text-white"
        >
          <span>{t('schedule.footerLink')}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </div>
    </>
  );
}
