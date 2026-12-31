import React, { useState } from 'react';
import { Film, Instagram } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PUBLIC_ROUTE_META } from '../../shared/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { ReelCard } from '../components/explore/ReelCard.jsx';
import { ReelPlayerModal } from '../components/explore/ReelPlayerModal.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { Badge, Button, EmptyState } from '../ui/index.js';

export default function Explore() {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { exploreReels, settings, loading } = useSite();
  const [activeReelIdx, setActiveReelIdx] = useState(-1);

  const exploreMeta = PUBLIC_ROUTE_META['/explore'];
  useDocumentTitle('Explore Reels', exploreMeta.description, {
    fullTitle: exploreMeta.title,
    canonicalPath: '/explore',
  });

  const instagramUrl = settings.business?.instagramUrl;

  return (
    <PageTransition className="bg-white">
      {/* Header Banner */}
      <section className="border-b border-[#E5E7EB] bg-[#14213D] py-14 text-white">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-end lg:px-8">
          <div className="max-w-2xl space-y-3">
            <Badge tone="gold">{t('home.exploreReelsBadge')}</Badge>
            <h1 className="text-3xl font-bold sm:text-4xl">{t('home.exploreReelsHeading')}</h1>
            <p className="text-sm text-slate-200 sm:text-base">
              {t('home.exploreReelsSubtitle')}
            </p>
          </div>
          {instagramUrl && (
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[12px] bg-[#C9A227] px-5 text-sm font-semibold text-[#14213D] hover:bg-[#b8921f] transition-colors"
            >
              <Instagram size={18} />
              Follow on Instagram
            </a>
          )}
        </div>
      </section>

      {/* Reels Grid */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-[540px] animate-pulse rounded-[16px] bg-[#F7F8FA]"
              />
            ))}
          </div>
        ) : exploreReels.length === 0 ? (
          <EmptyState
            icon={Film}
            title="Instagram Reels Coming Soon"
            description="Our latest frame showcases and eye care reels uploaded from Admin Explore will appear here."
            action={
              <Link to="/products">
                <Button>Explore Frames</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {exploreReels.map((reel, idx) => (
              <ReelCard
                key={reel.id || reel.shortcode || idx}
                reel={reel}
                index={idx}
                language={isTe ? 'te' : 'en'}
                onExpand={() => setActiveReelIdx(idx)}
              />
            ))}
          </div>
        )}
      </section>

      <ReelPlayerModal
        reels={exploreReels}
        activeIndex={activeReelIdx}
        onClose={() => setActiveReelIdx(-1)}
        onSelectIndex={setActiveReelIdx}
        language={isTe ? 'te' : 'en'}
      />
    </PageTransition>
  );
}
