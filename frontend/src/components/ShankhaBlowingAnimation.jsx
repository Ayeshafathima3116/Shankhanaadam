import React from 'react';
import sacredConchImg from '../assets/sacred-conch-gold.jpg';
import templeMedallionImg from '../assets/srisailam-temple-medallion.jpg';

/**
 * Framed devotional medallion flanking the festival resonance showcase:
 * - left / default ('conch'): Sacred Golden Shankha
 * - right ('temple'): Srisailam Temple Gopuram & Brass Deepastambha
 */
export default function ShankhaBlowingAnimation({ size = 'md', direction = 'right', variant }) {
  const isCompact = size === 'sm';
  const resolvedVariant = variant || (direction === 'left' ? 'temple' : 'conch');
  const imgSrc = resolvedVariant === 'temple' ? templeMedallionImg : sacredConchImg;

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${
        isCompact ? 'h-32 w-44' : 'h-56 w-64 sm:h-60 sm:w-64 lg:h-64 lg:w-64 xl:h-72 xl:w-72'
      }`}
      aria-hidden="true"
    >
      {/* Subtle Sacred Golden Aura */}
      <div className="animate-sacred-glow pointer-events-none absolute inset-2 rounded-full bg-[#C49B43]/30 blur-xl" />

      {/* Ornamental Double-Bordered Temple Medallion */}
      <div className="relative z-10 h-full w-full overflow-hidden rounded-2xl border-2 border-[#C49B43]/80 bg-[#461E19] p-1 shadow-[0_12px_30px_-8px_rgba(30,10,5,0.65)] ring-1 ring-[#E8D5B5]/40">
        <div className="relative h-full w-full overflow-hidden rounded-xl border border-[#E8D5B5]/35">
          <img
            src={imgSrc}
            alt=""
            className="h-full w-full object-cover object-center transition-transform duration-500"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 58%, rgba(54, 30, 19, 0.35) 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
