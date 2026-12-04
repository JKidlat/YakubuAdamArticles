-- ============================================================================
-- Promote First / Primary Administrator
-- ============================================================================
-- STEP 1: In Supabase Dashboard -> Authentication -> Users -> Add user,
--         create the administrator account:
--           Email: jansah.klintaps@gmail.com
--           Auto Confirm User: ON
--           Password: (the configured initial password)
--
-- STEP 2: Run this SQL in Supabase SQL Editor to grant primary admin privileges:
-- ============================================================================

INSERT INTO public.profiles (id, email, full_name, role, is_primary)
SELECT
  u.id,
  u.email,
  'Yakubu Adam Administrator',
  'admin',
  TRUE
FROM auth.users u
WHERE lower(u.email) = 'jansah.klintaps@gmail.com'
ON CONFLICT (id) DO UPDATE
SET
  role = 'admin',
  is_primary = TRUE,
  email = EXCLUDED.email,
  updated_at = NOW();

-- Verify promotion succeeded (should return 1 row with role = 'admin', is_primary = true)
SELECT id, email, full_name, role, is_primary, created_at
FROM public.profiles
WHERE lower(email) = 'jansah.klintaps@gmail.com';
