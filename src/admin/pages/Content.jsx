import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Content() {
  const [announcement, setAnnouncement] = useState({ enabled: true, text: '', textTe: '' });
  const [festival, setFestival] = useState({ enabled: false, title: '', titleTe: '', description: '', ctaLabel: 'Explore Frames', ctaLink: '/products' });
  const [hero, setHero] = useState({ title: '', titleTe: '', subtitle: '', subtitleTe: '', content: { badge: 'Since 2000', heroImageUrl: '' } });
  const [about, setAbout] = useState({ title: '', subtitle: '', content: { story: '', storyTe: '', mission: '', commitment: '', storeImageUrl: '', teamImageUrl: '' } });
  const [policies, setPolicies] = useState({ privacyPolicy: '', termsConditions: '' });
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    adminApi.get('/site-settings').then((res) => {
      const s = res.data?.data?.settings || {};
      const sec = res.data?.data?.sections || {};
      if (s.announcement) setAnnouncement(s.announcement);
      if (s.festival_banner) setFestival(s.festival_banner);
      if (s.policies) setPolicies(s.policies);
      if (sec.hero) {
        setHero({
          title: sec.hero.title || '',
          titleTe: sec.hero.title_te || '',
          subtitle: sec.hero.subtitle || '',
          subtitleTe: sec.hero.subtitle_te || '',
          content: sec.hero.content || {},
        });
      }
      if (sec.about) {
        setAbout({
          title: sec.about.title || '',
          subtitle: sec.about.subtitle || '',
          content: sec.about.content || {},
        });
      }
    });
  }, []);

  const uploadMedia = async (file, folder) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', folder);
    const res = await adminApi.post('/admin/site-media', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data?.publicUrl;
  };

  const showSaved = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Website Content Manager</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Update homepage hero, announcement bar, About Us story, store photos, and policy pages live.
          </p>
        </div>
        {statusMsg && (
          <span className="rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-700">
            {statusMsg}
          </span>
        )}
      </div>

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
          onClick={async () => {
            await adminApi.patch('/admin/site-settings', { key: 'announcement', value: announcement });
            showSaved('Announcement updated');
          }}
        >
          Save Announcement
        </Button>
      </section>

      {/* Hero Section */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#14213D]">Hero Banner</h2>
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
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#14213D]">
            <Upload size={15} /> Upload Hero Eyewear Image
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const url = await uploadMedia(file, 'hero');
                setHero((p) => ({ ...p, content: { ...p.content, heroImageUrl: url } }));
              }}
            />
          </label>
          {hero.content?.heroImageUrl && (
            <span className="text-xs text-emerald-700">Hero image attached</span>
          )}
        </div>
        <Button
          size="sm"
          onClick={async () => {
            await adminApi.patch('/admin/homepage-sections/hero', hero);
            showSaved('Hero section updated');
          }}
        >
          Save Hero Section
        </Button>
      </section>

      {/* Festival Banner */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#14213D]">Festival Promotional Banner</h2>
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
          onClick={async () => {
            await adminApi.patch('/admin/site-settings', { key: 'festival_banner', value: festival });
            showSaved('Festival banner saved');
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

        <div className="flex flex-wrap gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#14213D]">
            <Upload size={15} /> Upload Store Photo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const url = await uploadMedia(file, 'store');
                setAbout((p) => ({ ...p, content: { ...p.content, storeImageUrl: url } }));
              }}
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#14213D]">
            <Upload size={15} /> Upload Team Photo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const url = await uploadMedia(file, 'team');
                setAbout((p) => ({ ...p, content: { ...p.content, teamImageUrl: url } }));
              }}
            />
          </label>
        </div>

        <Button
          size="sm"
          onClick={async () => {
            await adminApi.patch('/admin/homepage-sections/about', about);
            showSaved('About Us updated');
          }}
        >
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
          onClick={async () => {
            await adminApi.patch('/admin/site-settings', { key: 'policies', value: policies });
            showSaved('Policies saved');
          }}
        >
          Save Policies
        </Button>
      </section>
    </div>
  );
}
