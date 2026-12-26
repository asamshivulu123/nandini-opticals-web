import React, { useEffect, useState } from 'react';
import { LENS_USAGES, formatINR } from '../../../shared/index.js';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function LensOptions() {
  const [lensOptions, setLensOptions] = useState([]);
  const [coatings, setCoatings] = useState([]);
  const [newLens, setNewLens] = useState({
    name: '',
    nameTe: '',
    description: '',
    additionalPrice: 0,
    compatibleUsages: LENS_USAGES.map((u) => u.id),
  });
  const [newCoating, setNewCoating] = useState({
    name: '',
    nameTe: '',
    description: '',
    additionalPrice: 0,
  });

  const load = () => {
    adminApi.get('/admin/lens-options').then((res) => {
      setLensOptions(res.data?.data?.lensOptions || []);
      setCoatings(res.data?.data?.coatings || []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const updatePrice = async (type, item, newPrice) => {
    const endpoint =
      type === 'lens' ? `/admin/lens-options/${item.id}` : `/admin/lens-coatings/${item.id}`;
    await adminApi.patch(endpoint, {
      name: item.name,
      nameTe: item.name_te,
      description: item.description,
      descriptionTe: item.description_te,
      features: item.features || [],
      compatibleUsages: item.compatible_usages || [],
      additionalPrice: Number(newPrice),
      isActive: item.is_active,
      sortOrder: item.sort_order,
    });
    load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Lens Options &amp; Coatings</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Configure lens prices, descriptions, and optional coatings shown in the Lens Selection wizard.
        </p>
      </div>

      {/* Lens Options */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-5">
        <h2 className="text-lg font-semibold text-[#14213D]">Lens Types</h2>
        <div className="divide-y divide-[#E5E7EB]">
          {lensOptions.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
              <div>
                <p className="font-semibold text-[#14213D]">{l.name}</p>
                <p className="text-xs text-[#4B5563]">{l.description}</p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="0"
                  defaultValue={l.additional_price}
                  onBlur={(e) => updatePrice('lens', l, e.target.value)}
                  className="h-10 w-28 rounded-[8px] border border-[#E5E7EB] px-3 text-sm"
                />
                <Badge tone={l.is_active ? 'success' : 'neutral'}>
                  {formatINR(l.additional_price)}
                </Badge>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminApi.post('/admin/lens-options', newLens);
            setNewLens({
              name: '',
              nameTe: '',
              description: '',
              additionalPrice: 0,
              compatibleUsages: LENS_USAGES.map((u) => u.id),
            });
            load();
          }}
          className="grid grid-cols-1 gap-3 border-t border-[#E5E7EB] pt-4 sm:grid-cols-4"
        >
          <input
            required
            placeholder="New Lens Name"
            value={newLens.name}
            onChange={(e) => setNewLens((p) => ({ ...p, name: e.target.value }))}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            placeholder="Description"
            value={newLens.description}
            onChange={(e) => setNewLens((p) => ({ ...p, description: e.target.value }))}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="Additional Price (₹)"
            value={newLens.additionalPrice}
            onChange={(e) => setNewLens((p) => ({ ...p, additionalPrice: Number(e.target.value) }))}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <Button type="submit" size="sm">
            Add Lens Option
          </Button>
        </form>
      </section>

      {/* Lens Coatings */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-5">
        <h2 className="text-lg font-semibold text-[#14213D]">Additional Coatings</h2>
        <div className="divide-y divide-[#E5E7EB]">
          {coatings.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
              <div>
                <p className="font-semibold text-[#14213D]">{c.name}</p>
                <p className="text-xs text-[#4B5563]">{c.description}</p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="0"
                  defaultValue={c.additional_price}
                  onBlur={(e) => updatePrice('coating', c, e.target.value)}
                  className="h-10 w-28 rounded-[8px] border border-[#E5E7EB] px-3 text-sm"
                />
                <Badge tone="gold">{formatINR(c.additional_price)}</Badge>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminApi.post('/admin/lens-coatings', newCoating);
            setNewCoating({ name: '', nameTe: '', description: '', additionalPrice: 0 });
            load();
          }}
          className="grid grid-cols-1 gap-3 border-t border-[#E5E7EB] pt-4 sm:grid-cols-4"
        >
          <input
            required
            placeholder="New Coating Name"
            value={newCoating.name}
            onChange={(e) => setNewCoating((p) => ({ ...p, name: e.target.value }))}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            placeholder="Description"
            value={newCoating.description}
            onChange={(e) => setNewCoating((p) => ({ ...p, description: e.target.value }))}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="Price (₹)"
            value={newCoating.additionalPrice}
            onChange={(e) => setNewCoating((p) => ({ ...p, additionalPrice: Number(e.target.value) }))}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <Button type="submit" size="sm">
            Add Coating
          </Button>
        </form>
      </section>
    </div>
  );
}
