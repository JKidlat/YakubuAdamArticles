-- ============================================================================
-- Migration 002: Row Level Security (RLS) & Privilege Protection
-- ============================================================================

-- Security definer helper to check whether the current authenticated user is an admin.
-- Because search_path is pinned to public, it cannot be hijacked via schema injection.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- Prevent non-privileged sessions from escalating their own role or modifying is_primary.
-- SQL Editor (postgres/supabase_admin) and Edge Functions (service_role) have auth.uid() IS NULL
-- or jwt role = 'service_role' and remain authorized to manage roles.
CREATE OR REPLACE FUNCTION public.protect_profile_privileges()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_role TEXT := COALESCE(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF auth.uid() IS NOT NULL AND jwt_role <> 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Unauthorized: role cannot be modified from client sessions.';
    END IF;
    IF NEW.is_primary IS DISTINCT FROM OLD.is_primary THEN
      RAISE EXCEPTION 'Unauthorized: primary admin flag cannot be modified from client sessions.';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Unauthorized: profile email must be changed through Supabase Auth.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_privileges ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileges();

-- ----------------------------------------------------------------------------
-- Enable RLS on all application tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Profiles Policies
-- Public visitors have ZERO access to profiles.
-- Authenticated non-admin users have ZERO access to admin profiles.
-- Authorised admins can view admin profiles and update their own full_name.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can view profiles" ON public.profiles;
CREATE POLICY "Admins can view profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update own profile" ON public.profiles;
CREATE POLICY "Admins can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin() AND id = auth.uid())
  WITH CHECK (public.is_admin() AND id = auth.uid());

-- ----------------------------------------------------------------------------
-- Articles Policies
-- Public visitors (anon & non-admin authenticated) can ONLY read published articles.
-- Drafts are strictly invisible unless public.is_admin() is true.
-- Only authorised admins can insert, update, publish/unpublish, or delete articles.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read published articles" ON public.articles;
CREATE POLICY "Public can read published articles"
  ON public.articles
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Admins can read all articles" ON public.articles;
CREATE POLICY "Admins can read all articles"
  ON public.articles
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert articles" ON public.articles;
CREATE POLICY "Admins can insert articles"
  ON public.articles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update articles" ON public.articles;
CREATE POLICY "Admins can update articles"
  ON public.articles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete articles" ON public.articles;
CREATE POLICY "Admins can delete articles"
  ON public.articles
  FOR DELETE
  TO authenticated
  USING (public.is_admin());
