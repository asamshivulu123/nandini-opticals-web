-- Nandini Opticals - Support Clerk Customer Authentication with Supabase Database
-- Customers authenticate via Clerk (mapped via clerk_id); Admins continue using Supabase Auth only.

-- 1. Allow profiles.id to be generated independently of auth.users for Clerk customers,
--    while preserving auth.users-linked profiles for Supabase-only Admin accounts.
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_id_fkey;

ALTER TABLE public.profiles
  ALTER COLUMN id SET DEFAULT gen_random_uuid();

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS clerk_id TEXT UNIQUE;

CREATE INDEX IF NOT EXISTS idx_profiles_clerk_id ON public.profiles (clerk_id)
  WHERE clerk_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower ON public.profiles (LOWER(email));
