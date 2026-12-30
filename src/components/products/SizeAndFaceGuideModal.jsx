import React, { useEffect } from 'react';
import { Ruler, Sparkles, X } from 'lucide-react';

export function SizeAndFaceGuideModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="size-guide-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[12px] border border-[#E5E7EB] bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
          <div className="flex items-center gap-2">
            <Ruler size={20} className="text-[#C9A227]" />
            <h2 id="size-guide-title" className="text-lg font-semibold text-[#14213D]">
              Frame Size &amp; Face Shape Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="flex h-9 w-9 items-center justify-center rounded-[10px] hover:bg-[#F7F8FA] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-6 text-sm text-[#4B5563]">
          <div>
            <h3 className="font-semibold text-[#14213D]">Understanding Frame Measurements (mm)</h3>
            <p className="mt-1">
              Most frames print three numbers inside the temple arm, such as{' '}
              <strong className="text-[#14213D]">52 □ 18 - 140</strong>:
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-[12px] bg-[#F7F8FA] p-3">
                <p className="font-semibold text-[#14213D]">Lens Width</p>
                <p className="mt-1 text-xs">Horizontal width of one lens (Small: &lt;50mm, Medium: 50-53mm, Wide: 54mm+).</p>
              </div>
              <div className="rounded-[12px] bg-[#F7F8FA] p-3">
                <p className="font-semibold text-[#14213D]">Bridge Width</p>
                <p className="mt-1 text-xs">Distance across your nose bridge (typically 16mm–20mm).</p>
              </div>
              <div className="rounded-[12px] bg-[#F7F8FA] p-3">
                <p className="font-semibold text-[#14213D]">Temple Length</p>
                <p className="mt-1 text-xs">Length of the arm from hinge to behind the ear (135mm–145mm).</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-1.5 font-semibold text-[#14213D]">
              <Sparkles size={16} className="text-[#C9A227]" />
              Face Shape Frame Suggestions
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-[12px] border border-[#E5E7EB] p-3.5">
                <p className="font-semibold text-[#14213D]">Round Face</p>
                <p className="mt-1 text-xs">Rectangle, Square, and Geometric frames add crisp structure.</p>
              </div>
              <div className="rounded-[12px] border border-[#E5E7EB] p-3.5">
                <p className="font-semibold text-[#14213D]">Square Face</p>
                <p className="mt-1 text-xs">Round, Oval, and Aviator frames soften strong jawlines.</p>
              </div>
              <div className="rounded-[12px] border border-[#E5E7EB] p-3.5">
                <p className="font-semibold text-[#14213D]">Oval Face</p>
                <p className="mt-1 text-xs">Balanced proportions suit nearly all shapes including Cat Eye and Wayfarer.</p>
              </div>
              <div className="rounded-[12px] border border-[#E5E7EB] p-3.5">
                <p className="font-semibold text-[#14213D]">Heart Face</p>
                <p className="mt-1 text-xs">Light rimmed, Round, or Aviator frames balance a wider forehead.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
