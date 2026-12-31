import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function ForgotPassword() {
  useDocumentTitle('Reset Password', 'Password recovery for your Nandini Opticals account.', { noindex: true });

  return (
    <PageTransition className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-[12px] border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-xs space-y-4 text-center">
        <h1 className="text-2xl font-bold text-[#14213D]">Reset Your Password</h1>
        <p className="text-sm text-[#4B5563]">
          Password recovery and verification codes are handled securely on the Clerk Sign In page.
          Click &ldquo;Forgot password?&rdquo; after entering your email.
        </p>
        <Link to="/sign-in" className="block">
          <Button className="w-full">Continue to Sign In</Button>
        </Link>
      </div>
    </PageTransition>
  );
}
