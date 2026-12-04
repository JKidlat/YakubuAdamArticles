import { SITE_CONFIG } from '../config/site-config.js';
import {
  deleteArticle,
  fetchAllArticlesAdmin,
  setArticleStatus,
} from '../services/article-service.js';
import { confirmDialog, showToast } from '../utils/notifications.js';
import { escapeHtml } from '../utils/sanitise-html.js';
import { updatePageSeo } from '../utils/seo.js';
import { formatDate } from '../utils/validation.js';
import { requireAdminAuth } from './auth-guard.js';
import {
  bindAdminShellEvents,
  openArticlePreviewModal,
  renderAdminShell,
} from './admin-components.js';

const FALLBACK_THUMB = '/assets/article-placeholder.svg';

export async function renderAdminArticlesPage() {
  updatePageSeo({
    title: `Manage Articles — ${SITE_CONFIG.brand.fullName}`,
    description: 'Manage draft and published articles.',
    path: '/admin/articles',
    noindex: true,
  });

  const auth = await requireAdminAuth();
  if (!auth) return;

  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = renderAdminShell({
    activeNav: 'articles',
    profile: auth.profile,
    contentHtml: `
      <div class="admin-page-header">
        <div>
          <h1>Manage Articles</h1>
          <p>Create, edit, preview, publish, unpublish, or remove publications.</p>
        </div>
        <a href="/admin/articles/new" class="btn btn--primary">+ Create Article</a>
      </div>

      <section class="admin-card">
        <div class="admin-toolbar">
          <label for="admin-article-search" class="sr-only">Search articles</label>
          <input
            id="admin-article-search"
            type="search"
            class="form-input"
            placeholder="Search by title, slug, or category…"
          />

          <label for="admin-status-filter" class="sr-only">Filter by status</label>
          <select id="admin-status-filter" class="form-select">
            <option value="all">All Statuses</option>
            <option value="published">Published Only</option>
            <option value="draft">Drafts Only</option>
          </select>
        </div>

        <div id="admin-articles-table-region">
          <div class="boot-loader" style="min-height: 30vh;">
            <div class="boot-spinner" aria-hidden="true"></div>
            <p>Loading articles…</p>
          </div>
        </div>
      </section>
    `,
  });

  bindAdminShellEvents();

  let articles = [];
  let searchQuery = '';
  let statusFilter = 'all';

  const tableRegion = document.getElementById('admin-articles-table-region');
  const searchInput = document.getElementById('admin-article-search');
  const statusSelect = document.getElementById('admin-status-filter');

  const renderTable = () => {
    if (!tableRegion) return;

    const q = searchQuery.trim().toLowerCase();
    const filtered = articles.filter((a) => {
      const matchesStatus = statusFilter === 'all' || a.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;

      return [a.title, a.slug, a.category, a.excerpt]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (filtered.length === 0) {
      tableRegion.innerHTML = `
        <div class="empty-state" style="margin: 0.75rem auto;">
          <h3 class="empty-state__title">${articles.length === 0 ? 'No Articles Created Yet' : 'No Matching Articles'}</h3>
          <p class="empty-state__text">
            ${
              articles.length === 0
                ? 'Start writing your first article using the rich text editor.'
                : 'Try clearing your search or status filter.'
            }
          </p>
          ${
            articles.length === 0
              ? '<a href="/admin/articles/new" class="btn btn--primary btn--sm">Create Article</a>'
              : ''
          }
        </div>
      `;
      return;
    }

    tableRegion.innerHTML = `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Title</th>
              <th>Category</th>
              <th>Status</th>
              <th>Created</th>
              <th>Updated</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map((article) => {
                const isPublished = article.status === 'published';
                return `
                  <tr>
                    <td>
                      <img
                        src="${escapeHtml(article.featured_image || FALLBACK_THUMB)}"
                        alt=""
                        class="admin-thumb"
                        onerror="this.onerror=null;this.src='${FALLBACK_THUMB}';"
                      />
                    </td>
                    <td>
                      <strong>${escapeHtml(article.title)}</strong>
                      <div style="font-size: 0.78rem; color: var(--color-text-muted);">
                        ${
                          isPublished
                            ? `<a href="/article/${encodeURIComponent(article.slug)}" target="_blank" rel="noopener noreferrer">/article/${escapeHtml(article.slug)} &#8599;</a>`
                            : `/article/${escapeHtml(article.slug)}`
                        }
                      </div>
                    </td>
                    <td>
                      ${
                        article.category
                          ? `<span class="badge badge--gold">${escapeHtml(article.category)}</span>`
                          : '—'
                      }
                    </td>
                    <td>
                      <span class="badge ${isPublished ? 'badge--published' : 'badge--draft'}">
                        ${isPublished ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td>${escapeHtml(formatDate(article.created_at))}</td>
                    <td>${escapeHtml(formatDate(article.updated_at))}</td>
                    <td>
                      <div class="admin-actions-cell">
                        <a href="/admin/articles/${encodeURIComponent(article.id)}/edit" class="btn btn--ghost btn--sm">Edit</a>
                        <button type="button" class="btn btn--ghost btn--sm" data-action="preview" data-id="${escapeHtml(article.id)}">Preview</button>
                        <button
                          type="button"
                          class="btn ${isPublished ? 'btn--secondary' : 'btn--primary'} btn--sm"
                          data-action="toggle-status"
                          data-id="${escapeHtml(article.id)}"
                        >${isPublished ? 'Unpublish' : 'Publish'}</button>
                        <button
                          type="button"
                          class="btn btn--danger btn--sm"
                          data-action="delete"
                          data-id="${escapeHtml(article.id)}"
                        >Delete</button>
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;

    tableRegion.querySelectorAll('[data-action="preview"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = articles.find((a) => a.id === btn.getAttribute('data-id'));
        if (found) openArticlePreviewModal(found);
      });
    });

    tableRegion.querySelectorAll('[data-action="toggle-status"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const found = articles.find((a) => a.id === id);
        if (!found) return;

        const nextStatus = found.status === 'published' ? 'draft' : 'published';
        if (nextStatus === 'draft') {
          const ok = await confirmDialog({
            title: 'Unpublish Article',
            message: `Unpublishing "${found.title}" will remove it from the public website immediately. Continue?`,
            confirmLabel: 'Unpublish',
            variant: 'primary',
          });
          if (!ok) return;
        }

        btn.disabled = true;
        try {
          const updated = await setArticleStatus(id, nextStatus);
          articles = articles.map((a) => (a.id === id ? updated : a));
          renderTable();
          showToast(
            nextStatus === 'published'
              ? 'Article published successfully.'
              : 'Article moved back to drafts.',
            'success'
          );
        } catch (err) {
          showToast(err.message || 'Status update failed.', 'error');
          btn.disabled = false;
        }
      });
    });

    tableRegion.querySelectorAll('[data-action="delete"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const found = articles.find((a) => a.id === id);
        if (!found) return;

        const ok = await confirmDialog({
          title: 'Delete Article Permanently',
          message: `Are you sure you want to permanently delete "${found.title}" and any unreferenced images? This action cannot be undone.`,
          confirmLabel: 'Delete Permanently',
          variant: 'danger',
        });
        if (!ok) return;

        btn.disabled = true;
        btn.textContent = 'Deleting…';
        try {
          await deleteArticle(found);
          articles = articles.filter((a) => a.id !== id);
          renderTable();
          showToast('Article deleted successfully.', 'success');
        } catch (err) {
          showToast(err.message || 'Failed to delete article.', 'error');
          btn.disabled = false;
          btn.textContent = 'Delete';
        }
      });
    });
  };

  searchInput?.addEventListener('input', (e) => {
    searchQuery = e.target.value || '';
    renderTable();
  });

  statusSelect?.addEventListener('change', (e) => {
    statusFilter = e.target.value || 'all';
    renderTable();
  });

  try {
    articles = await fetchAllArticlesAdmin();
    renderTable();
  } catch (err) {
    if (tableRegion) {
      tableRegion.innerHTML = `
        <div class="alert-banner alert-banner--error">
          ${escapeHtml(err.message || 'Unable to load articles.')}
        </div>
      `;
    }
  }
}
