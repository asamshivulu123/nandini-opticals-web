import { createClient } from '@supabase/supabase-js';
import { runtimeConfig } from '../../config/runtime.js';

const supabaseUrl = runtimeConfig.supabaseUrl;
const supabaseAnonKey = runtimeConfig.supabaseAnonKey;

export const isSupabaseReady = Boolean(
  supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('your-project-ref')
);

export const supabase = isSupabaseReady
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        storageKey: 'nandini-admin-auth',
      },
    })
  : null;
