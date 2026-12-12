import React from 'react';
import { useTranslation } from 'react-i18next';
import PageBanner from '../components/PageBanner';
import ContactSection from '../components/sections/ContactSection';

export default function ContactPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageBanner
        eyebrow={t('contact.banner.eyebrow')}
        title={t('contact.banner.title')}
        subtitle={t('contact.banner.subtitle')}
        currentPage={t('contact.banner.breadcrumb')}
      />
      <ContactSection />
    </>
  );
}
