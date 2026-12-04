import { SITE_CONFIG } from '../config/site-config.js';
import { fetchPublishedArticles } from '../services/article-service.js';
import { escapeHtml } from '../utils/sanitise-html.js';
import { updatePageSeo } from '../utils/seo.js';
import {
  renderPublicHeader,
  bindPublicHeaderEvents,
  renderPublicFooter,
} from './navigation.js';
import {
  renderArticleCard,
  renderArticlesSkeleton,
  renderEmptyArticlesState,
} from './components.js';

export async function renderPublicHomePage({ pathname = '/' } = {}) {
  const app = document.getElementById('app');
  if (!app) return;

  const isPublicationsFocus = pathname === '/publications';
  updatePageSeo({
    title: isPublicationsFocus
      ? `Publications — ${SITE_CONFIG.brand.fullName}`
      : SITE_CONFIG.seo.defaultTitle,
    description: SITE_CONFIG.seo.defaultDescription,
    path: pathname,
  });

  const { hero, listings, about, contact } = SITE_CONFIG;

  app.innerHTML = `
    ${renderPublicHeader(pathname)}

    <main>
      <section class="pub-hero" aria-labelledby="hero-heading">
        <div class="container pub-hero__grid">
          <div>
            <p class="pub-hero__eyebrow">${escapeHtml(hero.eyebrow)}</p>
            <h1 id="hero-heading" class="pub-hero__title">
              ${escapeHtml(hero.headingPrefix)} <span class="pub-hero__title-accent">${escapeHtml(hero.headingAccent)}</span>
            </h1>
            <p class="pub-hero__intro">${escapeHtml(hero.introduction)}</p>
            <div class="pub-hero__actions">
              <a href="#publications-list" class="btn btn--primary">Browse Publications</a>
              <a href="/#contact" class="btn btn--secondary">Academic Contact</a>
            </div>
          </div>

          <aside class="pub-hero__aside" aria-label="Research focus areas">
            <div class="pub-hero__aside-label">Research Focus</div>
            <h2 class="pub-hero__aside-title">Core Scientific Disciplines</h2>
            <ul class="pub-hero__aside-list">
              ${about.focusAreas
                .map((area) => `<li class="badge badge--gold">${escapeHtml(area)}</li>`)
                .join('')}
            </ul>
          </aside>
        </div>
      </section>

      <section id="publications-list" class="publications-section" aria-labelledby="publications-heading">
        <div class="container">
          <div class="section-header">
            <div>
              <div class="section-header__kicker">Academic Archive</div>
              <h2 id="publications-heading" class="section-header__title">${escapeHtml(listings.sectionTitle)}</h2>
            </div>

            <div class="search-controls">
              <div class="search-input-wrap">
                <svg class="search-input-wrap__icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <label for="public-article-search" class="sr-only">Search articles</label>
                <input
                  id="public-article-search"
                  type="search"
                  class="search-input"
                  placeholder="${escapeHtml(listings.searchPlaceholder)}"
                />
              </div>
            </div>
          </div>

          <div id="public-category-filters" class="category-pills" hidden></div>

          <div id="articles-grid-container" class="articles-grid">
            ${renderArticlesSkeleton(6)}
          </div>
        </div>
      </section>

      <section class="editorial-band" aria-label="About and Contact">
        <div class="container editorial-band__grid">
          <article id="about" class="info-panel">
            <h2>${escapeHtml(about.title)}</h2>
            <p style="margin: 0; color: var(--color-text-body);">${escapeHtml(about.description)}</p>
          </article>

          <article id="contact" class="info-panel">
            <h2>${escapeHtml(contact.title)}</h2>
            <p style="margin: 0 0 0.85rem; color: var(--color-text-body);">${escapeHtml(contact.description)}</p>
            <p style="margin: 0 0 0.45rem; font-size: 0.92rem; color: var(--color-text-muted);">
              ${
                contact.emailHref
                  ? `<a href="${escapeHtml(contact.emailHref)}">${escapeHtml(contact.emailPlaceholder)}</a>`
                  : escapeHtml(contact.emailPlaceholder)
              }
            </p>
            <p style="margin: 0; font-size: 0.92rem; color: var(--color-text-muted);">
              ${escapeHtml(contact.officePlaceholder)}
            </p>
            <div class="social-placeholder-list">
              ${contact.socialLinks
                .map((s) =>
                  s.url
                    ? `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" class="btn btn--ghost btn--sm">${escapeHtml(s.label)}</a>`
                    : `<span class="badge badge--gold" title="${escapeHtml(s.placeholder)}">${escapeHtml(s.label)}</span>`
                )
                .join('')}
            </div>
          </article>
        </div>
      </section>
    </main>

    ${renderPublicFooter()}
  `;

  bindPublicHeaderEvents();

  if (isPublicationsFocus) {
    requestAnimationFrame(() => {
      document.getElementById('publications-list')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // State for client-side search + category filtering over fetched published articles
  let allPublished = [];
  let searchTerm = '';
  let selectedCategory = 'ALL';

  const gridContainer = document.getElementById('articles-grid-container');
  const categoryBar = document.getElementById('public-category-filters');
  const searchInput = document.getElementById('public-article-search');

  const renderGrid = () => {
    if (!gridContainer) return;

    if (allPublished.length === 0) {
      gridContainer.className = '';
      gridContainer.innerHTML = renderEmptyArticlesState({
        title: 'Publications Coming Soon',
        message: listings.emptyMessage,
      });
      return;
    }

    const q = searchTerm.trim().toLowerCase();
    const filtered = allPublished.filter((article) => {
      const matchesCategory =
        selectedCategory === 'ALL' || (article.category || '') === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;

      const haystack = [article.title, article.excerpt, article.category, article.author_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    if (filtered.length === 0) {
      gridContainer.className = '';
      gridContainer.innerHTML = renderEmptyArticlesState({
        title: 'No Matching Articles',
        message: listings.noSearchResultsMessage,
        showReset: true,
      });
      document.getElementById('reset-public-filters')?.addEventListener('click', () => {
        searchTerm = '';
        selectedCategory = 'ALL';
        if (searchInput) searchInput.value = '';
        renderCategories();
        renderGrid();
      });
      return;
    }

    gridContainer.className = 'articles-grid';
    gridContainer.innerHTML = filtered.map(renderArticleCard).join('');
  };

  const renderCategories = () => {
    if (!categoryBar) return;
    const categories = Array.from(
      new Set(allPublished.map((a) => (a.category || '').trim()).filter(Boolean))
    );

    if (categories.length === 0) {
      categoryBar.hidden = true;
      categoryBar.innerHTML = '';
      return;
    }

    categoryBar.hidden = false;
    const options = ['ALL', ...categories];
    categoryBar.innerHTML = options
      .map((cat) => {
        const label = cat === 'ALL' ? 'All Categories' : cat;
        const active = selectedCategory === cat ? 'category-pill--active' : '';
        return `<button type="button" class="category-pill ${active}" data-category="${escapeHtml(cat)}">${escapeHtml(label)}</button>`;
      })
      .join('');

    categoryBar.querySelectorAll('[data-category]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCategory = btn.getAttribute('data-category') || 'ALL';
        renderCategories();
        renderGrid();
      });
    });
  };

  searchInput?.addEventListener('input', (e) => {
    searchTerm = e.target.value || '';
    renderGrid();
  });

  try {
    allPublished = await fetchPublishedArticles();
    renderCategories();
    renderGrid();
  } catch (err) {
    if (gridContainer) {
      gridContainer.className = '';
      gridContainer.innerHTML = renderEmptyArticlesState({
        title: 'Unable to Load Publications',
        message: err.message || 'Unable to connect to the database. Please try again shortly.',
      });
    }
  }
}
