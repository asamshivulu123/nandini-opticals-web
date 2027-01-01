import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  CalendarCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Glasses,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  CANONICAL_ORIGIN,
  PUBLIC_ROUTE_META,
  buildOpticianJsonLd,
  buildWebSiteJsonLd,
} from '../../shared/index.js';
import { Autoplay, Navigation, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { Badge, Button, EmptyState, ProductCardSkeleton, StarRating } from '../ui/index.js';
import { FadeUp, RevealSection } from '../components/common/MotionPrimitives.jsx';
import { ReelsCarouselSection } from '../components/explore/ReelsCarouselSection.jsx';
import { ProductCard } from '../components/products/ProductCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';
import { getFramedImageStyle, normalizeFramedMedia, preloadImageUrls } from '../utils/mediaFrame.js';

const HOME_CACHE_KEY = 'nandini_home_cache_v1';

function readHomeCache() {
  try {
    const raw = sessionStorage.getItem(HOME_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function Home() {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { isAuthenticated, profile } = useAuth();
  const { settings, sections, categories, exploreReels, realtimeTick } = useSite();

  const homeMeta = PUBLIC_ROUTE_META['/'];
  const homeHeroImage = sections.hero?.content?.heroImageUrl || '';
  const homeJsonLd = React.useMemo(
    () => [
      buildOpticianJsonLd({
        origin: CANONICAL_ORIGIN,
        business: settings.business,
        imageUrl: homeHeroImage,
      }),
      buildWebSiteJsonLd({ origin: CANONICAL_ORIGIN }),
    ],
    [settings.business, homeHeroImage]
  );

  useDocumentTitle('Home', homeMeta.description, {
    fullTitle: homeMeta.title,
    canonicalPath: '/',
    imageUrl: homeHeroImage,
    jsonLd: homeJsonLd,
  });

  const cachedHome = React.useMemo(() => readHomeCache(), []);
  const [featuredProducts, setFeaturedProducts] = useState(() => cachedHome?.featuredProducts || []);
  const [newArrivals, setNewArrivals] = useState(() => cachedHome?.newArrivals || []);
  const [reviews, setReviews] = useState(() => cachedHome?.reviews || []);
  const [loadingProducts, setLoadingProducts] = useState(() => !cachedHome);

  // Review submission state
  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewLang, setReviewLang] = useState(isTe ? 'te' : 'en');
  const [reviewStatus, setReviewStatus] = useState({ type: '', message: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (profile?.full_name && !reviewName) {
      setReviewName(profile.full_name);
    }
  }, [profile, reviewName]);

  useEffect(() => {
    let active = true;
    if (!cachedHome) setLoadingProducts(true);
    const freshParam = realtimeTick > 0 ? `&_t=${realtimeTick}` : '';

    Promise.all([
      api.get(`/products?featured=true&limit=10${freshParam}`),
      api.get(`/products?newArrival=true&limit=10${freshParam}`),
      api.get(`/reviews${realtimeTick > 0 ? `?_t=${realtimeTick}` : ''}`),
    ])
      .then(([featRes, newRes, revRes]) => {
        if (!active) return;
        const feat = featRes.data?.data?.items || [];
        const arrivals = newRes.data?.data?.items || [];
        const revs = revRes.data?.data?.reviews || [];
        setFeaturedProducts(feat);
        setNewArrivals(arrivals);
        setReviews(revs);
        try {
          sessionStorage.setItem(
            HOME_CACHE_KEY,
            JSON.stringify({ featuredProducts: feat, newArrivals: arrivals, reviews: revs })
          );
        } catch {
          // ignore storage quota errors
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingProducts(false);
      });

    return () => {
      active = false;
    };
  }, [realtimeTick, cachedHome]);

  const heroSection = sections.hero || {};
  const aboutSection = sections.about || {};
  const festivalBanner = settings.festival_banner || {};
  const offerBanners = settings.offer_banners || {};

  const heroHeading =
    (isTe ? heroSection.title_te : heroSection.title) || t('home.heroHeading');
  const heroSubtitle =
    (isTe ? heroSection.subtitle_te : heroSection.subtitle) || t('home.heroSubtext');

  const heroSlides = React.useMemo(() => {
    const raw = Array.isArray(heroSection.content?.heroImages)
      ? heroSection.content.heroImages.map((s) => normalizeFramedMedia(s)).filter((s) => Boolean(s.url))
      : [];
    if (raw.length > 0) return raw.slice(0, 5);
    if (heroSection.content?.heroImageUrl) {
      return [normalizeFramedMedia(heroSection.content.heroImageUrl)];
    }
    return [];
  }, [heroSection.content]);

  const offerSlides = React.useMemo(() => {
    if (!offerBanners.enabled || !Array.isArray(offerBanners.slides)) return [];
    return offerBanners.slides
      .slice(0, 4)
      .map((sl) => ({
        ...sl,
        image: normalizeFramedMedia(sl.image || sl.imageUrl || ''),
      }))
      .filter((sl) => Boolean(sl.image.url || sl.title));
  }, [offerBanners]);

  const [activeHeroIdx, setActiveHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [activeOfferIdx, setActiveOfferIdx] = useState(0);
  const [offerPaused, setOfferPaused] = useState(false);

  useEffect(() => {
    if (activeHeroIdx >= heroSlides.length) setActiveHeroIdx(0);
  }, [heroSlides.length, activeHeroIdx]);

  useEffect(() => {
    if (activeOfferIdx >= offerSlides.length) setActiveOfferIdx(0);
  }, [offerSlides.length, activeOfferIdx]);

  useEffect(() => {
    if (heroSlides.length <= 1 || heroPaused) return undefined;
    const id = setInterval(() => {
      setActiveHeroIdx((i) => (i + 1) % heroSlides.length);
    }, 4200);
    return () => clearInterval(id);
  }, [heroSlides.length, heroPaused]);

  useEffect(() => {
    if (offerSlides.length <= 1 || offerPaused) return undefined;
    const delay = Math.max(2500, Number(offerBanners.autoplayMs || 4000));
    const id = setInterval(() => {
      setActiveOfferIdx((i) => (i + 1) % offerSlides.length);
    }, delay);
    return () => clearInterval(id);
  }, [offerSlides.length, offerPaused, offerBanners.autoplayMs]);

  useEffect(() => {
    const heroUrls = heroSlides.map((s) => s.url).filter(Boolean);
    const offerUrls = offerSlides.map((s) => s.image?.url).filter(Boolean);
    const productUrls = [...featuredProducts, ...newArrivals]
      .slice(0, 12)
      .map((p) => p.product_images?.[0]?.image_url)
      .filter(Boolean);
    preloadImageUrls([...heroUrls, ...offerUrls], { highPriorityFirst: true });
    preloadImageUrls(productUrls);
  }, [heroSlides, offerSlides, featuredProducts, newArrivals]);

  const activeHeroSlide = heroSlides[activeHeroIdx] || null;
  const activeOfferSlide = offerSlides[activeOfferIdx] || null;

  const displayCategories =
    categories.length > 0
      ? categories.slice(0, 4)
      : [
          { id: '1', name: "Men's Frames", name_te: 'పురుషుల ఫ్రేమ్స్', slug: 'mens-frames' },
          { id: '2', name: "Women's Frames", name_te: 'మహిళల ఫ్రేమ్స్', slug: 'womens-frames' },
          { id: '3', name: "Kids' Frames", name_te: 'పిల్లల ఫ్రేమ్స్', slug: 'kids-frames' },
          { id: '4', name: 'Sunglasses', name_te: 'సన్ గ్లాసెస్', slug: 'sunglasses' },
        ];

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewStatus({ type: '', message: '' });
    setSubmittingReview(true);
    try {
      const res = await api.post('/reviews', {
        customerName: reviewName,
        rating: reviewRating,
        comment: reviewComment,
        language: reviewLang,
      });
      setReviewComment('');
      setReviewStatus({
        type: 'success',
        message:
          res.data?.message ||
          'Thank you! Your review has been submitted and is pending admin approval.',
      });
    } catch (err) {
      setReviewStatus({ type: 'error', message: err.message });
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="bg-white">
      {/* Top Animated Offers Strip (Admin configurable, 80% Offer Photo + Shop Offer CTA) */}
      {offerSlides.length > 0 && activeOfferSlide && (
        <section
          aria-label="Current Offers"
          onMouseEnter={() => setOfferPaused(true)}
          onMouseLeave={() => setOfferPaused(false)}
          className="border-b border-[#C9A227]/30 bg-gradient-to-r from-[#14213D] via-[#1b2c50] to-[#14213D] text-white"
        >
          <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 lg:px-8">
            <div className="relative flex items-center gap-2.5 overflow-hidden rounded-[14px] border border-white/15 bg-white/5 p-2 sm:gap-3 sm:p-2.5">
              {offerSlides.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveOfferIdx((i) => (i - 1 + offerSlides.length) % offerSlides.length)
                  }
                  aria-label="Previous offer"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <ChevronLeft size={17} />
                </button>
              )}

              <div className="min-w-0 flex-1">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeOfferSlide.id || activeOfferIdx}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    className="flex flex-col items-stretch gap-3 md:flex-row md:items-center"
                  >
                    {/* 80% Wide Offer Photo Banner */}
                    {activeOfferSlide.image?.url ? (
                      <Link
                        to={activeOfferSlide.ctaLink || '/products'}
                        className="block w-full md:w-4/5 overflow-hidden rounded-[10px] border border-[#C9A227]/40 bg-white shadow-sm"
                      >
                        <div className="aspect-[16/5] sm:aspect-[21/6] md:h-28 lg:h-32 md:aspect-auto w-full overflow-hidden">
                          <img
                            src={activeOfferSlide.image.url}
                            alt={activeOfferSlide.title || 'Nandini Opticals Special Offer'}
                            loading="eager"
                            decoding="async"
                            style={getFramedImageStyle(activeOfferSlide.image)}
                            className="h-full w-full"
                          />
                        </div>
                      </Link>
                    ) : (
                      <div className="flex w-full md:w-4/5 items-center gap-3 rounded-[10px] border border-white/10 bg-white/5 px-4 py-3">
                        {activeOfferSlide.badge && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#C9A227] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#14213D]">
                            <Sparkles size={10} />
                            {activeOfferSlide.badge}
                          </span>
                        )}
                        <div className="min-w-0">
                          {activeOfferSlide.title && (
                            <p className="truncate text-sm font-semibold text-white">
                              {activeOfferSlide.title}
                            </p>
                          )}
                          {activeOfferSlide.subtitle && (
                            <p className="truncate text-xs text-slate-300">
                              {activeOfferSlide.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* ~20% Right Side: Shop Offer Button + Slide Indicators */}
                    <div className="flex w-full flex-row items-center justify-between gap-2 md:w-1/5 md:flex-col md:justify-center md:text-center">
                      {activeOfferSlide.image?.url &&
                        (activeOfferSlide.badge || activeOfferSlide.title) && (
                          <div className="min-w-0 md:w-full">
                            {activeOfferSlide.badge && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#C9A227]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C9A227]">
                                <Sparkles size={10} />
                                {activeOfferSlide.badge}
                              </span>
                            )}
                            {activeOfferSlide.title && (
                              <p className="mt-0.5 truncate text-xs font-semibold text-white">
                                {activeOfferSlide.title}
                              </p>
                            )}
                          </div>
                        )}

                      <Link
                        to={activeOfferSlide.ctaLink || '/products'}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[10px] bg-[#C9A227] px-4 py-2 text-xs font-bold text-[#14213D] shadow-sm transition-colors hover:bg-[#d6b136] md:w-full shrink-0"
                      >
                        <span>{activeOfferSlide.ctaLabel || 'Shop Offer'}</span>
                        <ArrowRight size={14} />
                      </Link>

                      {offerSlides.length > 1 && (
                        <div className="flex items-center justify-center gap-1.5">
                          {offerSlides.map((sl, idx) => (
                            <button
                              key={sl.id || idx}
                              type="button"
                              onClick={() => setActiveOfferIdx(idx)}
                              aria-label={`View offer ${idx + 1}`}
                              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                idx === activeOfferIdx ? 'w-5 bg-[#C9A227]' : 'w-1.5 bg-white/35'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {offerSlides.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveOfferIdx((i) => (i + 1) % offerSlides.length)}
                  aria-label="Next offer"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <ChevronRight size={17} />
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Festival / Promotional Banner (Admin configurable) */}
      {festivalBanner.enabled && festivalBanner.title && (
        <div className="border-b border-[#C9A227]/30 bg-[#C9A227]/10 px-4 py-3 text-center">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-3 text-sm text-[#14213D]">
            <Sparkles size={16} className="text-[#C9A227]" />
            <span className="font-semibold">
              {isTe && festivalBanner.titleTe ? festivalBanner.titleTe : festivalBanner.title}
            </span>
            {festivalBanner.description && (
              <span className="text-[#4B5563]">
                {isTe && festivalBanner.descriptionTe
                  ? festivalBanner.descriptionTe
                  : festivalBanner.description}
              </span>
            )}
            <Link
              to={festivalBanner.ctaLink || '/products'}
              className="font-semibold text-[#14213D] underline decoration-[#C9A227] underline-offset-4"
            >
              {festivalBanner.ctaLabel || 'Explore Frames'} →
            </Link>
          </div>
        </div>
      )}

      {/* Section 2: Hero Banner */}
      <section className="relative overflow-hidden border-b border-[#E5E7EB] bg-[#F7F8FA]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-6 space-y-6">
            <FadeUp>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#C9A227]/40 bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#14213D] shadow-xs">
                <Award size={14} className="text-[#C9A227]" />
                {heroSection.content?.badge || t('home.sinceBadge')} · Sircilla
              </div>
            </FadeUp>

            <FadeUp delay={0.08}>
              <h1 className="text-3xl font-bold tracking-tight text-[#14213D] sm:text-5xl lg:leading-[1.12]">
                {heroHeading}
              </h1>
            </FadeUp>

            <FadeUp delay={0.14}>
              <p className="max-w-xl text-base leading-relaxed text-[#4B5563] sm:text-lg">
                {heroSubtitle}
              </p>
            </FadeUp>

            <FadeUp delay={0.2}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link to="/products">
                  <Button size="lg" className="w-full sm:w-auto">
                    {t('home.exploreFrames')}
                    <ArrowRight size={18} />
                  </Button>
                </Link>
                <Link to="/book-eye-test">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto">
                    <CalendarCheck size={18} className="text-[#C9A227]" />
                    {t('home.bookEyeTest')}
                  </Button>
                </Link>
              </div>
            </FadeUp>

            <FadeUp delay={0.25}>
              <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-medium text-[#4B5563]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-[#C9A227]" />
                  25+ Years in Sircilla
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-[#C9A227]" />
                  Personalized Lens Fitting
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-[#C9A227]" />
                  Secure Razorpay Checkout
                </span>
              </div>
            </FadeUp>
          </div>

          <div className="lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
              className="relative overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-white shadow-[0_20px_50px_rgba(20,33,61,0.08)]"
            >
              {activeHeroSlide ? (
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F8FA]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${activeHeroSlide.url}-${activeHeroIdx}`}
                      initial={{ opacity: 0, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                      className="h-full w-full"
                    >
                      <img
                        src={activeHeroSlide.url}
                        alt={`Nandini Opticals Eyewear Collection ${activeHeroIdx + 1}`}
                        loading="eager"
                        fetchPriority="high"
                        decoding="async"
                        style={getFramedImageStyle(activeHeroSlide)}
                        className="h-full w-full"
                      />
                    </motion.div>
                  </AnimatePresence>

                  {heroSlides.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveHeroIdx((i) => (i - 1 + heroSlides.length) % heroSlides.length)
                        }
                        aria-label="Previous showcase slide"
                        className="absolute left-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-[#14213D] shadow-sm hover:bg-white cursor-pointer"
                      >
                        <ChevronLeft size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveHeroIdx((i) => (i + 1) % heroSlides.length)}
                        aria-label="Next showcase slide"
                        className="absolute right-3 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/85 text-[#14213D] shadow-sm hover:bg-white cursor-pointer"
                      >
                        <ChevronRight size={17} />
                      </button>

                      <div className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-[#14213D]/75 px-3 py-1.5 backdrop-blur-xs">
                        {heroSlides.map((sl, idx) => (
                          <button
                            key={sl.url + idx}
                            type="button"
                            onClick={() => setActiveHeroIdx(idx)}
                            aria-label={`View slide ${idx + 1}`}
                            className={`h-2 rounded-full transition-all cursor-pointer ${
                              idx === activeHeroIdx ? 'w-6 bg-[#C9A227]' : 'w-2 bg-white/60 hover:bg-white'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex aspect-[4/3] w-full flex-col items-center justify-center bg-gradient-to-br from-[#14213D] via-[#1c2d52] to-[#14213D] p-8 text-center text-white">
                  <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-[#C9A227]/50 bg-white/5">
                    <Glasses size={38} className="text-[#C9A227]" />
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#C9A227]">
                    Nandini Opticals · Since 2001
                  </p>
                  <p className="mt-2 max-w-sm text-lg font-medium text-slate-100">
                    Precision Optical Frames &amp; Custom Lenses in Sircilla
                  </p>
                  <p className="mt-2 text-xs text-slate-300">
                    Upload a custom hero eyewear photograph anytime from the Admin Dashboard.
                  </p>
                </div>
              )}

              <div className="absolute bottom-4 left-4 rounded-[12px] border border-[#E5E7EB] bg-white/95 px-4 py-2.5 backdrop-blur-xs shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A227]">
                  Since 2001
                </p>
                <p className="text-xs font-semibold text-[#14213D]">
                  Sircilla, Telangana
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Section 3: Shop by Category */}
      <RevealSection className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
              Curated Eyewear
            </p>
            <h2 className="mt-1.5 text-2xl font-bold text-[#14213D] sm:text-3xl">
              {t('home.exploreCollections')}
            </h2>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#14213D] hover:text-[#C9A227] transition-colors"
          >
            {t('home.exploreAllProducts')} <ArrowRight size={16} />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {displayCategories.map((cat) => (
            <Link
              key={cat.slug}
              to={`/products?category=${cat.slug}`}
              className="group relative overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#14213D]/5">
                {cat.image_url ? (
                  <img
                    src={cat.image_url}
                    alt={cat.name}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F7F8FA] to-[#E5E7EB]/60 text-[#14213D]">
                    <Glasses size={36} className="text-[#C9A227] transition-transform duration-300 group-hover:scale-110" />
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between bg-white p-4 border-t border-[#E5E7EB]">
                <div>
                  <h3 className="text-base font-semibold text-[#14213D]">
                    {isTe && cat.name_te ? cat.name_te : cat.name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[#C9A227]">
                    {t('home.exploreCollectionLink')} →
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </RevealSection>

      {/* Section 4: Featured Frames */}
      <RevealSection className="border-y border-[#E5E7EB] bg-[#F7F8FA] py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
                Handpicked Styles
              </p>
              <h2 className="mt-1.5 text-2xl font-bold text-[#14213D] sm:text-3xl">
                {t('home.featuredFrames')}
              </h2>
            </div>
            <Link to="/products">
              <Button variant="outline">{t('home.exploreAllProducts')}</Button>
            </Link>
          </div>

          <div className="mt-8">
            {loadingProducts ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <ProductCardSkeleton key={n} />
                ))}
              </div>
            ) : featuredProducts.length === 0 ? (
              <EmptyState
                icon={Glasses}
                title="Featured frames will appear here"
                description="Published frames marked as Featured in the Admin Dashboard appear here in real time."
                action={
                  <Link to="/products">
                    <Button variant="outline">Browse Catalogue</Button>
                  </Link>
                }
              />
            ) : (
              <Swiper
                modules={[Navigation, Pagination]}
                navigation
                pagination={{ clickable: true }}
                spaceBetween={20}
                slidesPerView={1.15}
                breakpoints={{
                  640: { slidesPerView: 2.1 },
                  1024: { slidesPerView: 3.2 },
                  1280: { slidesPerView: 4 },
                }}
                className="pb-10"
              >
                {featuredProducts.map((product, idx) => (
                  <SwiperSlide key={product.id} className="h-auto">
                    <ProductCard product={product} priority={idx < 4} />
                  </SwiperSlide>
                ))}
              </Swiper>
            )}
          </div>
        </div>
      </RevealSection>

      {/* Section 5: New Arrivals */}
      <RevealSection className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
              Latest Additions
            </p>
            <h2 className="mt-1.5 text-2xl font-bold text-[#14213D] sm:text-3xl">
              {t('home.newArrivals')}
            </h2>
          </div>
          <Link to="/products?sort=new_arrivals">
            <Button variant="outline">{t('home.exploreAllProducts')}</Button>
          </Link>
        </div>

        <div className="mt-8">
          {loadingProducts ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <ProductCardSkeleton key={n} />
              ))}
            </div>
          ) : newArrivals.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="New arrivals coming soon"
              description="Frames marked as New Arrivals by Nandini Opticals will appear here automatically."
            />
          ) : (
            <Swiper
              modules={[Navigation, Pagination]}
              navigation
              pagination={{ clickable: true }}
              spaceBetween={20}
              slidesPerView={1.15}
              breakpoints={{
                640: { slidesPerView: 2.1 },
                1024: { slidesPerView: 3.2 },
                1280: { slidesPerView: 4 },
              }}
              className="pb-10"
            >
              {newArrivals.map((product, idx) => (
                <SwiperSlide key={product.id} className="h-auto">
                  <ProductCard product={product} priority={idx < 4} />
                </SwiperSlide>
              ))}
            </Swiper>
          )}
        </div>
      </RevealSection>

      {/* Section 6: Why Choose Nandini Opticals */}
      <RevealSection className="border-y border-[#E5E7EB] bg-[#F7F8FA] py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
              Our Promise
            </p>
            <h2 className="mt-2 text-2xl font-bold text-[#14213D] sm:text-3xl">
              {t('home.whyChooseTitle')}
            </h2>
            <p className="mt-2 text-sm text-[#4B5563] sm:text-base">
              {t('home.whyChooseSubtitle')}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Award, title: t('home.trust1Title'), desc: t('home.trust1Desc') },
              { icon: Eye, title: t('home.trust2Title'), desc: t('home.trust2Desc') },
              { icon: ShieldCheck, title: t('home.trust3Title'), desc: t('home.trust3Desc') },
              { icon: MessageCircle, title: t('home.trust4Title'), desc: t('home.trust4Desc') },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 transition-shadow hover:shadow-md"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#14213D] text-[#C9A227]">
                  <item.icon size={22} />
                </div>
                <h3 className="text-base font-semibold text-[#14213D]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* Section 7: Customer Reviews */}
      <RevealSection className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
              Verified Feedback
            </p>
            <h2 className="mt-1.5 text-2xl font-bold text-[#14213D] sm:text-3xl">
              {t('home.reviewsHeading')}
            </h2>
          </div>
          <Link to="/reviews">
            <Button variant="outline">{t('home.viewAllReviews')}</Button>
          </Link>
        </div>

        <div className="mt-8">
          {reviews.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title={t('home.noReviewsYet')}
              description="Only genuine customer reviews approved by Nandini Opticals appear here."
            />
          ) : (
            <Swiper
              modules={[Navigation, Pagination, Autoplay]}
              navigation
              pagination={{ clickable: true }}
              autoplay={{ delay: 5000, pauseOnMouseEnter: true, disableOnInteraction: true }}
              spaceBetween={20}
              slidesPerView={1}
              breakpoints={{
                768: { slidesPerView: 2 },
                1024: { slidesPerView: 3 },
              }}
              className="pb-10"
            >
              {reviews.map((rev) => (
                <SwiperSlide key={rev.id} className="h-auto">
                  <div className="flex h-full flex-col justify-between rounded-[12px] border border-[#E5E7EB] bg-white p-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <StarRating rating={rev.rating} />
                        {rev.is_verified_purchase && (
                          <Badge tone="gold">Verified Customer</Badge>
                        )}
                      </div>
                      <p
                        className={`mt-4 text-sm leading-relaxed text-[#4B5563] ${
                          rev.language === 'te' ? 'telugu-font' : ''
                        }`}
                      >
                        “{rev.comment}”
                      </p>
                    </div>
                    <div className="mt-5 border-t border-[#E5E7EB] pt-3 flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#14213D]">
                        {rev.customer_name}
                      </span>
                      <span className="text-xs text-[#4B5563]">
                        {rev.language === 'te' ? 'తెలుగు' : 'English'}
                      </span>
                    </div>
                  </div>
                </SwiperSlide>
              ))}
            </Swiper>
          )}
        </div>
      </RevealSection>

      {/* Section 8: About Nandini Opticals */}
      <RevealSection className="border-y border-[#E5E7EB] bg-[#F7F8FA] py-16">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white">
              {aboutSection.content?.storeImageUrl ? (
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F7F8FA]">
                  <img
                    src={aboutSection.content.storeImageUrl}
                    alt="Nandini Opticals Store in Sircilla"
                    loading="lazy"
                    decoding="async"
                    style={getFramedImageStyle(
                      aboutSection.content.storeImageFrame || aboutSection.content.storeImageUrl
                    )}
                    className="h-full w-full"
                  />
                </div>
              ) : (
                <div className="flex aspect-[4/3] flex-col items-center justify-center bg-[#14213D] p-8 text-center text-white">
                  <Award size={40} className="mb-3 text-[#C9A227]" />
                  <p className="text-lg font-semibold">Nandini Opticals · Sircilla</p>
                  <p className="mt-1 text-xs text-slate-300">
                    Upload your store photograph from the Admin Dashboard Content Manager.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <Badge tone="navy">Since 2001 · 25+ Years</Badge>
            <h2 className="text-2xl font-bold text-[#14213D] sm:text-3xl">
              {t('home.aboutHeading')}
            </h2>
            <p className="text-base leading-relaxed text-[#4B5563]">
              {(isTe ? aboutSection.content?.storyTe : aboutSection.content?.story) ||
                'Established in 2001 in Sircilla, Telangana, Nandini Opticals has dedicated over 25 years to helping individuals and families see clearly and comfortably with personalized optical care.'}
            </p>
            <Link to="/about" className="inline-block">
              <Button>{t('home.knowMoreAboutUs')}</Button>
            </Link>
          </div>
        </div>
      </RevealSection>

      {/* Section 9: Explore Reels (Instagram Reels with Left/Right Scroll) */}
      <ReelsCarouselSection reels={exploreReels} />

      {/* Section 10: Eye Test Booking CTA */}
      <RevealSection className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[16px] bg-[#14213D] p-8 text-white sm:p-12 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C9A227]">
              In-Store Consultation · Sircilla
            </p>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              {t('home.eyeTestHeading')}
            </h2>
            <p className="text-sm text-slate-200 sm:text-base">{t('home.eyeTestDesc')}</p>
          </div>
          <Link to="/book-eye-test" className="shrink-0">
            <Button variant="gold" size="lg">
              <CalendarCheck size={18} />
              {t('home.bookAppointment')}
            </Button>
          </Link>
        </div>
      </RevealSection>

      {/* Section 10: Customer Review Submission */}
      <RevealSection className="border-t border-[#E5E7EB] bg-[#F7F8FA] py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-xs">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-[#14213D]">{t('home.submitReviewTitle')}</h2>
              <p className="mt-2 text-sm text-[#4B5563]">{t('home.submitReviewSubtitle')}</p>
            </div>

            {!isAuthenticated ? (
              <div className="mt-6 rounded-[12px] bg-[#F7F8FA] p-6 text-center space-y-4">
                <p className="text-sm text-[#4B5563]">{t('home.signInToReview')}</p>
                <Link to="/sign-in" state={{ from: '/' }}>
                  <Button>{t('nav.signIn')}</Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-sm font-medium text-[#14213D]">Your Name</label>
                    <input
                      type="text"
                      required
                      value={reviewName}
                      onChange={(e) => setReviewName(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm text-[#14213D] focus:border-[#14213D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#14213D]">Language</label>
                    <select
                      value={reviewLang}
                      onChange={(e) => setReviewLang(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm text-[#14213D] focus:border-[#14213D] focus:outline-none"
                    >
                      <option value="en">English</option>
                      <option value="te">తెలుగు (Telugu)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#14213D]">Rating</label>
                  <div className="mt-1">
                    <StarRating
                      rating={reviewRating}
                      size={24}
                      interactive
                      onChange={setReviewRating}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#14213D]">Your Review</label>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your experience with our frames, lenses, or eye test service..."
                    className="mt-1.5 w-full rounded-[12px] border border-[#E5E7EB] p-3.5 text-sm text-[#14213D] focus:border-[#14213D] focus:outline-none"
                  />
                </div>

                {reviewStatus.message && (
                  <p
                    className={`rounded-[10px] px-4 py-2.5 text-sm ${
                      reviewStatus.type === 'error'
                        ? 'bg-red-50 text-red-700'
                        : 'bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {reviewStatus.message}
                  </p>
                )}

                <Button type="submit" loading={submittingReview} className="w-full sm:w-auto">
                  Submit Review for Approval
                </Button>
              </form>
            )}
          </div>
        </div>
      </RevealSection>
    </div>
  );
}
