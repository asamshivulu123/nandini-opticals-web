import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Link2,
  Move,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { getFramedImageStyle, normalizeFramedMedia } from '../../utils/mediaFrame.js';

/**
 * Reusable admin image control supporting:
 * 1) File upload OR external HTTPS image link (to keep site load light)
 * 2) Live interactive framing inside the target website aspect ratio (drag focal point, zoom, cover/contain)
 */
export function ImageFrameEditor({
  label,
  value,
  onChange,
  onUploadFile,
  onRemove,
  uploading = false,
  ackText = '',
  aspectClass = 'aspect-[4/3]',
  allowFraming = true,
  placeholder = 'https://example.com/image.jpg (external image link)',
}) {
  const media = normalizeFramedMedia(value);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const frameRef = useRef(null);
  const dragStartRef = useRef(null);

  const updateField = (patch) => {
    const next = { ...media, ...patch };
    onChange(next);
  };

  const handlePointerDown = (e) => {
    if (!adjustOpen || !media.url) return;
    e.preventDefault();
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      focalX: media.focalX,
      focalY: media.focalY,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragging || !dragStartRef.current || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dxPct = ((e.clientX - dragStartRef.current.x) / rect.width) * 100;
    const dyPct = ((e.clientY - dragStartRef.current.y) / rect.height) * 100;
    // Moving image right shifts focalX left; clamp 0..100
    const nextX = Math.round(Math.min(100, Math.max(0, dragStartRef.current.focalX - dxPct)));
    const nextY = Math.round(Math.min(100, Math.max(0, dragStartRef.current.focalY - dyPct)));
    updateField({ focalX: nextX, focalY: nextY });
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  return (
    <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#14213D]">{label}</span>
        <div className="flex items-center gap-2">
          {ackText && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 size={13} />
              {ackText}
            </span>
          )}
          {media.url && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              title="Remove image"
              className="inline-flex items-center gap-1 rounded-[8px] border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <Trash2 size={12} />
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Live Website Frame Preview */}
      <div
        ref={frameRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`relative w-full overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white select-none ${aspectClass} ${
          adjustOpen && media.url ? 'cursor-move ring-2 ring-[#C9A227]' : ''
        }`}
      >
        {media.url ? (
          <>
            <img
              src={media.url}
              alt={label}
              draggable={false}
              style={getFramedImageStyle(media)}
              className="h-full w-full transition-transform duration-150"
            />
            {adjustOpen && (
              <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-center">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#14213D]/85 px-2.5 py-1 text-[10px] font-medium text-white">
                  <Move size={11} className="text-[#C9A227]" />
                  Drag image to position in frame
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-3 text-center text-[#4B5563]">
            <Upload size={18} className="text-[#C9A227]" />
            <span className="mt-1 text-[11px]">Upload file or paste external image URL below</span>
          </div>
        )}
      </div>

      {/* Upload + External Link Controls */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
        <div className="relative sm:col-span-7">
          <Link2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4B5563]" />
          <input
            type="url"
            placeholder={placeholder}
            value={media.url}
            onChange={(e) => updateField({ url: e.target.value })}
            className="h-9 w-full rounded-[8px] border border-[#E5E7EB] bg-white pl-8 pr-2.5 text-xs text-[#14213D]"
          />
        </div>

        <label className="sm:col-span-5 inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-[#14213D] bg-white px-3 text-xs font-semibold text-[#14213D] hover:bg-[#14213D] hover:text-white transition-colors">
          <Upload size={13} />
          {uploading ? 'Uploading...' : media.url ? 'Change File' : 'Upload File'}
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file && onUploadFile) {
                await onUploadFile(file);
              }
            }}
          />
        </label>
      </div>

      {/* Adjust Frame Controls */}
      {allowFraming && media.url && (
        <div className="space-y-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => setAdjustOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D] hover:text-[#C9A227] cursor-pointer"
          >
            <SlidersHorizontal size={13} />
            {adjustOpen ? 'Hide Frame Adjustment' : 'Adjust Image in Website Frame'}
          </button>

          {adjustOpen && (
            <div className="rounded-[10px] border border-[#E5E7EB] bg-white p-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>Horizontal (X)</span>
                    <span className="font-mono">{media.focalX}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={media.focalX}
                    onChange={(e) => updateField({ focalX: Number(e.target.value) })}
                    className="w-full accent-[#14213D]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>Vertical (Y)</span>
                    <span className="font-mono">{media.focalY}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={media.focalY}
                    onChange={(e) => updateField({ focalY: Number(e.target.value) })}
                    className="w-full accent-[#14213D]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>Zoom</span>
                    <span className="font-mono">{media.zoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={2.2}
                    step={0.05}
                    value={media.zoom}
                    onChange={(e) => updateField({ zoom: Number(e.target.value) })}
                    className="w-full accent-[#14213D]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="inline-flex rounded-[8px] border border-[#E5E7EB] bg-[#F7F8FA] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => updateField({ fit: 'cover' })}
                    className={`rounded-[6px] px-2.5 py-1 cursor-pointer ${
                      media.fit === 'cover' ? 'bg-[#14213D] text-white' : 'text-[#4B5563]'
                    }`}
                  >
                    Fill Frame
                  </button>
                  <button
                    type="button"
                    onClick={() => updateField({ fit: 'contain' })}
                    className={`rounded-[6px] px-2.5 py-1 cursor-pointer ${
                      media.fit === 'contain' ? 'bg-[#14213D] text-white' : 'text-[#4B5563]'
                    }`}
                  >
                    Fit Entire Image
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => updateField({ focalX: 50, focalY: 50, zoom: 1, fit: 'cover' })}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4B5563] hover:text-[#14213D] cursor-pointer"
                >
                  <RotateCcw size={12} />
                  Reset Frame
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
