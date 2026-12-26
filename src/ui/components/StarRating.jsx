import React from 'react';
import { Star } from 'lucide-react';

export function StarRating({
  rating = 0,
  max = 5,
  size = 16,
  interactive = false,
  onChange,
  className = '',
}) {
  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      {Array.from({ length: max }, (_, idx) => {
        const value = idx + 1;
        const filled = value <= Math.round(rating);
        if (interactive) {
          return (
            <button
              key={value}
              type="button"
              onClick={() => onChange?.(value)}
              aria-label={`Rate ${value} out of ${max}`}
              className="p-1 rounded-md hover:scale-110 transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227]"
            >
              <Star
                size={size}
                className={
                  value <= rating
                    ? 'fill-[#C9A227] text-[#C9A227]'
                    : 'text-[#E5E7EB] fill-transparent'
                }
              />
            </button>
          );
        }
        return (
          <Star
            key={value}
            size={size}
            className={
              filled
                ? 'fill-[#C9A227] text-[#C9A227]'
                : 'text-[#E5E7EB] fill-transparent'
            }
          />
        );
      })}
    </div>
  );
}
