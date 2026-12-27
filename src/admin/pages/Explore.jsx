import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Film,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { parseInstagramReelUrl } from '../../../shared/index.js';
import { ReelPlayerModal } from '../../components/explore/ReelPlayerModal.jsx';
import { runtimeConfig } from '../../config/runtime.js';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';
import { prepareImageForUpload } from '../utils/imageUpload.js';

const EMPTY_FORM = {
  url: '',
  title: '',
  titleTe: '',
  coverImageUrl: '',
  sortOrder: 0,
};

function makeReelId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `reel_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function Explore() {
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(null);
  const [uploadedCoverAck, setUploadedCoverAck] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [previewIdx, setPreviewIdx] = useState(-1);

  const loadReels = async () => {
    setLoading(true);
    try {
      const res = await adminApi.get('/site-settings');
      const items = res.data?.data?.settings?.explore_reels?.items || [];
      setReels(
        items
          .slice()
          .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0))
      );
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReels();
  }, []);

  const persistReels = async (nextItems, message) => {
    const sorted = nextItems
      .slice()
      .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0));
    await adminApi.patch('/admin/site-settings', {
      key: 'explore_reels',
      value: { items: sorted },
    });
    setReels(sorted);
    if (message) {
      setStatusMsg(message);
      setTimeout(() => setStatusMsg(''), 3500);
    }
  };

  const uploadCover = async (file, slot) => {
    if (!file) return '';
    setUploadingCover(slot);
    setErrorMsg('');
    try {
      const prepared = await prepareImageForUpload(file);
      const fd = new FormData();
      fd.append('file', prepared);
      fd.append('folder', 'explore');
      const res = await adminApi.post('/admin/site-media', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.publicUrl || '';
      setUploadedCoverAck(slot);
      setTimeout(() => setUploadedCoverAck((curr) => (curr === slot ? null : curr)), 4000);
      return url;
    } catch (err) {
      setErrorMsg(err.message);
      return '';
    } finally {
      setUploadingCover(null);
    }
  };

  const parsedNewUrl = useMemo(() => parseInstagramReelUrl(form.url), [form.url]);
  const parsedEditUrl = useMemo(
    () => (editing ? parseInstagramReelUrl(editing.url) : null),
    [editing]
  );

  const resolveUrlForSave = async (rawUrl) => {
    const clientParsed = parseInstagramReelUrl(rawUrl);
    if (!clientParsed.isValid) {
      throw new Error(
        'Please enter a valid Instagram Reel, Post, or Share URL (e.g. https://www.instagram.com/reel/...).'
      );
    }

    try {
      const res = await adminApi.post('/admin/explore/resolve', {
        url: clientParsed.inputUrl || rawUrl,
      });
      const resolved = res.data?.data;
      if (resolved?.isValid && resolved.embedUrl) {
        return resolved;
      }
    } catch {
      // Fallback to client-parsed details if resolver is unreachable
    }

    if (clientParsed.isShareLink || !clientParsed.embedUrl) {
      throw new Error(
        'Could not resolve this Instagram /share/ link automatically. Please open the reel in browser and copy its direct /reel/... link.'
      );
    }
    return clientParsed;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!parsedNewUrl.isValid) {
      setErrorMsg('Please enter a valid Instagram Reel, Post, or Share URL.');
      return;
    }

    setSaving(true);
    try {
      const resolved = await resolveUrlForSave(form.url);
      const newReel = {
        id: makeReelId(),
        url: resolved.cleanUrl,
        cleanUrl: resolved.cleanUrl,
        embedUrl: resolved.embedUrl,
        shortcode: resolved.shortcode,
        title: form.title.trim() || resolved.title || '',
        titleTe: form.titleTe.trim(),
        coverImageUrl: form.coverImageUrl.trim(),
        sortOrder: Number(form.sortOrder || reels.length + 1),
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      await persistReels([...reels, newReel], 'Instagram Reel added to Explore');
      setForm({ ...EMPTY_FORM, sortOrder: reels.length + 2 });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setErrorMsg('');
    if (!parsedEditUrl?.isValid) {
      setErrorMsg('Please enter a valid Instagram Reel, Post, or Share URL.');
      return;
    }

    setSaving(true);
    try {
      const resolved = await resolveUrlForSave(editing.url);
      const next = reels.map((item) =>
        item.id === editing.id
          ? {
              ...item,
              url: resolved.cleanUrl,
              cleanUrl: resolved.cleanUrl,
              embedUrl: resolved.embedUrl,
              shortcode: resolved.shortcode,
              title: editing.title.trim() || resolved.title || '',
              titleTe: editing.titleTe.trim(),
              coverImageUrl: editing.coverImageUrl.trim(),
              sortOrder: Number(editing.sortOrder || 0),
            }
          : item
      );
      await persistReels(next, 'Reel updated');
      setEditing(null);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (reel) => {
    try {
      const next = reels.map((r) =>
        r.id === reel.id ? { ...r, isActive: r.isActive === false } : r
      );
      await persistReels(next, 'Visibility updated');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDelete = async (reel) => {
    if (!window.confirm('Remove this Instagram Reel from Explore?')) return;
    try {
      const next = reels.filter((r) => r.id !== reel.id);
      await persistReels(next, 'Reel removed');
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Explore (Instagram Reels)</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Upload Instagram Reel URLs to display interactive reel cards on the Storefront Home &amp; Explore pages.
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

      {/* Add Instagram Reel Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#14213D]">Add Instagram Reel URL</h2>
          {form.url.trim() && (
            <span
              className={`text-xs font-semibold ${
                parsedNewUrl.isValid ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {parsedNewUrl.isValid
                ? parsedNewUrl.isShareLink
                  ? 'Instagram share link detected (will resolve on Add Reel)'
                  : `Valid Instagram link (${parsedNewUrl.shortcode})`
                : 'Paste any instagram.com/reel/... or /share/... link'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            required
            placeholder="Instagram Reel URL * (https://www.instagram.com/reel/...)"
            value={form.url}
            onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm lg:col-span-2"
          />
          <input
            placeholder="Reel Title / Caption (EN)"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            placeholder="Title (Telugu, optional)"
            value={form.titleTe}
            onChange={(e) => setForm((p) => ({ ...p, titleTe: e.target.value }))}
            className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <div className="flex flex-col gap-1">
            <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-xs font-semibold text-[#14213D] hover:border-[#14213D]">
              <Upload size={14} />
              {uploadingCover === 'new' ? 'Uploading...' : 'Cover (Optional)'}
              <input
                type="file"
                accept="image/*"
                disabled={uploadingCover === 'new'}
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  const url = await uploadCover(file, 'new');
                  if (url) setForm((p) => ({ ...p, coverImageUrl: url }));
                }}
              />
            </label>
            {(uploadedCoverAck === 'new' || form.coverImageUrl) && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 size={12} />
                {uploadedCoverAck === 'new' ? 'Cover uploaded' : 'Cover attached'}
              </span>
            )}
          </div>
          <Button type="submit" loading={saving} className="h-11">
            <Plus size={16} /> Add Reel
          </Button>
        </div>
      </form>

      {/* Existing Reels */}
      <div className="rounded-[12px] border border-[#E5E7EB] bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#4B5563]">Loading reels...</div>
        ) : reels.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Film size={32} className="mx-auto text-[#C9A227]" />
            <p className="text-sm font-semibold text-[#14213D]">No Instagram Reels added yet</p>
            <p className="text-xs text-[#4B5563]">
              Paste an Instagram Reel URL above to showcase it in the Storefront Explore section.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {reels.map((r, idx) => (
              <div key={r.id || idx} className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="flex items-center gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => setPreviewIdx(idx)}
                    title="Preview Reel"
                    className="group relative h-20 w-14 shrink-0 overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-[#14213D] cursor-pointer"
                  >
                    {r.coverImageUrl || r.cleanUrl || r.url ? (
                      <img
                        src={
                          r.coverImageUrl ||
                          `${runtimeConfig.apiBaseUrl}/explore-reels/thumbnail?url=${encodeURIComponent(
                            r.cleanUrl || r.url
                          )}`
                        }
                        alt={r.title || 'Reel cover'}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#C9A227]">
                        <Film size={18} />
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Play size={16} className="fill-white text-white" />
                    </div>
                  </button>

                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-semibold text-[#14213D]">
                      {r.title || 'Nandini Opticals Reel'}
                      {r.titleTe && (
                        <span className="ml-2 text-xs font-normal text-[#4B5563]">
                          ({r.titleTe})
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-[#4B5563] max-w-md">{r.cleanUrl || r.url}</p>
                    <p className="text-[11px] text-[#4B5563]">Order: {r.sortOrder ?? 0}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPreviewIdx(idx)}>
                    <Play size={13} /> Play
                  </Button>
                  <a
                    href={r.cleanUrl || r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-[#E5E7EB] px-3 text-xs font-medium text-[#14213D] hover:bg-[#F7F8FA]"
                  >
                    <ExternalLink size={13} /> Link
                  </a>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setEditing({
                        id: r.id,
                        url: r.cleanUrl || r.url || '',
                        title: r.title || '',
                        titleTe: r.titleTe || '',
                        coverImageUrl: r.coverImageUrl || '',
                        sortOrder: r.sortOrder ?? 0,
                      })
                    }
                  >
                    <Pencil size={13} /> Edit
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(r)}
                    className="cursor-pointer"
                  >
                    <Badge tone={r.isActive !== false ? 'success' : 'neutral'}>
                      {r.isActive !== false ? 'Visible' : 'Hidden'}
                    </Badge>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-[8px] cursor-pointer"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Reel Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/50 p-4">
          <div className="w-full max-w-lg rounded-[12px] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h2 className="text-lg font-bold text-[#14213D]">Edit Instagram Reel</h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditSave} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Instagram Reel URL *
                </label>
                <input
                  required
                  value={editing.url}
                  onChange={(e) => setEditing((p) => ({ ...p, url: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Title (EN)</label>
                  <input
                    value={editing.title}
                    onChange={(e) => setEditing((p) => ({ ...p, title: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Title (Telugu)</label>
                  <input
                    value={editing.titleTe}
                    onChange={(e) => setEditing((p) => ({ ...p, titleTe: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">
                  Cover Image (Optional)
                </label>
                <div className="mt-1 flex items-center gap-3">
                  <input
                    placeholder="Cover image URL"
                    value={editing.coverImageUrl}
                    onChange={(e) => setEditing((p) => ({ ...p, coverImageUrl: e.target.value }))}
                    className="h-11 flex-1 rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                  <label className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-xs font-semibold text-[#14213D]">
                    <Upload size={14} /> {uploadingCover === 'edit' ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingCover === 'edit'}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        const url = await uploadCover(file, 'edit');
                        if (url) setEditing((p) => ({ ...p, coverImageUrl: url }));
                      }}
                    />
                  </label>
                </div>
                {(editing.coverImageUrl || uploadedCoverAck === 'edit') && (
                  <div className="mt-2 flex items-center gap-3">
                    {editing.coverImageUrl && (
                      <div className="h-16 w-12 overflow-hidden rounded-[6px] border border-[#E5E7EB] bg-[#F7F8FA]">
                        <img
                          src={editing.coverImageUrl}
                          alt="Reel cover"
                          className="h-full w-full object-cover object-center"
                        />
                      </div>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={14} />
                      {uploadedCoverAck === 'edit' ? 'Cover image uploaded' : 'Cover attached'}
                    </span>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">Sort Order</label>
                <input
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) => setEditing((p) => ({ ...p, sortOrder: Number(e.target.value) }))}
                  className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReelPlayerModal
        reels={reels}
        activeIndex={previewIdx}
        onClose={() => setPreviewIdx(-1)}
        onSelectIndex={setPreviewIdx}
      />
    </div>
  );
}
