import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronRight,
  Eye,
  Film,
  Glasses,
  Heart,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/pagination';
import {
  CANONICAL_ORIGIN,
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildProductShareWhatsAppMessage,
  buildWhatsAppLink,
  calculateDiscountPercent,
  formatINR,
} from '../../shared/index.js';
import { Badge, Button, Skeleton } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { ProductCard } from '../components/products/ProductCard.jsx';
import { SizeAndFaceGuideModal } from '../components/products/SizeAndFaceGuideModal.jsx';
import { getTryOnConfigForProduct } from '../components/tryon/tryOnCatalog.js';

const VirtualTryOnModal = lazy(() =>
  import('../components/tryon/VirtualTryOn.jsx').then((mod) => ({
    default: mod.VirtualTryOnModal,
  }))
);
const Frame3DViewer = lazy(() =>
  import('../components/tryon/Frame3DViewer.jsx').then((mod) => ({
    default: mod.Frame3DViewer,
  }))
);
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';
import { getFramedImageStyle } from '../utils/mediaFrame.js';

export default function ProductDetails() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { isAuthenticated, customerData, refreshProfile } = useAuth();
  const { addItem } = useCart();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cartError, setCartError] = useState('');
  const [addingToCart, setAddingToCart] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [viewMode, setViewMode] = useState('photos');
  const [zoomed, setZoomed] = useState(false);
  const [openAccordion, setOpenAccordion] = useState('description');
  const [guideOpen, setGuideOpen] = useState(false);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);

  const notFound = !loading && (Boolean(error) || !product);
  const primaryProductImage = product?.product_images?.[0]?.image_url || '';
  const productDescription = product
    ? String(
        product.short_description ||
          product.description ||
          `${product.name} ${product.frame_shape || ''} eyewear frame in ${product.frame_color || 'classic finish'} at Nandini Opticals, Sircilla.`
      ).trim()
    : 'View optical frame specifications and select custom lenses at Nandini Opticals, Sircilla.';
  const productJsonLd = React.useMemo(() => {
    if (!product) return null;
    const prodSchema = buildProductJsonLd({ origin: CANONICAL_ORIGIN, product });
    const breadcrumbSchema = buildBreadcrumbJsonLd({
      origin: CANONICAL_ORIGIN,
      items: [
        { name: 'Home', path: '/' },
        { name: 'Products', path: '/products' },
        { name: product.name, path: `/products/${product.slug}` },
      ],
    });
    return prodSchema ? [prodSchema, breadcrumbSchema] : breadcrumbSchema;
  }, [product]);

  useDocumentTitle(
    notFound ? 'Frame Not Found' : product?.name || 'Frame Details',
    productDescription,
    {
      canonicalPath: product?.slug ? `/products/${product.slug}` : undefined,
      noindex: notFound,
      ogType: product ? 'product' : 'website',
      imageUrl: primaryProductImage,
      jsonLd: productJsonLd,
    }
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setActiveIdx(0);
    setViewMode('photos');

    api
      .get(`/products/${slug}`)
      .then((res) => {
        if (!active) return;
        const p = res.data?.data?.product;
        setProduct(p);
        setRelated(res.data?.data?.relatedProducts || []);

        if (p) {
          try {
            const existing = JSON.parse(localStorage.getItem('nandini_recently_viewed') || '[]');
            const updated = [
              {
                id: p.id,
                slug: p.slug,
                name: p.name,
                name_te: p.name_te || '',
                image: p.product_images?.[0]?.image_url || '',
              },
              ...existing.filter((item) => item.id !== p.id),
            ].slice(0, 6);
            localStorage.setItem('nandini_recently_viewed', JSON.stringify(updated));
          } catch {
            // ignore storage errors
          }

          (p.product_images || []).slice(1).forEach((img) => {
            if (!img?.image_url) return;
            const preload = new Image();
            preload.src = img.image_url;
          });
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
        try {
          const existing = JSON.parse(localStorage.getItem('nandini_recently_viewed') || '[]');
          const filtered = existing.filter((item) => item.slug !== slug && item.id !== slug);
          localStorage.setItem('nandini_recently_viewed', JSON.stringify(filtered));
        } catch {
          // ignore storage errors
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (product?.id && Array.isArray(customerData?.wishlist)) {
      setWishlisted(customerData.wishlist.some((w) => w.product_id === product.id));
    }
  }, [product?.id, customerData?.wishlist]);

  const handleSelectLenses = () => {
    const target = `/lens-selection/${product.slug}`;
    if (!isAuthenticated) {
      navigate('/sign-in', { state: { from: target } });
      return;
    }
    navigate(target);
  };

  const handleQuickAddFrame = async () => {
    setCartError('');
    if (!isAuthenticated) {
      navigate('/sign-in', { state: { from: `/products/${slug}` } });
      return;
    }
    setAddingToCart(true);
    try {
      await addItem({
        productId: product.id,
        quantity: 1,
        lensUsage: 'zero_power',
        lensOptionId: null,
        coatingIds: [],
        prescriptionMethod: 'store_test',
      });
    } catch (err) {
      setCartError(err.message || 'Unable to add frame to cart.');
    } finally {
      setAddingToCart(false);
    }
  };

  const handleWishlist = async () => {
    if (!isAuthenticated) {
      navigate('/sign-in', { state: { from: `/products/${slug}` } });
      return;
    }
    try {
      const res = await api.post('/wishlist/toggle', { productId: product.id });
      setWishlisted(Boolean(res.data?.data?.saved));
      refreshProfile().catch(() => {});
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <Skeleton className="aspect-[4/3] lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#14213D]">Frame Not Found</h1>
        <p className="text-sm text-[#4B5563]">{error || 'This frame is unavailable.'}</p>
        <Link to="/products">
          <Button>Back to Frames</Button>
        </Link>
      </div>
    );
  }

  const images = product.product_images || [];
  const activeImage = images[activeIdx]?.image_url || '';
  const discount = calculateDiscountPercent(product.original_price, product.discounted_price);
  const inStock = (product.stock_quantity || 0) > 0;
  const isTe = i18n.language === 'te';
  const title = isTe && product.name_te ? product.name_te : product.name;
  const tryOnConfig = getTryOnConfigForProduct(product);
  const productVideoUrl = String(
    product.try_on_video_url || product.dimensions?.videoUrl || ''
  ).trim();
  const imageFrames = Array.isArray(product.dimensions?.imageFrames)
    ? product.dimensions.imageFrames
    : [];
  const hasGallerySidebar = images.length > 1 || Boolean(tryOnConfig) || Boolean(productVideoUrl);
  const description =
    (isTe && product.description_te ? product.description_te : product.description) ||
    product.short_description;

  const shareUrl = buildWhatsAppLink(
    buildProductShareWhatsAppMessage(product, window.location.href)
  );

  const dims = product.dimensions || {};
  const accordions = [
    {
      id: 'description',
      title: 'Product Description',
      body: description || 'Handpicked optical frame from Nandini Opticals, Sircilla.',
    },
    {
      id: 'specs',
      title: 'Frame Specifications',
      body: `Brand: ${product.brand_name || 'Nandini Opticals'} · Shape: ${product.frame_shape} · Colour: ${product.frame_color} · Material: ${product.frame_material}`,
    },
    {
      id: 'measurements',
      title: 'Frame Measurements',
      body: `Lens Width: ${dims.lensWidth || '-'} mm · Bridge Width: ${dims.bridgeWidth || '-'} mm · Temple Length: ${dims.templeLength || '-'} mm`,
    },
    {
      id: 'care',
      title: 'Care Instructions',
      body:
        product.care_instructions ||
        'Clean lenses with a microfiber cloth and optical spray. Store inside the protective hard case when not in use.',
    },
    {
      id: 'warranty',
      title: 'Warranty Information',
      body:
        product.warranty_info ||
        'Contact Nandini Opticals, Sircilla on WhatsApp (+91 8142772048) for frame adjustment and service support.',
    },
    {
      id: 'assistance',
      title: 'Store Assistance',
      body: 'Need help choosing the right frame size or lens index? Visit our Sircilla store or chat with us directly on WhatsApp (+91 8142772048).',
    },
  ];

  return (
    <PageTransition className="pb-24 lg:pb-14">
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-[#4B5563]">
          <Link to="/" className="hover:text-[#14213D]">
            Home
          </Link>
          <ChevronRight size={14} />
          <Link to="/products" className="hover:text-[#14213D]">
            Products
          </Link>
          <ChevronRight size={14} />
          <span className="font-medium text-[#14213D]">{title}</span>
        </nav>

        <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left: Gallery */}
          <div className="lg:col-span-7">
            {/* Mobile Swipeable Gallery / 3D View / Video */}
            <div className="space-y-2.5 lg:hidden">
              {(tryOnConfig || productVideoUrl) && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setViewMode('photos')}
                      className={`rounded-[8px] px-3 py-1.5 transition-colors cursor-pointer ${
                        viewMode === 'photos'
                          ? 'bg-[#14213D] text-white'
                          : 'text-[#4B5563] hover:text-[#14213D]'
                      }`}
                    >
                      Photos
                    </button>
                    {productVideoUrl && (
                      <button
                        type="button"
                        onClick={() => setViewMode('video')}
                        className={`inline-flex items-center gap-1 rounded-[8px] px-3 py-1.5 transition-colors cursor-pointer ${
                          viewMode === 'video'
                            ? 'bg-[#14213D] text-[#C9A227]'
                            : 'text-[#4B5563] hover:text-[#14213D]'
                        }`}
                      >
                        <Film size={13} />
                        Video
                      </button>
                    )}
                    {tryOnConfig && (
                      <button
                        type="button"
                        onClick={() => setViewMode('3d')}
                        className={`inline-flex items-center gap-1 rounded-[8px] px-3 py-1.5 transition-colors cursor-pointer ${
                          viewMode === '3d'
                            ? 'bg-[#14213D] text-[#C9A227]'
                            : 'text-[#4B5563] hover:text-[#14213D]'
                        }`}
                      >
                        <Box size={13} />
                        3D Mode
                      </button>
                    )}
                  </div>
                  {tryOnConfig && (
                    <button
                      type="button"
                      onClick={() => setTryOnOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#14213D] px-3.5 py-2 text-xs font-semibold text-[#C9A227] shadow-sm hover:bg-[#1d2e54] cursor-pointer"
                    >
                      <Glasses size={14} />
                      Virtual Try-On
                    </button>
                  )}
                </div>
              )}

              {productVideoUrl && viewMode === 'video' ? (
                <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-black">
                  <video
                    src={productVideoUrl}
                    controls
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="aspect-[4/3] w-full object-contain"
                  />
                </div>
              ) : tryOnConfig && viewMode === '3d' ? (
                <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB]">
                  <Suspense
                    fallback={
                      <div className="flex aspect-[4/3] items-center justify-center bg-[#F7F8FA]">
                        <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#14213D] border-t-[#C9A227]" />
                      </div>
                    }
                  >
                    <Frame3DViewer
                      modelUrl={tryOnConfig.modelUrl}
                      title={title}
                      onTryOn={() => setTryOnOpen(true)}
                    />
                  </Suspense>
                </div>
              ) : images.length > 0 ? (
                <Swiper modules={[Pagination]} pagination={{ clickable: true }} className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA]">
                  {images.map((img, idx) => (
                    <SwiperSlide key={img.id}>
                      <div className="aspect-[4/3] w-full overflow-hidden">
                        <img
                          src={img.image_url}
                          alt={img.alt_text || title}
                          loading="eager"
                          fetchPriority="high"
                          decoding="async"
                          style={imageFrames[idx] ? getFramedImageStyle(imageFrames[idx]) : undefined}
                          className="h-full w-full object-cover object-center"
                        />
                      </div>
                    </SwiperSlide>
                  ))}
                </Swiper>
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA]">
                  <Eye size={40} className="text-[#C9A227]" />
                </div>
              )}
            </div>

            {/* Desktop Vertical Thumbnails + Zoomable Main View / Video / 3D Mode */}
            <div className="hidden lg:grid lg:grid-cols-12 lg:gap-4">
              {hasGallerySidebar && (
                <div className="col-span-2 flex flex-col gap-3">
                  {images.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        setActiveIdx(idx);
                        setViewMode('photos');
                      }}
                      className={`overflow-hidden rounded-[10px] border-2 bg-[#F7F8FA] transition-all cursor-pointer ${
                        viewMode === 'photos' && idx === activeIdx
                          ? 'border-[#14213D]'
                          : 'border-[#E5E7EB] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={img.image_url}
                        alt={img.alt_text || `${title} angle ${idx + 1}`}
                        loading="eager"
                        decoding="async"
                        style={imageFrames[idx] ? getFramedImageStyle(imageFrames[idx]) : undefined}
                        className="aspect-square w-full object-cover object-center"
                      />
                    </button>
                  ))}
                  {productVideoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setZoomed(false);
                        setViewMode('video');
                      }}
                      className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-[10px] border-2 transition-all cursor-pointer ${
                        viewMode === 'video'
                          ? 'border-[#C9A227] bg-[#14213D] text-[#C9A227]'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#14213D] hover:border-[#14213D]'
                      }`}
                    >
                      <Film size={22} />
                      <span className="text-[11px] font-bold tracking-wide">Video</span>
                    </button>
                  )}
                  {tryOnConfig && (
                    <button
                      type="button"
                      onClick={() => {
                        setZoomed(false);
                        setViewMode('3d');
                      }}
                      className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-[10px] border-2 transition-all cursor-pointer ${
                        viewMode === '3d'
                          ? 'border-[#C9A227] bg-[#14213D] text-[#C9A227]'
                          : 'border-[#E5E7EB] bg-[#F7F8FA] text-[#14213D] hover:border-[#14213D]'
                      }`}
                    >
                      <Box size={22} />
                      <span className="text-[11px] font-bold tracking-wide">3D View</span>
                    </button>
                  )}
                </div>
              )}

              <div
                onClick={() => {
                  if (viewMode === 'photos') setZoomed((z) => !z);
                }}
                className={`${
                  hasGallerySidebar ? 'col-span-10' : 'col-span-12'
                } relative overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] ${
                  viewMode === 'photos' ? 'cursor-zoom-in' : ''
                }`}
              >
                {(tryOnConfig || productVideoUrl) && viewMode === 'photos' && (
                  <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
                    {productVideoUrl && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomed(false);
                          setViewMode('video');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#14213D] shadow-sm transition-transform hover:scale-[1.02] cursor-pointer"
                      >
                        <Film size={14} className="text-[#C9A227]" />
                        Video
                      </button>
                    )}
                    {tryOnConfig && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomed(false);
                            setViewMode('3d');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#14213D] shadow-sm transition-transform hover:scale-[1.02] cursor-pointer"
                        >
                          <Box size={14} className="text-[#C9A227]" />
                          3D Mode
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTryOnOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#14213D] px-4 py-2 text-xs font-semibold text-[#C9A227] shadow-md transition-transform hover:scale-[1.02] hover:bg-[#1d2e54] cursor-pointer"
                        >
                          <Glasses size={15} />
                          Virtual Try-On
                        </button>
                      </>
                    )}
                  </div>
                )}

                {productVideoUrl && viewMode === 'video' ? (
                  <div className="aspect-[4/3] w-full overflow-hidden bg-black">
                    <video
                      src={productVideoUrl}
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : tryOnConfig && viewMode === '3d' ? (
                  <Suspense
                    fallback={
                      <div className="flex aspect-[4/3] items-center justify-center bg-[#F7F8FA]">
                        <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#14213D] border-t-[#C9A227]" />
                      </div>
                    }
                  >
                    <Frame3DViewer
                      modelUrl={tryOnConfig.modelUrl}
                      title={title}
                      onTryOn={() => setTryOnOpen(true)}
                    />
                  </Suspense>
                ) : activeImage ? (
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={activeImage}
                      alt={title}
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      style={
                        imageFrames[activeIdx] ? getFramedImageStyle(imageFrames[activeIdx]) : undefined
                      }
                      className={`h-full w-full object-cover object-center transition-transform duration-300 ${
                        zoomed ? 'scale-125 cursor-zoom-out' : 'hover:scale-105'
                      }`}
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center">
                    <Eye size={48} className="text-[#C9A227]" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Info & CTA */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
                  {product.brand_name || 'Nandini Opticals'}
                </span>
                <span className="text-xs text-[#4B5563]">SKU: {product.sku}</span>
              </div>
              <h1 className="mt-2 text-2xl font-bold text-[#14213D] sm:text-3xl">{title}</h1>

              <div className="mt-4 flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-bold text-[#14213D]">
                  {formatINR(product.discounted_price)}
                </span>
                {discount > 0 && (
                  <>
                    <span className="text-base text-[#4B5563] line-through">
                      {formatINR(product.original_price)}
                    </span>
                    <Badge tone="gold">{discount}% OFF</Badge>
                  </>
                )}
              </div>

              <div className="mt-3 flex items-center gap-2">
                <Badge tone={inStock ? 'success' : 'danger'}>
                  {inStock
                    ? `${t('products.inStock')} (${product.stock_quantity} available)`
                    : t('products.outOfStock')}
                </Badge>
              </div>
            </div>

            {/* Key Specs Grid */}
            <div className="grid grid-cols-2 gap-3 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-sm">
              <div>
                <p className="text-xs text-[#4B5563]">Frame Shape</p>
                <p className="font-semibold text-[#14213D]">{product.frame_shape}</p>
              </div>
              <div>
                <p className="text-xs text-[#4B5563]">Colour</p>
                <p className="font-semibold text-[#14213D]">{product.frame_color}</p>
              </div>
              <div>
                <p className="text-xs text-[#4B5563]">Material</p>
                <p className="font-semibold text-[#14213D]">{product.frame_material}</p>
              </div>
              <div>
                <p className="text-xs text-[#4B5563]">Dimensions</p>
                <p className="font-semibold text-[#14213D]">
                  {dims.lensWidth ? `${dims.lensWidth}-${dims.bridgeWidth || '-'}-${dims.templeLength || '-'}` : 'Standard Fit'}
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-3">
              {tryOnConfig && (
                <button
                  type="button"
                  onClick={() => setTryOnOpen(true)}
                  className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-[12px] border-2 border-[#C9A227] bg-[#14213D] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#1d2e54] cursor-pointer"
                >
                  <Sparkles size={17} className="text-[#C9A227]" />
                  <span>Try On in 3D (Live Webcam)</span>
                  <span className="rounded-full bg-[#C9A227] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#14213D]">
                    Virtual Try-On
                  </span>
                </button>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Button
                  size="lg"
                  disabled={!inStock}
                  onClick={handleSelectLenses}
                  className="w-full"
                >
                  {inStock ? t('products.selectLenses') : t('products.outOfStock')}
                </Button>
                <Button
                  size="lg"
                  variant="gold"
                  disabled={!inStock}
                  loading={addingToCart}
                  onClick={handleQuickAddFrame}
                  className="w-full"
                >
                  <ShoppingBag size={17} />
                  {inStock ? 'Add Frame to Cart' : t('products.outOfStock')}
                </Button>
              </div>
              {cartError && (
                <p className="rounded-[10px] bg-red-50 px-3 py-2 text-xs text-red-700">{cartError}</p>
              )}

              <div className="grid grid-cols-3 gap-2">
                <Button variant="outline" size="sm" onClick={handleWishlist}>
                  <Heart size={15} className={wishlisted ? 'fill-[#C9A227] text-[#C9A227]' : ''} />
                  {wishlisted ? 'Saved' : 'Save'}
                </Button>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#14213D] hover:bg-[#F7F8FA]"
                >
                  <Share2 size={15} />
                  Share
                </a>
                <Button variant="outline" size="sm" onClick={() => setGuideOpen(true)}>
                  <Ruler size={15} />
                  Size Guide
                </Button>
              </div>

              <div className="flex items-center gap-2 rounded-[12px] bg-[#F7F8FA] px-4 py-3 text-xs text-[#4B5563]">
                <ShieldCheck size={16} className="shrink-0 text-[#C9A227]" />
                <span>
                  Pay securely online via Razorpay for instant order confirmation from Nandini Opticals, Sircilla.
                </span>
              </div>
            </div>

            {/* Accordions */}
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {accordions.map((acc) => {
                const isOpen = openAccordion === acc.id;
                return (
                  <div key={acc.id}>
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(isOpen ? '' : acc.id)}
                      className="flex w-full min-h-[48px] items-center justify-between py-3 text-left text-sm font-semibold text-[#14213D] cursor-pointer"
                    >
                      <span>{acc.title}</span>
                      <ChevronDown
                        size={17}
                        className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-4 text-sm leading-relaxed text-[#4B5563]">{acc.body}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-16 border-t border-[#E5E7EB] pt-12">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[#14213D]">Similar Frames</h2>
              <Link to="/products" className="text-sm font-semibold text-[#14213D] hover:text-[#C9A227]">
                View All →
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {related.slice(0, 4).map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between gap-4 border-t border-[#E5E7EB] bg-white px-4 py-3 shadow-[0_-4px_16px_rgba(20,33,61,0.08)] lg:hidden">
        <div>
          <p className="text-xs text-[#4B5563]">Frame Price</p>
          <p className="text-lg font-bold text-[#14213D]">{formatINR(product.discounted_price)}</p>
        </div>
        <Button
          disabled={!inStock}
          onClick={handleSelectLenses}
          className="flex-1 max-w-[220px]"
        >
          <Store size={16} />
          {inStock ? t('products.selectLenses') : t('products.outOfStock')}
        </Button>
      </div>

      <SizeAndFaceGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      {tryOnConfig && tryOnOpen && (
        <Suspense fallback={null}>
          <VirtualTryOnModal
            open={tryOnOpen}
            onClose={() => setTryOnOpen(false)}
            product={product}
          />
        </Suspense>
      )}
    </PageTransition>
  );
}
