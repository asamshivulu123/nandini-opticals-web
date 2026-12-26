import React from 'react';

export function BrandLogo({
  variant = 'light',
  showWordmark = true,
  showTagline = true,
  size = 'md',
  className = '',
}) {
  const isDark = variant === 'dark';
  const primaryColor = isDark ? '#FFFFFF' : '#14213D';
  const secondaryTextColor = isDark ? '#CBD5E1' : '#4B5563';
  const accentColor = '#C9A227';

  const iconSizes = {
    sm: 34,
    md: 42,
    lg: 52,
  };
  const px = iconSizes[size] || iconSizes.md;

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer precision optical bezel */}
        <circle
          cx="32"
          cy="32"
          r="29"
          stroke={primaryColor}
          strokeWidth="2.25"
        />
        {/* Inner golden optical aperture ring */}
        <circle
          cx="32"
          cy="32"
          r="23.5"
          stroke={accentColor}
          strokeWidth="1.5"
          strokeDasharray="6 3"
        />
        {/* Precision optical iris arcs */}
        <path
          d="M15.5 22.5C19 16 25.5 12 32 12C38.5 12 45 16 48.5 22.5"
          stroke={primaryColor}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M48.5 41.5C45 48 38.5 52 32 52C25.5 52 19 48 15.5 41.5"
          stroke={primaryColor}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Subtle integrated letter N inside the optical lens */}
        <path
          d="M23 42V22L41 42V22"
          stroke={primaryColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Diagonal golden optical light reflection */}
        <path
          d="M23 22L41 42"
          stroke={accentColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Specular lens glint */}
        <circle cx="43.5" cy="18.5" r="2.2" fill={accentColor} />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span
            style={{ color: primaryColor }}
            className={`font-semibold tracking-tight ${
              size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-base' : 'text-lg'
            }`}
          >
            Nandini Opticals
          </span>
          {showTagline && (
            <span
              style={{ color: isDark ? accentColor : secondaryTextColor }}
              className="mt-1 text-[11px] font-medium uppercase tracking-[0.18em]"
            >
              Since 2000 · Sircilla
            </span>
          )}
        </div>
      )}
    </div>
  );
}
