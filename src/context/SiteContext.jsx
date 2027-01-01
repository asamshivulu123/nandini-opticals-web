import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BUSINESS_INFO, LENS_USAGES } from '../../shared/index.js';
import { api } from '../services/api.js';
import { isSupabaseReady, supabase } from '../services/supabase.js';
import { normalizeFramedMedia, preloadImageUrls } from '../utils/mediaFrame.js';

const SiteContext = createContext(null);

const DEFAULT_SETTINGS = {
  business: {
    storeName: BUSINESS_INFO.name,
    tagline: BUSINESS_INFO.tagline,
    positioning: BUSINESS_INFO.positioning,
    city: BUSINESS_INFO.city,
    state: BUSINESS_INFO.state,
    country: BUSINESS_INFO.country,
    whatsappNumber: BUSINESS_INFO.whatsappNumber,
    whatsappDigits: BUSINESS_INFO.whatsappDigits,
    phoneNumber: BUSINESS_INFO.whatsappNumber,
    email: '',
    address: 'Sircilla, Telangana, India',
    timings: 'Configure store timings in Admin Settings',
    instagramUrl: '',
    googleMapsUrl: '',
    googleMapsEmbedUrl: '',
    footerDescription:
      'Serving Sircilla with precision eyewear, personalized lenses, and attentive eye care since 2001.',
  },
  announcement: {
    enabled: true,
    text: 'Since 2001 | 25+ Years of Trusted Eye Care in Sircilla',
    textTe: '2001 నుండి | సిరిసిల్లలో 25+ సంవత్సరాల నమ్మకమైన కంటి సంరక్షణ',
  },
  festival_banner: { enabled: false },
  offer_banners: { enabled: false, autoplayMs: 4000, slides: [] },
  explore_reels: { items: [] },
  lens_usages: { items: [] },
  policies: {
    privacyPolicy:
      'Nandini Opticals respects your privacy. Customer details and prescriptions are stored securely and used solely to prepare and verify your optical order.',
    termsConditions:
      'All orders placed on this site are enquiries confirmed manually by Nandini Opticals via WhatsApp (+91 8142772048).',
  },
};

const SITE_CACHE_KEY = 'nandini_site_cache_v1';

