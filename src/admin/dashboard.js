import { SITE_CONFIG } from '../config/site-config.js';
import {
  fetchAllArticlesAdmin,
  insertSampleArticlesAdmin,
} from '../services/article-service.js';
import { showToast } from '../utils/notifications.js';
import { escapeHtml } from '../utils/sanitise-html.js';
import { updatePageSeo } from '../utils/seo.js';
import { formatDate } from '../utils/validation.js';
import { requireAdminAuth } from './auth-guard.js';
import {
  bindAdminShellEvents,
  openArticlePreviewModal,
  renderAdminShell,
} from './admin-components.js';

export async function renderAdminDashboardPage() {
  updatePageSeo({
    title: `Dashboard — ${SITE_CONFIG.brand.fullName}`,
    description: 'Private administrator dashboard.',
    path: '/admin/dashboard',
    noindex: true,
  });

  const auth = await requireAdminAuth();
  if (!auth) return;

  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = renderAdminShell({
    activeNav: 'dashboard',
    profile: auth.profile,
    contentHtml: `
      <div class="admin-page-header">
        <div>
          <h1>Publications Dashboard</h1>
          <p>Manage academic articles, drafts, and publishing workflow.</p>
        </div>
        <a href="/admin/articles/new" class="btn btn--primary">+ Create Article</a>
      </div>
      <div class="boot-loader" style="min-height: 40vh;">
        <div class="boot-spinner" aria-hidden="true"></div>
        <p>Loading dashboard statistics…</p>
      </div>
    `,
  });
  bindAdminShellEvents();

  let articles = [];
  try {
    articles = await fetchAllArticlesAdmin();
  } catch (err) {
    const main = app.querySelector('.admin-main');
    if (main) {
      main.innerHTML += `
        <div class="alert-banner alert-banner--error">
          ${escapeHtml(err.message || 'Unable to fetch articles from Supabase.')}
        </div>
      `;
    }
    return;
  }

  const totalCount = articles.length;
  const publishedCount = articles.filter((a) => a.status === 'published').length;
  const draftCount = articles.filter((a) => a.status === 'draft').length;
  const recentArticles = articles.slice(0, 6);

  const recentRowsHtml =
    recentArticles.length === 0
      ? `
      <div class="empty-state" style="margin: 0.5rem auto;">
        <h3 class="empty-state__title">No Articles Yet</h3>
        <p class="empty-state__text">
          Create your first academic publication or load the 4 labelled sample articles to test the workflow.
        </p>
        <div style="display: flex; flex-wrap: wrap; gap: 0.75rem; justify-content: center;">
          <a href="/admin/articles/new" class="btn btn--primary btn--sm">Create First Article</a>
          <button type="button" id="load-sample-articles-btn" class="btn btn--secondary btn--sm">
            Load Sample Articles
          </button>
        </div>
      </div>
    `
      : `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Article</th>
              <th>Category</th>
              <th>Status</th>
              <th>Last Updated</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${recentArticles
              .map(
                (article) => `
              <tr>
                <td>
                  <strong>${escapeHtml(article.title)}</strong>
                  <div style="font-size: 0.8rem; color: var(--color-text-muted);">/article/${escapeHtml(article.slug)}</div>
                </td>
                <td>${article.category ? `<span class="badge badge--gold">${escapeHtml(article.category)}</span>` : '—'}</td>
                <td>
                  <span class="badge ${article.status === 'published' ? 'badge--published' : 'badge--draft'}">
                    ${article.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                </td>
                <td>${escapeHtml(formatDate(article.updated_at))}</td>
                <td>
                  <div class="admin-actions-cell">
                    <a href="/admin/articles/${encodeURIComponent(article.id)}/edit" class="btn btn--ghost btn--sm">Edit</a>
                    <button type="button" class="btn btn--ghost btn--sm" data-preview-id="${escapeHtml(article.id)}">Preview</button>
                  </div>
                </td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;

  app.innerHTML = renderAdminShell({
    activeNav: 'dashboard',
    profile: auth.profile,
    contentHtml: `
      <div class="admin-page-header">
        <div>
          <h1>Publications Dashboard</h1>
          <p>Live statistics and recently updated articles from Supabase.</p>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 0.65rem;">
          <a href="/admin/articles" class="btn btn--secondary">Manage All Articles</a>
          <a href="/admin/articles/new" class="btn btn--primary">+ Create Article</a>
        </div>
      </div>

      <section class="stats-grid" aria-label="Article statistics">
        <div class="stat-card">
          <div class="stat-card__label">Total Articles</div>
          <div class="stat-card__value">${totalCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">Published Articles</div>
          <div class="stat-card__value" style="color: var(--color-success-text);">${publishedCount}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">Draft Articles</div>
          <div class="stat-card__value" style="color: var(--color-gold-hover);">${draftCount}</div>
        </div>
      </section>

      <section class="admin-card">
        <div class="admin-card__header">
          <h2 class="admin-card__title">Recently Updated Articles</h2>
          <a href="/admin/articles" class="btn btn--ghost btn--sm">View All</a>
        </div>
        ${recentRowsHtml}
      </section>
    `,
  });

  bindAdminShellEvents();

  app.querySelectorAll('[data-preview-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-preview-id');
      const found = articles.find((a) => a.id === id);
      if (found) openArticlePreviewModal(found);
    });
  });

  document.getElementById('load-sample-articles-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Loading Samples…';
    try {
      await insertSampleArticlesAdmin();
      showToast('Sample demonstration articles added.', 'success');
      renderAdminDashboardPage();
    } catch (err) {
      showToast(err.message || 'Could not load sample articles.', 'error');
      btn.disabled = false;
      btn.textContent = 'Load Sample Articles';
    }
  });
}
