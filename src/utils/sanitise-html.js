/**
 * HTML Sanitization & Escaping Utilities
 * --------------------------------------
 * Prevents XSS when rendering user-authored rich text or interpolating strings
 * into DOM templates.
 */
import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'hr',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'blockquote',
  'ul',
  'ol',
  'li',
  'a',
  'img',
  'figure',
  'figcaption',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'pre',
  'code',
  'sub',
  'sup',
  'span',
  'div',
];

const ALLOWED_ATTR = [
  'href',
  'target',
  'rel',
  'src',
  'alt',
  'title',
  'class',
  'style',
  'width',
  'height',
  'loading',
  'colspan',
  'rowspan',
];

const ALLOWED_ALIGN_CLASSES = new Set([
  'ql-align-center',
  'ql-align-right',
  'ql-align-justify',
  'ql-indent-1',
  'ql-indent-2',
  'ql-indent-3',
]);

let hookRegistered = false;

function ensureHooks() {
  if (hookRegistered) return;
  hookRegistered = true;

  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    // Enforce safe links
    if (node.tagName === 'A') {
      const href = (node.getAttribute('href') || '').trim();
      if (!/^https?:\/\//i.test(href) && !href.startsWith('/') && !href.startsWith('mailto:')) {
        node.removeAttribute('href');
      } else if (/^https?:\/\//i.test(href)) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      }
    }

    // Enforce safe image sources (no javascript: or data: URIs)
    if (node.tagName === 'IMG') {
      const src = (node.getAttribute('src') || '').trim();
      if (!/^https?:\/\//i.test(src) && !src.startsWith('/')) {
        node.remove();
        return;
      }
      if (!node.getAttribute('loading')) {
        node.setAttribute('loading', 'lazy');
      }
      if (!node.getAttribute('alt')) {
        node.setAttribute('alt', 'Article illustration');
      }
    }

    // Restrict classes to safe Quill alignment/indentation classes
    if (node.hasAttribute('class')) {
      const filtered = node
        .getAttribute('class')
        .split(/\s+/)
        .filter((cls) => ALLOWED_ALIGN_CLASSES.has(cls));
      if (filtered.length > 0) {
        node.setAttribute('class', filtered.join(' '));
      } else {
        node.removeAttribute('class');
      }
    }

    // Restrict inline style to text-align only
    if (node.hasAttribute('style')) {
      const textAlign = node.style?.textAlign;
      node.removeAttribute('style');
      if (['left', 'center', 'right', 'justify'].includes(textAlign)) {
        node.style.textAlign = textAlign;
      }
    }
  });
}

/**
 * Sanitize rich text article HTML before saving to Supabase and before rendering publicly.
 * Strips scripts, iframes, event handlers, and unsafe URI schemes.
 */
export function sanitiseArticleHtml(rawHtml) {
  ensureHooks();
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'svg', 'math', 'style'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus'],
    ALLOW_DATA_ATTR: false,
  });
}

/**
 * Escape plain text for safe interpolation inside HTML template literals.
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Extract plain readable text from sanitized HTML (used for validation and reading time).
 */
export function stripHtmlToText(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(sanitiseArticleHtml(html), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

/**
 * Collect all image src URLs inside an article HTML body for storage cleanup tracking.
 */
export function extractImageUrlsFromHtml(html) {
  if (!html) return [];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return Array.from(doc.querySelectorAll('img'))
    .map((img) => img.getAttribute('src') || '')
    .filter(Boolean);
}
