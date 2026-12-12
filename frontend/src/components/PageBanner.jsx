import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import templeImg1 from '../assets/temple/srisailam-temple-1.png';
import templeImg2 from '../assets/temple/srisailam-temple-2.png';
import templeImg3 from '../assets/temple/srisailam-temple-3.png';
import templeImg4 from '../assets/temple/srisailam-temple-4.jpg';

const BANNER_TEMPLE_IMAGES = [
  templeImg3,
  templeImg1,
  templeImg2,
  templeImg4,
];

const BANNER_ORBS = [
  { left: '12%', top: '24%', delay: '0s', duration: '8.5s', size: 'h-3 w-3' },
  { left: '44%', top: '18%', delay: '1.8s', duration: '9.2s', size: 'h-2.5 w-2.5' },
  { left: '68%', top: '72%', delay: '0.9s', duration: '8.8s', size: 'h-3.5 w-3.5' },
  { left: '86%', top: '30%', delay: '2.4s', duration: '9.6s', size: 'h-3 w-3' },
];

export default function PageBanner({
  eyebrow,
  title,
  subtitle,
  currentPage,
  rightSlot = null,
  backgroundImage = null,
}) {
  const { t } = useTranslation();
  const [activeBgIndex, setActiveBgIndex] = useState(0);

  useEffect(() => {
    if (backgroundImage) return undefined;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (mq?.matches) return undefined;

    const timer = window.setInterval(() => {
      setActiveBgIndex((prev) => (prev + 1) % BANNER_TEMPLE_IMAGES.length);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [backgroundImage]);

  return (
    <section
      className={`relative overflow-hidden border-b border-[#C49B43]/45 bg-[#461E19] text-[#F7F1E5] ${
        rightSlot
          ? 'py-10 sm:py-12 lg:py-14'
          : backgroundImage
          ? 'py-16 sm:py-20 lg:py-24'
          : 'py-14 sm:py-16'
      }`}
    >
      {/* Animated Temple Heritage Background Image Layer */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {backgroundImage ? (
          <img
            src={backgroundImage}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-[center_35%] brightness-[0.82] contrast-[1.06]"
          />
        ) : (
          BANNER_TEMPLE_IMAGES.map((imgSrc, idx) => (
            <img
              key={idx}
              src={imgSrc}
              alt=""
              className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-1000 ease-out brightness-[0.65] contrast-[1.06] ${
                idx === activeBgIndex ? 'scale-[1.03] opacity-100' : 'scale-100 opacity-0'
              }`}
            />
          ))
        )}

        {/* Warm Maroon / Sandal Sunrise Gradient Scrim for Crisp Legibility */}
        <div
          className="absolute inset-0"
          style={{
            background: backgroundImage
              ? 'linear-gradient(105deg, rgba(46, 20, 14, 0.86) 0%, rgba(78, 36, 25, 0.62) 52%, rgba(113, 53, 45, 0.45) 100%)'
              : 'linear-gradient(105deg, rgba(46, 20, 14, 0.90) 0%, rgba(78, 36, 25, 0.78) 52%, rgba(113, 53, 45, 0.70) 100%)',
          }}
        />

        {/* Golden Dawn Solar Glow */}
        <div
          className="animate-sunrise-pulse absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 58% 68% at 72% 28%, rgba(224, 174, 72, 0.28) 0%, rgba(196, 155, 67, 0.12) 55%, transparent 80%)',
          }}
        />

        <div className="absolute inset-0 bg-temple-lattice bg-lattice opacity-35" />

        {/* Subtle Floating Devotional Bokeh Lights */}
        {BANNER_ORBS.map((orb, idx) => (
          <span
            key={idx}
            style={{
              left: orb.left,
              top: orb.top,
              animationDelay: orb.delay,
              animationDuration: orb.duration,
              background:
                'radial-gradient(circle, rgba(247, 241, 229, 0.8) 0%, rgba(224, 190, 113, 0.4) 55%, transparent 100%)',
              boxShadow: '0 0 10px 2px rgba(232, 213, 181, 0.28)',
            }}
            className={`animate-circle-light absolute rounded-full ${orb.size}`}
          />
        ))}
      </div>

      <div className="section-container relative z-10">
        <div
          className={
            rightSlot
              ? 'flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between lg:gap-10'
              : ''
          }
        >
          <div className="min-w-0 flex-1">
            <nav
              aria-label="Breadcrumb"
              className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-ivory-200/80"
            >
              <Link to="/" className="hover:text-gold-300">
                {t('nav.home')}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-gold-400" />
              <span className="font-medium text-gold-200">{currentPage}</span>
            </nav>

            {eyebrow && (
              <p className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-gold-300">
                {eyebrow}
              </p>
            )}
            <h1 className="mt-2 font-display text-3xl font-bold tracking-wide text-ivory-50 drop-shadow-[0_2px_10px_rgba(20,8,5,0.55)] sm:text-4xl lg:text-5xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ivory-200/90 sm:text-base">
                {subtitle}
              </p>
            )}
          </div>

          {rightSlot && (
            <div className="flex shrink-0 justify-center lg:justify-end">
              {rightSlot}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
