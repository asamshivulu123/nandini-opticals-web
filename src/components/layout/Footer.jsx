import React from 'react';
import { Clock, Instagram, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { BUSINESS_INFO } from '../../../shared/index.js';
import { BrandLogo } from '../../ui/index.js';
import { useSite } from '../../context/SiteContext.jsx';

export function Footer() {
  const { t } = useTranslation();
  const { settings, categories } = useSite();
  const biz = settings.business || {};
  const whatsappUrl = `https://wa.me/${biz.whatsappDigits || BUSINESS_INFO.whatsappDigits}`;

  return (
    <footer className="bg-[#14213D] text-white">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <BrandLogo variant="dark" size="md" />
            <p className="text-sm leading-relaxed text-slate-300">
              {biz.footerDescription ||
                'Serving Sircilla with precision eyewear, personalized lenses, and attentive eye care since 2001.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] bg-[#C9A227] px-4 py-2 text-sm font-semibold text-[#14213D] hover:bg-[#b8921f] transition-colors"
              >
                <MessageCircle size={16} />
                WhatsApp Store
              </a>
              {biz.instagramUrl && (
                <a
                  href={biz.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-white/20 text-white hover:border-[#C9A227] hover:text-[#C9A227] transition-colors"
                >
                  <Instagram size={18} />
                </a>
              )}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C9A227]">
              Quick Links
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link to="/products" className="hover:text-white transition-colors">
                  {t('nav.products')}
                </Link>
              </li>
              <li>
                <Link to="/reviews" className="hover:text-white transition-colors">
                  {t('nav.reviews')}
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  {t('nav.about')}
                </Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-white transition-colors">
                  {t('nav.explore')}
                </Link>
              </li>
              <li>
                <Link to="/book-eye-test" className="hover:text-white transition-colors">
                  {t('nav.bookEyeTest')}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  {t('nav.contact')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C9A227]">
              Collections
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {(categories.length > 0
                ? categories
                : [
                    { name: "Men's Frames", slug: 'mens-frames' },
                    { name: "Women's Frames", slug: 'womens-frames' },
                    { name: "Kids' Frames", slug: 'kids-frames' },
                    { name: 'Sunglasses', slug: 'sunglasses' },
                  ]
              ).map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to={`/products?category=${cat.slug}`}
                    className="hover:text-white transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Store Contact */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C9A227]">
              Visit Us in Sircilla
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <MapPin size={17} className="mt-0.5 shrink-0 text-[#C9A227]" />
                <span>{biz.address || 'Sircilla, Telangana, India'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone size={17} className="shrink-0 text-[#C9A227]" />
                <a href={`tel:${biz.whatsappNumber || BUSINESS_INFO.whatsappNumber}`} className="hover:text-white">
                  {biz.whatsappNumber || BUSINESS_INFO.whatsappNumber}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock size={17} className="mt-0.5 shrink-0 text-[#C9A227]" />
                <span>{biz.timings || 'Configure store timings in Admin Settings'}</span>
              </li>
              {biz.googleMapsUrl && (
                <li>
                  <a
                    href={biz.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#C9A227] hover:underline"
                  >
                    Get Directions →
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 pb-8 sm:pb-6 text-xs text-slate-400 sm:flex-row sm:pr-36">
          <p>
            © {new Date().getFullYear()} Nandini Opticals, Sircilla. Established 2001. All rights
            reserved.
          </p>
          <div className="flex items-center gap-5">
            <Link to="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms-and-conditions" className="hover:text-white transition-colors">
              Terms &amp; Conditions
            </Link>
            <Link to="/admin" className="hover:text-white transition-colors">
              Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
