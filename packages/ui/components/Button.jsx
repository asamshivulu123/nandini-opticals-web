import React from 'react';

const VARIANTS = {
  primary:
    'bg-[#14213D] text-white hover:bg-[#1d2e54] focus-visible:ring-[#14213D] border border-transparent',
  gold:
    'bg-[#C9A227] text-[#14213D] hover:bg-[#b5901f] focus-visible:ring-[#C9A227] border border-transparent font-semibold',
  outline:
    'bg-white text-[#14213D] border border-[#E5E7EB] hover:border-[#14213D] hover:bg-[#F7F8FA] focus-visible:ring-[#14213D]',
  ghost:
    'bg-transparent text-[#14213D] hover:bg-[#F7F8FA] border border-transparent focus-visible:ring-[#14213D]',
  danger:
    'bg-red-600 text-white hover:bg-red-700 border border-transparent focus-visible:ring-red-600',
};

const SIZES = {
  sm: 'min-h-[40px] px-3.5 py-2 text-sm rounded-[10px]',
  md: 'min-h-[44px] px-5 py-2.5 text-sm rounded-[12px]',
  lg: 'min-h-[48px] px-6 py-3 text-base rounded-[12px]',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.99] ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
