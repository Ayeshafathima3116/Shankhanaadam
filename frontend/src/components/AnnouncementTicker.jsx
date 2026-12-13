import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Calendar, Megaphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fetchPublishedAnnouncements } from '../services/api';

export default function AnnouncementTicker() {
  const { t, i18n } = useTranslation();
  const [announcements, setAnnouncements] = useState([]);
  const location = useLocation();

  const loadAnnouncements = useCallback(async () => {
    try {
      const annRes = await fetchPublishedAnnouncements();
      if (Array.isArray(annRes?.data)) {
        setAnnouncements(annRes.data);
      }
    } catch {
      // Keep previous announcements on transient error
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements, location.pathname]);

  useEffect(() => {
    const onAnnouncementsChanged = () => loadAnnouncements();
    window.addEventListener('sn27:announcements-changed', onAnnouncementsChanged);
    return () => {
      window.removeEventListener('sn27:announcements-changed', onAnnouncementsChanged);
    };
  }, [loadAnnouncements]);

  if (announcements.length === 0) return null;

  return (
    <div
      className="relative z-10 border-b border-[#C49B43]/50 bg-gradient-to-r from-[#3B1A15] via-[#5A2821] to-[#3B1A15] text-[#F7F1E5] shadow-[0_8px_20px_-10px_rgba(54,30,19,0.55)]"
      role="region"
      aria-label="Event Dates and Announcements Ticker"
    >
      <div className="mx-auto flex max-w-[1440px] items-center">
        {/* Pinned Modern Live Label on Tablet/Desktop */}
        <div className="hidden shrink-0 items-center gap-2 border-r border-[#C49B43]/35 bg-[#361E13]/65 px-3.5 py-2 sm:flex lg:px-5">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E0BE71] opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C49B43]" />
          </span>
          <span className="font-display text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#F2DFB0]">
            {t('nav.updatesLabel')}
          </span>
        </div>

        {/* Smooth Edge-Faded Marquee Track */}
        <div className="ticker-wrapper min-w-0 flex-1 overflow-hidden py-2">
          <div key={i18n.language} className="ticker-track items-center">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex shrink-0 items-center" aria-hidden={dup === 1}>
                {announcements.map((ann) => {
                  const activeLang = (i18n.language || 'en').split('-')[0];
                  const isDefaultSeeded =
                    ann.title === 'Participant Registration Open — Shankhanaadham 2027' ||
                    ann.title === 'Participant Registration Open — Shankhanaadham 2027';
                  const localizedEntry = ann.translations?.[activeLang];
                  const displayTitle = isDefaultSeeded
                    ? t('nav.defaultAnnouncementTitle')
                    : localizedEntry?.title || ann.title;
                  const displayMessage = isDefaultSeeded
                    ? t('nav.defaultAnnouncementMsg')
                    : localizedEntry?.message || ann.message;
                  const isVenueBanner = ann.category === 'Venue';

                  return (
                    <span
                      key={`${dup}-${ann._id}`}
                      className="inline-flex items-center gap-2.5 whitespace-nowrap pr-10 text-[11px] font-medium sm:text-xs"
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C49B43]/50 bg-[#361E13]/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#F2DFB0] shadow-sm">
                        {isVenueBanner ? (
                          <Calendar className="h-3 w-3 text-[#C49B43]" />
                        ) : (
                          <Megaphone className="h-3 w-3 text-[#C49B43]" />
                        )}
                        <span>{displayTitle}</span>
                      </span>
                      <span
                        className={
                          isVenueBanner
                            ? 'font-display font-bold tracking-wider text-[#E8D5B5]'
                            : 'font-medium tracking-normal text-[#F7F1E5]/95'
                        }
                      >
                        {displayMessage}
                      </span>
                      <span className="text-[11px] text-[#C49B43]/85" aria-hidden="true">
                        ✦
                      </span>
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
