import React from 'react';
import { useTranslation } from 'react-i18next';
import PageBanner from '../components/PageBanner';
import GuidelinesSection from '../components/sections/GuidelinesSection';
import FaqSection from '../components/sections/FaqSection';

export default function GuidelinesPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageBanner
        eyebrow={t('guidelines.banner.eyebrow')}
        title={t('guidelines.banner.title')}
        subtitle={t('guidelines.banner.subtitle')}
        currentPage={t('guidelines.banner.breadcrumb')}
      />
      <GuidelinesSection />
      <FaqSection />
    </>
  );
}
