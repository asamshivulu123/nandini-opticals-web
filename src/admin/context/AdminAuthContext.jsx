import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { adminApi } from '../services/api.js';
import { isSupabaseReady, supabase } from '../services/supabase.js';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [adminUser, setAdminUser] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const verifyAdminSession = useCallback(async (session) => {
    if (!session?.access_token) {
      setAdminUser(null);
      setAdminProfile(null);
      return false;
    }
    try {
      const res = await adminApi.get('/admin/profile');
      const profile = res.data?.data?.profile;
      if (profile?.role !== 'admin') {
        setAuthError('Access denied. Administrator role is required.');
        await supabase?.auth.signOut();
        setAdminUser(null);
        setAdminProfile(null);
        return false;
      }
      setAuthError('');
      setAdminUser(session.user);
      setAdminProfile(profile);
      return true;
    } catch (err) {
      setAuthError(err.message || 'Access denied. Administrator role is required.');
      await supabase?.auth.signOut();
      setAdminUser(null);
      setAdminProfile(null);
      return false;
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseReady || !supabase) {
      setLoading(false);
      return;
    }
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      verifyAdminSession(session).finally(() => {
        if (mounted) setLoading(false);
      });
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      verifyAdminSession(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [verifyAdminSession]);

  const signIn = async (email, password) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in .env');
    }
    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    const ok = await verifyAdminSession(data.session);
    if (!ok) throw new Error('This account does not have administrator permissions.');
    return data;
  };

  const signOut = async () => {
    await supabase?.auth.signOut();
    setAdminUser(null);
    setAdminProfile(null);
  };

  return (
    <AdminAuthContext.Provider
      value={{
        adminUser,
        adminProfile,
        isAdminAuthenticated: Boolean(adminUser && adminProfile?.role === 'admin'),
        loading,
        authError,
        signIn,
        signOut,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
