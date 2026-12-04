import { escapeHtml } from '../utils/sanitise-html.js';
import { formatDate } from '../utils/validation.js';

const FALLBACK_IMAGE = '/assets/article-placeholder.svg';

export function renderArticleCard(article) {
  const articleUrl = `/article/${encodeURIComponent(article.slug)}`;
  const imageSrc = article.featured_image || FALLBACK_IMAGE;
  const dateLabel = formatDate(article.published_at || article.created_at);
  const categoryHtml = article.category
    ? `<span class="badge badge--gold">${escapeHtml(article.category)}</span>`
    : '<span></span>';

  return `
    <article class="article-card">
      <a href="${articleUrl}" class="article-card__image-link" aria-label="Read ${escapeHtml(article.title)}">
        <img
          src="${escapeHtml(imageSrc)}"
          alt="${escapeHtml(article.title)}"
          class="article-card__image"
          loading="lazy"
          onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}';"
        />
      </a>
      <div class="article-card__body">
        <div class="article-card__meta">
          ${categoryHtml}
          <time datetime="${escapeHtml(article.published_at || article.created_at)}">${escapeHtml(dateLabel)}</time>
        </div>
        <h3 class="article-card__title">
          <a href="${articleUrl}">${escapeHtml(article.title)}</a>
        </h3>
        <p class="article-card__excerpt">
          ${escapeHtml(article.excerpt || 'Read the full publication for complete insights and commentary.')}
        </p>
        <div class="article-card__footer">
          <a href="${articleUrl}" class="article-card__read-more">
            Read More
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </div>
    </article>
  `;
}

export function renderArticlesSkeleton(count = 6) {
  return Array.from({ length: count })
    .map(
      () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton-box" style="aspect-ratio: 16 / 9;"></div>
        <div style="padding: 1.35rem;">
          <div class="skeleton-box" style="height: 18px; width: 42%; border-radius: 99px; margin-bottom: 0.9rem;"></div>
          <div class="skeleton-box" style="height: 24px; width: 88%; border-radius: 6px; margin-bottom: 0.65rem;"></div>
          <div class="skeleton-box" style="height: 15px; width: 100%; border-radius: 6px; margin-bottom: 0.4rem;"></div>
          <div class="skeleton-box" style="height: 15px; width: 76%; border-radius: 6px;"></div>
        </div>
      </div>
    `
    )
    .join('');
}

export function renderEmptyArticlesState({ title, message, showReset = false }) {
  return `
    <div class="empty-state">
      <div class="empty-state__icon" aria-hidden="true">&#128214;</div>
      <h3 class="empty-state__title">${escapeHtml(title)}</h3>
      <p class="empty-state__text">${escapeHtml(message)}</p>
      ${
        showReset
          ? '<button type="button" class="btn btn--secondary btn--sm" id="reset-public-filters">Clear Search &amp; Filters</button>'
          : ''
      }
    </div>
  `;
}
