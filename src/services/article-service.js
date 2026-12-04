import { getSupabaseClient } from '../config/supabase.js';
import { SITE_CONFIG } from '../config/site-config.js';
import { extractImageUrlsFromHtml, sanitiseArticleHtml } from '../utils/sanitise-html.js';
import { cleanupArticleImages, deleteImageIfUnreferenced, extractStoragePathFromUrl } from './storage-service.js';

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured. Check your environment variables.');
  }
  return client;
}

// ============================================================================
// Public Queries (Strictly limited to status = 'published' by both query & RLS)
// ============================================================================

export async function fetchPublishedArticles() {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('articles')
    .select(
      'id, title, slug, excerpt, featured_image, category, author_name, published_at, created_at, updated_at'
    )
    .eq('status', 'published')
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error('Unable to connect to the publications database.');
  }

  return data || [];
}

export async function fetchPublishedArticleBySlug(slug) {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('articles')
    .select(
      'id, title, slug, excerpt, content, featured_image, category, author_name, seo_title, seo_description, published_at, created_at, updated_at'
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (error) {
    throw new Error('Unable to load the requested article.');
  }

  return data;
}

export async function fetchRelatedPublishedArticles(category, excludeId, limit = 3) {
  const supabase = requireClient();
  let query = supabase
    .from('articles')
    .select('id, title, slug, excerpt, featured_image, category, published_at, created_at')
    .eq('status', 'published')
    .neq('id', excludeId)
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(limit);

  if (category) {
    query = query.eq('category', category);
  }

  const { data, error } = await query;
  if (error) return [];
  return data || [];
}

// ============================================================================
// Admin Queries & Mutations (Protected by Supabase RLS is_admin())
// ============================================================================

export async function fetchAllArticlesAdmin() {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Failed to retrieve articles from database.');
  }

  return data || [];
}

export async function fetchArticleByIdAdmin(id) {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Failed to load article.');
  }

  return data;
}

export async function isSlugAvailable(slug, excludeArticleId = null) {
  const supabase = requireClient();
  let query = supabase.from('articles').select('id').eq('slug', slug);
  if (excludeArticleId) {
    query = query.neq('id', excludeArticleId);
  }
  const { data, error } = await query.maybeSingle();
  if (error) return true;
  return !data;
}

export async function createArticle(payload) {
  const supabase = requireClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Your session has expired. Please sign in again.');
  }

  const sanitizedContent = sanitiseArticleHtml(payload.content || '');
  const status = payload.status === 'published' ? 'published' : 'draft';

  const record = {
    id: payload.id || undefined,
    title: payload.title.trim(),
    slug: payload.slug.trim(),
    excerpt: (payload.excerpt || '').trim(),
    content: sanitizedContent,
    featured_image: payload.featured_image || null,
    featured_image_path: payload.featured_image_path || null,
    category: payload.category ? payload.category.trim() : null,
    status,
    author_id: user.id,
    author_name: (payload.author_name || SITE_CONFIG.brand.defaultAuthor).trim(),
    seo_title: payload.seo_title ? payload.seo_title.trim() : null,
    seo_description: payload.seo_description ? payload.seo_description.trim() : null,
    published_at: status === 'published' ? payload.published_at || new Date().toISOString() : null,
  };

  const { data, error } = await supabase
    .from('articles')
    .insert(record)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('An article with this URL slug already exists. Please choose another slug.');
    }
    throw new Error(error.message || 'Unable to save article.');
  }

  return data;
}

