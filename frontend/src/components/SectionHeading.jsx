import React from 'react';
import templeGopuram from '../assets/temple-gopuram.png';

export function ConchMark({ className = 'h-8 w-8' }) {
  return (
    <img
      src={templeGopuram}
      alt=""
      aria-hidden="true"
      className={`object-contain brightness-110 contrast-105 drop-shadow-[0_0_10px_rgba(255,214,102,0.8)] ${className}`}
    />
  );
}

export default function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  theme = 'light',
}) {
  const isDark = theme === 'dark';
  const alignClasses =
    align === 'left' ? 'text-left items-start' : 'text-center items-center mx-auto';

  return (
    <div className={`flex max-w-3xl flex-col ${alignClasses}`}>
      {eyebrow && (
        <div className="mb-3 inline-flex items-center gap-2.5">
          <span
            className={`h-px w-6 ${isDark ? 'bg-gold-300/60' : 'bg-gold-500/70'}`}
            aria-hidden="true"
          />
          <span
            className={`font-display text-[11px] font-semibold uppercase tracking-[0.24em] ${isDark ? 'text-gold-300' : 'text-maroon-800'
              }`}
          >
            {eyebrow}
          </span>
          <span
            className={`h-px w-6 ${isDark ? 'bg-gold-300/60' : 'bg-gold-500/70'}`}
            aria-hidden="true"
          />
        </div>
      )}

      <h2
        className={`font-display text-2xl font-bold tracking-wide sm:text-3xl lg:text-4xl ${isDark ? 'text-ivory-50' : 'text-navy-950'
          }`}
      >
        {title}
      </h2>

      {subtitle && (
        <p
          className={`mt-4 text-base leading-relaxed sm:text-lg ${isDark ? 'text-ivory-200/85' : 'text-navy-900/75'
            }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
