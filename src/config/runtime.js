const runtime =
  typeof window !== 'undefined' && window.__NANDINI_CONFIG__
    ? window.__NANDINI_CONFIG__
    : {};

function resolveApiBaseUrl() {
  if (runtime.apiBaseUrl) return runtime.apiBaseUrl;
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (
    import.meta.env.PROD &&
    envUrl &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(envUrl)
  ) {
    return '/api/v1';
  }
  return envUrl || '/api/v1';
}

export const runtimeConfig = {
  apiBaseUrl: resolveApiBaseUrl(),
  supabaseUrl: runtime.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: runtime.supabaseAnonKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  clerkPublishableKey:
    runtime.clerkPublishableKey || import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '',
  whatsappDigits:
    runtime.whatsappDigits || import.meta.env.VITE_WHATSAPP_DIGITS || '918142772048',
  razorpayKeyId:
    runtime.razorpayKeyId || import.meta.env.VITE_RAZORPAY_KEY_ID || '',
};
