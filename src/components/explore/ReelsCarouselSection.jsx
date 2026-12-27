import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Film } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, EmptyState } from '../../ui/index.js';
import { RevealSection } from '../common/MotionPrimitives.jsx';
import { ReelCard } from './ReelCard.jsx';
import { ReelPlayerModal } from './ReelPlayerModal.jsx';

export function ReelsCarouselSection({ reels = [] }) {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const trackRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [activeReelIdx, setActiveReelIdx] = useState(-1);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [reels.length, updateScrollButtons]);

  const scrollTrack = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(340, Math.round(el.clientWidth * 0.75));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <RevealSection className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
            {t('home.exploreReelsBadge')}
          </p>
          <h2 className="mt-1.5 text-2xl font-bold text-[#14213D] sm:text-3xl">
            {t('home.exploreReelsHeading')}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[#4B5563]">
            {t('home.exploreReelsSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {reels.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollTrack(-1)}
                disabled={!canScrollLeft}
                aria-label="Scroll reels left"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#14213D] shadow-xs transition-all hover:border-[#14213D] hover:bg-[#14213D] hover:text-white disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-[#14213D] cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack(1)}
                disabled={!canScrollRight}
                aria-label="Scroll reels right"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#14213D] shadow-xs transition-all hover:border-[#14213D] hover:bg-[#14213D] hover:text-white disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-[#14213D] cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}

          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14213D] hover:text-[#C9A227] transition-colors"
          >
            {t('home.viewAllReels')} <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {reels.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Film}
            title="Instagram Reels will appear here"
            description="Upload Instagram Reel URLs from the Admin Dashboard Explore manager to showcase them here."
            action={
              <Link to="/explore">
                <Button variant="outline">Open Explore Page</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div
          ref={trackRef}
          onScroll={updateScrollButtons}
          className="mt-8 flex gap-5 overflow-x-auto pb-4 pt-2 scroll-smooth snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {reels.map((reel, idx) => (
            <div
              key={reel.id || reel.shortcode || idx}
              className="w-[310px] sm:w-[336px] shrink-0 snap-start"
            >
              <ReelCard
                reel={reel}
                index={idx}
                language={isTe ? 'te' : 'en'}
                onExpand={() => setActiveReelIdx(idx)}
              />
            </div>
          ))}
        </div>
      )}

      <ReelPlayerModal
        reels={reels}
        activeIndex={activeReelIdx}
        onClose={() => setActiveReelIdx(-1)}
        onSelectIndex={setActiveReelIdx}
        language={isTe ? 'te' : 'en'}
      />
    </RevealSection>
  );
}
