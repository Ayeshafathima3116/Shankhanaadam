import React from 'react';
import { useTranslation } from 'react-i18next';
import PageBanner from '../components/PageBanner';
import GallerySection from '../components/sections/GallerySection';

export default function GalleryPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageBanner
        eyebrow={t('gallery.banner.eyebrow')}
        title={t('gallery.banner.title')}
        subtitle={t('gallery.banner.subtitle')}
        currentPage={t('gallery.banner.breadcrumb')}
      />
      <GallerySection />
    </>
  );
}
