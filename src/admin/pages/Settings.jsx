import React, { useEffect, useState } from 'react';
import { Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Settings() {
  const [biz, setBiz] = useState({
    storeName: 'Nandini Opticals',
    whatsappNumber: '+91 8179103796',
    whatsappDigits: '918179103796',
    email: '',
    address: '',
    timings: '',
    instagramUrl: '',
    googleMapsUrl: '',
    googleMapsEmbedUrl: '',
    footerDescription: '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    adminApi.get('/site-settings').then((res) => {
      const b = res.data?.data?.settings?.business;
      if (b) setBiz((prev) => ({ ...prev, ...b }));
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await adminApi.patch('/admin/site-settings', { key: 'business', value: biz });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Business Information Settings</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Configure store address, timings, Instagram, Google Maps, and WhatsApp details.
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#14213D]">WhatsApp Number</label>
            <input
              value={biz.whatsappNumber}
              onChange={(e) => setBiz((p) => ({ ...p, whatsappNumber: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#14213D]">WhatsApp Digits (wa.me)</label>
            <input
              value={biz.whatsappDigits}
              onChange={(e) => setBiz((p) => ({ ...p, whatsappDigits: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#14213D]">Store Email</label>
            <input
              value={biz.email}
              onChange={(e) => setBiz((p) => ({ ...p, email: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#14213D]">Store Timings</label>
            <input
              value={biz.timings}
              onChange={(e) => setBiz((p) => ({ ...p, timings: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#14213D]">Store Street Address</label>
          <textarea
            rows={2}
            value={biz.address}
            onChange={(e) => setBiz((p) => ({ ...p, address: e.target.value }))}
            className="mt-1 w-full rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#14213D]">Instagram URL</label>
            <input
              value={biz.instagramUrl}
              onChange={(e) => setBiz((p) => ({ ...p, instagramUrl: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#14213D]">Google Maps Link</label>
            <input
              value={biz.googleMapsUrl}
              onChange={(e) => setBiz((p) => ({ ...p, googleMapsUrl: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#14213D]">Google Maps Embed URL (iframe src)</label>
          <input
            value={biz.googleMapsEmbedUrl}
            onChange={(e) => setBiz((p) => ({ ...p, googleMapsEmbedUrl: e.target.value }))}
            className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#14213D]">Footer Description</label>
          <textarea
            rows={2}
            value={biz.footerDescription}
            onChange={(e) => setBiz((p) => ({ ...p, footerDescription: e.target.value }))}
            className="mt-1 w-full rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
          />
        </div>

        {saved && (
          <p className="text-sm font-medium text-emerald-700">
            Settings saved and synced to the storefront!
          </p>
        )}

        <Button type="submit" loading={saving}>
          Save Settings
        </Button>
      </form>
    </div>
  );
}
