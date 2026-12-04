import { SITE_CONFIG } from '../config/site-config.js';

function setOrCreateMeta(selector, attrs) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    Object.entries(attrs).forEach(([key, val]) => {
      if (key !== 'content') el.setAttribute(key, val);
    });
    document.head.appendChild(el);
  }
  el.setAttribute('content', attrs.content || '');
}

function setCanonicalLink(url) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function setRobotsMeta(content) {
  setOrCreateMeta('meta[name="robots"]', { name: 'robots', content });
}

function setStructuredData(data) {
  const existing = document.getElementById('structured-data-ld');
  if (existing) existing.remove();
  if (!data) return;

  const script = document.createElement('script');
  script.id = 'structured-data-ld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}

export function updatePageSeo({
  title,
  description,
  path = window.location.pathname,
  type = 'website',
  image = '',
  noindex = false,
  articleData = null,
}) {
  const fullTitle = title || SITE_CONFIG.seo.defaultTitle;
  const fullDescription = description || SITE_CONFIG.seo.defaultDescription;
  const baseOrigin = SITE_CONFIG.seo.siteUrl || window.location.origin;
  const canonicalUrl = `${baseOrigin.replace(/\/$/, '')}${path}`;
  const resolvedImage = image
    ? image.startsWith('http')
      ? image
      : `${baseOrigin.replace(/\/$/, '')}${image}`
    : `${baseOrigin.replace(/\/$/, '')}/assets/article-placeholder.svg`;

  document.title = fullTitle;

  setOrCreateMeta('meta[name="description"]', {
    name: 'description',
    content: fullDescription,
  });

  setRobotsMeta(noindex ? 'noindex, nofollow' : 'index, follow');
  setCanonicalLink(canonicalUrl);

  setOrCreateMeta('meta[property="og:type"]', { property: 'og:type', content: type });
  setOrCreateMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
  setOrCreateMeta('meta[property="og:description"]', {
    property: 'og:description',
    content: fullDescription,
  });
  setOrCreateMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
  setOrCreateMeta('meta[property="og:image"]', { property: 'og:image', content: resolvedImage });

  setOrCreateMeta('meta[name="twitter:card"]', {
    name: 'twitter:card',
    content: 'summary_large_image',
  });
  setOrCreateMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: fullTitle });
  setOrCreateMeta('meta[name="twitter:description"]', {
    name: 'twitter:description',
    content: fullDescription,
  });

  if (articleData) {
    setStructuredData({
      '@context': 'https://schema.org',
      '@type': 'ScholarlyArticle',
      headline: articleData.title,
      description: fullDescription,
      image: resolvedImage,
      author: {
        '@type': 'Person',
        name: articleData.author_name || SITE_CONFIG.brand.defaultAuthor,
      },
      datePublished: articleData.published_at || articleData.created_at,
      dateModified: articleData.updated_at,
      mainEntityOfPage: canonicalUrl,
    });
  } else {
    setStructuredData(null);
  }
}
