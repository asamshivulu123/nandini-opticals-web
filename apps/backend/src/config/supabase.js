import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

let supabaseAdminInstance = null;
let supabaseAnonInstance = null;

export function isSupabaseConfigured() {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseServiceRoleKey &&
      !env.supabaseUrl.includes('your-project-ref')
  );
}

export function getSupabaseAdmin() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in apps/backend/.env.'
    );
  }
  if (!supabaseAdminInstance) {
    supabaseAdminInstance = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return supabaseAdminInstance;
}

export function getSupabaseAnon() {
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error(
      'Supabase anon client is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.'
    );
  }
  if (!supabaseAnonInstance) {
    supabaseAnonInstance = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return supabaseAnonInstance;
}
