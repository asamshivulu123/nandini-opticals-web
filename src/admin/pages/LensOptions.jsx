import React, { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { LENS_USAGES, formatINR, slugify } from '../../../shared/index.js';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function LensOptions() {
  const [lensUsages, setLensUsages] = useState(
    LENS_USAGES.map((u, idx) => ({
      id: u.id,
      defaultLabel: u.defaultLabel,
      defaultDesc: u.defaultDesc,
      showAddPd: Boolean(u.showAddPd),
      icon: u.icon || 'Eye',
      isActive: true,
      sortOrder: idx + 1,
    }))
  );
  const [newUsage, setNewUsage] = useState({
    label: '',
    description: '',
    showAddPd: false,
  });

  const [lensOptions, setLensOptions] = useState([]);
  const [lensDrafts, setLensDrafts] = useState({});
  const [statusMsg, setStatusMsg] = useState('');
  const [savingId, setSavingId] = useState(null);

  const [newLens, setNewLens] = useState({
    name: '',
    description: '',
    additionalPrice: 0,
    minPrice: '',
    maxPrice: '',
    whatsappMoreDetails: false,
    compatibleUsages: ['distance_vision', 'zero_power'],
  });

  const notify = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const load = () => {
    adminApi.get('/admin/lens-options').then((res) => {
      const payload = res.data?.data || {};
      const lenses = payload.lensOptions || [];
      setLensOptions(lenses);

      const lDrafts = {};
      for (const l of lenses) {
        lDrafts[l.id] = {
          name: l.name || '',
          nameTe: l.name_te || '',
          description: l.description || '',
          descriptionTe: l.description_te || '',
          features: l.features || [],
          compatibleUsages: Array.isArray(l.compatible_usages) ? l.compatible_usages : [],
          additionalPrice: Number(l.additional_price ?? 0),
          minPrice: l.min_price !== null && l.min_price !== undefined ? String(l.min_price) : '',
          maxPrice: l.max_price !== null && l.max_price !== undefined ? String(l.max_price) : '',
          whatsappMoreDetails: Boolean(l.whatsapp_more_details),
          isActive: l.is_active !== false,
          sortOrder: l.sort_order ?? 0,
        };
      }
      setLensDrafts(lDrafts);

      if (Array.isArray(payload.lensUsages) && payload.lensUsages.length > 0) {
        setLensUsages(payload.lensUsages);
      }
    });
  };

  useEffect(() => {
    load();
  }, []);

  const saveLensUsages = async (itemsToSave, msg = 'Lens usage options saved') => {
    setSavingId('usages');
    try {
      await adminApi.patch('/admin/site-settings', {
        key: 'lens_usages',
        value: { items: itemsToSave },
      });
      setLensUsages(itemsToSave);
      notify(msg);
    } finally {
      setSavingId(null);
    }
  };

  const handleAddUsage = async (e) => {
    e.preventDefault();
    const id = slugify(newUsage.label).replace(/-/g, '_');
    if (!id) return;
    const next = [
      ...lensUsages,
      {
        id,
        defaultLabel: newUsage.label.trim(),
        defaultDesc: newUsage.description.trim() || `${newUsage.label.trim()} optical lenses.`,
        showAddPd: Boolean(newUsage.showAddPd),
        icon: newUsage.showAddPd ? 'Layers' : 'Eye',
        isActive: true,
        sortOrder: lensUsages.length + 1,
      },
    ];
    await saveLensUsages(next, 'New lens usage added');
    setNewUsage({ label: '', description: '', showAddPd: false });
  };

  const saveLensOption = async (id) => {
    const draft = lensDrafts[id];
    if (!draft) return;
    setSavingId(id);
    try {
      await adminApi.patch(`/admin/lens-options/${id}`, {
        ...draft,
        additionalPrice: Number(draft.additionalPrice || 0),
        minPrice: draft.minPrice === '' ? null : Number(draft.minPrice),
        maxPrice: draft.maxPrice === '' ? null : Number(draft.maxPrice),
      });
      notify(`Updated "${draft.name}"`);
      load();
    } finally {
      setSavingId(null);
    }
  };

  const deleteLensOption = async (item) => {
    if (!window.confirm(`Delete lens option "${item.name}"?`)) return;
    await adminApi.delete(`/admin/lens-options/${item.id}`);
    notify(`Deleted "${item.name}"`);
    load();
  };

  const toggleDraftUsage = (lensId, usageId) => {
    setLensDrafts((prev) => {
      const curr = prev[lensId]?.compatibleUsages || [];
      const next = curr.includes(usageId)
        ? curr.filter((u) => u !== usageId)
        : [...curr, usageId];
      return { ...prev, [lensId]: { ...prev[lensId], compatibleUsages: next } };
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Lens Usages &amp; Types</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Manage lens usage categories, lens descriptions, fixed prices, and price ranges shown to customers.
          </p>
        </div>
        {statusMsg && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={14} /> {statusMsg}
          </span>
        )}
      </div>

      {/* 1. Lens Usage Options */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#14213D]">1. Lens Usage Options</h2>
            <p className="text-xs text-[#4B5563]">
              Default options are Distance Vision, Progressive, and Zero Power. Add or toggle additional usages here.
            </p>
          </div>
          <Button
            size="sm"
            loading={savingId === 'usages'}
            onClick={() => saveLensUsages(lensUsages)}
          >
            Save Usage Changes
          </Button>
        </div>

        <div className="divide-y divide-[#E5E7EB]">
          {lensUsages.map((usage, idx) => (
            <div key={usage.id} className="grid grid-cols-1 gap-3 py-3.5 md:grid-cols-12 md:items-center">
              <div className="md:col-span-3">
                <input
                  value={usage.defaultLabel || usage.label || ''}
                  onChange={(e) =>
                    setLensUsages((prev) =>
                      prev.map((u, i) => (i === idx ? { ...u, defaultLabel: e.target.value } : u))
                    )
                  }
                  className="h-10 w-full rounded-[8px] border border-[#E5E7EB] px-3 text-sm font-medium text-[#14213D]"
                />
              </div>
              <div className="md:col-span-5">
                <input
                  value={usage.defaultDesc || usage.description || ''}
                  onChange={(e) =>
                    setLensUsages((prev) =>
                      prev.map((u, i) => (i === idx ? { ...u, defaultDesc: e.target.value } : u))
                    )
                  }
                  className="h-10 w-full rounded-[8px] border border-[#E5E7EB] px-3 text-xs text-[#4B5563]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 md:col-span-4 md:justify-end">
                <label className="flex items-center gap-1.5 text-xs text-[#14213D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(usage.showAddPd)}
                    onChange={(e) =>
                      setLensUsages((prev) =>
                        prev.map((u, i) => (i === idx ? { ...u, showAddPd: e.target.checked } : u))
                      )
                    }
                  />
                  Show ADD &amp; PD
                </label>
                <label className="flex items-center gap-1.5 text-xs text-[#14213D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={usage.isActive !== false}
                    onChange={(e) =>
                      setLensUsages((prev) =>
                        prev.map((u, i) => (i === idx ? { ...u, isActive: e.target.checked } : u))
                      )
                    }
                  />
                  Active
                </label>
                {!['distance_vision', 'progressive_lenses', 'zero_power'].includes(usage.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = lensUsages.filter((_, i) => i !== idx);
                      saveLensUsages(next, 'Lens usage removed');
                    }}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-[8px] cursor-pointer"
                    aria-label="Delete usage"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddUsage}
          className="grid grid-cols-1 gap-3 border-t border-[#E5E7EB] pt-4 sm:grid-cols-4 sm:items-center"
        >
          <input
            required
            placeholder="New Usage Name (e.g. Reading Glasses)"
            value={newUsage.label}
            onChange={(e) => setNewUsage((p) => ({ ...p, label: e.target.value }))}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            placeholder="Short description"
            value={newUsage.description}
            onChange={(e) => setNewUsage((p) => ({ ...p, description: e.target.value }))}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <label className="flex items-center gap-2 text-xs text-[#14213D] cursor-pointer">
            <input
              type="checkbox"
              checked={newUsage.showAddPd}
              onChange={(e) => setNewUsage((p) => ({ ...p, showAddPd: e.target.checked }))}
            />
            Show ADD &amp; PD in Prescription
          </label>
          <Button type="submit" size="sm" loading={savingId === 'usages'}>
            <Plus size={15} /> Add Lens Usage
          </Button>
        </form>
      </section>

      {/* 2. Lens Types */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-5">
        <h2 className="text-lg font-semibold text-[#14213D]">2. Lens Types &amp; Pricing</h2>
        <div className="divide-y divide-[#E5E7EB]">
          {lensOptions.map((l) => {
            const draft = lensDrafts[l.id] || {};
            const hasRange =
              draft.minPrice !== '' &&
              draft.maxPrice !== '' &&
              Number(draft.maxPrice) > Number(draft.minPrice);
            return (
              <div key={l.id} className="space-y-3 py-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                  <div className="md:col-span-4 space-y-2">
                    <input
                      value={draft.name ?? l.name}
                      onChange={(e) =>
                        setLensDrafts((prev) => ({
                          ...prev,
                          [l.id]: { ...prev[l.id], name: e.target.value },
                        }))
                      }
                      className="h-10 w-full rounded-[8px] border border-[#E5E7EB] px-3 text-sm font-semibold text-[#14213D]"
                      placeholder="Lens name"
                    />
                    <textarea
                      rows={2}
                      value={draft.description ?? l.description}
                      onChange={(e) =>
                        setLensDrafts((prev) => ({
                          ...prev,
                          [l.id]: { ...prev[l.id], description: e.target.value },
                        }))
                      }
                      className="w-full rounded-[8px] border border-[#E5E7EB] p-2.5 text-xs text-[#4B5563]"
                      placeholder="Detailed lens description"
                    />
                  </div>

                  <div className="md:col-span-4 space-y-2">
                    <p className="text-xs font-semibold text-[#4B5563]">Show for Lens Usages:</p>
                    <div className="flex flex-wrap gap-2">
                      {lensUsages.map((u) => {
                        const checked = (draft.compatibleUsages || []).includes(u.id);
                        return (
                          <label
                            key={u.id}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs cursor-pointer ${
                              checked
                                ? 'border-[#14213D] bg-[#14213D]/5 text-[#14213D] font-medium'
                                : 'border-[#E5E7EB] text-[#4B5563]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDraftUsage(l.id, u.id)}
                            />
                            {u.defaultLabel || u.label}
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <label className="flex items-center gap-1.5 text-xs text-[#14213D] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.isActive !== false}
                          onChange={(e) =>
                            setLensDrafts((prev) => ({
                              ...prev,
                              [l.id]: { ...prev[l.id], isActive: e.target.checked },
                            }))
                          }
                        />
                        Active
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-[#14213D] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(draft.whatsappMoreDetails)}
                          onChange={(e) =>
                            setLensDrafts((prev) => ({
                              ...prev,
                              [l.id]: { ...prev[l.id], whatsappMoreDetails: e.target.checked },
                            }))
                          }
                        />
                        WhatsApp &ldquo;More Details&rdquo;
                      </label>
                    </div>
                  </div>

                  <div className="md:col-span-4 space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-[#4B5563]">
                          Price (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={draft.additionalPrice ?? 0}
                          onChange={(e) =>
                            setLensDrafts((prev) => ({
                              ...prev,
                              [l.id]: { ...prev[l.id], additionalPrice: e.target.value },
                            }))
                          }
                          className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] px-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#4B5563]">
                          Min Range
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 2500"
                          value={draft.minPrice ?? ''}
                          onChange={(e) =>
                            setLensDrafts((prev) => ({
                              ...prev,
                              [l.id]: { ...prev[l.id], minPrice: e.target.value },
                            }))
                          }
                          className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] px-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#4B5563]">
                          Max Range
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 3000"
                          value={draft.maxPrice ?? ''}
                          onChange={(e) =>
                            setLensDrafts((prev) => ({
                              ...prev,
                              [l.id]: { ...prev[l.id], maxPrice: e.target.value },
                            }))
                          }
                          className="mt-1 h-9 w-full rounded-[8px] border border-[#E5E7EB] px-2.5 text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Badge tone={draft.isActive !== false ? 'success' : 'neutral'}>
                        {hasRange
                          ? `${formatINR(draft.minPrice)} – ${formatINR(draft.maxPrice)}`
                          : formatINR(draft.additionalPrice || 0)}
                      </Badge>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          loading={savingId === l.id}
                          onClick={() => saveLensOption(l.id)}
                        >
                          Save
                        </Button>
                        <button
                          type="button"
                          onClick={() => deleteLensOption(l)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-[8px] cursor-pointer"
                          aria-label={`Delete ${l.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminApi.post('/admin/lens-options', {
              ...newLens,
              additionalPrice: Number(newLens.additionalPrice || 0),
              minPrice: newLens.minPrice === '' ? null : Number(newLens.minPrice),
              maxPrice: newLens.maxPrice === '' ? null : Number(newLens.maxPrice),
            });
            setNewLens({
              name: '',
              description: '',
              additionalPrice: 0,
              minPrice: '',
              maxPrice: '',
              whatsappMoreDetails: false,
              compatibleUsages: ['distance_vision', 'zero_power'],
            });
            notify('New lens option added');
            load();
          }}
          className="space-y-3 border-t border-[#E5E7EB] pt-5"
        >
          <p className="text-sm font-semibold text-[#14213D]">Add New Lens Type</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              required
              placeholder="New Lens Name"
              value={newLens.name}
              onChange={(e) => setNewLens((p) => ({ ...p, name: e.target.value }))}
              className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
            />
            <input
              placeholder="Detailed description"
              value={newLens.description}
              onChange={(e) => setNewLens((p) => ({ ...p, description: e.target.value }))}
              className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm lg:col-span-2"
            />
            <input
              type="number"
              min="0"
              placeholder="Price (₹)"
              value={newLens.additionalPrice}
              onChange={(e) =>
                setNewLens((p) => ({ ...p, additionalPrice: e.target.value }))
              }
              className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                placeholder="Min (optional)"
                value={newLens.minPrice}
                onChange={(e) => setNewLens((p) => ({ ...p, minPrice: e.target.value }))}
                className="h-10 w-1/2 rounded-[10px] border border-[#E5E7EB] px-2.5 text-sm"
              />
              <input
                type="number"
                min="0"
                placeholder="Max (optional)"
                value={newLens.maxPrice}
                onChange={(e) => setNewLens((p) => ({ ...p, maxPrice: e.target.value }))}
                className="h-10 w-1/2 rounded-[10px] border border-[#E5E7EB] px-2.5 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#4B5563]">Compatible Usages:</span>
              {lensUsages.map((u) => {
                const checked = newLens.compatibleUsages.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] px-2.5 py-1 text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setNewLens((p) => ({
                          ...p,
                          compatibleUsages: checked
                            ? p.compatibleUsages.filter((x) => x !== u.id)
                            : [...p.compatibleUsages, u.id],
                        }))
                      }
                    />
                    {u.defaultLabel || u.label}
                  </label>
                );
              })}
              <label className="ml-2 inline-flex items-center gap-1.5 text-xs text-[#14213D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newLens.whatsappMoreDetails}
                  onChange={(e) =>
                    setNewLens((p) => ({ ...p, whatsappMoreDetails: e.target.checked }))
                  }
                />
                Show WhatsApp &ldquo;More Details&rdquo;
              </label>
            </div>
            <Button type="submit" size="sm">
              <Plus size={15} /> Add Lens Option
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
