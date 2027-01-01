import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { calculateDiscountPercent, formatINR } from '../../../shared/index.js';
import { Badge } from '../../ui/index.js';
import { getFramedImageStyle } from '../../utils/mediaFrame.js';
import { getTryOnConfigForProduct } from '../tryon/tryOnCatalog.js';

export function ProductCard({ product, isWishlisted = false, onToggleWishlist, priority = false }) {
  const { t, i18n } = useTranslation();
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const images = product.product_images || [];
  const currentImg = images[activeImageIdx]?.image_url || '';
  const imageFrames = Array.isArray(product.dimensions?.imageFrames)
    ? product.dimensions.imageFrames
    : [];
  const currentFrameStyle = imageFrames[activeImageIdx]
    ? getFramedImageStyle(imageFrames[activeImageIdx])
    : undefined;
  const discount =
    product.discount_percent ??
    calculateDiscountPercent(product.original_price, product.discounted_price);
  const inStock = (product.stock_quantity || 0) > 0;
  const hasVirtualTryOn = Boolean(getTryOnConfigForProduct(product));
  const displayName = i18n.language === 'te' && product.name_te ? product.name_te : product.name;
  const displayShortDesc =
    i18n.language === 'te' && product.short_description_te
      ? product.short_description_te
      : product.short_description;

  const nextImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (images.length > 1) {
      setActiveImageIdx((i) => (i + 1) % images.length);
    }
  };

  const prevImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (images.length > 1) {
      setActiveImageIdx((i) => (i - 1 + images.length) % images.length);
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-white transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(20,33,61,0.08)]">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F7F8FA]">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          {currentImg ? (
            <img
              src={currentImg}
              alt={`${product.name}${product.frame_shape ? ` ${product.frame_shape}` : ''}${product.frame_color ? ` ${product.frame_color}` : ''} eyewear frame`}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
              decoding="async"
              style={currentFrameStyle}
              className="h-full w-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-[#4B5563]">
              <Eye size={28} className="mb-1 text-[#C9A227]" />
              <span className="text-xs">Frame Preview</span>
            </div>
          )}
        </Link>

        {/* Discount & New Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {discount > 0 && <Badge tone="gold">{discount}% OFF</Badge>}
          {product.is_new_arrival && <Badge tone="navy">New</Badge>}
          {hasVirtualTryOn && <Badge tone="gold">3D Try-On</Badge>}
        </div>

        {/* Wishlist button */}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleWishlist(product.id);
            }}
            aria-label="Save to wishlist"
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#14213D] shadow-xs hover:bg-white cursor-pointer"
          >
            <Heart
              size={16}
              className={isWishlisted ? 'fill-[#C9A227] text-[#C9A227]' : ''}
            />
          </button>
        )}

        {/* Multi-image slider arrows */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImage}
              aria-label="Previous frame image"
              className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-[#14213D] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={nextImage}
              aria-label="Next frame image"
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-[#14213D] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
            <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1">
              {images.map((img, idx) => (
                <span
                  key={img.id || idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeImageIdx ? 'w-4 bg-[#14213D]' : 'w-1.5 bg-white/80'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#4B5563]">
          <span className="font-medium uppercase tracking-wider text-[#C9A227]">
            {product.brand_name || 'Nandini Opticals'}
          </span>
          <span
            className={
              !inStock
                ? 'text-red-600 font-medium'
                : product.stock_quantity <= 5
                ? 'text-amber-700 font-medium'
                : 'text-emerald-700 font-medium'
            }
          >
            {!inStock
              ? t('products.outOfStock')
              : product.stock_quantity <= 5
              ? `Only ${product.stock_quantity} left`
              : t('products.inStock')}
          </span>
        </div>

        <Link to={`/products/${product.slug}`} className="mt-1.5 block">
          <h3 className="line-clamp-1 text-base font-semibold text-[#14213D] group-hover:text-[#C9A227] transition-colors">
            {displayName}
          </h3>
        </Link>

        <p className="mt-1 text-xs text-[#4B5563]">
          {product.frame_shape} · {product.frame_color}
        </p>

        {displayShortDesc && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#4B5563]">
            {displayShortDesc}
          </p>
        )}

        <div className="mt-auto pt-4 flex items-end justify-between gap-2 border-t border-[#E5E7EB]/60">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-[#14213D]">
                {formatINR(product.discounted_price)}
              </span>
              {discount > 0 && (
                <span className="text-xs text-[#4B5563] line-through">
                  {formatINR(product.original_price)}
                </span>
              )}
            </div>
          </div>
          <Link
            to={`/products/${product.slug}`}
            className="inline-flex min-h-[40px] items-center rounded-[10px] bg-[#14213D] px-3.5 text-xs font-medium text-white hover:bg-[#1d2e54] transition-colors"
          >
            {t('products.viewDetails')}
          </Link>
        </div>
      </div>
    </article>
  );
}
