-- ============================================================================
-- Migration 004: Auth Profile Sync Trigger & Safe Operational Helpers
-- ============================================================================

-- Automatically create a non-privileged profile record when a user is added to auth.users.
-- Note: role defaults to 'restricted'. Admin privileges must be granted explicitly.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, is_primary)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'restricted',
    FALSE
  )
  ON CONFLICT (id) DO UPDATE
  SET email = COALESCE(EXCLUDED.email, public.profiles.email);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- Check whether a given storage path is still referenced by any OTHER article
-- (used before deleting stored images when deleting or updating an article).
CREATE OR REPLACE FUNCTION public.is_image_path_referenced(
  target_path TEXT,
  exclude_article_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF target_path IS NULL OR length(trim(target_path)) = 0 THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.articles a
    WHERE (exclude_article_id IS NULL OR a.id <> exclude_article_id)
      AND (
        a.featured_image_path = target_path
        OR strpos(COALESCE(a.featured_image, ''), target_path) > 0
        OR strpos(COALESCE(a.content, ''), target_path) > 0
      )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_image_path_referenced(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_image_path_referenced(TEXT, UUID) TO authenticated, service_role;

-- Backfill profiles for any auth.users created before migrations ran
INSERT INTO public.profiles (id, email, full_name, role, is_primary)
SELECT
  u.id,
  COALESCE(u.email, ''),
  COALESCE(u.raw_user_meta_data ->> 'full_name', ''),
  'restricted',
  FALSE
FROM auth.users u
ON CONFLICT (id) DO NOTHING;
