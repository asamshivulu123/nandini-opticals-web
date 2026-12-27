import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ExternalLink, Instagram, Maximize2, Play } from 'lucide-react';
import { parseInstagramReelUrl } from '../../../shared/index.js';
import { runtimeConfig } from '../../config/runtime.js';
import { api } from '../../services/api.js';

export function ReelCard({ reel, index = 0, onExpand, language = 'en', className = '' }) {
  const parsed = parseInstagramReelUrl(reel.url || reel.cleanUrl || reel.embedUrl);
  const reelUrl = reel.cleanUrl || parsed.cleanUrl || reel.url || '';
  const embedUrl = reel.embedUrl || parsed.embedUrl || '';

  const [inlinePlayingVideo, setInlinePlayingVideo] = useState(false);
  const [hasDirectVideo, setHasDirectVideo] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const title =
    language === 'te' && reel.titleTe
      ? reel.titleTe
      : reel.title || 'Nandini Opticals Reel';

  useEffect(() => {
    if (!reelUrl) return undefined;
    let cancelled = false;
    api
      .get(`/explore-reels/media?url=${encodeURIComponent(reelUrl)}`)
      .then((res) => {
        if (!cancelled) {
          setHasDirectVideo(Boolean(res.data?.data?.hasDirectVideo));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reelUrl]);

  const streamSrc = reelUrl
    ? `${runtimeConfig.apiBaseUrl}/explore-reels/stream?url=${encodeURIComponent(reelUrl)}`
    : '';
  const posterSrc =
    reel.coverImageUrl ||
    (reelUrl
      ? `${runtimeConfig.apiBaseUrl}/explore-reels/thumbnail?url=${encodeURIComponent(reelUrl)}`
      : '');

  const showInlineCoverBeforeVideo = Boolean(reel.coverImageUrl && hasDirectVideo && !inlinePlayingVideo && !videoFailed);

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.06, 0.3), ease: 'easeOut' }}
      whileHover={{ y: -4 }}
      className={`group flex flex-col overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white shadow-[0_10px_28px_rgba(20,33,61,0.08)] transition-shadow hover:shadow-[0_16px_36px_rgba(20,33,61,0.14)] ${className}`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#14213D] px-3.5 py-2.5 text-white">
        <div className="flex min-w-0 items-center gap-2">
          <Instagram size={15} className="shrink-0 text-[#C9A227]" />
          <p className="truncate text-xs font-semibold">{title}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onExpand && (
            <button
              type="button"
              onClick={() => onExpand(reel)}
              title="Expand Reel"
              aria-label="Expand Reel"
              className="flex h-7 w-7 items-center justify-center rounded-[7px] text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <Maximize2 size={13} />
            </button>
          )}
          {reelUrl && (
            <a
              href={reelUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open on Instagram"
              aria-label="Open on Instagram"
              className="flex h-7 w-7 items-center justify-center rounded-[7px] text-white/80 hover:bg-white/15 hover:text-white"
            >
              <ExternalLink size={13} />
            </a>
          )}
        </div>
      </div>

      {/* Direct Reel Video / Embed Inside the Page Card */}
      <div className="relative h-[500px] sm:h-[520px] w-full overflow-hidden bg-[#F7F8FA]">
        {showInlineCoverBeforeVideo ? (
          <button
            type="button"
            onClick={() => setInlinePlayingVideo(true)}
            className="relative h-full w-full cursor-pointer"
          >
            <img
              src={reel.coverImageUrl}
              alt={title}
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/25">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/50 bg-[#14213D]/85 text-white shadow-lg transition-transform group-hover:scale-110 group-hover:bg-[#C9A227] group-hover:text-[#14213D]">
                <Play size={22} className="ml-0.5 fill-current" />
              </div>
            </div>
          </button>
        ) : hasDirectVideo && !videoFailed && streamSrc ? (
          <video
            src={streamSrc}
            poster={posterSrc}
            controls
            autoPlay={inlinePlayingVideo}
            playsInline
            loop
            onError={() => setVideoFailed(true)}
            className="h-full w-full bg-black object-cover"
          />
        ) : embedUrl ? (
          <iframe
            src={embedUrl}
            title={title}
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            className="h-full w-full border-0 bg-white"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-[#4B5563]">
            <Instagram size={28} className="text-[#C9A227]" />
            <p>Unable to load Instagram Reel preview.</p>
            {reelUrl && (
              <a
                href={reelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#14213D] px-4 py-2 text-xs font-semibold text-white"
              >
                <ExternalLink size={13} /> Open on Instagram
              </a>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}
