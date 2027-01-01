import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '../../ui/index.js';
import { normalizeFramedMedia } from '../../utils/mediaFrame.js';
import { ImageFrameEditor } from '../components/ImageFrameEditor.jsx';
import { adminApi } from '../services/api.js';
import { prepareImageForUpload } from '../utils/imageUpload.js';

const MAX_HERO_SLIDES = 5;
const MAX_OFFER_SLIDES = 4;

function buildEmptyOfferSlide() {
  return {
    id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    badge: '',
    title: '',
    subtitle: '',
    ctaLabel: 'Shop Offer',
    ctaLink: '/products',
    image: normalizeFramedMedia(''),
  };
}

export default function Content() {
  const [announcement, setAnnouncement] = useState({ enabled: true, text: '', textTe: '' });
  const [offerBanners, setOfferBanners] = useState({
    enabled: false,
    autoplayMs: 4000,
    slides: [buildEmptyOfferSlide()],
  });
  const [festival, setFestival] = useState({
    enabled: false,
    title: '',
    titleTe: '',
    description: '',
    ctaLabel: 'Explore Frames',
    ctaLink: '/products',
  });
  const [hero, setHero] = useState({
    title: '',
    titleTe: '',
    subtitle: '',
    subtitleTe: '',
    content: {
      badge: 'Since 2001',
      heroImageUrl: '',
      heroImages: [normalizeFramedMedia('')],
    },
  });
  const [about, setAbout] = useState({
    title: '',
    subtitle: '',
    content: {
      story: '',
      storyTe: '',
      mission: '',
      commitment: '',
      storeImageUrl: '',
      storeImageFrame: normalizeFramedMedia(''),
      teamImageUrl: '',
      teamImageFrame: normalizeFramedMedia(''),
    },
  });
  const [policies, setPolicies] = useState({ privacyPolicy: '', termsConditions: '' });
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [uploadedAck, setUploadedAck] = useState({});
  const [savingSection, setSavingSection] = useState('');

  useEffect(() => {
    adminApi.get('/site-settings').then((res) => {
      const s = res.data?.data?.settings || {};
      const sec = res.data?.data?.sections || {};
      if (s.announcement) setAnnouncement(s.announcement);
      if (s.festival_banner) setFestival(s.festival_banner);
      if (s.policies) setPolicies(s.policies);

      if (s.offer_banners) {
        const slides = Array.isArray(s.offer_banners.slides) && s.offer_banners.slides.length > 0
          ? s.offer_banners.slides.slice(0, MAX_OFFER_SLIDES).map((sl) => ({
              ...buildEmptyOfferSlide(),
              ...sl,
              image: normalizeFramedMedia(sl.image || sl.imageUrl || ''),
            }))
          : [buildEmptyOfferSlide()];
        setOfferBanners({
          enabled: Boolean(s.offer_banners.enabled),
          autoplayMs: Number(s.offer_banners.autoplayMs || 4000),
          slides,
        });
      }

      if (sec.hero) {
        const content = sec.hero.content || {};
        const rawSlides = Array.isArray(content.heroImages) && content.heroImages.length > 0
          ? content.heroImages
          : content.heroImageUrl
          ? [content.heroImageUrl]
          : [''];
        setHero({
          title: sec.hero.title || '',
          titleTe: sec.hero.title_te || '',
          subtitle: sec.hero.subtitle || '',
          subtitleTe: sec.hero.subtitle_te || '',
          content: {
            ...content,
            heroImages: rawSlides.slice(0, MAX_HERO_SLIDES).map((item) => normalizeFramedMedia(item)),
          },
        });
      }

      if (sec.about) {
        const content = sec.about.content || {};
        setAbout({
          title: sec.about.title || '',
          subtitle: sec.about.subtitle || '',
          content: {
            ...content,
            storeImageFrame: normalizeFramedMedia(content.storeImageFrame || content.storeImageUrl || ''),
            teamImageFrame: normalizeFramedMedia(content.teamImageFrame || content.teamImageUrl || ''),
          },
        });
      }
    });
  }, []);

  const showSaved = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const uploadMedia = async (file, folder) => {
    const prepared = await prepareImageForUpload(file);
    const fd = new FormData();
    fd.append('file', prepared);
    fd.append('folder', folder);
    const res = await adminApi.post('/admin/site-media', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data?.publicUrl;
  };

  const handleUploadIntoEditor = async (slotKey, folder, file, applyUrl) => {
    if (!file) return;
    setUploadingSlot(slotKey);
    setErrorMsg('');
    try {
      const url = await uploadMedia(file, folder);
      if (!url) throw new Error('Image upload did not return a URL.');
      applyUrl(url);
      setUploadedAck((prev) => ({ ...prev, [slotKey]: `Uploaded "${file.name}"` }));
      showSaved('Image uploaded — click Save to publish');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploadingSlot(null);
    }
  };

  const heroSlides = hero.content?.heroImages || [];

  const updateHeroSlide = (idx, nextMedia) => {
    setHero((prev) => {
      const slides = [...(prev.content?.heroImages || [])];
      slides[idx] = normalizeFramedMedia(nextMedia);
      const firstValid = slides.find((s) => s?.url)?.url || '';
      return {
        ...prev,
        content: {
          ...prev.content,
          heroImages: slides,
          heroImageUrl: firstValid,
        },
      };
    });
  };

  const removeHeroSlide = (idx) => {
    setHero((prev) => {
      const filtered = (prev.content?.heroImages || []).filter((_, i) => i !== idx);
      const slides = filtered.length > 0 ? filtered : [normalizeFramedMedia('')];
      const firstValid = slides.find((s) => s?.url)?.url || '';
      return {
        ...prev,
        content: {
          ...prev.content,
          heroImages: slides,
          heroImageUrl: firstValid,
        },
      };
    });
  };

  const updateOfferSlide = (idx, patch) => {
    setOfferBanners((prev) => {
      const slides = [...prev.slides];
      slides[idx] = { ...slides[idx], ...patch };
      return { ...prev, slides };
    });
  };

  const saveHeroSection = async () => {
    setSavingSection('hero');
    setErrorMsg('');
    try {
      const cleanedSlides = (hero.content?.heroImages || [])
        .map((s) => normalizeFramedMedia(s))
        .filter((s) => Boolean(s.url));

      const payload = {
        ...hero,
        content: {
          ...hero.content,
          heroImages: cleanedSlides,
          heroImageUrl: cleanedSlides[0]?.url || '',
        },
      };
      await adminApi.patch('/admin/homepage-sections/hero', payload);
      showSaved('Hero 5-image showcase saved');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSavingSection('');
    }
  };

  const saveOfferBanners = async () => {
    setSavingSection('offers');
    setErrorMsg('');
    try {
      const cleanedSlides = offerBanners.slides
        .map((sl) => ({
          ...sl,
          image: normalizeFramedMedia(sl.image),
        }))
        .filter((sl) => sl.image.url || sl.title);

      await adminApi.patch('/admin/site-settings', {
        key: 'offer_banners',
        value: {
          enabled: offerBanners.enabled,
          autoplayMs: Number(offerBanners.autoplayMs || 4000),
          slides: cleanedSlides,
        },
      });
      showSaved('Top offer banner saved');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSavingSection('');
    }
  };

  const saveAboutSection = async () => {
    setSavingSection('about');
    setErrorMsg('');
    try {
      const storeFrame = normalizeFramedMedia(about.content?.storeImageFrame || about.content?.storeImageUrl);
      const teamFrame = normalizeFramedMedia(about.content?.teamImageFrame || about.content?.teamImageUrl);
      await adminApi.patch('/admin/homepage-sections/about', {
        ...about,
        content: {
          ...about.content,
          storeImageUrl: storeFrame.url,
          storeImageFrame: storeFrame,
          teamImageUrl: teamFrame.url,
          teamImageFrame: teamFrame,
        },
      });
      showSaved('About Us updated');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSavingSection('');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Website Content Manager</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Manage the top offer slider (up to 4 photos), Hero 5-image animation, external image links, frame adjustments, and store story live.
          </p>
        </div>
        {statusMsg && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={14} />
            {statusMsg}
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Announcement Bar */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#14213D]">Announcement Bar</h2>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={announcement.enabled}
              onChange={(e) => setAnnouncement((p) => ({ ...p, enabled: e.target.checked }))}
            />
            Enabled
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input
            placeholder="Announcement Text (EN)"
            value={announcement.text}
            onChange={(e) => setAnnouncement((p) => ({ ...p, text: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            placeholder="Announcement Text (Telugu)"
            value={announcement.textTe}
            onChange={(e) => setAnnouncement((p) => ({ ...p, textTe: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
        </div>
        <Button
          size="sm"
          loading={savingSection === 'announcement'}
          onClick={async () => {
            setSavingSection('announcement');
            try {
              await adminApi.patch('/admin/site-settings', { key: 'announcement', value: announcement });
              showSaved('Announcement updated');
            } finally {
              setSavingSection('');
            }
          }}
        >
          Save Announcement
        </Button>
      </section>

      {/* Top Home Offer Banner (3-4 Animated Offer Slides) */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#14213D]">
              <Sparkles size={18} className="text-[#C9A227]" />
              Top Homepage Offers Banner (Up to 4 Animated Photos)
            </h2>
            <p className="mt-0.5 text-xs text-[#4B5563]">
              Displays as a sleek animated offer strip at the very top of the Home page. Upload photos or paste external image links.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-[#14213D] cursor-pointer">
            <input
              type="checkbox"
              checked={offerBanners.enabled}
              onChange={(e) => setOfferBanners((p) => ({ ...p, enabled: e.target.checked }))}
            />
            Show Offer Strip on Home
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {offerBanners.slides.map((slide, idx) => (
            <div key={slide.id || idx} className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#14213D]">
                  Offer Slide {idx + 1}
                </span>
                {offerBanners.slides.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setOfferBanners((p) => ({
                        ...p,
                        slides: p.slides.filter((_, i) => i !== idx),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                  >
                    <Trash2 size={13} /> Remove Slide
                  </button>
                )}
              </div>

              <ImageFrameEditor
                label={`Offer Photo ${idx + 1} (80% Wide Offer Banner)`}
                value={slide.image}
                aspectClass="aspect-[21/6]"
                uploading={uploadingSlot === `offer-${idx}`}
                ackText={uploadedAck[`offer-${idx}`] || ''}
                onChange={(nextMedia) => updateOfferSlide(idx, { image: nextMedia })}
                onUploadFile={(file) =>
                  handleUploadIntoEditor(`offer-${idx}`, 'offers', file, (url) =>
                    updateOfferSlide(idx, {
                      image: { ...normalizeFramedMedia(slide.image), url },
                    })
                  )
                }
                onRemove={() =>
                  updateOfferSlide(idx, {
                    image: normalizeFramedMedia(''),
                  })
                }
              />

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  placeholder="Optional Badge (e.g. 20% OFF)"
                  value={slide.badge || ''}
                  onChange={(e) => updateOfferSlide(idx, { badge: e.target.value })}
                  className="h-9 rounded-[8px] border border-[#E5E7EB] px-3 text-xs"
                />
                <input
                  placeholder="Optional Title (leave blank if text is in photo)"
                  value={slide.title || ''}
                  onChange={(e) => updateOfferSlide(idx, { title: e.target.value })}
                  className="h-9 rounded-[8px] border border-[#E5E7EB] px-3 text-xs"
                />
                <input
                  placeholder="Button Text (e.g. Shop Offer)"
                  value={slide.ctaLabel || ''}
                  onChange={(e) => updateOfferSlide(idx, { ctaLabel: e.target.value })}
                  className="h-9 rounded-[8px] border border-[#E5E7EB] px-3 text-xs"
                />
                <input
                  placeholder="Button Link (e.g. /products)"
                  value={slide.ctaLink || ''}
                  onChange={(e) => updateOfferSlide(idx, { ctaLink: e.target.value })}
                  className="h-9 rounded-[8px] border border-[#E5E7EB] px-3 text-xs"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {offerBanners.slides.length < MAX_OFFER_SLIDES && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setOfferBanners((p) => ({
                  ...p,
                  slides: [...p.slides, buildEmptyOfferSlide()],
                }))
              }
            >
              <Plus size={15} /> Add Offer Slide ({offerBanners.slides.length}/{MAX_OFFER_SLIDES})
            </Button>
          )}
          <Button size="sm" loading={savingSection === 'offers'} onClick={saveOfferBanners}>
            Save Top Offer Banner
          </Button>
        </div>
      </section>

      {/* Hero Section with 5-Image Animation & Frame Adjuster */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-[#14213D]">
            Hero Banner &amp; 5-Image Animation Showcase
          </h2>
          <p className="mt-0.5 text-xs text-[#4B5563]">
            Upload up to 5 eyewear showcase photos (or paste external image links) and adjust each photo inside the 4:3 website frame. They animate automatically on the Home page.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input
            placeholder="Hero Heading (EN)"
            value={hero.title}
            onChange={(e) => setHero((p) => ({ ...p, title: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            placeholder="Hero Heading (Telugu)"
            value={hero.titleTe}
            onChange={(e) => setHero((p) => ({ ...p, titleTe: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Hero Subtext (EN)"
            value={hero.subtitle}
            onChange={(e) => setHero((p) => ({ ...p, subtitle: e.target.value }))}
            className="rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Hero Subtext (Telugu)"
            value={hero.subtitleTe}
            onChange={(e) => setHero((p) => ({ ...p, subtitleTe: e.target.value }))}
            className="rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {heroSlides.map((slideMedia, idx) => (
            <ImageFrameEditor
              key={idx}
              label={`Hero Animation Slide ${idx + 1}`}
              value={slideMedia}
              aspectClass="aspect-[4/3]"
              uploading={uploadingSlot === `hero-${idx}`}
              ackText={uploadedAck[`hero-${idx}`] || ''}
              onChange={(nextMedia) => updateHeroSlide(idx, nextMedia)}
              onUploadFile={(file) =>
                handleUploadIntoEditor(`hero-${idx}`, 'hero', file, (url) =>
                  updateHeroSlide(idx, { ...normalizeFramedMedia(slideMedia), url })
                )
              }
              onRemove={() => removeHeroSlide(idx)}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {heroSlides.length < MAX_HERO_SLIDES && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setHero((p) => ({
                  ...p,
                  content: {
                    ...p.content,
                    heroImages: [...(p.content?.heroImages || []), normalizeFramedMedia('')],
                  },
                }))
              }
            >
              <Plus size={15} /> Add Hero Slide ({heroSlides.length}/{MAX_HERO_SLIDES})
            </Button>
          )}
          <Button size="sm" loading={savingSection === 'hero'} onClick={saveHeroSection}>
            Save Hero Section
          </Button>
        </div>
      </section>

      {/* Festival Banner */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#14213D]">Festival Text Banner</h2>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={festival.enabled}
              onChange={(e) => setFestival((p) => ({ ...p, enabled: e.target.checked }))}
            />
            Show Banner
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input
            placeholder="Festival Title (EN)"
            value={festival.title}
            onChange={(e) => setFestival((p) => ({ ...p, title: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            placeholder="Offer Description"
            value={festival.description}
            onChange={(e) => setFestival((p) => ({ ...p, description: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
        </div>
        <Button
          size="sm"
          loading={savingSection === 'festival'}
          onClick={async () => {
            setSavingSection('festival');
            try {
              await adminApi.patch('/admin/site-settings', { key: 'festival_banner', value: festival });
              showSaved('Festival banner saved');
            } finally {
              setSavingSection('');
            }
          }}
        >
          Save Festival Banner
        </Button>
      </section>

      {/* About Us & Store/Team Photos */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#14213D]">About Us Story &amp; Store Photos</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <textarea
            rows={4}
            placeholder="Brand Story (EN)"
            value={about.content?.story || ''}
            onChange={(e) =>
              setAbout((p) => ({ ...p, content: { ...p.content, story: e.target.value } }))
            }
            className="rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
          />
          <textarea
            rows={4}
            placeholder="Brand Story (Telugu)"
            value={about.content?.storyTe || ''}
            onChange={(e) =>
              setAbout((p) => ({ ...p, content: { ...p.content, storyTe: e.target.value } }))
            }
            className="rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Our Mission"
            value={about.content?.mission || ''}
            onChange={(e) =>
              setAbout((p) => ({ ...p, content: { ...p.content, mission: e.target.value } }))
            }
            className="rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Our Commitment"
            value={about.content?.commitment || ''}
            onChange={(e) =>
              setAbout((p) => ({ ...p, content: { ...p.content, commitment: e.target.value } }))
            }
            className="rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ImageFrameEditor
            label="Store Photo"
            value={about.content?.storeImageFrame || about.content?.storeImageUrl || ''}
            aspectClass="aspect-[4/3]"
            uploading={uploadingSlot === 'store'}
            ackText={uploadedAck.store || ''}
            onChange={(nextMedia) =>
              setAbout((p) => ({
                ...p,
                content: {
                  ...p.content,
                  storeImageUrl: nextMedia.url,
                  storeImageFrame: nextMedia,
                },
              }))
            }
            onUploadFile={(file) =>
              handleUploadIntoEditor('store', 'store', file, (url) =>
                setAbout((p) => ({
                  ...p,
                  content: {
                    ...p.content,
                    storeImageUrl: url,
                    storeImageFrame: {
                      ...normalizeFramedMedia(p.content?.storeImageFrame || p.content?.storeImageUrl),
                      url,
                    },
                  },
                }))
              )
            }
            onRemove={() =>
              setAbout((p) => ({
                ...p,
                content: {
                  ...p.content,
                  storeImageUrl: '',
                  storeImageFrame: normalizeFramedMedia(''),
                },
              }))
            }
          />

          <ImageFrameEditor
            label="Team Photo"
            value={about.content?.teamImageFrame || about.content?.teamImageUrl || ''}
            aspectClass="aspect-[4/3]"
            uploading={uploadingSlot === 'team'}
            ackText={uploadedAck.team || ''}
            onChange={(nextMedia) =>
              setAbout((p) => ({
                ...p,
                content: {
                  ...p.content,
                  teamImageUrl: nextMedia.url,
                  teamImageFrame: nextMedia,
                },
              }))
            }
            onUploadFile={(file) =>
              handleUploadIntoEditor('team', 'team', file, (url) =>
                setAbout((p) => ({
                  ...p,
                  content: {
                    ...p.content,
                    teamImageUrl: url,
                    teamImageFrame: {
                      ...normalizeFramedMedia(p.content?.teamImageFrame || p.content?.teamImageUrl),
                      url,
                    },
                  },
                }))
              )
            }
            onRemove={() =>
              setAbout((p) => ({
                ...p,
                content: {
                  ...p.content,
                  teamImageUrl: '',
                  teamImageFrame: normalizeFramedMedia(''),
                },
              }))
            }
          />
        </div>

        <Button size="sm" loading={savingSection === 'about'} onClick={saveAboutSection}>
          Save About Us Content
        </Button>
      </section>

      {/* Policy Pages */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#14213D]">Policy Pages</h2>
        <textarea
          rows={3}
          placeholder="Privacy Policy"
          value={policies.privacyPolicy}
          onChange={(e) => setPolicies((p) => ({ ...p, privacyPolicy: e.target.value }))}
          className="w-full rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
        />
        <textarea
          rows={3}
          placeholder="Terms & Conditions"
          value={policies.termsConditions}
          onChange={(e) => setPolicies((p) => ({ ...p, termsConditions: e.target.value }))}
          className="w-full rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
        />
        <Button
          size="sm"
          loading={savingSection === 'policies'}
          onClick={async () => {
            setSavingSection('policies');
            try {
              await adminApi.patch('/admin/site-settings', { key: 'policies', value: policies });
              showSaved('Policies saved');
            } finally {
              setSavingSection('');
            }
          }}
        >
          Save Policies
        </Button>
      </section>
    </div>
  );
}
