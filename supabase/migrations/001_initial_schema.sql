-- ============================================================================
-- Migration 001: Initial Schema (profiles & articles)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Reusable updated_at trigger function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- Profiles table (associated with auth.users)
-- Only users with role = 'admin' are granted administrative privileges.
-- Default role for any newly created auth user is 'restricted' until explicitly
-- promoted by an owner-controlled SQL step or the manage-admins Edge Function.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'restricted' CHECK (role IN ('admin', 'restricted')),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(lower(email));

DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- Articles table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 250),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  excerpt TEXT NOT NULL DEFAULT '' CHECK (char_length(excerpt) <= 600),
  content TEXT NOT NULL DEFAULT '',
  featured_image TEXT,
  featured_image_path TEXT,
  category TEXT CHECK (category IS NULL OR char_length(trim(category)) <= 100),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT 'Yakubu Adam',
  seo_title TEXT CHECK (seo_title IS NULL OR char_length(seo_title) <= 160),
  seo_description TEXT CHECK (seo_description IS NULL OR char_length(seo_description) <= 320),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_articles_status_published_at
  ON public.articles(status, published_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_articles_category
  ON public.articles(category)
  WHERE category IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_articles_updated_at
  ON public.articles(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_author_id
  ON public.articles(author_id);

DROP TRIGGER IF EXISTS set_articles_updated_at ON public.articles;
CREATE TRIGGER set_articles_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Automatically set published_at when an article is published for the first time
CREATE OR REPLACE FUNCTION public.handle_article_publish_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'published' AND NEW.published_at IS NULL THEN
    NEW.published_at = NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_articles_published_at ON public.articles;
CREATE TRIGGER set_articles_published_at
  BEFORE INSERT OR UPDATE ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_article_publish_timestamp();
