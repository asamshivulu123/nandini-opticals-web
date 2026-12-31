import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Glasses, Search, SlidersHorizontal, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CANONICAL_ORIGIN,
  DEFAULT_FRAME_SHAPES,
  PUBLIC_ROUTE_META,
  buildBreadcrumbJsonLd,
} from '../../shared/index.js';
import { Button, EmptyState, ProductCardSkeleton } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { ProductCard } from '../components/products/ProductCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';

export default function Products() {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, realtimeTick } = useSite();
  const { isAuthenticated, customerData } = useAuth();

  const productsMeta = PUBLIC_ROUTE_META['/products'];
  const productsJsonLd = useMemo(
    () =>
      buildBreadcrumbJsonLd({
        origin: CANONICAL_ORIGIN,
        items: [
          { name: 'Home', path: '/' },
          { name: 'Products', path: '/products' },
        ],
      }),
    []
  );

  useDocumentTitle('Frames & Sunglasses', productsMeta.description, {
    fullTitle: productsMeta.title,
    canonicalPath: '/products',
    jsonLd: productsJsonLd,
  });

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [facets, setFacets] = useState({ shapes: [], colors: [], materials: [], brands: [] });
  const [loading, setLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState(new Set());
  const [recentlyViewed, setRecentlyViewed] = useState([]);

  const filters = useMemo(
    () => ({
      category: searchParams.get('category') || '',
      brand: searchParams.get('brand') || '',
      shape: searchParams.get('shape') || '',
      color: searchParams.get('color') || '',
      material: searchParams.get('material') || '',
      minPrice: searchParams.get('minPrice') || '',
      maxPrice: searchParams.get('maxPrice') || '',
      minDiscount: searchParams.get('minDiscount') || '',
      inStock: searchParams.get('inStock') || '',
      search: searchParams.get('search') || '',
      sort: searchParams.get('sort') || 'featured',
      page: Number(searchParams.get('page') || 1),
    }),
    [searchParams]
  );

  useEffect(() => {
    let active = true;
    let raw = [];
    try {
      const parsed = JSON.parse(localStorage.getItem('nandini_recently_viewed') || '[]');
      raw = Array.isArray(parsed) ? parsed.filter((item) => item && item.id) : [];
    } catch {
      raw = [];
    }

    if (raw.length === 0) {
      setRecentlyViewed([]);
      return;
    }

    const ids = raw.map((item) => item.id).slice(0, 6);
    api
      .get('/products/by-ids', {
        params: {
          ids: ids.join(','),
          ...(realtimeTick > 0 ? { _t: realtimeTick } : {}),
        },
      })
      .then((res) => {
        if (!active) return;
        const liveItems = res.data?.data || [];
        const liveById = new Map(liveItems.map((p) => [p.id, p]));
        const cleaned = raw
          .filter((item) => liveById.has(item.id))
          .map((item) => {
            const live = liveById.get(item.id);
            return {
              id: live.id,
              slug: live.slug,
              name: live.name,
              name_te: live.name_te || '',
              image: live.product_images?.[0]?.image_url || '',
            };
          });
        setRecentlyViewed(cleaned);
        try {
          localStorage.setItem('nandini_recently_viewed', JSON.stringify(cleaned));
        } catch {
          // ignore storage errors
        }
      })
      .catch(() => {
        if (active) setRecentlyViewed(raw);
      });

    return () => {
      active = false;
    };
  }, [realtimeTick]);

  useEffect(() => {
    if (!isAuthenticated) {
      setWishlistIds(new Set());
      return;
    }
    const list = customerData?.wishlist || [];
    setWishlistIds(new Set(list.map((w) => w.product_id)));
  }, [isAuthenticated, customerData]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) params.set(k, String(v));
    });
    params.set('limit', '12');
    if (realtimeTick > 0) params.set('_t', String(realtimeTick));

    api
      .get(`/products?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        const payload = res.data?.data || {};
        setProducts((prev) =>
          filters.page > 1 ? [...prev, ...(payload.items || [])] : payload.items || []
        );
        setPagination(payload.pagination || { page: 1, total: 0, totalPages: 0 });
        setFacets(payload.facets || { shapes: [], colors: [], materials: [], brands: [] });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, realtimeTick]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSearchParams({});
  };

  const handleToggleWishlist = async (productId) => {
    if (!isAuthenticated) return;
    try {
      const res = await api.post('/wishlist/toggle', { productId });
      const saved = res.data?.data?.saved;
      setWishlistIds((prev) => {
        const copy = new Set(prev);
        if (saved) copy.add(productId);
        else copy.delete(productId);
        return copy;
      });
    } catch {
      // ignore
    }
  };

  const shapeOptions = [...new Set([...DEFAULT_FRAME_SHAPES, ...(facets.shapes || [])])];

  const FilterControls = () => (
    <div className="space-y-6 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-[#14213D]">{t('products.filters')}</h3>
        <button
          type="button"
          onClick={clearAllFilters}
          className="text-xs font-medium text-[#C9A227] hover:underline cursor-pointer"
        >
          {t('products.clearFilters')}
        </button>
      </div>

      {/* Category */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
          {t('products.category')}
        </label>
        <select
          value={filters.category}
          onChange={(e) => updateFilter('category', e.target.value)}
          className="mt-2 h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#14213D]"
        >
          <option value="">All Collections</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {/* Brand */}
      {facets.brands?.length > 0 && (
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
            {t('products.brand')}
          </label>
          <select
            value={filters.brand}
            onChange={(e) => updateFilter('brand', e.target.value)}
            className="mt-2 h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#14213D]"
          >
            <option value="">All Brands</option>
            {facets.brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Frame Shape */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
          {t('products.shape')}
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {shapeOptions.map((shape) => {
            const active = filters.shape.toLowerCase() === shape.toLowerCase();
            return (
              <button
                key={shape}
                type="button"
                onClick={() => updateFilter('shape', active ? '' : shape)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  active
                    ? 'border-[#14213D] bg-[#14213D] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#14213D]'
                }`}
              >
                {shape}
              </button>
            );
          })}
        </div>
      </div>

      {/* Frame Color */}
      {facets.colors?.length > 0 && (
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
            {t('products.color')}
          </label>
          <select
            value={filters.color}
            onChange={(e) => updateFilter('color', e.target.value)}
            className="mt-2 h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#14213D]"
          >
            <option value="">All Colours</option>
            {facets.colors.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Frame Material */}
      {facets.materials?.length > 0 && (
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
            {t('products.material')}
          </label>
          <select
            value={filters.material}
            onChange={(e) => updateFilter('material', e.target.value)}
            className="mt-2 h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#14213D]"
          >
            <option value="">All Materials</option>
            {facets.materials.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Price Range */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
          {t('products.priceRange')}
        </label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder={t('products.minPrice')}
            value={filters.minPrice}
            onChange={(e) => updateFilter('minPrice', e.target.value)}
            className="h-11 rounded-[12px] border border-[#E5E7EB] px-3 text-sm text-[#14213D]"
          />
          <input
            type="number"
            min="0"
            placeholder={t('products.maxPrice')}
            value={filters.maxPrice}
            onChange={(e) => updateFilter('maxPrice', e.target.value)}
            className="h-11 rounded-[12px] border border-[#E5E7EB] px-3 text-sm text-[#14213D]"
          />
        </div>
      </div>

      {/* Discount */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
          {t('products.discount')}
        </label>
        <select
          value={filters.minDiscount}
          onChange={(e) => updateFilter('minDiscount', e.target.value)}
          className="mt-2 h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#14213D]"
        >
          <option value="">Any Discount</option>
          <option value="10">10% or more</option>
          <option value="20">20% or more</option>
          <option value="30">30% or more</option>
          <option value="50">50% or more</option>
        </select>
      </div>

      {/* Availability */}
      <label className="flex min-h-[44px] items-center gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={filters.inStock === 'true'}
          onChange={(e) => updateFilter('inStock', e.target.checked ? 'true' : '')}
          className="h-4 w-4 accent-[#14213D]"
        />
        <span className="text-sm font-medium text-[#14213D]">{t('products.availability')}</span>
      </label>
    </div>
  );

  return (
    <PageTransition className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb & Heading */}
      <nav className="flex items-center gap-1.5 text-xs text-[#4B5563]" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-[#14213D]">
          Home
        </Link>
        <ChevronRight size={14} />
        <span className="font-medium text-[#14213D]">Products</span>
      </nav>

      <div className="mt-4 flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D] sm:text-3xl">{t('products.heading')}</h1>
          <p className="mt-1 text-sm text-[#4B5563]">{t('products.description')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4B5563]" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder={t('products.searchLabel')}
              className="h-11 w-full rounded-[12px] border border-[#E5E7EB] pl-9 pr-3 text-sm text-[#14213D]"
            />
          </div>
          <span className="text-xs font-medium text-[#4B5563]">
            {pagination.total} {pagination.total === 1 ? 'frame' : 'frames'}
          </span>
        </div>
      </div>

      {/* Sticky Mobile Filter & Sort Bar */}
      <div className="sticky top-18 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white/95 px-4 py-3 backdrop-blur-xs lg:hidden">
        <button
          type="button"
          onClick={() => setMobileFilterOpen(true)}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[12px] border border-[#E5E7EB] text-sm font-medium text-[#14213D] cursor-pointer"
        >
          <SlidersHorizontal size={16} />
          {t('products.filters')}
        </button>
        <select
          value={filters.sort}
          onChange={(e) => updateFilter('sort', e.target.value)}
          className="min-h-[44px] flex-1 rounded-[12px] border border-[#E5E7EB] bg-white px-3 text-sm font-medium text-[#14213D]"
        >
          <option value="featured">{t('products.sortFeatured')}</option>
          <option value="new_arrivals">{t('products.sortNew')}</option>
          <option value="price_asc">{t('products.sortPriceAsc')}</option>
          <option value="price_desc">{t('products.sortPriceDesc')}</option>
          <option value="highest_discount">{t('products.sortDiscount')}</option>
        </select>
      </div>

      {/* Main Content Grid */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24 rounded-[12px] border border-[#E5E7EB] bg-white p-5">
            <FilterControls />
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <div className="mb-5 hidden items-center justify-between lg:flex">
            <p className="text-sm text-[#4B5563]">
              Showing <strong className="text-[#14213D]">{products.length}</strong> of{' '}
              <strong className="text-[#14213D]">{pagination.total}</strong> frames
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#4B5563]">{t('products.sortBy')}:</span>
              <select
                value={filters.sort}
                onChange={(e) => updateFilter('sort', e.target.value)}
                className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#14213D]"
              >
                <option value="featured">{t('products.sortFeatured')}</option>
                <option value="new_arrivals">{t('products.sortNew')}</option>
                <option value="price_asc">{t('products.sortPriceAsc')}</option>
                <option value="price_desc">{t('products.sortPriceDesc')}</option>
                <option value="highest_discount">{t('products.sortDiscount')}</option>
              </select>
            </div>
          </div>

          {loading && filters.page === 1 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <ProductCardSkeleton key={n} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={Glasses}
              title={t('products.noProducts')}
              description="Frames added and published by Nandini Opticals will appear here automatically."
              action={
                <Button variant="outline" onClick={clearAllFilters}>
                  {t('products.clearFilters')}
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    priority={idx < 6}
                    isWishlisted={wishlistIds.has(product.id)}
                    onToggleWishlist={isAuthenticated ? handleToggleWishlist : undefined}
                  />
                ))}
              </div>

              {pagination.page < pagination.totalPages && (
                <div className="mt-10 text-center">
                  <Button
                    variant="outline"
                    loading={loading}
                    onClick={() => updateFilter('page', String(filters.page + 1))}
                  >
                    {t('products.loadMore')}
                  </Button>
                </div>
              )}
            </>
          )}

          {/* Recently Viewed Frames */}
          {recentlyViewed.length > 0 && (
            <section className="mt-14 border-t border-[#E5E7EB] pt-10">
              <h2 className="text-lg font-semibold text-[#14213D]">
                {t('products.recentlyViewed')}
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {recentlyViewed.slice(0, 4).map((item) => {
                  const displayName =
                    i18n.language === 'te' && item.name_te ? item.name_te : item.name;
                  return (
                    <Link
                      key={item.id}
                      to={`/products/${item.slug}`}
                      className="rounded-[12px] border border-[#E5E7EB] bg-white p-3 hover:border-[#14213D] transition-colors"
                    >
                      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-[8px] bg-[#F7F8FA]">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={displayName}
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="h-full w-full object-cover object-center"
                          />
                        ) : (
                          <Glasses size={24} className="text-[#C9A227]" />
                        )}
                      </div>
                      <p className="mt-2 truncate text-xs font-semibold text-[#14213D]">
                        {displayName}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <AnimatePresence>
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileFilterOpen(false)}
              className="fixed inset-0 bg-[#14213D]/40"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="fixed left-0 top-0 bottom-0 w-[85%] max-w-sm overflow-y-auto bg-white p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between border-b border-[#E5E7EB] pb-3">
                <span className="font-semibold text-[#14213D]">{t('products.filters')}</span>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-[10px] hover:bg-[#F7F8FA]"
                >
                  <X size={20} />
                </button>
              </div>
              <FilterControls />
              <div className="mt-6 pt-4 border-t border-[#E5E7EB]">
                <Button onClick={() => setMobileFilterOpen(false)} className="w-full">
                  Show {pagination.total} Frames
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
