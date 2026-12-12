import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import templeImg1 from '../assets/temple/srisailam-temple-1.png';
import templeImg2 from '../assets/temple/srisailam-temple-2.png';
import templeImg3 from '../assets/temple/srisailam-temple-3.png';
import templeImg4 from '../assets/temple/srisailam-temple-4.jpg';

const TEMPLE_SLIDES = [
  { src: templeImg1, key: 'vimana' },
  { src: templeImg2, key: 'gopuram' },
  { src: templeImg3, key: 'mandapam' },
  { src: templeImg4, key: 'night' },
];

export default function TempleImageCarousel() {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const total = TEMPLE_SLIDES.length;

  useEffect(() => {
    if (paused || total <= 1) return undefined;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 3600);

    return () => window.clearInterval(timer);
  }, [paused, total]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % total);
  };

  return (
    <div
      className="relative mx-auto w-60 shrink-0 sm:w-64 lg:mx-0 lg:w-[270px] xl:w-[290px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label={t('about.banner.templeImageAlt')}
    >
      {/* Subtle warm golden ambient glow behind the square temple showcase */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-3xl bg-[radial-gradient(circle,rgba(232,213,181,0.32)_0%,rgba(196, 155, 67,0.12)_60%,transparent_80%)] blur-xl"
      />

      {/* Double-rimmed Gold & Gandham Devotional Frame */}
      <div className="relative overflow-hidden rounded-2xl border border-[#E8D5B5]/70 bg-gradient-to-b from-[#F7F1E5]/35 via-[#C49B43]/30 to-[#71352D]/60 p-1.5 shadow-[0_18px_40px_-10px_rgba(40,16,12,0.6)]">
        <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-[#F7F1E5]/45 bg-[#3B1A15]">
          {/* Horizontal Smooth Sliding Track (only 1 square slide visible at a time) */}
          <div
            className="flex h-full w-full transition-transform duration-700 ease-in-out"
            style={{ transform: `translateX(-${activeIndex * 100}%)` }}
          >
            {TEMPLE_SLIDES.map((slide, idx) => (
              <div key={slide.key} className="h-full w-full shrink-0">
                <img
                  src={slide.src}
                  alt={`${t('about.banner.templeImageAlt')} (${idx + 1}/${total})`}
                  className="block h-full w-full object-cover brightness-[1.03] contrast-[1.03]"
                />
              </div>
            ))}
          </div>

          {/* Subtle bottom gradient for dot visibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#361E13]/75 via-[#361E13]/25 to-transparent"
          />

          {/* Manual Previous / Next Arrows */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label={t('about.banner.prevTemplePhoto')}
            className="absolute left-2 top-1/2 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E8D5B5]/70 bg-[#461E19]/75 text-[#F7F1E5] shadow-sm backdrop-blur-md transition-all duration-300 hover:scale-105 hover:border-[#F7F1E5] hover:bg-[#C49B43] hover:text-[#361E13] focus:outline-none focus:ring-2 focus:ring-[#E8D5B5]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label={t('about.banner.nextTemplePhoto')}
            className="absolute right-2 top-1/2 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#E8D5B5]/70 bg-[#461E19]/75 text-[#F7F1E5] shadow-sm backdrop-blur-md transition-all duration-300 hover:scale-105 hover:border-[#F7F1E5] hover:bg-[#C49B43] hover:text-[#361E13] focus:outline-none focus:ring-2 focus:ring-[#E8D5B5]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {/* Dot Indicators */}
          <div className="absolute inset-x-0 bottom-2.5 z-10 flex items-center justify-center gap-1.5">
            {TEMPLE_SLIDES.map((slide, idx) => (
              <button
                key={slide.key}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`${t('about.banner.templeImageAlt')} ${idx + 1}`}
                aria-current={idx === activeIndex ? 'true' : undefined}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === activeIndex
                    ? 'w-5 bg-[#E8D5B5]'
                    : 'w-1.5 bg-[#F7F1E5]/50 hover:bg-[#F7F1E5]/85'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
