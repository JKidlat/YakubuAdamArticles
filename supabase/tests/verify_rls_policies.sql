-- ============================================================================
-- Backend Verification Script: Test RLS Policies & Storage Bucket
-- ============================================================================
-- Run this in Supabase SQL Editor after running migrations 001-004 and
-- promoting your primary admin.
-- ============================================================================

-- 1. Confirm RLS is enabled on both public tables
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('articles', 'profiles');

-- 2. Confirm storage bucket configuration
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'article-images';

-- 3. Confirm all policies exist
SELECT tablename, policyname, roles, cmd
FROM pg_policies
WHERE (schemaname = 'public' AND tablename IN ('articles', 'profiles'))
   OR (schemaname = 'storage' AND tablename = 'objects')
ORDER BY tablename, policyname;

-- 4. Simulate anonymous visitor read on articles (should only return 'published')
BEGIN;
  SET LOCAL ROLE anon;
  SELECT status, COUNT(*) AS visible_count
  FROM public.articles
  GROUP BY status;
ROLLBACK;

-- 5. Confirm anonymous visitor cannot read profiles (should return 0 rows or permission error)
BEGIN;
  SET LOCAL ROLE anon;
  SELECT COUNT(*) AS visible_profiles FROM public.profiles;
ROLLBACK;
