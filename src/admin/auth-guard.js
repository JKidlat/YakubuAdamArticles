import { getActiveAdminSession, subscribeToAuthChanges } from '../services/auth-service.js';
import { navigate } from '../utils/router.js';
import { showToast } from '../utils/notifications.js';

let authListenerUnsubscribe = null;

export async function requireAdminAuth() {
  const result = await getActiveAdminSession();

  if (!result.authenticated) {
    if (result.reason === 'expired') {
      showToast('Your administrator session expired. Please sign in again.', 'warning');
      navigate('/admin/login?expired=1', { replace: true });
    } else if (result.reason === 'not_admin') {
      showToast('Access denied: administrator permissions required.', 'error');
      navigate('/admin/login', { replace: true });
    } else {
      navigate('/admin/login', { replace: true });
    }
    return null;
  }

  // Listen for session expiration or sign-out while on an admin route
  if (!authListenerUnsubscribe) {
    authListenerUnsubscribe = subscribeToAuthChanges((event) => {
      const onAdminPage =
        window.location.pathname.startsWith('/admin') &&
        window.location.pathname !== '/admin/login';

      if (event === 'SIGNED_OUT' && onAdminPage) {
        showToast('Your session ended. Please sign in again.', 'info');
        navigate('/admin/login', { replace: true });
      }
    });
  }

  return result;
}
