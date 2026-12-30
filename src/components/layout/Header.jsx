import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Globe,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../../ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useSite } from '../../context/SiteContext.jsx';

export function Header() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { isAuthenticated, profile, signOut } = useAuth();
  const { itemCount, setIsDrawerOpen } = useCart();
  const { settings } = useSite();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const currentLang = i18n.language === 'te' ? 'te' : 'en';
  const announcement = settings.announcement || {};

  const toggleLanguage = (lang) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('nandini_lang', lang);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
  };

  const navItems = [
    { to: '/', label: t('nav.home') },
    { to: '/products', label: t('nav.products') },
    { to: '/reviews', label: t('nav.reviews') },
    { to: '/about', label: t('nav.about') },
    { to: '/explore', label: t('nav.explore') },
    { to: '/book-eye-test', label: t('nav.bookEyeTest') },
    { to: '/contact', label: t('nav.contact') },
  ];

  return (
    <>
      {announcement.enabled && (
        <div className="bg-[#14213D] text-white text-center px-4 py-2 text-xs sm:text-sm font-medium tracking-wide">
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9A227]" />
            {currentLang === 'te' && announcement.textTe ? announcement.textTe : announcement.text}
          </span>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-md shadow-[0_2px_12px_rgba(20,33,61,0.04)]">
        <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Logo */}
          <Link to="/" className="shrink-0 focus-visible:outline-none" aria-label="Nandini Opticals Home">
            <BrandLogo variant="light" size="sm" />
          </Link>

          {/* Center: Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors duration-200 py-2 border-b-2 ${
                    isActive
                      ? 'text-[#14213D] border-[#C9A227]'
                      : 'text-[#4B5563] border-transparent hover:text-[#14213D]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Language Toggle */}
            <div className="hidden sm:inline-flex items-center rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => toggleLanguage('en')}
                className={`px-2.5 py-1.5 rounded-[8px] transition-colors cursor-pointer ${
                  currentLang === 'en' ? 'bg-[#14213D] text-white' : 'text-[#4B5563] hover:text-[#14213D]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => toggleLanguage('te')}
                className={`px-2.5 py-1.5 rounded-[8px] transition-colors cursor-pointer telugu-font ${
                  currentLang === 'te' ? 'bg-[#14213D] text-white' : 'text-[#4B5563] hover:text-[#14213D]'
                }`}
              >
                తెలుగు
              </button>
            </div>

            {/* Search button */}
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search frames"
              className="flex h-11 w-11 items-center justify-center rounded-[12px] text-[#14213D] hover:bg-[#F7F8FA] transition-colors cursor-pointer"
            >
              <Search size={20} />
            </button>

            {/* Cart button */}
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              aria-label="Open shopping cart"
              className="relative flex h-11 w-11 items-center justify-center rounded-[12px] text-[#14213D] hover:bg-[#F7F8FA] transition-colors cursor-pointer"
            >
              <ShoppingBag size={20} />
              {itemCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#C9A227] px-1 text-[11px] font-bold text-[#14213D]">
                  {itemCount}
                </span>
              )}
            </button>

            {/* Auth / Profile Desktop */}
            {isAuthenticated ? (
              <div className="relative hidden md:block">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  className="flex h-11 items-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-3 text-sm font-medium text-[#14213D] hover:bg-[#F7F8FA] cursor-pointer"
                >
                  <User size={17} className="text-[#C9A227]" />
                  <span className="max-w-[110px] truncate">
                    {profile?.full_name || t('nav.account')}
                  </span>
                  <ChevronDown size={15} />
                </button>
                <AnimatePresence>
                  {profileMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.2 }}
                      className="absolute right-0 mt-2 w-48 rounded-[12px] border border-[#E5E7EB] bg-white p-1.5 shadow-lg"
                    >
                      <Link
                        to="/account"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-[8px] px-3 py-2.5 text-sm text-[#14213D] hover:bg-[#F7F8FA]"
                      >
                        <User size={16} />
                        {t('nav.account')}
                      </Link>
                      <Link
                        to="/cart"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-[8px] px-3 py-2.5 text-sm text-[#14213D] hover:bg-[#F7F8FA]"
                      >
                        <ShoppingBag size={16} />
                        {t('nav.cart')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          signOut();
                        }}
                        className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <LogOut size={16} />
                        {t('nav.signOut')}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/sign-in"
                  className="inline-flex min-h-[44px] items-center rounded-[12px] px-3.5 text-sm font-medium text-[#14213D] hover:bg-[#F7F8FA]"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/sign-up"
                  className="inline-flex min-h-[44px] items-center rounded-[12px] bg-[#14213D] px-4 text-sm font-medium text-white hover:bg-[#1d2e54] transition-colors"
                >
                  {t('nav.signUp')}
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex lg:hidden h-11 w-11 items-center justify-center rounded-[12px] border border-[#E5E7EB] text-[#14213D] hover:bg-[#F7F8FA] cursor-pointer"
            >
              <Menu size={20} />
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="overflow-hidden border-t border-[#E5E7EB] bg-[#F7F8FA]"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8"
              >
                <Search size={18} className="text-[#4B5563]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setSearchOpen(false);
                  }}
                  placeholder={t('nav.searchPlaceholder')}
                  className="h-11 flex-1 rounded-[12px] border border-[#E5E7EB] bg-white px-4 text-sm text-[#14213D] focus:border-[#14213D] focus:outline-none"
                  autoFocus
                />
                <button
                  type="submit"
                  className="min-h-[44px] rounded-[12px] bg-[#14213D] px-5 text-sm font-medium text-white hover:bg-[#1d2e54] cursor-pointer"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="flex h-11 w-11 items-center justify-center rounded-[12px] text-[#4B5563] hover:bg-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
              className="fixed right-0 top-0 bottom-0 flex w-[85%] max-w-sm flex-col bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
                <BrandLogo variant="light" size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="flex h-11 w-11 items-center justify-center rounded-[12px] hover:bg-[#F7F8FA] cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
                <form onSubmit={handleSearchSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={t('nav.searchPlaceholder')}
                    className="h-11 flex-1 rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm text-[#14213D]"
                  />
                  <button
                    type="submit"
                    aria-label="Search"
                    className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#14213D] text-white"
                  >
                    <Search size={18} />
                  </button>
                </form>

                <nav className="flex flex-col space-y-1">
                  {navItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center rounded-[12px] px-3.5 text-base font-medium ${
                          isActive
                            ? 'bg-[#14213D] text-white'
                            : 'text-[#14213D] hover:bg-[#F7F8FA]'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </nav>

                {/* Language Switcher */}
                <div className="border-t border-[#E5E7EB] pt-4">
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                    <Globe size={14} /> Language / భాష
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => toggleLanguage('en')}
                      className={`min-h-[44px] rounded-[12px] border text-sm font-medium cursor-pointer ${
                        currentLang === 'en'
                          ? 'border-[#14213D] bg-[#14213D] text-white'
                          : 'border-[#E5E7EB] text-[#14213D]'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLanguage('te')}
                      className={`min-h-[44px] rounded-[12px] border text-sm font-medium telugu-font cursor-pointer ${
                        currentLang === 'te'
                          ? 'border-[#14213D] bg-[#14213D] text-white'
                          : 'border-[#E5E7EB] text-[#14213D]'
                      }`}
                    >
                      తెలుగు
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-[#E5E7EB] p-5 space-y-2.5">
                {isAuthenticated ? (
                  <>
                    <Link
                      to="/account"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#14213D] text-sm font-medium text-white"
                    >
                      <User size={16} /> {profile?.full_name || t('nav.account')}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        signOut();
                        setMobileOpen(false);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] border border-[#E5E7EB] text-sm font-medium text-red-600 cursor-pointer"
                    >
                      <LogOut size={16} /> {t('nav.signOut')}
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      to="/sign-in"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[44px] items-center justify-center rounded-[12px] border border-[#E5E7EB] text-sm font-medium text-[#14213D]"
                    >
                      {t('nav.signIn')}
                    </Link>
                    <Link
                      to="/sign-up"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#14213D] text-sm font-medium text-white"
                    >
                      {t('nav.signUp')}
                    </Link>
                  </div>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