function readSiteCache() {
  try {
    const raw = localStorage.getItem(SITE_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSiteCache(data) {
  try {
    localStorage.setItem(SITE_CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function SiteProvider({ children }) {
  const cached = React.useMemo(() => readSiteCache(), []);
  const [settings, setSettings] = useState(() => ({
    business: { ...DEFAULT_SETTINGS.business, ...(cached?.settings?.business || {}) },
    announcement: { ...DEFAULT_SETTINGS.announcement, ...(cached?.settings?.announcement || {}) },
    festival_banner: { ...DEFAULT_SETTINGS.festival_banner, ...(cached?.settings?.festival_banner || {}) },
    offer_banners: { ...DEFAULT_SETTINGS.offer_banners, ...(cached?.settings?.offer_banners || {}) },
    explore_reels: { ...DEFAULT_SETTINGS.explore_reels, ...(cached?.settings?.explore_reels || {}) },
    policies: { ...DEFAULT_SETTINGS.policies, ...(cached?.settings?.policies || {}) },
  }));
  const [sections, setSections] = useState(() => cached?.sections || {});
  const [categories, setCategories] = useState(() => cached?.categories || []);
  const [lensOptions, setLensOptions] = useState(() => cached?.lensOptions || []);
  const [coatings, setCoatings] = useState(() => cached?.coatings || []);
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [loading, setLoading] = useState(() => !cached);

  const loadSiteData = useCallback(async (fresh = false) => {
    try {
      const config = fresh ? { params: { _t: Date.now() } } : undefined;
      const [siteRes, catRes, lensRes] = await Promise.all([
        api.get('/site-settings', config),
        api.get('/categories', config),
        api.get('/lens-options', config),
      ]);

      const fetchedSettings = siteRes.data?.data?.settings || {};
      const mergedSettings = {
        business: { ...DEFAULT_SETTINGS.business, ...(fetchedSettings.business || {}) },
        announcement: { ...DEFAULT_SETTINGS.announcement, ...(fetchedSettings.announcement || {}) },
        festival_banner: {
          ...DEFAULT_SETTINGS.festival_banner,
          ...(fetchedSettings.festival_banner || {}),
        },
        offer_banners: {
          ...DEFAULT_SETTINGS.offer_banners,
          ...(fetchedSettings.offer_banners || {}),
        },
        explore_reels: {
          ...DEFAULT_SETTINGS.explore_reels,
          ...(fetchedSettings.explore_reels || {}),
        },
        lens_usages: {
          ...DEFAULT_SETTINGS.lens_usages,
          ...(fetchedSettings.lens_usages || {}),
        },
        policies: { ...DEFAULT_SETTINGS.policies, ...(fetchedSettings.policies || {}) },
      };
      const nextSections = siteRes.data?.data?.sections || {};
      const nextCategories = catRes.data?.data || [];
      const nextLensOptions = lensRes.data?.data?.lensOptions || [];
      const nextCoatings = lensRes.data?.data?.coatings || [];

      setSettings(mergedSettings);
      setSections(nextSections);
      setCategories(nextCategories);
      setLensOptions(nextLensOptions);
      setCoatings(nextCoatings);

      writeSiteCache({
        settings: mergedSettings,
        sections: nextSections,
        categories: nextCategories,
        lensOptions: nextLensOptions,
        coatings: nextCoatings,
      });
    } catch {
      // Fall back to defaults cleanly
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSiteData();
  }, [loadSiteData]);

  // Preload critical site imagery (Hero slides, Top Offer slides, Categories, Store photos)
  useEffect(() => {
    const heroSlides = Array.isArray(sections.hero?.content?.heroImages)
      ? sections.hero.content.heroImages.map((s) => normalizeFramedMedia(s).url)
      : [];
    const primaryHero = sections.hero?.content?.heroImageUrl ? [sections.hero.content.heroImageUrl] : [];
    const offerSlides = Array.isArray(settings.offer_banners?.slides)
      ? settings.offer_banners.slides.map((sl) => normalizeFramedMedia(sl.image || sl.imageUrl).url)
      : [];
    const categoryUrls = categories.map((c) => c.image_url).filter(Boolean);
    const aboutUrls = [
      sections.about?.content?.storeImageUrl,
      sections.about?.content?.teamImageUrl,
    ].filter(Boolean);

    preloadImageUrls([...heroSlides, ...primaryHero, ...offerSlides], { highPriorityFirst: true });
    preloadImageUrls([...categoryUrls, ...aboutUrls]);
  }, [sections, settings.offer_banners, categories]);

  // Real-time storefront synchronization for products & site settings
  useEffect(() => {
    if (!isSupabaseReady || !supabase) return;

    const channel = supabase
      .channel('nandini-storefront-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
        setRealtimeTick((t) => t + 1);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'product_images' }, () => {
        setRealtimeTick((t) => t + 1);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings' }, () => {
        loadSiteData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'homepage_sections' }, () => {
        loadSiteData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
        loadSiteData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lens_options' }, () => {
        loadSiteData(true);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lens_coatings' }, () => {
        loadSiteData(true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadSiteData]);

  const exploreReels = (settings.explore_reels?.items || [])
    .filter((item) => item && item.isActive !== false && (item.embedUrl || item.url))
    .slice()
    .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));

  const configuredUsages = Array.isArray(settings.lens_usages?.items)
    ? settings.lens_usages.items
        .filter((u) => u && u.isActive !== false && u.id)
        .slice()
        .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0))
    : [];
  const lensUsages = configuredUsages.length > 0 ? configuredUsages : LENS_USAGES;

  return (
    <SiteContext.Provider
      value={{
        settings,
        sections,
        categories,
        lensOptions,
        lensUsages,
        coatings,
        exploreReels,
        realtimeTick,
        loading,
        reloadSiteData: loadSiteData,
      }}
    >
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside SiteProvider');
  return ctx;
}
