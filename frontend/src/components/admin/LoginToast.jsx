import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, WifiOff, X, XCircle } from 'lucide-react';

const TOAST_STYLES = {
  success: {
    container:
      'border-emerald-400/50 bg-[#071915]/95 text-emerald-50 shadow-[0_20px_45px_-12px_rgba(16,185,129,0.45)]',
    iconWrap: 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-400/40',
    titleText: 'text-emerald-200',
    bar: 'bg-gradient-to-r from-emerald-400 to-cyan-300',
    Icon: CheckCircle2,
    live: 'polite',
    role: 'status',
  },
  error: {
    container:
      'border-rose-400/45 bg-[#1e0a14]/95 text-rose-50 shadow-[0_20px_45px_-12px_rgba(244,63,94,0.38)]',
    iconWrap: 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/40',
    titleText: 'text-rose-200',
    bar: 'bg-gradient-to-r from-rose-400 to-gold-400',
    Icon: XCircle,
    live: 'assertive',
    role: 'alert',
  },
  warning: {
    container:
      'border-gold-400/55 bg-[#181229]/95 text-ivory-50 shadow-[0_20px_45px_-12px_rgba(223,177,75,0.35)]',
    iconWrap: 'bg-gold-400/20 text-gold-300 ring-1 ring-gold-400/45',
    titleText: 'text-gold-200',
    bar: 'bg-gradient-to-r from-gold-400 to-saffron-500',
    Icon: AlertTriangle,
    live: 'assertive',
    role: 'alert',
  },
  network: {
    container:
      'border-cyan-400/45 bg-[#0b152c]/95 text-ivory-50 shadow-[0_20px_45px_-12px_rgba(34,211,238,0.3)]',
    iconWrap: 'bg-cyan-400/20 text-cyan-300 ring-1 ring-cyan-400/40',
    titleText: 'text-cyan-200',
    bar: 'bg-gradient-to-r from-cyan-400 to-violet-400',
    Icon: WifiOff,
    live: 'assertive',
    role: 'alert',
  },
};

export default function LoginToast({ toast, onDismiss }) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!toast) return undefined;
    setExiting(false);

    const duration = toast.duration || 4000;
    const exitDelay = Math.max(duration - 220, 300);

    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, exitDelay);

    const removeTimer = setTimeout(() => {
      onDismiss();
    }, duration);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(removeTimer);
    };
  }, [toast, onDismiss]);

  if (!toast) return null;

  const variant = TOAST_STYLES[toast.type] || TOAST_STYLES.error;
  const { Icon } = variant;
  const duration = toast.duration || 4000;

  const handleClose = () => {
    setExiting(true);
    setTimeout(() => {
      onDismiss();
    }, 200);
  };

  return (
    <div className="pointer-events-none fixed left-3 right-3 top-20 z-50 flex justify-center sm:left-auto sm:right-6 sm:w-[23.5rem] sm:justify-end">
      <div
        key={toast.id}
        role={variant.role}
        aria-live={variant.live}
        className={`pointer-events-auto relative w-full overflow-hidden rounded-2xl border backdrop-blur-xl ${
          variant.container
        } ${exiting ? 'admin-toast-exit' : 'admin-toast-enter'}`}
      >
        <div className="flex items-start gap-3.5 p-4 pr-10">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${variant.iconWrap}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1">
            <p className={`font-display text-xs font-bold uppercase tracking-wider ${variant.titleText}`}>
              {toast.title}
            </p>
            {toast.message && (
              <p className="mt-1 text-xs leading-relaxed text-ivory-100/90">
                {toast.message}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Dismiss notification"
            className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-ivory-200/70 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-gold-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="h-1 w-full bg-white/10">
          <div
            className={`admin-toast-bar h-full ${variant.bar}`}
            style={{ '--toast-duration': `${duration}ms` }}
          />
        </div>
      </div>
    </div>
  );
}
