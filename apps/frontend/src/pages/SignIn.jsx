import React from 'react';
import { SignIn as ClerkSignIn } from '@clerk/react';
import { AlertCircle } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { BrandLogo, Button } from '@nandini/ui';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const clerkAppearance = {
  variables: {
    colorPrimary: '#14213D',
    colorText: '#14213D',
    colorTextSecondary: '#4B5563',
    colorBackground: '#FFFFFF',
    colorInputBackground: '#FFFFFF',
    colorInputText: '#14213D',
    borderRadius: '12px',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'w-full shadow-xs border border-[#E5E7EB] rounded-[12px]',
    formButtonPrimary: 'bg-[#14213D] hover:bg-[#1d2e54] text-white font-semibold shadow-none',
    footerActionLink: 'text-[#14213D] hover:text-[#C9A227] font-semibold',
  },
};

export default function SignIn() {
  const location = useLocation();
  const { isAuthenticated, loading, isClerkConfigured } = useAuth();

  useDocumentTitle('Sign In');

  const redirectTo = location.state?.from || '/';

  if (!loading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  return (
    <PageTransition className="mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 text-center">
        <div className="inline-flex justify-center">
          <BrandLogo variant="light" size="sm" showTagline={false} />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-[#14213D]">Welcome Back</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Sign in with Clerk to customize lenses, load your Supabase profile, and order on WhatsApp.
        </p>
      </div>

      {!isClerkConfigured ? (
        <div className="w-full rounded-[12px] border border-amber-200 bg-amber-50 p-6 text-center space-y-3">
          <AlertCircle size={28} className="mx-auto text-amber-600" />
          <h2 className="text-base font-semibold text-[#14213D]">Clerk Authentication Not Configured</h2>
          <p className="text-xs text-[#4B5563]">
            Set <code className="font-mono text-[#14213D]">VITE_CLERK_PUBLISHABLE_KEY</code> in{' '}
            <code className="font-mono text-[#14213D]">apps/frontend/.env</code> and{' '}
            <code className="font-mono text-[#14213D]">CLERK_SECRET_KEY</code> in{' '}
            <code className="font-mono text-[#14213D]">apps/backend/.env</code> to enable customer sign-in.
          </p>
          <Link to="/" className="inline-block">
            <Button variant="outline" size="sm">Return Home</Button>
          </Link>
        </div>
      ) : (
        <ClerkSignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          fallbackRedirectUrl={redirectTo}
          appearance={clerkAppearance}
        />
      )}
    </PageTransition>
  );
}
