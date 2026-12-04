import { SITE_CONFIG } from '../config/site-config.js';
import { signOutAdmin } from '../services/auth-service.js';
import { confirmDialog, showToast } from '../utils/notifications.js';
import { navigate } from '../utils/router.js';
import { escapeHtml, sanitiseArticleHtml } from '../utils/sanitise-html.js';
import { estimateReadingTime, formatDate } from '../utils/validation.js';

export function renderAdminShell({ activeNav = 'dashboard', profile, contentHtml }) {
  const navItems = [
    { key: 'dashboard', label: 'Overview', href: '/admin/dashboard' },
    { key: 'articles', label: 'Articles', href: '/admin/articles' },
    { key: 'new', label: 'New Article', href: '/admin/articles/new' },
    { key: 'team', label: 'Administrators', href: '/admin/team' },
    { key: 'profile', label: 'Profile & Security', href: '/admin/profile' },
  ];

  const linksHtml = navItems
    .map(
      (item) => `
      <a
        href="${item.href}"
        class="admin-nav-link ${activeNav === item.key ? 'admin-nav-link--active' : ''}"
      >${escapeHtml(item.label)}</a>
    `
    )
    .join('');

  return `
    <div class="admin-shell">
      <aside class="admin-sidebar">
        <div class="admin-sidebar__top">
          <a href="/admin/dashboard" class="brand-wordmark">
            <span class="brand-wordmark__first">${escapeHtml(SITE_CONFIG.brand.firstName)}</span>
            <span class="brand-wordmark__last">${escapeHtml(SITE_CONFIG.brand.lastName)}</span>
          </a>

          <button
            type="button"
            class="mobile-menu-toggle admin-sidebar__mobile-btn"
            id="admin-nav-toggle"
            aria-expanded="false"
            aria-label="Toggle admin menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        </div>

        <nav id="admin-sidebar-nav" class="admin-sidebar__nav" aria-label="Administrator navigation">
          ${linksHtml}
          <a href="/" target="_blank" rel="noopener noreferrer" class="admin-nav-link" style="margin-top: 0.75rem; border-top: 1px solid var(--color-border); padding-top: 1rem;">
            View Public Site &#8599;
          </a>
        </nav>

        <div class="admin-sidebar__footer">
          <div style="font-size: 0.82rem; color: var(--color-text-muted); margin-bottom: 0.65rem; word-break: break-word;">
            <strong style="display: block; color: var(--color-brown-deep);">
              ${escapeHtml(profile?.full_name || 'Administrator')}
            </strong>
            ${escapeHtml(profile?.email || '')}
          </div>
          <button type="button" id="admin-logout-btn" class="btn btn--ghost btn--sm" style="width: 100%;">
            Sign Out
          </button>
        </div>
      </aside>

      <main class="admin-main">
        ${contentHtml}
      </main>
    </div>
  `;
}

export function bindAdminShellEvents() {
  const toggleBtn = document.getElementById('admin-nav-toggle');
  const nav = document.getElementById('admin-sidebar-nav');

  toggleBtn?.addEventListener('click', () => {
    if (!nav) return;
    const isOpen = nav.classList.toggle('admin-sidebar__nav--open');
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
  });

  document.getElementById('admin-logout-btn')?.addEventListener('click', async () => {
    const confirmed = await confirmDialog({
      title: 'Sign Out',
      message: 'Are you sure you want to sign out of the administrator dashboard?',
      confirmLabel: 'Sign Out',
      variant: 'primary',
    });

    if (!confirmed) return;

    try {
      await signOutAdmin();
      showToast('You have been signed out.', 'info');
      navigate('/admin/login', { replace: true });
    } catch (err) {
      showToast(err.message || 'Sign out failed.', 'error');
    }
  });
}

export function openArticlePreviewModal(article) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  const safeBody = sanitiseArticleHtml(article.content || '');
  const statusBadge =
    article.status === 'published'
      ? '<span class="badge badge--published">Published</span>'
      : '<span class="badge badge--draft">Draft Preview</span>';

  overlay.innerHTML = `
    <div class="modal-card modal-card--lg">
      <div class="modal-card__header">
        <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
          <h3 class="modal-card__title">Article Preview</h3>
          ${statusBadge}
        </div>
        <button type="button" class="btn btn--ghost btn--sm" data-close-preview>Close</button>
      </div>
      <div class="modal-card__body" style="background: var(--color-bg);">
        <article class="article-shell">
          <header class="article-header">
            <div class="article-header__meta">
              ${
                article.category
                  ? `<span class="badge badge--gold">${escapeHtml(article.category)}</span>`
                  : ''
              }
              <span>${escapeHtml(formatDate(article.published_at || article.updated_at || new Date().toISOString()))}</span>
              <span>&middot;</span>
              <span>${escapeHtml(estimateReadingTime(article.content || ''))}</span>
            </div>
            <h1 class="article-header__title">${escapeHtml(article.title || 'Untitled Article')}</h1>
            ${
              article.excerpt
                ? `<p class="article-header__excerpt">${escapeHtml(article.excerpt)}</p>`
                : ''
            }
            <div class="article-author-bar">
              <span>By <strong>${escapeHtml(article.author_name || SITE_CONFIG.brand.defaultAuthor)}</strong></span>
            </div>
          </header>
          ${
            article.featured_image
              ? `
            <figure class="article-featured-figure">
              <img src="${escapeHtml(article.featured_image)}" alt="${escapeHtml(article.title || 'Featured preview')}" />
            </figure>
          `
              : ''
          }
          <div class="article-prose">
            ${safeBody || '<p><em>No article content written yet.</em></p>'}
          </div>
        </article>
      </div>
    </div>
  `;

  const close = () => {
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  };

  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  overlay.querySelector('[data-close-preview]')?.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  root.appendChild(overlay);
}
