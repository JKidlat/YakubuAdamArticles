import { escapeHtml } from './sanitise-html.js';

const TOAST_ICONS = {
  success: '✓',
  error: '!',
  warning: '⚠',
  info: 'i',
};

export function showToast(message, type = 'info', durationMs = 4500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  toast.innerHTML = `
    <span class="toast__icon" aria-hidden="true">${TOAST_ICONS[type] || 'i'}</span>
    <span class="toast__message">${escapeHtml(message)}</span>
    <button type="button" class="toast__close" aria-label="Dismiss notification">&times;</button>
  `;

  const removeToast = () => {
    toast.classList.add('toast--leaving');
    setTimeout(() => toast.remove(), 220);
  };

  toast.querySelector('.toast__close')?.addEventListener('click', removeToast);
  container.appendChild(toast);

  if (durationMs > 0) {
    setTimeout(removeToast, durationMs);
  }
}

export function confirmDialog({
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve(false);
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'confirm-modal-title');

    overlay.innerHTML = `
      <div class="modal-card modal-card--sm">
        <div class="modal-card__header">
          <h3 id="confirm-modal-title" class="modal-card__title">${escapeHtml(title)}</h3>
        </div>
        <div class="modal-card__body">
          <p class="modal-card__text">${escapeHtml(message)}</p>
        </div>
        <div class="modal-card__footer">
          <button type="button" class="btn btn--ghost" data-action="cancel">${escapeHtml(cancelLabel)}</button>
          <button type="button" class="btn ${variant === 'danger' ? 'btn--danger' : 'btn--primary'}" data-action="confirm">${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    `;

    const close = (result) => {
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
      resolve(result);
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') close(false);
    };

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close(false);
    });

    overlay.querySelector('[data-action="cancel"]')?.addEventListener('click', () => close(false));
    overlay.querySelector('[data-action="confirm"]')?.addEventListener('click', () => close(true));
    document.addEventListener('keydown', onKeyDown);

    root.appendChild(overlay);
    overlay.querySelector('[data-action="confirm"]')?.focus();
  });
}

export function showGeneratedPasswordModal({ email, password, title = 'Administrator Credentials Ready' }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve();
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');

    overlay.innerHTML = `
      <div class="modal-card modal-card--md">
        <div class="modal-card__header">
          <h3 class="modal-card__title">${escapeHtml(title)}</h3>
        </div>
        <div class="modal-card__body">
          <p class="modal-card__text">
            Share these credentials securely with the administrator. For security, this auto-generated password is shown only once and can be changed anytime from <strong>Profile &amp; Security</strong>.
          </p>
          <div class="credential-box">
            <div class="credential-row">
              <span class="credential-label">Email</span>
              <code class="credential-value">${escapeHtml(email)}</code>
            </div>
            <div class="credential-row">
              <span class="credential-label">Temporary Password</span>
              <code class="credential-value credential-value--password" id="generated-pw-text">${escapeHtml(password)}</code>
            </div>
          </div>
        </div>
        <div class="modal-card__footer">
          <button type="button" class="btn btn--secondary" data-action="copy">Copy Credentials</button>
          <button type="button" class="btn btn--primary" data-action="done">Done</button>
        </div>
      </div>
    `;

    const close = () => {
      overlay.remove();
      resolve();
    };

    overlay.querySelector('[data-action="copy"]')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(`Email: ${email}\nPassword: ${password}`);
        showToast('Credentials copied to clipboard.', 'success');
      } catch {
        showToast('Unable to copy automatically. Please copy the password manually.', 'warning');
      }
    });

    overlay.querySelector('[data-action="done"]')?.addEventListener('click', close);
    root.appendChild(overlay);
  });
}
