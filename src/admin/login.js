import { SITE_CONFIG } from '../config/site-config.js';
import {
  getActiveAdminSession,
  requestPasswordReset,
  signInAdmin,
} from '../services/auth-service.js';
import { escapeHtml } from '../utils/sanitise-html.js';
import { showToast } from '../utils/notifications.js';
import { navigate } from '../utils/router.js';
import { updatePageSeo } from '../utils/seo.js';
import { isValidEmail } from '../utils/validation.js';

export async function renderAdminLoginPage({ searchParams }) {
  updatePageSeo({
    title: `Administrator Login — ${SITE_CONFIG.brand.fullName}`,
    description: 'Private administrator login for Yakubu Adam Academic Publications.',
    path: '/admin/login',
    noindex: true,
  });

  // Redirect directly to dashboard if already authenticated as an admin
  const active = await getActiveAdminSession();
  if (active.authenticated) {
    navigate('/admin/dashboard', { replace: true });
    return;
  }

  const app = document.getElementById('app');
  if (!app) return;

  const isExpired = searchParams?.get('expired') === '1';

  app.innerHTML = `
    <div class="admin-login-page">
      <div class="admin-login-card">
        <div class="admin-login-card__header">
          <a href="/" class="brand-wordmark" style="justify-content: center;">
            <span class="brand-wordmark__first">${escapeHtml(SITE_CONFIG.brand.firstName)}</span>
            <span class="brand-wordmark__last">${escapeHtml(SITE_CONFIG.brand.lastName)}</span>
          </a>
          <h1 class="admin-login-card__title">Administrator Portal</h1>
          <p class="admin-login-card__subtitle">
            Sign in with your authorized administrator credentials to manage publications.
          </p>
        </div>

        <div id="login-feedback" class="alert-banner alert-banner--info" ${isExpired ? '' : 'hidden'}>
          ${isExpired ? 'Your session has expired. Please sign in again.' : ''}
        </div>

        <form id="admin-login-form" novalidate>
          <div class="form-group">
            <label for="login-email" class="form-label">Email Address</label>
            <input
              id="login-email"
              type="email"
              class="form-input"
              autocomplete="email"
              required
              placeholder="name@example.com"
            />
          </div>

          <div class="form-group">
            <label for="login-password" class="form-label">Password</label>
            <div class="password-field">
              <input
                id="login-password"
                type="password"
                class="form-input"
                autocomplete="current-password"
                required
                placeholder="Enter your password"
              />
              <button
                type="button"
                class="password-toggle-btn"
                id="toggle-login-password"
                aria-label="Show password"
              >Show</button>
            </div>
          </div>

          <button type="submit" id="login-submit-btn" class="btn btn--primary" style="width: 100%; margin-top: 0.4rem;">
            Sign In to Dashboard
          </button>
        </form>

        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 1.25rem; font-size: 0.85rem;">
          <a href="/">&larr; Public Publications</a>
          <button
            type="button"
            id="forgot-password-btn"
            style="border: none; background: none; color: var(--color-brown-primary); font-weight: 600; cursor: pointer; padding: 0;"
          >Forgot password?</button>
        </div>
      </div>
    </div>
  `;

  const form = document.getElementById('admin-login-form');
  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const toggleBtn = document.getElementById('toggle-login-password');
  const submitBtn = document.getElementById('login-submit-btn');
  const feedbackEl = document.getElementById('login-feedback');
  const forgotBtn = document.getElementById('forgot-password-btn');

  const setFeedback = (message, kind = 'error') => {
    if (!feedbackEl) return;
    if (!message) {
      feedbackEl.hidden = true;
      feedbackEl.textContent = '';
      return;
    }
    feedbackEl.hidden = false;
    feedbackEl.className = `alert-banner alert-banner--${kind}`;
    feedbackEl.textContent = message;
  };

  toggleBtn?.addEventListener('click', () => {
    if (!passwordInput) return;
    const showing = passwordInput.type === 'text';
    passwordInput.type = showing ? 'password' : 'text';
    toggleBtn.textContent = showing ? 'Show' : 'Hide';
    toggleBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setFeedback('');

    const email = (emailInput?.value || '').trim();
    const password = passwordInput?.value || '';

    if (!isValidEmail(email)) {
      setFeedback('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setFeedback('Please enter your password.');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner spinner--sm" aria-hidden="true"></span> Signing in…';
    }

    try {
      await signInAdmin(email, password);
      showToast('Signed in successfully.', 'success');
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      const msg = err.message || 'Login failed. Please verify your credentials.';
      setFeedback(msg, 'error');
      showToast('Login failed.', 'error');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In to Dashboard';
      }
    }
  });

  forgotBtn?.addEventListener('click', async () => {
    const email = (emailInput?.value || '').trim();
    if (!isValidEmail(email)) {
      setFeedback('Enter your administrator email address above, then click "Forgot password?".', 'info');
      emailInput?.focus();
      return;
    }

    forgotBtn.disabled = true;
    try {
      await requestPasswordReset(email);
      setFeedback(
        `If ${email} is registered as an administrator, a password reset link has been sent.`,
        'success'
      );
      showToast('Password reset email requested.', 'success');
    } catch (err) {
      setFeedback(err.message || 'Could not send reset email.', 'error');
    } finally {
      forgotBtn.disabled = false;
    }
  });
}
