import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect } from 'react';
import { AuthenticateWithRedirectCallback, ClerkProvider } from '@clerk/react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CartDrawer } from './components/cart/CartDrawer.jsx';
import { FloatingWhatsApp } from './components/layout/FloatingWhatsApp.jsx';
import { Footer } from './components/layout/Footer.jsx';
import { Header } from './components/layout/Header.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { SiteProvider } from './context/SiteContext.jsx';
import Home from './pages/Home.jsx';
import { clerkPublishableKey, isClerkReady } from './services/clerk.js';

const Products = lazy(() => import('./pages/Products.jsx'));
const ProductDetails = lazy(() => import('./pages/ProductDetails.jsx'));
const LensSelection = lazy(() => import('./pages/LensSelection.jsx'));
const Reviews = lazy(() => import('./pages/Reviews.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const Explore = lazy(() => import('./pages/Explore.jsx'));
const BookEyeTest = lazy(() => import('./pages/BookEyeTest.jsx'));
const Contact = lazy(() => import('./pages/Contact.jsx'));
const Cart = lazy(() => import('./pages/Cart.jsx'));
const Checkout = lazy(() => import('./pages/Checkout.jsx'));
const SignIn = lazy(() => import('./pages/SignIn.jsx'));
const SignUp = lazy(() => import('./pages/SignUp.jsx'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword.jsx'));
const Account = lazy(() => import('./pages/Account.jsx'));
const PolicyPage = lazy(() => import('./pages/PolicyPage.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const VirtualTryOnPage = lazy(() => import('./pages/VirtualTryOnPage.jsx'));
const AdminRoutes = lazy(() => import('./admin/AdminRoutes.jsx'));

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#14213D] border-t-[#C9A227]" />
    </div>
  );
}

function StorefrontLayout() {
  return (
    <AuthProvider>
      <SiteProvider>
        <CartProvider>
          <div className="flex min-h-screen flex-col bg-white">
            <Header />
            <main className="flex-1">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/products" element={<Products />} />
                  <Route path="/products/:slug" element={<ProductDetails />} />
                  <Route path="/virtual-try-on" element={<VirtualTryOnPage />} />
                  <Route path="/lens-selection/:slug" element={<LensSelection />} />
                  <Route path="/reviews" element={<Reviews />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/explore" element={<Explore />} />
                  <Route path="/book-eye-test" element={<BookEyeTest />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/cart" element={<Cart />} />
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/sign-in/*" element={<SignIn />} />
                  <Route path="/sign-up/*" element={<SignUp />} />
                  <Route
                    path="/sso-callback"
                    element={
                      <AuthenticateWithRedirectCallback
                        signInFallbackRedirectUrl="/"
                        signUpFallbackRedirectUrl="/"
                      />
                    }
                  />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="/privacy-policy" element={<PolicyPage type="privacy" />} />
                  <Route path="/terms-and-conditions" element={<PolicyPage type="terms" />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </main>
            <Footer />
            <CartDrawer />
            <FloatingWhatsApp />
          </div>
        </CartProvider>
      </SiteProvider>
    </AuthProvider>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

function ClerkRouterProvider({ children }) {
  const navigate = useNavigate();
  const routerPush = useCallback((to) => navigate(to), [navigate]);
  const routerReplace = useCallback((to) => navigate(to, { replace: true }), [navigate]);

  if (!isClerkReady) {
    return children;
  }

  return (
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      routerPush={routerPush}
      routerReplace={routerReplace}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}

function RoutePrefetcher() {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const prefetch = () => {
      import('./pages/Products.jsx').catch(() => {});
      import('./pages/ProductDetails.jsx').catch(() => {});
      import('./pages/BookEyeTest.jsx').catch(() => {});
      import('./pages/VirtualTryOnPage.jsx').catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prefetch, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(prefetch, 1200);
    return () => clearTimeout(timer);
  }, []);
  return null;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ScrollToTop />
        <RoutePrefetcher />
        <ClerkRouterProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/admin/*" element={<AdminRoutes />} />
              <Route path="/*" element={<StorefrontLayout />} />
            </Routes>
          </Suspense>
        </ClerkRouterProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
