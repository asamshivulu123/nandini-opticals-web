import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth as useClerkAuth, useClerk, useUser } from '@clerk/react';
import { api, setAuthTokenGetter } from '../services/api.js';
import { isClerkReady } from '../services/clerk.js';

const AuthContext = createContext(null);

const EMPTY_CUSTOMER_DATA = {
  profile: null,
  addresses: [],
  prescriptions: [],
  wishlist: [],
};

function ClerkAuthProvider({ children }) {
  const { isLoaded, isSignedIn, userId, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const { signOut: clerkSignOut } = useClerk();

  const [customerData, setCustomerData] = useState(EMPTY_CUSTOMER_DATA);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const lastSyncedUserIdRef = useRef(null);

  // Keep Axios token getter synchronously updated before child effects fire
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  setAuthTokenGetter(isSignedIn ? () => getTokenRef.current() : null);

  const importSupabaseUser = useCallback(async (isInitialSync = false) => {
    setSyncing(true);
    setSyncError('');
    try {
      const endpoint = isInitialSync ? '/auth/sync' : '/profile';
      const res = isInitialSync ? await api.post(endpoint) : await api.get(endpoint);
      const data = res.data?.data || EMPTY_CUSTOMER_DATA;
      setCustomerData({
        profile: data.profile || null,
        addresses: data.addresses || [],
        prescriptions: data.prescriptions || [],
        wishlist: data.wishlist || [],
      });
      return data;
    } catch (err) {
      setSyncError(err.message || 'Failed to load your account data from Supabase.');
      setCustomerData(EMPTY_CUSTOMER_DATA);
      return null;
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      lastSyncedUserIdRef.current = null;
      setCustomerData(EMPTY_CUSTOMER_DATA);
      setSyncError('');
      setSyncing(false);
      return;
    }

    if (lastSyncedUserIdRef.current === userId) {
      return;
    }

    lastSyncedUserIdRef.current = userId;
    importSupabaseUser(true);
  }, [isLoaded, isSignedIn, userId, importSupabaseUser]);

  const signOut = async () => {
    lastSyncedUserIdRef.current = null;
    setAuthTokenGetter(null);
    setCustomerData(EMPTY_CUSTOMER_DATA);
    setSyncError('');
    await clerkSignOut({ redirectUrl: '/' });
  };

  const value = {
    isClerkConfigured: true,
    user: clerkUser || null,
    profile: customerData.profile,
    customerData,
    isAuthenticated: Boolean(isLoaded && isSignedIn),
    loading: !isLoaded || syncing,
    syncError,
    signOut,
    refreshProfile: () => (isSignedIn ? importSupabaseUser(false) : Promise.resolve(null)),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function UnconfiguredAuthProvider({ children }) {
  setAuthTokenGetter(null);
  const value = {
    isClerkConfigured: false,
    user: null,
    profile: null,
    customerData: EMPTY_CUSTOMER_DATA,
    isAuthenticated: false,
    loading: false,
    syncError: '',
    signOut: async () => {},
    refreshProfile: async () => null,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }) {
  if (!isClerkReady) {
    return <UnconfiguredAuthProvider>{children}</UnconfiguredAuthProvider>;
  }
  return <ClerkAuthProvider>{children}</ClerkAuthProvider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
