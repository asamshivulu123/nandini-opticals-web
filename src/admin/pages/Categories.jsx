import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({ name: '', nameTe: '', description: '', imageUrl: '', sortOrder: 0 });
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const load = () => {
    adminApi
      .get('/admin/categories')
      .then((res) => setCategories(res.data?.data || []))
      .catch((err) => setErrorMsg(err.message));
  };

  useEffect(() => {
    load();
  }, []);

  const uploadCategoryImage = async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', 'categories');
    const res = await adminApi.post('/admin/site-media', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data?.publicUrl || '';
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      await adminApi.post('/admin/categories', form);
      setForm({ name: '', nameTe: '', description: '', imageUrl: '', sortOrder: 0 });
      setStatusMsg('Category added');
      setTimeout(() => setStatusMsg(''), 3000);
      load();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRowImageUpload = async (category, file) => {
    if (!file) return;
    setUploadingId(category.id);
    setErrorMsg('');
    try {
      const publicUrl = await uploadCategoryImage(file);
      await adminApi.patch(`/admin/categories/${category.id}`, { imageUrl: publicUrl });
      setStatusMsg(`Updated cover image for ${category.name}`);
      setTimeout(() => setStatusMsg(''), 3000);
      load();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploadingId(null);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setErrorMsg('');
    try {
      await adminApi.patch(`/admin/categories/${editing.id}`, {
        name: editing.name,
        nameTe: editing.nameTe,
        description: editing.description,
        imageUrl: editing.imageUrl,
        sortOrder: Number(editing.sortOrder || 0),
      });
      setEditing(null);
      setStatusMsg('Category updated');
      setTimeout(() => setStatusMsg(''), 3000);
      load();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c) => {
    await adminApi.patch(`/admin/categories/${c.id}`, { isActive: !c.is_active });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Categories &amp; Collection Covers</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Upload cover images for your collections to display in &ldquo;Explore Our Collections&rdquo; on the storefront homepage.
          </p>
        </div>
        {statusMsg && (
          <span className="rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-700">
            {statusMsg}
          </span>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Create New Category */}
      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 gap-3 rounded-[12px] border border-[#E5E7EB] bg-white p-5 sm:grid-cols-6"
      >
        <input
          required
          placeholder="Category Name (EN)"
          value={form.name}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
        />
        <input
          placeholder="Category Name (Telugu)"
          value={form.nameTe}
          onChange={(e) => setForm((p) => ({ ...p, nameTe: e.target.value }))}
          className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
        />
        <input
          placeholder="Cover Image URL (or upload)"
          value={form.imageUrl}
          onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
          className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
        />
        <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-xs font-semibold text-[#14213D] hover:bg-[#E5E7EB]/50">
          <Upload size={15} />
          {uploadingId === 'new' ? 'Uploading...' : 'Upload Cover'}
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setUploadingId('new');
              setErrorMsg('');
              try {
                const url = await uploadCategoryImage(file);
                setForm((p) => ({ ...p, imageUrl: url }));
              } catch (err) {
                setErrorMsg(err.message);
              } finally {
                setUploadingId(null);
              }
            }}
          />
        </label>
        <input
          type="number"
          placeholder="Sort Order"
          value={form.sortOrder}
          onChange={(e) => setForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))}
          className="h-11 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
        />
        <Button type="submit" loading={saving}>
          <Plus size={16} /> Add Category
        </Button>
      </form>

      {/* Existing Categories List */}
      <div className="rounded-[12px] border border-[#E5E7EB] bg-white divide-y divide-[#E5E7EB]">
        {categories.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-22 shrink-0 overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA]">
                {c.image_url ? (
                  <img
                    src={c.image_url}
                    alt={c.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center text-[#4B5563]">
                    <ImageIcon size={18} className="text-[#C9A227]" />
                    <span className="mt-0.5 text-[10px]">No cover</span>
                  </div>
                )}
              </div>
              <div>
                <p className="font-semibold text-[#14213D]">
                  {c.name}{' '}
                  {c.name_te && <span className="text-xs text-[#4B5563]">({c.name_te})</span>}
                </p>
                <p className="text-xs text-[#4B5563]">
                  Slug: {c.slug} · Order: {c.sort_order ?? 0}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-xs font-semibold text-[#14213D] hover:border-[#14213D]">
                <Upload size={14} className="text-[#C9A227]" />
                {uploadingId === c.id
                  ? 'Uploading...'
                  : c.image_url
                  ? 'Change Cover'
                  : 'Upload Cover'}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => {
                    handleRowImageUpload(c, e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setEditing({
                    id: c.id,
                    name: c.name || '',
                    nameTe: c.name_te || '',
                    description: c.description || '',
                    imageUrl: c.image_url || '',
                    sortOrder: c.sort_order ?? 0,
                  })
                }
              >
                <Pencil size={14} /> Edit
              </Button>

              <button type="button" onClick={() => toggleActive(c)} className="cursor-pointer">
                <Badge tone={c.is_active ? 'success' : 'neutral'}>
                  {c.is_active ? 'Active' : 'Hidden'}
                </Badge>
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (window.confirm('Delete category?')) {
                    try {
                      await adminApi.delete(`/admin/categories/${c.id}`);
                      load();
                    } catch (err) {
                      setErrorMsg(err.message);
                    }
                  }
                }}
                className="p-2 text-red-600 hover:bg-red-50 rounded-[8px] cursor-pointer"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit Category Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/50 p-4">
          <div className="w-full max-w-lg rounded-[12px] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h2 className="text-lg font-bold text-[#14213D]">Edit Category</h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleEditSave} className="mt-4 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">Name (EN) *</label>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">Name (Telugu)</label>
                <input
                  value={editing.nameTe}
                  onChange={(e) => setEditing((p) => ({ ...p, nameTe: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">Description</label>
                <textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1 w-full rounded-[10px] border border-[#E5E7EB] p-3"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14213D]">Cover Image</label>
                <div className="mt-1 flex items-center gap-3">
                  <input
                    placeholder="Image URL"
                    value={editing.imageUrl}
                    onChange={(e) => setEditing((p) => ({ ...p, imageUrl: e.target.value }))}
                    className="h-11 flex-1 rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                  <label className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-xs font-semibold text-[#14213D]">
                    <Upload size={14} /> Upload
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = await uploadCategoryImage(file);
                        setEditing((p) => ({ ...p, imageUrl: url }));
                      }}
                    />
                  </label>
                </div>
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
    </div>
  );
}
