import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { useTranslation } from 'react-i18next';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 4.0;

function clampZoom(z) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(z.toFixed(2))));
}

function getTouchDistance(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

export default function PinchZoomPdfPreview({ blobUrl, title }) {
  const { t } = useTranslation();
  const scrollContainerRef = useRef(null);
  const pinchStateRef = useRef({
    active: false,
    startDist: 0,
    startZoom: 1,
  });
  const lastTapRef = useRef(0);

  const [pages, setPages] = useState([]);
  const [rendering, setRendering] = useState(true);
  const [fallbackIframe, setFallbackIframe] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let cancelled = false;
    let pdfDoc = null;

    async function renderPdfPages() {
      if (!blobUrl) return;
      setRendering(true);
      setFallbackIframe(false);
      setPages([]);
      setZoom(1);

      try {
        const res = await fetch(blobUrl);
        const buf = await res.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
        pdfDoc = await loadingTask.promise;

        const renderedPages = [];
        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          // Render at high resolution so zooming up to 3-4x stays crisp on mobile
          const viewport = page.getViewport({ scale: 2.2 });
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);

          await page.render({ canvasContext: context, viewport }).promise;
          renderedPages.push({
            pageNum,
            src: canvas.toDataURL('image/png'),
            width: viewport.width,
            height: viewport.height,
          });
        }

        if (!cancelled) {
          setPages(renderedPages);
        }
      } catch {
        if (!cancelled) {
          setFallbackIframe(true);
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    renderPdfPages();
    return () => {
      cancelled = true;
      if (pdfDoc && typeof pdfDoc.destroy === 'function') {
        pdfDoc.destroy().catch(() => {});
      }
    };
  }, [blobUrl]);

  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      pinchStateRef.current = {
        active: true,
        startDist: getTouchDistance(e.touches),
        startZoom: zoom,
      };
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        setZoom((prev) => (prev > 1.2 ? 1 : 2.2));
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
      }
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && pinchStateRef.current.active) {
      e.preventDefault();
      const dist = getTouchDistance(e.touches);
      if (pinchStateRef.current.startDist > 0) {
        const nextZoom = clampZoom(
          pinchStateRef.current.startZoom * (dist / pinchStateRef.current.startDist)
        );
        setZoom(nextZoom);
      }
    }
  };

  const handleTouchEnd = (e) => {
    if (e.touches.length < 2) {
      pinchStateRef.current.active = false;
    }
  };

  const handleWheel = (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      setZoom((z) => clampZoom(z + delta));
    }
  };

  if (fallbackIframe) {
    return (
      <div className="flex-1 overflow-auto bg-ivory-100">
        <iframe
          title={title}
          src={`${blobUrl}#toolbar=0&navpanes=0&view=Fit`}
          className="h-[42vh] min-h-[220px] w-full sm:h-[66vh]"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-ivory-100">
      {/* Compact Zoom Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-300/35 bg-white/95 px-3 py-2 text-xs sm:px-5">
        <span className="text-[10px] font-medium text-navy-800/75 sm:text-[11px]">
          {t('admin.certificates.template.pinchHint')}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z - 0.25))}
            disabled={zoom <= MIN_ZOOM}
            aria-label={t('admin.certificates.template.zoomOut')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gold-300/70 bg-ivory-50 text-navy-950 hover:bg-gold-100 disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label={t('admin.certificates.template.resetZoom')}
            className="inline-flex h-7 min-w-[54px] items-center justify-center gap-1 rounded-lg border border-gold-300/70 bg-white px-2 text-[11px] font-bold tabular-nums text-navy-950 hover:bg-ivory-50"
          >
            <RotateCcw className="h-3 w-3 text-maroon-800" />
            <span>{Math.round(zoom * 100)}%</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => clampZoom(z + 0.25))}
            disabled={zoom >= MAX_ZOOM}
            aria-label={t('admin.certificates.template.zoomIn')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gold-300/70 bg-ivory-50 text-navy-950 hover:bg-gold-100 disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable + Finger Pinch-Zoomable Preview Stage */}
      <div
        ref={scrollContainerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        onDoubleClick={() => setZoom((z) => (z > 1.2 ? 1 : 2.0))}
        style={{ touchAction: zoom > 1 ? 'pan-x pan-y' : 'pan-y' }}
        className="h-[42vh] min-h-[220px] flex-1 overflow-auto bg-ivory-200/70 p-2.5 sm:h-[64vh] sm:p-5"
      >
        {rendering ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-maroon-800" />
          </div>
        ) : (
          <div
            style={{ width: `${Math.round(zoom * 100)}%` }}
            className="mx-auto min-w-[60%] space-y-3 transition-[width] duration-75 ease-out"
          >
            {pages.map((p) => (
              <div
                key={p.pageNum}
                className="overflow-hidden rounded-lg border border-gold-300/60 bg-white shadow-card"
              >
                <img
                  src={p.src}
                  alt={`${title} - ${p.pageNum}`}
                  draggable={false}
                  className="block h-auto w-full select-none"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
