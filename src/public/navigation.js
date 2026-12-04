import { SITE_CONFIG } from '../config/site-config.js';
import { escapeHtml } from '../utils/sanitise-html.js';

export function renderPublicHeader(activePath = '/') {
  const { brand, navigation } = SITE_CONFIG;

  const isHome = activePath === '/';
  const isPublications = activePath === '/publications';

  const navLinksHtml = navigation.items
    .map((item) => {
      let isActive = false;
      if (item.path === '/' && isHome) isActive = true;
      if (item.path === '/publications' && isPublications) isActive = true;

      return `
        <a
          href="${escapeHtml(item.path)}"
          class="desktop-nav__link ${isActive ? 'desktop-nav__link--active' : ''}"
        >${escapeHtml(item.label)}</a>
      `;
    })
    .join('');

  const mobileLinksHtml = navigation.items
    .map((item) => {
      let isActive = false;
      if (item.path === '/' && isHome) isActive = true;
      if (item.path === '/publications' && isPublications) isActive = true;

      return `
        <a
          href="${escapeHtml(item.path)}"
          class="mobile-drawer__link ${isActive ? 'mobile-drawer__link--active' : ''}"
          data-mobile-nav-link
        >${escapeHtml(item.label)}</a>
      `;
    })
    .join('');

  return `
    <header class="site-header">
      <div class="container site-header__inner">
        <a href="/" class="brand-wordmark" aria-label="${escapeHtml(brand.fullName)} Home">
          <span class="brand-wordmark__first">${escapeHtml(brand.firstName)}</span>
          <span class="brand-wordmark__last">${escapeHtml(brand.lastName)}</span>
        </a>

        <nav class="desktop-nav" aria-label="Main navigation">
          ${navLinksHtml}
        </nav>

        <button
          type="button"
          class="mobile-menu-toggle"
          id="mobile-menu-btn"
          aria-expanded="false"
          aria-controls="mobile-nav-drawer"
          aria-label="Toggle navigation menu"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
      </div>

      <div id="mobile-nav-drawer" class="mobile-drawer" hidden>
        <nav class="mobile-drawer__nav" aria-label="Mobile navigation">
          ${mobileLinksHtml}
        </nav>
      </div>
    </header>
  `;
}

export function bindPublicHeaderEvents() {
  const toggleBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-nav-drawer');
  if (!toggleBtn || !drawer) return;

  const setOpen = (open) => {
    toggleBtn.setAttribute('aria-expanded', String(open));
    drawer.hidden = !open;
    drawer.classList.toggle('mobile-drawer--open', open);
  };

  toggleBtn.addEventListener('click', () => {
    const currentlyOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
    setOpen(!currentlyOpen);
  });

  drawer.querySelectorAll('[data-mobile-nav-link]').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });
}

export function renderPublicFooter() {
  const { brand, contact } = SITE_CONFIG;
  const year = new Date().getFullYear();

  const socialItemsHtml = contact.socialLinks
    .map((item) => {
      if (item.url) {
        return `<li><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)}</a></li>`;
      }
      return `<li title="${escapeHtml(item.placeholder)}"><span style="color: var(--color-text-muted);">${escapeHtml(item.label)} (placeholder)</span></li>`;
    })
    .join('');

  return `
    <footer class="site-footer">
      <div class="container">
        <div class="site-footer__grid">
          <div>
            <div class="brand-wordmark" style="margin-bottom: 0.75rem;">
              <span class="brand-wordmark__first">${escapeHtml(brand.firstName)}</span>
              <span class="brand-wordmark__last">${escapeHtml(brand.lastName)}</span>
            </div>
            <p style="margin: 0; max-width: 420px; font-size: 0.93rem; color: var(--color-text-muted);">
              ${escapeHtml(brand.shortBio)}
            </p>
          </div>

          <div>
            <h3 class="site-footer__heading">Navigation</h3>
            <ul class="site-footer__links">
              <li><a href="/">Home</a></li>
              <li><a href="/publications">Publications</a></li>
              <li><a href="/#about">About</a></li>
              <li><a href="/#contact">Contact</a></li>
              <li><a href="/admin/login">Administrator Login</a></li>
            </ul>
          </div>

          <div>
            <h3 class="site-footer__heading">Academic Profiles &amp; Contact</h3>
            <ul class="site-footer__links">
              ${
                contact.emailHref
                  ? `<li><a href="${escapeHtml(contact.emailHref)}">${escapeHtml(contact.emailPlaceholder)}</a></li>`
                  : `<li style="color: var(--color-text-muted);">${escapeHtml(contact.emailPlaceholder)}</li>`
              }
              ${socialItemsHtml}
            </ul>
          </div>
        </div>

        <div class="site-footer__bottom">
          <span>&copy; ${year} ${escapeHtml(brand.fullName)}. All rights reserved.</span>
          <span>Academic Publications Portal</span>
        </div>
      </div>
    </footer>
  `;
}
