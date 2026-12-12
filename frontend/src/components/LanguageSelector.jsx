import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES, VALID_LANGUAGE_CODES } from '../i18n';

const LanguageSelector = ({ variant = 'desktop', onSelect }) => {
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const currentCode = VALID_LANGUAGE_CODES.includes(i18n.language)
    ? i18n.language
    : (i18n.language || 'en').split('-')[0];
  const currentLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === currentCode) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleLanguageChange = (code) => {
    if (code !== currentCode) {
      i18n.changeLanguage(code);
    }
    setOpen(false);
    if (typeof onSelect === 'function') {
      onSelect(code);
    }
  };

  if (variant === 'strip') {
    return (
      <div
        className="inline-flex max-w-full flex-wrap items-center gap-0.5 sm:gap-1"
        role="group"
        aria-label={t('nav.languageLabel')}
      >
        <Globe className="mr-0.5 h-3.5 w-3.5 shrink-0 text-[#C49B43]" aria-hidden="true" />
        {SUPPORTED_LANGUAGES.map((lang) => {
          const active = lang.code === currentCode;
          const label = lang.code === 'en' ? 'EN' : lang.nativeLabel;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => handleLanguageChange(lang.code)}
              aria-pressed={active}
              title={lang.label}
              className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold transition-all duration-200 sm:px-2 sm:text-[11px] ${
                active
                  ? 'bg-[#C49B43] text-[#361E13] shadow-sm'
                  : 'text-[#E8D5B5]/85 hover:bg-white/10 hover:text-[#F7F1E5]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'mobile') {
    return (
      <div className="mt-3 rounded-xl border border-[#C49B43]/25 bg-white/[0.06] p-3 backdrop-blur-md">
        <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-300">
          <Globe className="h-3.5 w-3.5" />
          <span>{t('nav.languageLabel')}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === currentCode;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleLanguageChange(lang.code)}
                className={`flex min-h-[38px] items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors duration-300 ${
                  active
                    ? 'bg-[#C49B43] text-[#361E13] shadow-sm'
                    : 'bg-white/[0.08] text-ivory-100 hover:bg-[#71352D] hover:text-gold-200'
                }`}
              >
                <span className="truncate">{lang.nativeLabel}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#361E13]" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('nav.languageLabel')}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#C49B43]/50 bg-[#E8D5B5]/55 px-2.5 text-[11px] font-semibold text-[#361E13] shadow-sm transition-colors duration-200 hover:border-[#8A5A2A] hover:bg-[#E8D5B5]"
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-[#8A5A2A]" />
        <span className="max-w-[54px] truncate text-[#361E13] sm:max-w-[78px]">
          {currentLang.nativeLabel}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#71352D] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('nav.languageLabel')}
          className="absolute right-0 z-[70] mt-2 w-48 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#C49B43]/65 bg-[#5A2821] py-1.5 shadow-2xl sm:w-52"
        >
          <div className="border-b border-[#C49B43]/30 bg-[#461E19] px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#E8D5B5]">
            {t('nav.languageLabel')}
          </div>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = lang.code === currentCode;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleLanguageChange(lang.code)}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors ${
                  active
                    ? 'bg-[#8A5A2A]/85 font-bold text-[#F7F1E5]'
                    : 'text-[#F7F1E5] hover:bg-[#71352D] hover:text-[#E8D5B5]'
                }`}
              >
                <div className="flex flex-col">
                  <span>{lang.nativeLabel}</span>
                  {lang.nativeLabel !== lang.label && (
                    <span className="text-[10px] text-ivory-200/75">{lang.label}</span>
                  )}
                </div>
                {active && <Check className="h-3.5 w-3.5 shrink-0 text-gold-300" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
