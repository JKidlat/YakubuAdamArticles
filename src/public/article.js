import { SITE_CONFIG } from '../config/site-config.js';
import {
  fetchPublishedArticleBySlug,
  fetchRelatedPublishedArticles,
} from '../services/article-service.js';
import { escapeHtml, sanitiseArticleHtml } from '../utils/sanitise-html.js';
import { updatePageSeo } from '../utils/seo.js';
import { estimateReadingTime, formatDate } from '../utils/validation.js';
import {
  renderPublicHeader,
  bindPublicHeaderEvents,
  renderPublicFooter,
} from './navigation.js';
import { renderArticleCard, renderEmptyArticlesState } from './components.js';

export async function renderArticleDetailPage({ params }) {
  const app = document.getElementById('app');
  if (!app) return;

  const slug = params?.slug || '';

  app.innerHTML = `
    ${renderPublicHeader('/publications')}
    <main class="article-detail-page">
      <div class="container">
        <div class="boot-loader" style="min-height: 55vh;">
          <div class="boot-spinner" aria-hidden="true"></div>
          <p>Loading article…</p>
        </div>
      </div>
    </main>
    ${renderPublicFooter()}
  `;
  bindPublicHeaderEvents();

  let article = null;
  try {
    article = await fetchPublishedArticleBySlug(slug);
  } catch (err) {
    const main = app.querySelector('main');
    if (main) {
      main.innerHTML = `
        <div class="container">
          ${renderEmptyArticlesState({
            title: 'Connection Error',
            message: err.message || 'Unable to retrieve this article from the database.',
          })}
          <div style="text-align: center; margin-top: 1rem;">
            <a href="/publications" class="btn btn--secondary">Back to Publications</a>
          </div>
        </div>
      `;
    }
    return;
  }

  if (!article) {
    updatePageSeo({
      title: `Publication Not Found — ${SITE_CONFIG.brand.fullName}`,
      description: 'The requested article could not be found or is no longer published.',
      path: `/article/${encodeURIComponent(slug)}`,
      noindex: true,
    });

    const main = app.querySelector('main');
    if (main) {
      main.innerHTML = `
        <div class="container">
          ${renderEmptyArticlesState({
            title: 'Publication Not Found',
            message:
              'This article may have been unpublished, moved, or the URL may be incorrect.',
          })}
          <div style="text-align: center; margin-top: 1rem;">
            <a href="/publications" class="btn btn--primary">Back to Publications</a>
          </div>
        </div>
      `;
    }
    return;
  }

  updatePageSeo({
    title: article.seo_title || `${article.title} — ${SITE_CONFIG.brand.fullName}`,
    description: article.seo_description || article.excerpt || SITE_CONFIG.seo.defaultDescription,
    path: `/article/${encodeURIComponent(article.slug)}`,
    type: 'article',
    image: article.featured_image || '',
    articleData: article,
  });

  const dateLabel = formatDate(article.published_at || article.created_at);
  const readingTime = estimateReadingTime(article.content);
  const safeContentHtml = sanitiseArticleHtml(article.content || '');
  const related = await fetchRelatedPublishedArticles(article.category, article.id, 3);

  const main = app.querySelector('main');
  if (!main) return;

  main.innerHTML = `
    <div class="container">
      <div class="article-breadcrumb">
        <a href="/publications" class="back-link">
          <span aria-hidden="true">&larr;</span>
          Back to Publications
        </a>
      </div>

      <article class="article-shell">
        <header class="article-header">
          <div class="article-header__meta">
            ${
              article.category
                ? `<span class="badge badge--gold">${escapeHtml(article.category)}</span>`
                : ''
            }
            <time datetime="${escapeHtml(article.published_at || article.created_at)}">Published ${escapeHtml(dateLabel)}</time>
            <span aria-hidden="true">&middot;</span>
            <span>${escapeHtml(readingTime)}</span>
          </div>

          <h1 class="article-header__title">${escapeHtml(article.title)}</h1>

          ${
            article.excerpt
              ? `<p class="article-header__excerpt">${escapeHtml(article.excerpt)}</p>`
              : ''
          }

          <div class="article-author-bar">
            <span>By <strong>${escapeHtml(article.author_name || SITE_CONFIG.brand.defaultAuthor)}</strong></span>
            ${
              article.updated_at
                ? `<span style="color: var(--color-text-muted);">Updated ${escapeHtml(formatDate(article.updated_at))}</span>`
                : ''
            }
          </div>
        </header>

        ${
          article.featured_image
            ? `
          <figure class="article-featured-figure">
            <img
              src="${escapeHtml(article.featured_image)}"
              alt="${escapeHtml(article.title)}"
              onerror="this.onerror=null;this.src='/assets/article-placeholder.svg';"
            />
          </figure>
        `
            : ''
        }

        <div class="article-prose">
          ${safeContentHtml || '<p>No article body content available.</p>'}
        </div>
      </article>

      ${
        related.length > 0
          ? `
        <section class="related-section" aria-labelledby="related-heading">
          <h2 id="related-heading" class="related-section__title">Related Publications</h2>
          <div class="articles-grid">
            ${related.map(renderArticleCard).join('')}
          </div>
        </section>
      `
          : ''
      }
    </div>
  `;
}
