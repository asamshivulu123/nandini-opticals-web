import React from 'react';

const BADGE_STYLES = {
  navy: 'bg-[#14213D]/10 text-[#14213D] border-[#14213D]/20',
  gold: 'bg-[#C9A227]/15 text-[#8a6d11] border-[#C9A227]/30',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-700 border-red-200',
  neutral: 'bg-[#F7F8FA] text-[#4B5563] border-[#E5E7EB]',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        BADGE_STYLES[tone] || BADGE_STYLES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
