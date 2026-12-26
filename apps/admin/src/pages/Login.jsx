import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { BrandLogo, Button } from '@nandini/ui';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';

export default function Login() {
  const { isAdminAuthenticated, loading, authError, signIn } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!loading && isAdminAuthenticated) {
    return <Navigate to="/" replace />;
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

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#14213D]">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#14213D]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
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
      </div>
    </div>
  );
}
