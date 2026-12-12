import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function ScrollToTopButton() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 320);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label={t('common.backToTop')}
      title={t('common.backToTop')}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={`fixed bottom-5 right-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#E8D5B5]/80 bg-gradient-to-br from-[#71352D] via-[#8A5A2A] to-[#5A2821] text-[#F7F1E5] shadow-[0_10px_24px_-6px_rgba(70,30,25,0.55),0_0_16px_rgba(196, 155, 67,0.35)] transition-all duration-300 hover:-translate-y-1 hover:border-[#C49B43] hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[#C49B43] sm:bottom-7 sm:right-7 ${
        visible
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      <ArrowUp className="h-5 w-5 text-[#F7F1E5]" />
    </button>
  );
}