export async function updateArticle(id, payload, previousArticle = null) {
  const supabase = requireClient();
  const sanitizedContent = sanitiseArticleHtml(payload.content || '');
  const status = payload.status === 'published' ? 'published' : 'draft';

  let publishedAt = payload.published_at || previousArticle?.published_at || null;
  if (status === 'published' && !publishedAt) {
    publishedAt = new Date().toISOString();
  }

  const record = {
    title: payload.title.trim(),
    slug: payload.slug.trim(),
    excerpt: (payload.excerpt || '').trim(),
    content: sanitizedContent,
    featured_image: payload.featured_image || null,
    featured_image_path: payload.featured_image_path || null,
    category: payload.category ? payload.category.trim() : null,
    status,
    author_name: (payload.author_name || SITE_CONFIG.brand.defaultAuthor).trim(),
    seo_title: payload.seo_title ? payload.seo_title.trim() : null,
    seo_description: payload.seo_description ? payload.seo_description.trim() : null,
    published_at: publishedAt,
  };

  const { data, error } = await supabase
    .from('articles')
    .update(record)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('An article with this URL slug already exists. Please choose another slug.');
    }
    throw new Error(error.message || 'Unable to update article.');
  }

  // Clean up replaced or removed featured/inline images if no other article references them
  if (previousArticle) {
    const oldPath =
      previousArticle.featured_image_path ||
      extractStoragePathFromUrl(previousArticle.featured_image);
    const newPath = data.featured_image_path || extractStoragePathFromUrl(data.featured_image);

    if (oldPath && oldPath !== newPath) {
      await deleteImageIfUnreferenced(oldPath, id);
    }

    const oldInlinePaths = new Set(
      extractImageUrlsFromHtml(previousArticle.content || '')
        .map(extractStoragePathFromUrl)
        .filter(Boolean)
    );
    const newInlinePaths = new Set(
      extractImageUrlsFromHtml(data.content || '')
        .map(extractStoragePathFromUrl)
        .filter(Boolean)
    );

    for (const removedPath of oldInlinePaths) {
      if (!newInlinePaths.has(removedPath)) {
        await deleteImageIfUnreferenced(removedPath, id);
      }
    }
  }

  return data;
}

export async function setArticleStatus(id, status) {
  const supabase = requireClient();
  const nextStatus = status === 'published' ? 'published' : 'draft';
  const existing = await fetchArticleByIdAdmin(id);
  if (!existing) {
    throw new Error('Article not found.');
  }

  const updates = {
    status: nextStatus,
  };

  if (nextStatus === 'published' && !existing.published_at) {
    updates.published_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('articles')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to update publication status.');
  }

  return data;
}

export async function deleteArticle(article) {
  const supabase = requireClient();
  const { error } = await supabase.from('articles').delete().eq('id', article.id);

  if (error) {
    throw new Error(error.message || 'Failed to delete article.');
  }

  // Clean up stored images not referenced by remaining articles
  await cleanupArticleImages(article);
}

