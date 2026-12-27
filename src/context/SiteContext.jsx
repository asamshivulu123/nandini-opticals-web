import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BUSINESS_INFO } from '../../shared/index.js';
import { api } from '../services/api.js';
import { isSupabaseReady, supabase } from '../services/supabase.js';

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
      'Serving Sircilla with precision eyewear, personalized lenses, and attentive eye care since 2000.',
  },
  announcement: {
    enabled: true,
    text: 'Since 2000 | 25+ Years of Trusted Eye Care in Sircilla',
    textTe: '2000 నుండి | సిరిసిల్లలో 25+ సంవత్సరాల నమ్మకమైన కంటి సంరక్షణ',
  },
  festival_banner: { enabled: false },
  explore_reels: { items: [] },
  policies: {
    privacyPolicy:
      'Nandini Opticals respects your privacy. Customer details and prescriptions are stored securely and used solely to prepare and verify your optical order.',
    termsConditions:
      'All orders placed on this site are enquiries confirmed manually by Nandini Opticals via WhatsApp (+91 8142772048).',
  },
};

export function SiteProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [sections, setSections] = useState({});
  const [categories, setCategories] = useState([]);
  const [lensOptions, setLensOptions] = useState([]);
  const [coatings, setCoatings] = useState([]);
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadSiteData = useCallback(async () => {
    try {
      const [siteRes, catRes, lensRes] = await Promise.all([
        api.get('/site-settings'),
        api.get('/categories'),
        api.get('/lens-options'),
      ]);

      const fetchedSettings = siteRes.data?.data?.settings || {};
      setSettings({
        business: { ...DEFAULT_SETTINGS.business, ...(fetchedSettings.business || {}) },
        announcement: { ...DEFAULT_SETTINGS.announcement, ...(fetchedSettings.announcement || {}) },
        festival_banner: {
          ...DEFAULT_SETTINGS.festival_banner,
          ...(fetchedSettings.festival_banner || {}),
        },
        explore_reels: {
          ...DEFAULT_SETTINGS.explore_reels,
          ...(fetchedSettings.explore_reels || {}),
        },
        policies: { ...DEFAULT_SETTINGS.policies, ...(fetchedSettings.policies || {}) },
      });
      setSections(siteRes.data?.data?.sections || {});
      setCategories(catRes.data?.data || []);
      setLensOptions(lensRes.data?.data?.lensOptions || []);
      setCoatings(lensRes.data?.data?.coatings || []);
    } catch {
      // Fall back to defaults cleanly
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSiteData();
  }, [loadSiteData]);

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
        loadSiteData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'homepage_sections' }, () => {
        loadSiteData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
        loadSiteData();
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

  return (
    <SiteContext.Provider
      value={{
        settings,
        sections,
        categories,
        lensOptions,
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
