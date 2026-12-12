import React from 'react';
import { useTranslation } from 'react-i18next';
import PageBanner from '../components/PageBanner';
import AboutSection from '../components/sections/AboutSection';
import SrisailamSection from '../components/sections/SrisailamSection';
import aboutHeroBg from '../assets/about-hero-bg.jpg';

export default function AboutPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageBanner
        eyebrow={t('about.banner.eyebrow')}
        title={t('about.banner.title')}
        subtitle={t('about.banner.subtitle')}
        currentPage={t('about.banner.breadcrumb')}
        backgroundImage={aboutHeroBg}
      />
      <AboutSection />
      <SrisailamSection />
    </>
  );
}
