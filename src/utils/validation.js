import { SITE_CONFIG } from '../config/site-config.js';
import { stripHtmlToText } from './sanitise-html.js';

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isValidSlug(slug) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || ''));
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function validatePassword(password) {
  const value = String(password || '');
  if (value.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return {
      valid: false,
      message: 'Password must include both letters and numbers.',
    };
  }
  return { valid: true, message: '' };
}

export function validateImageFile(file) {
  if (!file) {
    return { valid: false, message: 'No image file selected.' };
  }

  const { allowedMimeTypes, allowedExtensionsLabel, maxFileSizeBytes, maxFileSizeLabel } =
    SITE_CONFIG.uploads;

  if (!allowedMimeTypes.includes(file.type)) {
    return {
      valid: false,
      message: `Invalid image format. Please choose a ${allowedExtensionsLabel} file.`,
    };
  }

  if (file.size > maxFileSizeBytes) {
    return {
      valid: false,
      message: `Image exceeds the ${maxFileSizeLabel} limit. Please choose a smaller file.`,
    };
  }

  return { valid: true, message: '' };
}

export function validateArticlePayload(data) {
  const errors = [];
  const title = (data.title || '').trim();
  const slug = (data.slug || '').trim();
  const excerpt = (data.excerpt || '').trim();
  const contentText = stripHtmlToText(data.content || '');
  const hasImages = /<img\s/i.test(data.content || '');

  if (!title) {
    errors.push('Article title is required.');
  } else if (title.length > 250) {
    errors.push('Article title must be 250 characters or fewer.');
  }

  if (!slug) {
    errors.push('Article slug is required.');
  } else if (!isValidSlug(slug)) {
    errors.push('Slug may only contain lowercase letters, numbers, and single hyphens.');
  }

  if (excerpt.length > 600) {
    errors.push('Excerpt must be 600 characters or fewer.');
  }

  if (data.status === 'published') {
    if (!excerpt) {
      errors.push('Please provide a short excerpt before publishing.');
    }
    if (!contentText && !hasImages) {
      errors.push('Please write article content before publishing.');
    }
  }

  if (data.seo_title && data.seo_title.length > 160) {
    errors.push('SEO title must be 160 characters or fewer.');
  }

  if (data.seo_description && data.seo_description.length > 320) {
    errors.push('SEO description must be 320 characters or fewer.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function estimateReadingTime(html) {
  const text = stripHtmlToText(html);
  if (!text) return '1 min read';
  const words = text.split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 220));
  return `${minutes} min read`;
}
