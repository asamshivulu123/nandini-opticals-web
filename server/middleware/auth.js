import { isClerkConfigured, verifyClerkSessionToken } from '../config/clerk.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../config/supabase.js';
import { resolveOrCreateProfileForClerkUser } from '../services/userSyncService.js';
import { AppError } from '../utils/AppError.js';

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

/**
 * Customer authentication middleware: verifies Clerk session JWTs and
 * resolves/imports the corresponding customer profile from Supabase.
 */
export async function requireAuth(req, res, next) {
  try {
    if (!isSupabaseConfigured() || !isClerkConfigured()) {
      return next(
        new AppError('Customer authentication service is not configured', 503, 'SERVICE_UNAVAILABLE')
      );
    }

    const token = extractBearerToken(req);
    if (!token) {
      return next(new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED'));
    }

    let payload;
    try {
      payload = await verifyClerkSessionToken(token);
    } catch {
      return next(new AppError('Invalid or expired session. Please sign in again.', 401, 'UNAUTHORIZED'));
    }

    const clerkUserId = payload?.sub;
    if (!clerkUserId) {
      return next(new AppError('Invalid authentication token.', 401, 'UNAUTHORIZED'));
    }

    const supabase = getSupabaseAdmin();
    const profile = await resolveOrCreateProfileForClerkUser(supabase, clerkUserId);

    req.clerkUserId = clerkUserId;
    req.profile = profile;
    req.user = {
      id: profile.id,
      clerkId: clerkUserId,
      email: profile.email || '',
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Optional customer authentication using Clerk session JWTs.
 */
export async function optionalAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token || !isSupabaseConfigured() || !isClerkConfigured()) {
    return next();
  }
  try {
    const payload = await verifyClerkSessionToken(token);
    const clerkUserId = payload?.sub;
    if (clerkUserId) {
      const supabase = getSupabaseAdmin();
      const profile = await resolveOrCreateProfileForClerkUser(supabase, clerkUserId);
      req.clerkUserId = clerkUserId;
      req.profile = profile;
      req.user = {
        id: profile.id,
        clerkId: clerkUserId,
        email: profile.email || '',
      };
    }
  } catch {
    // Ignore optional auth failures
  }
  return next();
}

/**
 * Admin authentication middleware: verifies Supabase Auth JWTs ONLY.
 * Clerk tokens are never accepted for admin access.
 */
export async function requireSupabaseAdminAuth(req, res, next) {
  try {
    if (!isSupabaseConfigured()) {
      return next(new AppError('Admin authentication service is not configured', 503, 'SERVICE_UNAVAILABLE'));
    }

    const token = extractBearerToken(req);
    if (!token) {
      return next(new AppError('Administrator authentication required. Please sign in.', 401, 'UNAUTHORIZED'));
    }

    const supabase = getSupabaseAdmin();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      return next(new AppError('Invalid or expired admin session. Please sign in again.', 401, 'UNAUTHORIZED'));
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, full_name, email, mobile_number, role, is_review_eligible, preferred_language')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      return next(new AppError('Unable to load administrator profile', 500, 'PROFILE_LOAD_FAILED'));
    }

    req.user = user;
    req.profile = profile || null;

    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || !req.profile || req.profile.role !== 'admin') {
    return next(new AppError('Administrator access required.', 403, 'FORBIDDEN'));
  }
  return next();
}
