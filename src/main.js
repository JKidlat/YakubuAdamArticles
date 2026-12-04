import './styles/variables.css';
import './styles/global.css';
import './styles/public.css';
import './styles/admin.css';

import { getSupabaseConfigStatus } from './config/supabase.js';
import { renderPublicHomePage } from './public/home.js';
import { renderArticleDetailPage } from './public/article.js';
import {
  renderPublicHeader,
  bindPublicHeaderEvents,
  renderPublicFooter,
} from './public/navigation.js';
import { renderEmptyArticlesState } from './public/components.js';
import { escapeHtml } from './utils/sanitise-html.js';
import {
  navigate,
  registerRoute,
  setNotFoundHandler,
  startRouter,
} from './utils/router.js';
import { updatePageSeo } from './utils/seo.js';
import { SITE_CONFIG } from './config/site-config.js';

function renderConfigurationError(status) {
  const app = document.getElementById('app');
  if (!app) return;

  const missingList = status.missing.length
    ? `<p>Missing environment variables: <strong>${escapeHtml(status.missing.join(', '))}</strong></p>`
    : '';
  const urlWarning = status.invalidUrl
    ? '<p><strong>VITE_SUPABASE_URL</strong> is not a valid HTTP/HTTPS URL.</p>'
    : '';

  app.innerHTML = `
    <main class="config-screen">
      <section class="config-card" role="alert">
        <div class="brand-wordmark" style="margin-bottom: 1rem;">
          <span class="brand-wordmark__first">${escapeHtml(SITE_CONFIG.brand.firstName)}</span>
          <span class="brand-wordmark__last">${escapeHtml(SITE_CONFIG.brand.lastName)}</span>
        </div>
        <h1>Supabase Configuration Required</h1>
        <p style="color: var(--color-text-muted);">
          This application requires valid Supabase frontend environment variables before connecting to the database.
        </p>
        ${missingList}
        ${urlWarning}
        <p>Create a <code>.env</code> file in the project root (copy <code>.env.example</code>) and add:</p>
        <pre>VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key</pre>
        <p style="font-size: 0.88rem; color: var(--color-text-muted); margin-bottom: 0;">
          Obtain both values from <strong>Supabase Dashboard &rarr; Project Settings &rarr; API</strong>, then restart or rebuild Vite. Never place your <code>service_role</code> key in <code>.env</code>.
        </p>
      </section>
    </main>
  `;
}

function renderNotFoundPage({ pathname }) {
  updatePageSeo({
    title: `Page Not Found — ${SITE_CONFIG.brand.fullName}`,
    description: 'The requested page could not be found.',
    path: pathname,
    noindex: true,
  });

  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = `
    ${renderPublicHeader('/')}
    <main class="publications-section">
      <div class="container">
        ${renderEmptyArticlesState({
          title: 'Page Not Found',
          message: `The path "${pathname}" does not exist on this site.`,
        })}
        <div style="text-align: center; margin-top: 1rem;">
          <a href="/" class="btn btn--primary">Return to Homepage</a>
        </div>
      </div>
    </main>
    ${renderPublicFooter()}
  `;
  bindPublicHeaderEvents();
}

function bootstrap() {
  const configStatus = getSupabaseConfigStatus();
  if (!configStatus.configured) {
    renderConfigurationError(configStatus);
    return;
  }

  // Public Routes
  registerRoute('/', (ctx) => renderPublicHomePage(ctx));
  registerRoute('/publications', (ctx) => renderPublicHomePage(ctx));
  registerRoute('/article/:slug', (ctx) => renderArticleDetailPage(ctx));

  // Admin Routes (Lazy-loaded so public visitors don't download Quill/admin bundles)
  registerRoute('/admin', () => navigate('/admin/dashboard', { replace: true }));
  registerRoute('/admin/login', async (ctx) => {
    const { renderAdminLoginPage } = await import('./admin/login.js');
    return renderAdminLoginPage(ctx);
  });
  registerRoute('/admin/dashboard', async (ctx) => {
    const { renderAdminDashboardPage } = await import('./admin/dashboard.js');
    return renderAdminDashboardPage(ctx);
  });
  registerRoute('/admin/articles', async (ctx) => {
    const { renderAdminArticlesPage } = await import('./admin/articles.js');
    return renderAdminArticlesPage(ctx);
  });
  registerRoute('/admin/articles/new', async (ctx) => {
    const { renderAdminEditorPage } = await import('./admin/editor.js');
    return renderAdminEditorPage(ctx);
  });
  registerRoute('/admin/articles/:id/edit', async (ctx) => {
    const { renderAdminEditorPage } = await import('./admin/editor.js');
    return renderAdminEditorPage(ctx);
  });
  registerRoute('/admin/team', async (ctx) => {
    const { renderAdminTeamPage } = await import('./admin/team.js');
    return renderAdminTeamPage(ctx);
  });
  registerRoute('/admin/profile', async (ctx) => {
    const { renderAdminProfilePage } = await import('./admin/profile.js');
    return renderAdminProfilePage(ctx);
  });

  setNotFoundHandler(renderNotFoundPage);
  startRouter();
}

bootstrap();
