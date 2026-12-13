import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  PlayCircle,
  Maximize2,
  X,
  ExternalLink,
  Youtube,
  Star,
  Play,
  Film,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Calendar,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SectionHeading, { ConchMark } from '../SectionHeading';
import {
  GALLERY_ITEMS,
  GALLERY_CATEGORIES,
  SRISAILAM_TEMPLE_GALLERY_ITEMS,
} from '../../data/galleryData';
import { fetchPublishedGallery, SERVER_ORIGIN } from '../../services/api';
import { parseYouTubeUrl } from '../../utils/youtube';
import templeImg1 from '../../assets/temple/srisailam-temple-1.png';
import templeImg2 from '../../assets/temple/srisailam-temple-2.png';
import templeImg3 from '../../assets/temple/srisailam-temple-3.png';
import templeImg4 from '../../assets/temple/srisailam-temple-4.jpg';
import devoteesConchImg from '../../assets/temple/srisailam-devotees-conch.jpg';
import mallikarjunaLingamImg from '../../assets/temple/srisailam-mallikarjuna-lingam.jpg';
import bhramarambikaDeviImg from '../../assets/temple/srisailam-bhramarambika-devi.jpg';
import massShankhanaadamImg from '../../assets/temple/srisailam-mass-shankhanaadam.jpg';
import mallikarjunaAbodeImg from '../../assets/temple/sri-mallikarjuna-jyotirlinga-abode.jpg';
import bramarambikaAmmavaruImg from '../../assets/temple/sri-bramarambika-ammavaru-shrine.jpg';

const LOCAL_GALLERY_IMAGES = {
  'srisailam-temple-1': templeImg1,
  'srisailam-temple-2': templeImg2,
  'srisailam-temple-3': templeImg3,
  'srisailam-temple-4': templeImg4,
  'devotees-conch-gathering': devoteesConchImg,
  'mallikarjuna-jyotirlinga': mallikarjunaLingamImg,
  'bhramarambika-devi-shrine': bhramarambikaDeviImg,
  'mass-shankhanaadam-ensemble': massShankhanaadamImg,
  'sri-mallikarjuna-jyotirlinga-abode': mallikarjunaAbodeImg,
  'sri-bramarambika-ammavaru-shrine': bramarambikaAmmavaruImg,
};

const PAGE_SIZE = 9;

