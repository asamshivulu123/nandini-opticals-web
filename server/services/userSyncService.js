import { getClerkClient } from '../config/clerk.js';
import { AppError } from '../utils/AppError.js';

const PROFILE_SELECT =
  'id, clerk_id, full_name, email, mobile_number, role, is_review_eligible, preferred_language';

function extractClerkUserDetails(clerkUser) {
  const primaryEmailObj =
    clerkUser.emailAddresses?.find((e) => e.id === clerkUser.primaryEmailAddressId) ||
    clerkUser.emailAddresses?.[0] ||
    null;

  const email = primaryEmailObj?.emailAddress?.trim() || '';
  const isEmailVerified = primaryEmailObj?.verification?.status === 'verified';

  const primaryPhoneObj =
    clerkUser.phoneNumbers?.find((p) => p.id === clerkUser.primaryPhoneNumberId) ||
    clerkUser.phoneNumbers?.[0] ||
    null;

  const metaFullName =
    typeof clerkUser.unsafeMetadata?.fullName === 'string'
      ? clerkUser.unsafeMetadata.fullName.trim()
      : '';
  const metaMobile =
    typeof clerkUser.unsafeMetadata?.mobileNumber === 'string'
      ? clerkUser.unsafeMetadata.mobileNumber.trim()
      : '';

  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
    metaFullName ||
    clerkUser.username ||
    '';

  const mobileNumber = primaryPhoneObj?.phoneNumber?.trim() || metaMobile || '';

  return { email, isEmailVerified, fullName, mobileNumber };
}

/**
 * Ensures the Clerk-authenticated user has a corresponding customer row in
 * Supabase `public.profiles` and returns that profile.
 */
export async function resolveOrCreateProfileForClerkUser(supabase, clerkUserId, options = {}) {
  const { syncDetails = false } = options;

  const { data: existingByClerk, error: lookupError } = await supabase
    .from('profiles')
    .select(PROFILE_SELECT)
    .eq('clerk_id', clerkUserId)
    .maybeSingle();

  if (lookupError) {
    throw new AppError('Unable to load user profile', 500, 'PROFILE_LOAD_FAILED');
  }

  if (existingByClerk && !syncDetails) {
    return existingByClerk;
  }

  let clerkDetails = { email: '', isEmailVerified: false, fullName: '', mobileNumber: '' };
  try {
    const clerkUser = await getClerkClient().users.getUser(clerkUserId);
    clerkDetails = extractClerkUserDetails(clerkUser);
  } catch (err) {
    if (existingByClerk) {
      return existingByClerk;
    }
    throw new AppError(
      `Unable to verify Clerk user details: ${err.message}`,
      401,
      'CLERK_USER_FETCH_FAILED'
    );
  }

  if (existingByClerk) {
    const updates = {};
    if (!existingByClerk.email && clerkDetails.email) updates.email = clerkDetails.email;
    if (!existingByClerk.full_name && clerkDetails.fullName) updates.full_name = clerkDetails.fullName;
    if (!existingByClerk.mobile_number && clerkDetails.mobileNumber) {
      updates.mobile_number = clerkDetails.mobileNumber;
    }

    if (Object.keys(updates).length === 0) {
      return existingByClerk;
    }

    const { data: updated, error: updateErr } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', existingByClerk.id)
      .select(PROFILE_SELECT)
      .single();

    if (updateErr) {
      throw new AppError('Unable to update synced user profile', 500, 'PROFILE_SYNC_FAILED');
    }
    return updated;
  }

  // Link to an existing unlinked customer profile with the same verified email
  if (clerkDetails.email && clerkDetails.isEmailVerified) {
    const { data: existingByEmail } = await supabase
      .from('profiles')
      .select(PROFILE_SELECT)
      .ilike('email', clerkDetails.email)
      .eq('role', 'customer')
      .is('clerk_id', null)
      .limit(1)
      .maybeSingle();

    if (existingByEmail) {
      const updates = {
        clerk_id: clerkUserId,
        full_name: existingByEmail.full_name || clerkDetails.fullName,
        mobile_number: existingByEmail.mobile_number || clerkDetails.mobileNumber,
      };

      const { data: linked, error: linkErr } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', existingByEmail.id)
        .select(PROFILE_SELECT)
        .single();

      if (!linkErr && linked) {
        return linked;
      }
    }
  }

  // Create a new customer profile in Supabase for this Clerk user
  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .insert({
      clerk_id: clerkUserId,
      full_name: clerkDetails.fullName,
      email: clerkDetails.email,
      mobile_number: clerkDetails.mobileNumber,
      role: 'customer',
    })
    .select(PROFILE_SELECT)
    .single();

  if (insertError) {
    // Handle concurrent initial requests racing to create the same clerk_id row
    if (insertError.code === '23505') {
      const { data: raced } = await supabase
        .from('profiles')
        .select(PROFILE_SELECT)
        .eq('clerk_id', clerkUserId)
        .maybeSingle();
      if (raced) return raced;
    }
    throw new AppError(
      `Unable to create customer profile in Supabase: ${insertError.message}`,
      500,
      'PROFILE_CREATE_FAILED'
    );
  }

  return created;
}

/**
 * Imports all customer-owned data from Supabase for the verified user profile.
 */
export async function importSupabaseCustomerData(supabase, profile) {
  const [{ data: addresses }, { data: prescriptions }, { data: wishlist }] = await Promise.all([
    supabase
      .from('addresses')
      .select('*')
      .eq('user_id', profile.id)
      .order('is_default', { ascending: false }),
    supabase
      .from('prescriptions')
      .select(
        'id, submission_method, right_eye, left_eye, file_name, file_mime_type, consent_stored, notes, created_at'
      )
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('wishlists')
      .select(
        'id, product_id, created_at, products(id, name, slug, brand_name, original_price, discounted_price, frame_color, stock_quantity, is_published, product_images(image_url, is_primary))'
      )
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false }),
  ]);

  return {
    profile,
    addresses: addresses || [],
    prescriptions: prescriptions || [],
    wishlist: (wishlist || []).filter((w) => w.products?.is_published),
  };
}
