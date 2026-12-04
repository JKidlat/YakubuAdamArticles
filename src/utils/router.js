/**
 * Lightweight History API SPA Router
 * Supports parameterized paths (/article/:slug, /admin/articles/:id/edit),
 * browser back/forward navigation, and anchor scrolling.
 */

const routes = [];
let notFoundHandler = null;
let beforeEachHook = null;

function compilePattern(pattern) {
  const paramNames = [];
  const escaped = pattern
    .replace(/\/+$/, '')
    .replace(/[.*+?^${}()|[\]\\]/g, (match) => (match === ':' ? ':' : `\\${match}`));

  const regexStr =
    '^' +
    (escaped === ''
      ? ''
      : escaped.replace(/:([a-zA-Z0-9_]+)/g, (_, name) => {
          paramNames.push(name);
          return '([^/]+)';
        })) +
    '/?$';

  return { regex: new RegExp(regexStr), paramNames };
}

/**
 * Register a route pattern (e.g. '/article/:slug') and its async view handler.
 */
export function registerRoute(pattern, handler, meta = {}) {
  const { regex, paramNames } = compilePattern(pattern);
  routes.push({ pattern, regex, paramNames, handler, meta });
}

/**
 * Register the fallback handler used when no registered route matches.
 */
export function setNotFoundHandler(handler) {
  notFoundHandler = handler;
}

/**
 * Register an optional navigation guard hook run prior to route resolution.
 */
export function setBeforeNavigate(hook) {
  beforeEachHook = hook;
}

/**
 * Strip trailing slashes while preserving '/' for the root path.
 */
export function normalizePathname(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

function matchRoute(pathname) {
  const normalized = normalizePathname(pathname);
  for (const route of routes) {
    const match = normalized.match(route.regex);
    if (match) {
      const params = {};
      route.paramNames.forEach((name, idx) => {
        params[name] = decodeURIComponent(match[idx + 1]);
      });
      return { route, params };
    }
  }
  return null;
}

let currentCleanup = null;

async function resolveCurrentLocation(options = {}) {
  const pathname = normalizePathname(window.location.pathname);
  const hash = window.location.hash;
  const searchParams = new URLSearchParams(window.location.search);

  const matched = matchRoute(pathname);

  if (beforeEachHook) {
    const redirect = await beforeEachHook({
      pathname,
      hash,
      searchParams,
      meta: matched?.route.meta || {},
    });
    if (redirect && redirect !== pathname) {
      navigate(redirect, { replace: true });
      return;
    }
  }

  if (typeof currentCleanup === 'function') {
    try {
      currentCleanup();
    } catch (err) {
      console.error('Route cleanup error:', err);
    }
    currentCleanup = null;
  }

  // Reset scroll position before rendering new views so async in-page scrolls
  // (e.g. /publications jumping to #publications-list) are not overwritten afterward.
  if (!hash && !options.preserveScroll) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  if (matched) {
    const result = await matched.route.handler({
      params: matched.params,
      searchParams,
      pathname,
      hash,
    });
    if (typeof result === 'function') {
      currentCleanup = result;
    }
  } else if (notFoundHandler) {
    const result = await notFoundHandler({ pathname });
    if (typeof result === 'function') {
      currentCleanup = result;
    }
  }

  if (hash && hash.length > 1) {
    const target = document.getElementById(hash.slice(1));
    if (target) {
      requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }
}

/**
 * Navigate programmatically using the History API without full page reloads.
 */
export function navigate(to, options = {}) {
  const { replace = false, preserveScroll = false } = options;
  const targetUrl = new URL(to, window.location.origin);
  const currentPath = normalizePathname(window.location.pathname);
  const nextPath = normalizePathname(targetUrl.pathname);
  const currentFull = window.location.pathname + window.location.search + window.location.hash;
  const nextFull = targetUrl.pathname + targetUrl.search + targetUrl.hash;

  // If navigating only to a hash anchor on the exact same page, scroll smoothly
  // without tearing down and re-fetching the active view.
  if (
    currentPath === nextPath &&
    targetUrl.search === window.location.search &&
    targetUrl.hash &&
    targetUrl.hash.length > 1
  ) {
    if (currentFull !== nextFull) {
      window.history.pushState({}, '', nextFull);
    }
    const target = document.getElementById(targetUrl.hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return Promise.resolve();
    }
  }

  if (currentFull !== nextFull) {
    if (replace) {
      window.history.replaceState({}, '', nextFull);
    } else {
      window.history.pushState({}, '', nextFull);
    }
  }

  return resolveCurrentLocation({ preserveScroll });
}

export function startRouter() {
  window.addEventListener('popstate', () => {
    resolveCurrentLocation({ preserveScroll: true });
  });

  // Intercept internal link clicks using event delegation
  document.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const anchor = event.target.closest('a[href]');
    if (!anchor) return;

    if (anchor.hasAttribute('download') || anchor.getAttribute('target') === '_blank') {
      return;
    }

    const href = anchor.getAttribute('href') || '';
    if (
      href.startsWith('mailto:') ||
      href.startsWith('tel:') ||
      href.startsWith('javascript:')
    ) {
      return;
    }

    const url = new URL(anchor.href, window.location.origin);
    if (url.origin !== window.location.origin) {
      return;
    }

    // Allow pure hash links on the same page to smooth scroll
    if (href.startsWith('#') && href.length > 1) {
      event.preventDefault();
      const target = document.getElementById(href.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    event.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });

  return resolveCurrentLocation();
}
