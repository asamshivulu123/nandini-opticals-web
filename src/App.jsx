import React, { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CartDrawer } from './components/cart/CartDrawer.jsx';
import { FloatingWhatsApp } from './components/layout/FloatingWhatsApp.jsx';
import { Footer } from './components/layout/Footer.jsx';
import { Header } from './components/layout/Header.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { SiteProvider } from './context/SiteContext.jsx';

const Home = lazy(() => import('./pages/Home.jsx'));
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
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="/privacy-policy" element={<PolicyPage type="privacy" />} />
                  <Route path="/terms-and-conditions" element={<PolicyPage type="terms" />} />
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

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/admin/*" element={<AdminRoutes />} />
            <Route path="/*" element={<StorefrontLayout />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MotionConfig>
  );
}
