import { SITE_CONFIG } from '../config/site-config.js';
import {
  createAdminAccount,
  listAdmins,
  removeAdminAccount,
  resetAdminPassword,
} from '../services/admin-service.js';
import {
  confirmDialog,
  showGeneratedPasswordModal,
  showToast,
} from '../utils/notifications.js';
import { escapeHtml } from '../utils/sanitise-html.js';
import { updatePageSeo } from '../utils/seo.js';
import { formatDate, isValidEmail } from '../utils/validation.js';
import { requireAdminAuth } from './auth-guard.js';
import { bindAdminShellEvents, renderAdminShell } from './admin-components.js';

export async function renderAdminTeamPage() {
  updatePageSeo({
    title: `Administrators — ${SITE_CONFIG.brand.fullName}`,
    description: 'Manage authorized administrator accounts.',
    path: '/admin/team',
    noindex: true,
  });

  const auth = await requireAdminAuth();
  if (!auth) return;

  const app = document.getElementById('app');
  if (!app) return;

  app.innerHTML = renderAdminShell({
    activeNav: 'team',
    profile: auth.profile,
    contentHtml: `
      <div class="admin-page-header">
        <div>
          <h1>Administrator Accounts</h1>
          <p>Add or remove authorized administrators. New admins receive an auto-generated password.</p>
        </div>
      </div>
      <div class="boot-loader" style="min-height: 40vh;">
        <div class="boot-spinner" aria-hidden="true"></div>
        <p>Loading administrator accounts…</p>
      </div>
    `,
  });
  bindAdminShellEvents();

  let state = { admins: [], canManageTeam: false, callerId: auth.user.id, edgeFunctionOffline: false };
  try {
    state = await listAdmins();
  } catch (err) {
    const main = app.querySelector('.admin-main');
    if (main) {
      main.innerHTML += `<div class="alert-banner alert-banner--error">${escapeHtml(err.message)}</div>`;
    }
    return;
  }

  const renderPage = () => {
    const addFormHtml = state.canManageTeam
      ? `
      <section class="admin-card">
        <h2 class="admin-card__title" style="margin-bottom: 0.45rem;">Add New Administrator</h2>
        <p style="margin: 0 0 1rem; font-size: 0.9rem; color: var(--color-text-muted);">
          A strong random password is automatically generated when the account is created. The new administrator can change it anytime under <strong>Profile &amp; Security</strong>.
        </p>
        ${
          state.edgeFunctionOffline
            ? `<div class="alert-banner alert-banner--info">
                Note: The <code>manage-admins</code> Supabase Edge Function could not be reached. Deploy <code>supabase/functions/manage-admins</code> (see documentation) to enable adding or removing admins directly from this screen.
              </div>`
            : ''
        }
        <form id="create-admin-form" style="display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); align-items: end;">
          <div class="form-group" style="margin-bottom: 0;">
            <label for="new-admin-email" class="form-label">Administrator Email *</label>
            <input id="new-admin-email" type="email" class="form-input" required placeholder="colleague@example.com" />
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label for="new-admin-name" class="form-label">Full Name</label>
            <input id="new-admin-name" type="text" class="form-input" maxlength="120" placeholder="Dr. Name" />
          </div>
          <div>
            <button type="submit" id="create-admin-submit" class="btn btn--primary" style="width: 100%;">
              + Add Administrator
            </button>
          </div>
        </form>
      </section>
    `
      : `
      <div class="alert-banner alert-banner--info">
        Only the primary administrator can add or remove administrator accounts. You can still update your own password anytime under <strong>Profile &amp; Security</strong>.
      </div>
    `;

    app.innerHTML = renderAdminShell({
      activeNav: 'team',
      profile: auth.profile,
      contentHtml: `
        <div class="admin-page-header">
          <div>
            <h1>Administrator Accounts</h1>
            <p>Manage who is authorized to publish and edit academic articles.</p>
          </div>
        </div>

        ${addFormHtml}

        <section class="admin-card">
          <div class="admin-card__header">
            <h2 class="admin-card__title">Authorized Administrators (${state.admins.length})</h2>
          </div>

          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Added</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${state.admins
                  .map((admin) => {
                    const isSelf = admin.id === state.callerId;
                    return `
                    <tr>
                      <td>
                        <strong>${escapeHtml(admin.full_name || 'Administrator')}</strong>
                        ${isSelf ? ' <span class="badge badge--gold">You</span>' : ''}
                      </td>
                      <td>${escapeHtml(admin.email)}</td>
                      <td>
                        <span class="badge ${admin.is_primary ? 'badge--published' : 'badge--gold'}">
                          ${admin.is_primary ? 'Primary Admin' : 'Admin'}
                        </span>
                      </td>
                      <td>${escapeHtml(formatDate(admin.created_at))}</td>
                      <td>
                        <div class="admin-actions-cell">
                          ${
                            state.canManageTeam && !isSelf
                              ? `
                            <button type="button" class="btn btn--ghost btn--sm" data-reset-pw="${escapeHtml(admin.id)}">
                              Regenerate Password
                            </button>
                            ${
                              !admin.is_primary
                                ? `<button type="button" class="btn btn--danger btn--sm" data-remove-admin="${escapeHtml(admin.id)}" data-email="${escapeHtml(admin.email)}">Remove</button>`
                                : ''
                            }
                          `
                              : isSelf
                                ? '<a href="/admin/profile" class="btn btn--ghost btn--sm">Change Own Password</a>'
                                : '<span style="color: var(--color-text-muted); font-size: 0.85rem;">Protected</span>'
                          }
                        </div>
                      </td>
                    </tr>
                  `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </section>
      `,
    });

    bindAdminShellEvents();

    document.getElementById('create-admin-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const emailInput = document.getElementById('new-admin-email');
      const nameInput = document.getElementById('new-admin-name');
      const submitBtn = document.getElementById('create-admin-submit');

      const email = (emailInput?.value || '').trim();
      const fullName = (nameInput?.value || '').trim();

      if (!isValidEmail(email)) {
        showToast('Please enter a valid email address.', 'error');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Creating…';
      }

      try {
        const result = await createAdminAccount({ email, fullName });
        state.admins = [...state.admins, result.admin];
        renderPage();
        showToast('Administrator account created.', 'success');
        await showGeneratedPasswordModal({
          email: result.admin.email,
          password: result.generatedPassword,
          title: 'New Administrator Added',
        });
      } catch (err) {
        showToast(err.message || 'Unable to create administrator.', 'error');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '+ Add Administrator';
        }
      }
    });

    app.querySelectorAll('[data-reset-pw]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const userId = btn.getAttribute('data-reset-pw');
        const target = state.admins.find((a) => a.id === userId);
        if (!target) return;

        const ok = await confirmDialog({
          title: 'Regenerate Password',
          message: `Generate a new random password for ${target.email}? Their current password will stop working immediately.`,
          confirmLabel: 'Generate New Password',
          variant: 'primary',
        });
        if (!ok) return;

        btn.disabled = true;
        try {
          const result = await resetAdminPassword(userId);
          showToast('New temporary password generated.', 'success');
          await showGeneratedPasswordModal({
            email: result.email,
            password: result.generatedPassword,
            title: 'Password Regenerated',
          });
        } catch (err) {
          showToast(err.message || 'Failed to regenerate password.', 'error');
        } finally {
          btn.disabled = false;
        }
      });
    });

    app.querySelectorAll('[data-remove-admin]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const userId = btn.getAttribute('data-remove-admin');
        const email = btn.getAttribute('data-email') || '';

        const ok = await confirmDialog({
          title: 'Remove Administrator',
          message: `Remove administrator access for ${email}? They will no longer be able to sign in. Existing articles will remain intact.`,
          confirmLabel: 'Remove Administrator',
          variant: 'danger',
        });
        if (!ok) return;

        btn.disabled = true;
        try {
          await removeAdminAccount(userId);
          state.admins = state.admins.filter((a) => a.id !== userId);
          renderPage();
          showToast(`Removed administrator ${email}.`, 'success');
        } catch (err) {
          showToast(err.message || 'Failed to remove administrator.', 'error');
          btn.disabled = false;
        }
      });
    });
  };

  renderPage();
}
