import { SITE_CONFIG } from '../config/site-config.js';
import {
  signOutAdmin,
  updateOwnPassword,
  updateOwnProfile,
} from '../services/auth-service.js';
import { confirmDialog, showToast } from '../utils/notifications.js';
import { navigate } from '../utils/router.js';
import { escapeHtml } from '../utils/sanitise-html.js';
import { updatePageSeo } from '../utils/seo.js';
import { validatePassword } from '../utils/validation.js';
import { requireAdminAuth } from './auth-guard.js';
import { bindAdminShellEvents, renderAdminShell } from './admin-components.js';

export async function renderAdminProfilePage() {
  updatePageSeo({
    title: `Profile & Security — ${SITE_CONFIG.brand.fullName}`,
    description: 'Administrator profile and password settings.',
    path: '/admin/profile',
    noindex: true,
  });

  const auth = await requireAdminAuth();
  if (!auth) return;

  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = renderAdminShell({
    activeNav: 'profile',
    profile: auth.profile,
    contentHtml: `
      <div class="admin-page-header">
        <div>
          <h1>Profile &amp; Security</h1>
          <p>Review your administrator account and update your password anytime.</p>
        </div>
      </div>

      <div class="editor-layout" style="grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));">
        <section class="admin-card">
          <h2 class="admin-card__title" style="margin-bottom: 1rem;">Account Details</h2>
          <form id="profile-details-form">
            <div class="form-group">
              <label class="form-label">Administrator Email</label>
              <input type="email" class="form-input" value="${escapeHtml(auth.profile.email)}" disabled />
            </div>

            <div class="form-group">
              <label class="form-label">Role</label>
              <div>
                <span class="badge ${auth.profile.is_primary ? 'badge--published' : 'badge--gold'}">
                  ${auth.profile.is_primary ? 'Primary Administrator' : 'Administrator'}
                </span>
              </div>
            </div>

            <div class="form-group">
              <label for="profile-full-name" class="form-label">Display Name</label>
              <input
                id="profile-full-name"
                type="text"
                class="form-input"
                maxlength="120"
                value="${escapeHtml(auth.profile.full_name || '')}"
                placeholder="Yakubu Adam"
              />
            </div>

            <button type="submit" id="save-profile-btn" class="btn btn--secondary">
              Update Profile
            </button>
          </form>
        </section>

        <section class="admin-card">
          <h2 class="admin-card__title" style="margin-bottom: 1rem;">Change Password</h2>
          <form id="change-password-form" novalidate>
            <div class="form-group">
              <label for="new-password-input" class="form-label">New Password</label>
              <div class="password-field">
                <input
                  id="new-password-input"
                  type="password"
                  class="form-input"
                  autocomplete="new-password"
                  required
                  placeholder="Minimum 8 characters with letters & numbers"
                />
                <button type="button" class="password-toggle-btn" data-toggle-pw="new-password-input">Show</button>
              </div>
            </div>

            <div class="form-group">
              <label for="confirm-password-input" class="form-label">Confirm New Password</label>
              <div class="password-field">
                <input
                  id="confirm-password-input"
                  type="password"
                  class="form-input"
                  autocomplete="new-password"
                  required
                  placeholder="Re-enter new password"
                />
                <button type="button" class="password-toggle-btn" data-toggle-pw="confirm-password-input">Show</button>
              </div>
            </div>

            <div style="display: flex; flex-wrap: wrap; gap: 0.75rem;">
              <button type="submit" id="change-password-btn" class="btn btn--primary">
                Update Password
              </button>
              <button type="button" id="profile-logout-btn" class="btn btn--ghost">
                Sign Out Everywhere
              </button>
            </div>
          </form>
        </section>
      </div>
    `,
  });

  bindAdminShellEvents();

  app.querySelectorAll('[data-toggle-pw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-toggle-pw'));
      if (!target) return;
      const showing = target.type === 'text';
      target.type = showing ? 'password' : 'text';
      btn.textContent = showing ? 'Show' : 'Hide';
    });
  });

  document.getElementById('profile-details-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('save-profile-btn');
    const nameInput = document.getElementById('profile-full-name');

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Saving…';
    }

    try {
      await updateOwnProfile({ fullName: nameInput?.value || '' });
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update profile.', 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Update Profile';
      }
    }
  });

  document.getElementById('change-password-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const newPw = document.getElementById('new-password-input')?.value || '';
    const confirmPw = document.getElementById('confirm-password-input')?.value || '';
    const btn = document.getElementById('change-password-btn');

    const check = validatePassword(newPw);
    if (!check.valid) {
      showToast(check.message, 'error');
      return;
    }

    if (newPw !== confirmPw) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Updating…';
    }

    try {
      await updateOwnPassword(newPw);
      showToast('Password updated successfully.', 'success');
      document.getElementById('change-password-form')?.reset();
    } catch (err) {
      showToast(err.message || 'Unable to update password.', 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Update Password';
      }
    }
  });

  document.getElementById('profile-logout-btn')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Sign Out',
      message: 'Sign out of your administrator session?',
      confirmLabel: 'Sign Out',
      variant: 'primary',
    });
    if (!ok) return;

    await signOutAdmin();
    showToast('Signed out.', 'info');
    navigate('/admin/login', { replace: true });
  });
}