export default function GallerySection() {
  const { t } = useTranslation();
  const [mediaTab, setMediaTab] = useState('all'); // 'all' | 'image' | 'video'
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedYear, setSelectedYear] = useState('All');
  const [page, setPage] = useState(1);
  const [dbItems, setDbItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);
  const [embedError, setEmbedError] = useState(false);
  const [mobileTypeOpen, setMobileTypeOpen] = useState(false);
  const mobileTypeRef = useRef(null);

  useEffect(() => {
    if (!mobileTypeOpen) return undefined;
    const handleOutside = (e) => {
      if (mobileTypeRef.current && !mobileTypeRef.current.contains(e.target)) {
        setMobileTypeOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMobileTypeOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [mobileTypeOpen]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublishedGallery()
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setDbItems(
            res.data.map((item) => {
              const rawUrl = item.imageUrl || item.url || '';
              const resolvedUrl = rawUrl.startsWith('/uploads/')
                ? `${SERVER_ORIGIN}${rawUrl}`
                : rawUrl;
              const ytMeta =
                item.youtubeVideoId || item.youtubeUrl || item.mediaType === 'video-link'
                  ? parseYouTubeUrl(item.youtubeUrl || resolvedUrl)
                  : { valid: false };
              const videoId = item.youtubeVideoId || (ytMeta.valid ? ytMeta.youtubeVideoId : '');
              const isYouTube = Boolean(videoId);
              const safeEmbedUrl = videoId
                ? `https://www.youtube-nocookie.com/embed/${videoId}`
                : '';
              const safeThumbUrl = videoId
                ? item.thumbnailUrl || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
                : '';

              return {
                id: item._id,
                isFromDb: true,
                title: item.title,
                category: item.category || 'Cultural Heritage',
                year: String(item.eventYear || 2027),
                type: isYouTube ? 'youtube' : item.mediaType,
                url: resolvedUrl,
                youtubeVideoId: videoId,
                youtubeUrl: item.youtubeUrl || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : resolvedUrl),
                embedUrl: safeEmbedUrl,
                thumbnailUrl: safeThumbUrl,
                isFeatured: Boolean(item.isFeatured),
                caption: item.description || item.caption || '',
              };
            })
          );
        }
      })
      .catch(() => {
        // Fallback smoothly to curated placeholder gallery cards if backend is offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!lightboxItem && !activeVideo) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
        setActiveVideo(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem, activeVideo]);

  useEffect(() => {
    setPage(1);
  }, [mediaTab, selectedCategory, selectedYear]);

  // Preserve the Srisailam temple photographs alongside DB-published media
  const combinedItems = useMemo(() => {
    if (dbItems.length > 0) {
      return [...SRISAILAM_TEMPLE_GALLERY_ITEMS, ...dbItems];
    }
    return GALLERY_ITEMS;
  }, [dbItems]);

  const categoryOptions = useMemo(() => {
    const extras = dbItems
      .map((i) => i.category)
      .filter((c) => c && !GALLERY_CATEGORIES.includes(c));
    return [...GALLERY_CATEGORIES, ...Array.from(new Set(extras))];
  }, [dbItems]);

  const years = useMemo(
    () => ['All', ...Array.from(new Set(combinedItems.map((i) => String(i.year))))],
    [combinedItems]
  );

  const isPhotoEntry = (item) => item.type === 'image' || item.type === 'placeholder';
  const isVideoEntry = (item) =>
    item.type === 'youtube' ||
    item.type === 'video' ||
    item.type === 'video-link' ||
    item.type === 'video-placeholder';

  const filteredItems = useMemo(() => {
    return combinedItems.filter((item) => {
      if (mediaTab === 'image' && !isPhotoEntry(item)) return false;
      if (mediaTab === 'video' && !isVideoEntry(item)) return false;
      const catOk = selectedCategory === 'All' || item.category === selectedCategory;
      const yearOk = selectedYear === 'All' || String(item.year) === selectedYear;
      return catOk && yearOk;
    });
  }, [combinedItems, mediaTab, selectedCategory, selectedYear]);

  const counts = useMemo(
    () => ({
      all: combinedItems.length,
      image: combinedItems.filter(isPhotoEntry).length,
      video: combinedItems.filter(isVideoEntry).length,
    }),
    [combinedItems]
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const openVideoPlayer = (item) => {
    setEmbedError(false);
    setActiveVideo(item);
  };

  return (
    <section id="gallery" className="section-padding bg-ivory-50">
      <div className="section-container">
        <SectionHeading
          eyebrow={t('gallery.heading.eyebrow')}
          title={t('gallery.heading.title')}
          subtitle={t('gallery.heading.subtitle')}
        />

        {/* Pretty Responsive Filter Bar: Compact Dropdowns on Mobile, Segmented Tabs + Pills on Desktop */}
        {(() => {
          const mediaOptions = [
            {
              id: 'all',
              label: t('gallery.tabs.all'),
              count: counts.all,
              icon: Layers,
              activeBtn:
                'border-maroon-900 bg-gradient-to-r from-maroon-950 via-maroon-900 to-navy-950 text-gold-100 shadow-card',
              iconTint: 'bg-gold-400/20 text-gold-300',
            },
            {
              id: 'image',
              label: t('gallery.tabs.photos'),
              count: counts.image,
              icon: ImageIcon,
              activeBtn:
                'border-saffron-600 bg-gradient-to-r from-saffron-600 via-amber-600 to-maroon-800 text-white shadow-card',
              iconTint: 'bg-amber-400/20 text-amber-700',
            },
            {
              id: 'video',
              label: t('gallery.tabs.videos'),
              count: counts.video,
              icon: Film,
              activeBtn:
                'border-rose-700 bg-gradient-to-r from-rose-700 via-maroon-800 to-navy-950 text-white shadow-card',
              iconTint: 'bg-rose-500/15 text-rose-700',
            },
          ];
          const activeMedia =
            mediaOptions.find((m) => m.id === mediaTab) || mediaOptions[0];
          const ActiveMediaIcon = activeMedia.icon;

          return (
            <>
              {/* Mobile Compact Filter Card (< sm) */}
              <div className="relative z-30 mt-7 rounded-2xl border border-gold-300/70 bg-white p-3 shadow-card sm:hidden">
                {/* Custom Dropdown for All / Photos / Videos */}
                <div ref={mobileTypeRef} className="relative z-30">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={mobileTypeOpen}
                    onClick={() => setMobileTypeOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-gold-400/60 bg-gradient-to-r from-navy-950 via-maroon-950 to-indigo-950 px-3.5 py-2.5 text-left text-ivory-50 shadow-sm transition active:scale-[0.99] focus:outline-none focus:ring-2 focus:ring-gold-400"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-gold-300">
                        <ActiveMediaIcon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate font-display text-xs font-bold uppercase tracking-wider text-white">
                        {activeMedia.label}
                      </span>
                      <span className="rounded-full bg-gold-400/20 px-2 py-0.5 text-[10px] font-bold tabular-nums text-gold-200">
                        {activeMedia.count}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-gold-200 transition-transform duration-200 ${
                        mobileTypeOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {mobileTypeOpen && (
                    <div
                      role="listbox"
                      aria-label={t('gallery.heading.title')}
                      className="animate-fade-up absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-gold-300/80 bg-white p-1.5 shadow-elevated"
                    >
                      {mediaOptions.map((opt) => {
                        const OptIcon = opt.icon;
                        const selected = mediaTab === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              setMediaTab(opt.id);
                              setMobileTypeOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold transition ${
                              selected
                                ? 'bg-gradient-to-r from-maroon-900 to-navy-950 text-gold-200'
                                : 'text-navy-900 hover:bg-ivory-100'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <span
                                className={`flex h-6 w-6 items-center justify-center rounded-md ${
                                  selected
                                    ? 'bg-white/15 text-gold-300'
                                    : opt.iconTint
                                }`}
                              >
                                <OptIcon className="h-3.5 w-3.5" />
                              </span>
                              <span>{opt.label}</span>
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] tabular-nums ${
                                  selected
                                    ? 'bg-white/15 text-gold-100'
                                    : 'bg-ivory-100 text-navy-800'
                                }`}
                              >
                                {opt.count}
                              </span>
                              {selected && <Check className="h-3.5 w-3.5 text-emerald-300" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Compact Category & Year Dropdowns Side-by-Side */}
                <div
                  className={`mt-2.5 grid gap-2 ${
                    years.length > 2 ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  <div className="relative">
                    <select
                      aria-label={t('admin.gallery.categoryLabel')}
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="min-h-[38px] w-full appearance-none rounded-xl border border-gold-300/70 bg-ivory-50 pl-3 pr-8 text-xs font-semibold text-navy-950 focus:border-saffron-500 focus:bg-white focus:outline-none"
                    >
                      {categoryOptions.map((category) => (
                        <option key={category} value={category}>
                          {t(`gallery.categories.${category}`, { defaultValue: category })}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-maroon-800" />
                  </div>

                  {years.length > 2 && (
                    <div className="relative">
                      <select
                        aria-label={t('gallery.yearLabel')}
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(e.target.value)}
                        className="min-h-[38px] w-full appearance-none rounded-xl border border-gold-300/70 bg-ivory-50 pl-3 pr-8 text-xs font-semibold text-navy-950 focus:border-saffron-500 focus:bg-white focus:outline-none"
                      >
                        {years.map((yr) => (
                          <option key={yr} value={yr}>
                            {t('gallery.yearLabel')}{' '}
                            {yr === 'All'
                              ? t('common.all')
                              : t(`gallery.items.${yr}.year`, { defaultValue: yr })}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-maroon-800" />
                    </div>
                  )}
                </div>
              </div>

              {/* Tablet & Desktop Pretty Unified Filter Bar (>= sm) */}
              <div className="mx-auto mt-8 hidden max-w-4xl rounded-3xl border border-gold-300/65 bg-white/95 p-5 shadow-card backdrop-blur-sm sm:block">
                <div
                  role="tablist"
                  aria-label={t('gallery.heading.title')}
                  className="flex flex-wrap justify-center gap-2.5"
                >
                  {mediaOptions.map(({ id, label, count, icon: TabIcon, activeBtn, iconTint }) => {
                    const active = mediaTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setMediaTab(id)}
                        className={`inline-flex items-center gap-2 rounded-full border px-5 py-2 font-display text-xs font-bold uppercase tracking-wider transition-all duration-200 ${
                          active
                            ? activeBtn
                            : 'border-gold-300/65 bg-ivory-50/70 text-navy-900 hover:-translate-y-0.5 hover:border-gold-500 hover:bg-white'
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full ${
                            active ? 'bg-white/15 text-current' : iconTint
                          }`}
                        >
                          <TabIcon className="h-3 w-3" />
                        </span>
                        <span>{label}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] tabular-nums ${
                            active ? 'bg-white/20 text-white' : 'bg-white text-navy-800 ring-1 ring-gold-300/40'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="gold-hairline my-3.5" />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {categoryOptions.map((category) => {
                      const active = selectedCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() => setSelectedCategory(category)}
                          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-all ${
                            active
                              ? 'border-navy-950 bg-navy-950 text-gold-200 shadow-sm'
                              : 'border-gold-300/60 bg-ivory-50/70 text-navy-900 hover:border-gold-500 hover:bg-white'
                          }`}
                        >
                          {t(`gallery.categories.${category}`, { defaultValue: category })}
                        </button>
                      );
                    })}
                  </div>

                  {years.length > 2 && (
                    <div className="relative flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-maroon-800" />
                      <select
                        aria-label={t('gallery.yearLabel')}
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(e.target.value)}
                        className="min-h-[34px] appearance-none rounded-full border border-gold-300/75 bg-ivory-50 pl-3 pr-8 text-xs font-semibold text-navy-950 hover:border-gold-500 focus:border-saffron-500 focus:bg-white focus:outline-none"
                      >
                        {years.map((yr) => (
                          <option key={yr} value={yr}>
                            {t('gallery.yearLabel')}{' '}
                            {yr === 'All'
                              ? t('common.all')
                              : t(`gallery.items.${yr}.year`, { defaultValue: yr })}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-maroon-800" />
                    </div>
                  )}
                </div>
              </div>
            </>
          );
        })()}

        {/* Empty State */}
        {!loading && paginatedItems.length === 0 && (
          <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-gold-300/60 bg-white p-8 text-center shadow-sm">
            <Film className="mx-auto h-9 w-9 text-maroon-800/60" />
            <p className="mt-3 font-display text-sm font-bold text-navy-950">
              {mediaTab === 'video' ? t('gallery.noVideos') : t('gallery.noItems')}
            </p>
          </div>
        )}

        {/* Gallery Grid */}
        <div className="relative z-10 mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {paginatedItems.map((item) => {
            const imgSrc =
              LOCAL_GALLERY_IMAGES[item.id] ||
              (item.type === 'image' ? item.url : '');

            // Never machine-translate admin-entered DB titles/descriptions; keep static preset translations for built-in placeholders
            const displayTitle = item.isFromDb
              ? item.title
              : t(`gallery.items.${item.id}.title`, { defaultValue: item.title });
            const displayYear = item.isFromDb
              ? item.year
              : t(`gallery.items.${item.id}.year`, { defaultValue: item.year });
            const displayCaption = item.isFromDb
              ? item.caption
              : t(`gallery.items.${item.id}.caption`, { defaultValue: item.caption });
            const displayDuration = item.duration
              ? t(`gallery.items.${item.id}.duration`, { defaultValue: item.duration })
              : '';
            const displayCategory = t(`gallery.categories.${item.category}`, {
              defaultValue: item.category,
            });

            return (
              <article
                key={item.id}
                className="heritage-card group/card flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-elevated"
              >
                {item.type === 'image' && imgSrc ? (
                  <div className="group relative aspect-video overflow-hidden bg-navy-950">
                    <img
                      src={imgSrc}
                      alt={displayTitle}
                      loading="lazy"
                      className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${item.objectPosition || 'object-center'}`}
                    />
                    <button
                      type="button"
                      onClick={() => setLightboxItem({ title: displayTitle, src: imgSrc })}
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-gold-300/60 bg-navy-950/85 px-3 py-1.5 text-[11px] font-medium text-gold-200 backdrop-blur-sm transition hover:bg-navy-900"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>{t('gallery.viewFullImage')}</span>
                    </button>
                  </div>
                ) : item.type === 'youtube' && item.youtubeVideoId ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openVideoPlayer({ ...item, displayTitle, displayCategory, displayYear, displayCaption })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openVideoPlayer({ ...item, displayTitle, displayCategory, displayYear, displayCaption });
                      }
                    }}
                    aria-label={`${t('gallery.playVideo')}: ${displayTitle}`}
                    className="group relative aspect-video cursor-pointer overflow-hidden bg-navy-950 focus:outline-none focus:ring-2 focus:ring-gold-400"
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt={displayTitle}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${item.objectPosition || 'object-center'}`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-navy-950/20 to-transparent" />

                    {/* Top Badges: YouTube + Featured */}
                    <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/95 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow">
                        <Youtube className="h-3 w-3" />
                        <span>{t('gallery.youtubeBadge')}</span>
                      </span>
                      {item.isFeatured && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-gold-300/60 bg-navy-950/85 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-200">
                          <Star className="h-3 w-3 fill-gold-300 text-gold-300" />
                          <span>{t('gallery.featuredBadge')}</span>
                        </span>
                      )}
                    </div>

                    {/* Center Play Indicator */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold-300/80 bg-maroon-900/90 text-gold-100 shadow-elevated transition-transform duration-300 group-hover:scale-110 group-hover:bg-rose-600">
                        <Play className="ml-0.5 h-6 w-6 fill-current" />
                      </span>
                    </div>

                    <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-gold-300/60 bg-navy-950/85 px-3 py-1 text-[11px] font-semibold text-gold-200 backdrop-blur-sm">
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>{t('gallery.playVideo')}</span>
                    </span>
                  </div>
                ) : item.type === 'video' && item.url ? (
                  <div className="aspect-video bg-navy-950">
                    <video src={item.url} controls preload="metadata" className="h-full w-full object-cover" />
                  </div>
                ) : item.type === 'video-link' && item.url ? (
                  <div className="relative flex aspect-video flex-col items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-maroon-900 p-6 text-center text-ivory-100">
                    <PlayCircle className="h-10 w-10 text-gold-300" />
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold-300/60 bg-navy-950/75 px-4 py-1.5 text-xs font-semibold text-gold-200 hover:bg-navy-900"
                    >
                      <span>{t('gallery.watchVideo')}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ) : (
                  <div className="relative flex aspect-video flex-col items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-maroon-900 p-6 text-center text-ivory-100">
                    <div className="relative flex h-14 w-12 items-center justify-center text-gold-300">
                      {item.type === 'video-placeholder' ? (
                        <PlayCircle className="h-7 w-7" />
                      ) : (
                        <>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,222,130,0.55)_0%,rgba(245,158,11,0.2)_54%,transparent_76%)] blur-[3px]"
                          />
                          <ConchMark className="relative z-10 h-12 w-11" />
                        </>
                      )}
                    </div>
                    <span className="mt-3 rounded-full border border-gold-400/35 bg-navy-950/60 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-200">
                      {item.type === 'video-placeholder'
                        ? displayDuration
                        : t('gallery.photoSlot')}
                    </span>
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-maroon-800">
                      <span className="inline-flex items-center gap-1">
                        {item.type === 'youtube' || item.type === 'video' ? (
                          <Youtube className="h-3.5 w-3.5 text-rose-600" />
                        ) : (
                          <ImageIcon className="h-3.5 w-3.5 text-gold-600" />
                        )}
                        {displayCategory}
                      </span>
                      <span className="text-navy-700/75">{displayYear}</span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-navy-950">
                      {displayTitle}
                    </h3>
                    {displayCaption && (
                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-navy-900/75">
                        {displayCaption}
                      </p>
                    )}
                  </div>

                  {item.type === 'youtube' && item.youtubeVideoId && (
                    <div className="mt-4 border-t border-ivory-200 pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          openVideoPlayer({
                            ...item,
                            displayTitle,
                            displayCategory,
                            displayYear,
                            displayCaption,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-maroon-900 hover:text-saffron-700"
                      >
                        <PlayCircle className="h-4 w-4 text-rose-600" />
                        <span>{t('gallery.playVideo')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3 text-xs">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-full border border-gold-300/70 bg-white px-4 py-2 font-semibold text-navy-900 hover:border-gold-500 disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>{t('common.prev')}</span>
            </button>
            <span className="font-semibold text-navy-900">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-full border border-gold-300/70 bg-white px-4 py-2 font-semibold text-navy-900 hover:border-gold-500 disabled:opacity-45"
            >
              <span>{t('common.next')}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/90 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-w-5xl overflow-hidden rounded-2xl border border-gold-400/45 bg-navy-950 shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-navy-950/80 p-2 text-gold-200 hover:bg-navy-900 hover:text-white"
              aria-label={t('gallery.closePreview')}
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxItem.src}
              alt={lightboxItem.title}
              className="max-h-[82vh] w-auto object-contain"
            />
          </div>
        </div>
      )}

      {/* Lazy-Loaded Accessible YouTube Modal Player */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/90 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-video-modal-title"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-gold-400/55 bg-navy-950 text-ivory-50 shadow-elevated sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-gold-300/25 px-4 py-3 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-gold-300">
                  <span className="inline-flex items-center gap-1 text-rose-300">
                    <Youtube className="h-3.5 w-3.5" />
                    <span>{t('gallery.youtubeBadge')}</span>
                  </span>
                  <span>&bull;</span>
                  <span>{activeVideo.displayCategory}</span>
                  <span>&bull;</span>
                  <span>{activeVideo.displayYear}</span>
                </div>
                <h4
                  id="gallery-video-modal-title"
                  className="mt-0.5 truncate font-display text-sm font-bold text-white sm:text-base"
                >
                  {activeVideo.displayTitle}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label={t('gallery.closeVideo')}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold-300/40 bg-white/10 text-gold-200 hover:bg-white/20 hover:text-white focus:outline-none focus:ring-2 focus:ring-gold-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="aspect-video w-full bg-black">
              {!embedError && activeVideo.embedUrl ? (
                <iframe
                  title={activeVideo.displayTitle}
                  src={`${activeVideo.embedUrl}?rel=0&autoplay=1`}
                  className="h-full w-full"
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  onError={() => setEmbedError(true)}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                  <Youtube className="h-10 w-10 text-rose-400" />
                  <p className="max-w-md text-xs text-ivory-200/85">
                    {t('gallery.embedFallbackNotice')}
                  </p>
                  <a
                    href={activeVideo.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-500"
                  >
                    <span>{t('gallery.watchOnYoutube')}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 border-t border-gold-300/20 px-4 py-3.5 text-xs text-ivory-200/85 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="flex-1 leading-relaxed">
                {activeVideo.displayCaption || t('gallery.embedFallbackNotice')}
              </p>
              <a
                href={activeVideo.youtubeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-gold-300/45 bg-white/10 px-4 py-1.5 text-[11px] font-bold text-gold-200 hover:bg-white/20"
              >
                <span>{t('gallery.watchOnYoutube')}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
