-- ============================================================================
-- Migration 003: Supabase Storage Bucket & Policies (article-images)
-- ============================================================================

-- Create public bucket for article featured and inline images (5 MB limit, JPEG/PNG/WebP only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'article-images',
  'article-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access so visitors can view images in published articles
DROP POLICY IF EXISTS "Public can read article images" ON storage.objects;
CREATE POLICY "Public can read article images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'article-images');

-- Authorised admins only: upload images
DROP POLICY IF EXISTS "Admins can upload article images" ON storage.objects;
CREATE POLICY "Admins can upload article images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'article-images'
    AND public.is_admin()
  );

-- Authorised admins only: replace/update images
DROP POLICY IF EXISTS "Admins can update article images" ON storage.objects;
CREATE POLICY "Admins can update article images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'article-images'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'article-images'
    AND public.is_admin()
  );

-- Authorised admins only: delete images
DROP POLICY IF EXISTS "Admins can delete article images" ON storage.objects;
CREATE POLICY "Admins can delete article images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'article-images'
    AND public.is_admin()
  );
