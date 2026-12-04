/**
 * Supabase Storage Service (article-images bucket)
 * ------------------------------------------------
 * Handles validated image uploads under featured/<articleId>/ and content/<articleId>/
 * and cleans up deleted/replaced files only when unreferenced by other articles.
 */
import { getSupabaseClient } from '../config/supabase.js';
import { SITE_CONFIG } from '../config/site-config.js';
import { validateImageFile } from '../utils/validation.js';
import { extractImageUrlsFromHtml } from '../utils/sanitise-html.js';

const BUCKET = SITE_CONFIG.uploads.bucketName;

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured.');
  }
  return client;
}

function sanitizeFileName(name) {
  const parts = String(name || 'image').split('.');
  const ext = parts.length > 1 ? parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') : 'webp';
  const base = parts
    .join('.')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  return `${base || 'image'}.${ext || 'webp'}`;
}

export function extractStoragePathFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
}

export async function uploadArticleImage(
  file,
  { articleId = 'drafts', folder = 'featured', onProgress } = {}
) {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const supabase = requireClient();
  const safeFolder = folder === 'content' ? 'content' : 'featured';
  const safeArticleId = String(articleId || 'drafts').replace(/[^a-zA-Z0-9_-]/g, '');
  const uniquePrefix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const storagePath = `${safeFolder}/${safeArticleId}/${uniquePrefix}-${sanitizeFileName(file.name)}`;

  if (typeof onProgress === 'function') onProgress(25);

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, file, {
      cacheControl: '31536000',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Image upload failed. Ensure you are signed in as an admin.');
  }

  if (typeof onProgress === 'function') onProgress(85);

  const { data: publicUrlData } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);

  if (typeof onProgress === 'function') onProgress(100);

  return {
    path: storagePath,
    publicUrl: publicUrlData.publicUrl,
  };
}

export async function deleteImageIfUnreferenced(storagePath, excludeArticleId = null) {
  if (!storagePath) return false;
  const supabase = requireClient();

  const { data: isReferenced, error: refError } = await supabase.rpc(
    'is_image_path_referenced',
    {
      target_path: storagePath,
      exclude_article_id: excludeArticleId,
    }
  );

  if (refError) {
    console.warn('Could not check image references:', refError.message);
    return false;
  }

  if (isReferenced) {
    return false;
  }

  const { error: removeError } = await supabase.storage.from(BUCKET).remove([storagePath]);
  if (removeError) {
    console.warn('Storage removal warning:', removeError.message);
    return false;
  }

  return true;
}

export async function cleanupArticleImages(article) {
  if (!article) return;

  const candidatePaths = new Set();
  if (article.featured_image_path) {
    candidatePaths.add(article.featured_image_path);
  } else if (article.featured_image) {
    const parsed = extractStoragePathFromUrl(article.featured_image);
    if (parsed) candidatePaths.add(parsed);
  }

  const inlineUrls = extractImageUrlsFromHtml(article.content || '');
  inlineUrls.forEach((url) => {
    const parsed = extractStoragePathFromUrl(url);
    if (parsed) candidatePaths.add(parsed);
  });

  for (const path of candidatePaths) {
    await deleteImageIfUnreferenced(path, article.id || null);
  }
}