export async function insertSampleArticlesAdmin() {
  const supabase = requireClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const now = Date.now();
  const samples = [
    {
      title: '[Sample Article] Introduction to Toxicology',
      slug: 'introduction-to-toxicology',
      excerpt:
        'Sample demonstration article outlining foundational concepts and scope in modern toxicology. Replace or delete via the Admin Dashboard.',
      content:
        '<p><em>Note: This is a sample demonstration article created for layout and publishing workflow testing. Replace this text with an authentic publication in the Admin Dashboard.</em></p><h2>Overview</h2><p>Toxicology examines how chemical, biological, and physical agents interact with living systems and how exposure parameters shape biological responses.</p><blockquote><p>Clear editorial structure helps readers navigate key definitions, methodologies, and scholarly references comfortably across desktop and mobile devices.</p></blockquote><ul><li>Core terminology and foundational principles</li><li>Dose-response concepts and exposure assessment</li><li>Suggested reading and academic references</li></ul>',
      featured_image: '/assets/sample-toxicology.svg',
      category: 'Toxicology',
      status: 'published',
      author_id: user?.id || null,
      author_name: SITE_CONFIG.brand.defaultAuthor,
      seo_title: 'Introduction to Toxicology — Sample Article',
      seo_description:
        'Sample demonstration article introducing toxicology layout and formatting.',
      published_at: new Date(now - 12 * 86400000).toISOString(),
    },
    {
      title: '[Sample Article] Understanding Neuropharmacology',
      slug: 'understanding-neuropharmacology',
      excerpt:
        'Sample demonstration article showcasing rich-text formatting for neuropharmacology topics. Replace or delete via the Admin Dashboard.',
      content:
        '<p><em>Note: This is a sample demonstration article created for layout and publishing workflow testing.</em></p><h2>Scope of Neuropharmacology</h2><p>Neuropharmacology investigates how pharmacological compounds interact with neural pathways, receptors, and synaptic signalling mechanisms.</p><ol><li><strong>Structured headings</strong> organize multi-section academic essays.</li><li><strong>Ordered and bulleted lists</strong> present methodological steps clearly.</li><li><strong>Hyperlinks and inline figures</strong> support transparent scholarly communication.</li></ol>',
      featured_image: '/assets/sample-neuropharmacology.svg',
      category: 'Neuropharmacology',
      status: 'published',
      author_id: user?.id || null,
      author_name: SITE_CONFIG.brand.defaultAuthor,
      seo_title: 'Understanding Neuropharmacology — Sample Article',
      seo_description:
        'Sample demonstration article illustrating formatting for neuropharmacology essays.',
      published_at: new Date(now - 8 * 86400000).toISOString(),
    },
    {
      title: '[Sample Article] Emerging Trends in Drug Discovery',
      slug: 'emerging-trends-in-drug-discovery',
      excerpt:
        'Sample demonstration article illustrating editorial presentation for medicinal chemistry and drug discovery essays.',
      content:
        '<p><em>Note: This is a sample demonstration article created for layout and publishing workflow testing.</em></p><h2>Translational Perspectives</h2><p>Modern drug discovery integrates medicinal chemistry, target validation, and early safety pharmacology to improve candidate selection before clinical evaluation.</p><blockquote><p>Use the Rich Text Editor in the private dashboard to insert figures, citations, and structured commentary without writing HTML.</p></blockquote>',
      featured_image: '/assets/sample-drug-discovery.svg',
      category: 'Drug Discovery',
      status: 'published',
      author_id: user?.id || null,
      author_name: SITE_CONFIG.brand.defaultAuthor,
      seo_title: 'Emerging Trends in Drug Discovery — Sample Article',
      seo_description: 'Sample demonstration article for drug discovery publications.',
      published_at: new Date(now - 4 * 86400000).toISOString(),
    },
    {
      title: '[Sample Article] Environmental Toxicology and Public Health',
      slug: 'environmental-toxicology-and-public-health',
      excerpt:
        'Sample demonstration article illustrating public health and environmental toxicology category filtering.',
      content:
        '<p><em>Note: This is a sample demonstration article created for layout and publishing workflow testing.</em></p><h2>Environmental Context</h2><p>Environmental toxicology evaluates how contaminants move through air, water, and food systems and informs evidence-based public health safeguards.</p><ul><li>Exposure monitoring frameworks</li><li>Risk communication for communities and policymakers</li><li>Interdisciplinary collaboration across laboratory and field sciences</li></ul>',
      featured_image: '/assets/sample-environmental.svg',
      category: 'Environmental Toxicology',
      status: 'published',
      author_id: user?.id || null,
      author_name: SITE_CONFIG.brand.defaultAuthor,
      seo_title: 'Environmental Toxicology and Public Health — Sample Article',
      seo_description:
        'Sample demonstration article for environmental toxicology and public health.',
      published_at: new Date(now - 1 * 86400000).toISOString(),
    },
  ];

  const { data, error } = await supabase
    .from('articles')
    .upsert(samples, { onConflict: 'slug', ignoreDuplicates: true })
    .select('id');

  if (error) {
    throw new Error(error.message || 'Unable to load sample articles.');
  }

  return data || [];
}
