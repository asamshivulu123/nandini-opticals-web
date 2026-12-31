import React, { useState } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { BrandLogo, Button } from '../../ui/index.js';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import { isSupabaseReady } from '../services/supabase.js';

export default function Login() {
  useDocumentTitle('Admin Login', 'Administrator login for Nandini Opticals.', { noindex: true });
  const { isAdminAuthenticated, loading, authError, signIn } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && isAdminAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#14213D] px-4 py-12">
      <div className="w-full max-w-md rounded-[12px] border border-[#E5E7EB] bg-white p-8 shadow-2xl">
        <div className="text-center">
          <div className="inline-flex justify-center">
            <BrandLogo variant="light" size="md" />
          </div>
          <h1 className="mt-5 text-xl font-bold text-[#14213D]">Admin Dashboard Sign In</h1>
          <p className="mt-1 text-xs text-[#4B5563]">
            Authorized Nandini Opticals administrators only.
          </p>
        </div>

        {!isSupabaseReady && (
          <div className="mt-5 rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            Supabase is not configured. Set <code className="font-mono">SUPABASE_URL</code> and{' '}
            <code className="font-mono">SUPABASE_ANON_KEY</code> in <code className="font-mono">.env</code>.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#14213D]">Admin Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm text-[#14213D]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#14213D]">Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm text-[#14213D]"
            />
          </div>

          {(error || authError) && (
            <p className="rounded-[10px] bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error || authError}
            </p>
          )}

          <Button type="submit" loading={submitting} className="w-full">
            <Lock size={16} />
            Sign In to Admin
          </Button>
        </form>

        <div className="mt-6 border-t border-[#E5E7EB] pt-4 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4B5563] hover:text-[#14213D]"
          >
            <ArrowLeft size={14} />
            Back to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
