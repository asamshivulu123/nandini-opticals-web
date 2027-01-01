import React, { useEffect, useState } from 'react';
import { ChevronRight, Glasses } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { CANONICAL_ORIGIN, buildBreadcrumbJsonLd } from '../../shared/index.js';
import { Badge } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { VirtualTryOn } from '../components/tryon/VirtualTryOn.jsx';
import { FRAME_001_TRYON, getTryOnConfigForProduct } from '../components/tryon/tryOnCatalog.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';

export default function VirtualTryOnPage() {
  const [searchParams] = useSearchParams();
  const [product, setProduct] = useState(null);
  const requestedSlug = searchParams.get('product') || '';

  const jsonLd = React.useMemo(
    () =>
      buildBreadcrumbJsonLd({
        origin: CANONICAL_ORIGIN,
        items: [
          { name: 'Home', path: '/' },
          { name: 'Products', path: '/products' },
          { name: 'Virtual Try-On', path: '/virtual-try-on' },
        ],
      }),
    []
  );

  useDocumentTitle(
    '3D Virtual Try-On | Frame 001',
    'Try on Frame 001 in real-time 3D using your webcam at Nandini Opticals.',
    {
      canonicalPath: '/virtual-try-on',
      jsonLd,
    }
  );

  useEffect(() => {
    let active = true;

    async function loadTryOnProduct() {
      if (requestedSlug) {
        try {
          const res = await api.get(`/products/${requestedSlug}`);
          const found = res.data?.data?.product;
          if (active && found && getTryOnConfigForProduct(found)) {
            setProduct(found);
            return;
          }
        } catch {
          // fall through
        }
      }

      try {
        const listRes = await api.get('/products', { params: { limit: 24 } });
        const items = listRes.data?.data?.items || [];
        const matched = items.find((item) => Boolean(getTryOnConfigForProduct(item)));
        if (active && matched) {
          setProduct(matched);
        }
      } catch {
        // Keep standalone Frame 001 fallback details
      }
    }

    loadTryOnProduct();
    return () => {
      active = false;
    };
  }, [requestedSlug]);

  return (
    <PageTransition className="pb-14">
      <div className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-8">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-[#4B5563]">
          <Link to="/" className="hover:text-[#14213D]">
            Home
          </Link>
          <ChevronRight size={14} />
          <Link to="/products" className="hover:text-[#14213D]">
            Products
          </Link>
          <ChevronRight size={14} />
          <span className="font-medium text-[#14213D]">Virtual Try-On</span>
        </nav>

        <div className="mt-4 flex flex-col justify-between gap-3 border-b border-[#E5E7EB] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone="gold">Virtual Try-On</Badge>
              <span className="text-xs font-medium text-[#4B5563]">Nandini Opticals Studio</span>
            </div>
            <h1 className="mt-2 flex items-center gap-2.5 text-2xl font-bold text-[#14213D] sm:text-3xl">
              <Glasses size={26} className="text-[#C9A227]" />
              {product?.name || FRAME_001_TRYON.name} — 3D Virtual Try-On
            </h1>
            <p className="mt-1 text-sm text-[#4B5563]">
              Preview {product?.name || FRAME_001_TRYON.name} live on your face with real-time 3D head tracking.
            </p>
          </div>
          {product?.slug && (
            <Link
              to={`/products/${product.slug}`}
              className="text-sm font-semibold text-[#14213D] hover:text-[#C9A227]"
            >
              View Full Product Details →
            </Link>
          )}
        </div>
      </div>

      <VirtualTryOn product={product} />
    </PageTransition>
  );
}
