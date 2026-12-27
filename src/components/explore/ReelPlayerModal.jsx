import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, ExternalLink, Instagram, X } from 'lucide-react';
import { parseInstagramReelUrl } from '../../../shared/index.js';
import { runtimeConfig } from '../../config/runtime.js';
import { api } from '../../services/api.js';

export function ReelPlayerModal({ reels = [], activeIndex = -1, onClose, onSelectIndex, language = 'en' }) {
  const isOpen = activeIndex >= 0 && activeIndex < reels.length;
  const activeReel = isOpen ? reels[activeIndex] : null;

  const parsed = activeReel
    ? parseInstagramReelUrl(activeReel.url || activeReel.cleanUrl || activeReel.embedUrl)
    : null;
  const reelUrl = activeReel?.cleanUrl || parsed?.cleanUrl || activeReel?.url || '';
  const defaultEmbedUrl = activeReel?.embedUrl || parsed?.embedUrl || '';

  const [mediaInfo, setMediaInfo] = useState({
    loading: false,
    hasDirectVideo: false,
    embedUrl: defaultEmbedUrl,
    cleanUrl: reelUrl,
  });
  const [forceEmbed, setForceEmbed] = useState(false);

  useEffect(() => {
    if (!isOpen || !reelUrl) return undefined;

    let cancelled = false;
    setForceEmbed(false);
    setMediaInfo({
      loading: true,
      hasDirectVideo: false,
      embedUrl: defaultEmbedUrl,
      cleanUrl: reelUrl,
    });

    api
      .get(`/explore-reels/media?url=${encodeURIComponent(reelUrl)}`)
      .then((res) => {
        if (cancelled) return;
        const d = res.data?.data || {};
        setMediaInfo({
          loading: false,
          hasDirectVideo: Boolean(d.hasDirectVideo),
          embedUrl: d.embedUrl || defaultEmbedUrl,
          cleanUrl: d.cleanUrl || reelUrl,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setMediaInfo({
          loading: false,
          hasDirectVideo: false,
          embedUrl: defaultEmbedUrl,
          cleanUrl: reelUrl,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, reelUrl, defaultEmbedUrl]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'ArrowLeft' && activeIndex > 0) onSelectIndex?.(activeIndex - 1);
      if (e.key === 'ArrowRight' && activeIndex < reels.length - 1) onSelectIndex?.(activeIndex + 1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeIndex, reels.length, onClose, onSelectIndex]);

  const openUrl = mediaInfo.cleanUrl || reelUrl;
  const embedSrc = mediaInfo.embedUrl || defaultEmbedUrl;
  const streamSrc = reelUrl
    ? `${runtimeConfig.apiBaseUrl}/explore-reels/stream?url=${encodeURIComponent(reelUrl)}`
    : '';
  const posterSrc =
    activeReel?.coverImageUrl ||
    (reelUrl
      ? `${runtimeConfig.apiBaseUrl}/explore-reels/thumbnail?url=${encodeURIComponent(reelUrl)}`
      : '');

  const title =
    activeReel && language === 'te' && activeReel.titleTe
      ? activeReel.titleTe
      : activeReel?.title || 'Nandini Opticals Reel';

  return (
    <AnimatePresence>
      {isOpen && activeReel && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1629]/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          {/* Prev Reel Arrow */}
          {activeIndex > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectIndex?.(activeIndex - 1);
              }}
              aria-label="Previous reel"
              className="hidden sm:flex mr-4 h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-[#C9A227] hover:text-[#14213D] hover:border-[#C9A227] transition-colors cursor-pointer"
            >
              <ChevronLeft size={22} />
            </button>
          )}

          {/* Player Frame */}
          <motion.div
            key={activeReel.id || activeIndex}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full max-w-[400px] flex-col overflow-hidden rounded-[18px] border border-white/15 bg-[#14213D] shadow-2xl"
          >
            {/* Header Bar */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
              <div className="flex min-w-0 items-center gap-2">
                <Instagram size={17} className="shrink-0 text-[#C9A227]" />
                <p className="truncate text-sm font-semibold">{title}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {openUrl && (
                  <a
                    href={openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open on Instagram"
                    className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-white/20 px-2.5 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <ExternalLink size={13} />
                    Instagram
                  </a>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close reel player"
                  className="flex h-8 w-8 items-center justify-center rounded-[8px] text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Video / Embed Area */}
            <div className="relative h-[min(620px,78vh)] w-full bg-black">
              {mediaInfo.loading ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-white">
                  <div className="h-9 w-9 animate-spin rounded-full border-3 border-white/25 border-t-[#C9A227]" />
                  <p className="text-xs text-slate-300">Loading video...</p>
                </div>
              ) : mediaInfo.hasDirectVideo && !forceEmbed && streamSrc ? (
                <video
                  key={streamSrc}
                  src={streamSrc}
                  poster={posterSrc}
                  controls
                  autoPlay
                  playsInline
                  loop
                  onError={() => setForceEmbed(true)}
                  className="h-full w-full bg-black object-cover"
                />
              ) : embedSrc ? (
                <iframe
                  key={embedSrc}
                  src={embedSrc}
                  title={title}
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full border-0 bg-white"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center text-sm text-slate-200">
                  <p>Unable to embed this Instagram Reel directly inside the browser.</p>
                  {openUrl && (
                    <a
                      href={openUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-[10px] bg-[#C9A227] px-4 py-2.5 text-xs font-semibold text-[#14213D]"
                    >
                      <ExternalLink size={14} /> Watch on Instagram
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Prev/Next Controls */}
            {reels.length > 1 && (
              <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-xs text-slate-200 sm:hidden">
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => onSelectIndex?.(activeIndex - 1)}
                  className="inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={15} /> Previous
                </button>
                <span>
                  {activeIndex + 1} / {reels.length}
                </span>
                <button
                  type="button"
                  disabled={activeIndex >= reels.length - 1}
                  onClick={() => onSelectIndex?.(activeIndex + 1)}
                  className="inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  Next <ChevronRight size={15} />
                </button>
              </div>
            )}
          </motion.div>

          {/* Next Reel Arrow */}
          {activeIndex < reels.length - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectIndex?.(activeIndex + 1);
              }}
              aria-label="Next reel"
              className="hidden sm:flex ml-4 h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-[#C9A227] hover:text-[#14213D] hover:border-[#C9A227] transition-colors cursor-pointer"
            >
              <ChevronRight size={22} />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
