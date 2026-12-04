import Quill from 'quill';
import 'quill/dist/quill.snow.css';

import { SITE_CONFIG } from '../config/site-config.js';
import {
  createArticle,
  fetchArticleByIdAdmin,
  isSlugAvailable,
  updateArticle,
} from '../services/article-service.js';
import {
  deleteImageIfUnreferenced,
  uploadArticleImage,
} from '../services/storage-service.js';
import { showToast } from '../utils/notifications.js';
import { navigate } from '../utils/router.js';
import { escapeHtml, sanitiseArticleHtml, stripHtmlToText } from '../utils/sanitise-html.js';
import { updatePageSeo } from '../utils/seo.js';
import { slugify, validateArticlePayload } from '../utils/validation.js';
import { requireAdminAuth } from './auth-guard.js';
import {
  bindAdminShellEvents,
  openArticlePreviewModal,
  renderAdminShell,
} from './admin-components.js';

export async function renderAdminEditorPage({ params } = {}) {
  const articleId = params?.id || null;
  const isEditing = Boolean(articleId);

  updatePageSeo({
    title: `${isEditing ? 'Edit Article' : 'Create Article'} — ${SITE_CONFIG.brand.fullName}`,
    description: 'Article editor.',
    path: isEditing ? `/admin/articles/${articleId}/edit` : '/admin/articles/new',
    noindex: true,
  });

  const auth = await requireAdminAuth();
  if (!auth) return;

  const app = document.getElementById('app');
  if (!app) return;

  let existingArticle = null;
  if (isEditing) {
    app.innerHTML = renderAdminShell({
      activeNav: 'articles',
      profile: auth.profile,
      contentHtml: `
        <div class="boot-loader" style="min-height: 45vh;">
          <div class="boot-spinner" aria-hidden="true"></div>
          <p>Loading article editor…</p>
        </div>
      `,
    });
    bindAdminShellEvents();

    try {
      existingArticle = await fetchArticleByIdAdmin(articleId);
    } catch (err) {
      showToast(err.message || 'Unable to load article.', 'error');
      navigate('/admin/articles', { replace: true });
      return;
    }

    if (!existingArticle) {
      showToast('Article not found.', 'error');
      navigate('/admin/articles', { replace: true });
      return;
    }
  }

  // Pre-assign UUID for new articles so featured/content images store under the real article ID
  const workingArticleId = existingArticle?.id || crypto.randomUUID();
  let featuredImageUrl = existingArticle?.featured_image || '';
  let featuredImagePath = existingArticle?.featured_image_path || '';
  let slugManuallyEdited = Boolean(existingArticle);
  let isSubmitting = false;

  app.innerHTML = renderAdminShell({
    activeNav: isEditing ? 'articles' : 'new',
    profile: auth.profile,
    contentHtml: `
      <div class="admin-page-header">
        <div>
          <h1>${isEditing ? 'Edit Article' : 'Create New Article'}</h1>
          <p>${
            isEditing
              ? `Editing "${escapeHtml(existingArticle.title)}"`
              : 'Write, format, upload images, preview, and publish without writing HTML.'
          }</p>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 0.65rem;">
          <a href="/admin/articles" class="btn btn--ghost">&larr; Back to Articles</a>
          <button type="button" id="editor-preview-btn" class="btn btn--secondary">Preview</button>
        </div>
      </div>

      <div id="editor-errors" class="alert-banner alert-banner--error" hidden></div>

      <form id="article-editor-form" class="editor-layout" novalidate>
        <div>
          <section class="admin-card">
            <div class="form-group">
              <label for="article-title" class="form-label">Article Title *</label>
              <input
                id="article-title"
                type="text"
                class="form-input"
                required
                maxlength="250"
                value="${escapeHtml(existingArticle?.title || '')}"
                placeholder="e.g., Principles of Environmental Toxicology"
              />
            </div>

            <div class="form-group">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem;">
                <label for="article-slug" class="form-label" style="margin-bottom: 0;">URL Slug *</label>
                <button
                  type="button"
                  id="regenerate-slug-btn"
                  style="border: none; background: none; color: var(--color-brown-primary); font-size: 0.78rem; font-weight: 600; cursor: pointer;"
                >Sync from title</button>
              </div>
              <div class="slug-input-row" style="margin-top: 0.35rem;">
                <span class="slug-prefix">/article/</span>
                <input
                  id="article-slug"
                  type="text"
                  required
                  value="${escapeHtml(existingArticle?.slug || '')}"
                  placeholder="article-url-slug"
                />
              </div>
              <span id="slug-status-hint" class="form-hint">
                Automatically generated from title; lowercase letters, numbers, and hyphens only.
              </span>
            </div>

            <div class="form-group">
              <label for="article-excerpt" class="form-label">Short Excerpt</label>
              <textarea
                id="article-excerpt"
                class="form-textarea"
                maxlength="600"
                placeholder="A concise summary shown on publication cards and search results…"
              >${escapeHtml(existingArticle?.excerpt || '')}</textarea>
              <span class="form-hint">Recommended: 1–3 sentences (max 600 characters).</span>
            </div>

            <div class="form-group" style="margin-bottom: 0;">
              <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.45rem;">
                <label class="form-label" style="margin-bottom: 0;">Full Article Content *</label>
                <div style="display: flex; gap: 0.4rem;">
                  <button type="button" id="quill-undo-btn" class="btn btn--ghost btn--sm" title="Undo (Ctrl+Z)">&#8630; Undo</button>
                  <button type="button" id="quill-redo-btn" class="btn btn--ghost btn--sm" title="Redo (Ctrl+Y)">&#8631; Redo</button>
                </div>
              </div>
              <div class="quill-wrapper">
                <div id="article-quill-editor"></div>
              </div>
              <input
                type="file"
                id="inline-image-file-input"
                accept="image/jpeg,image/png,image/webp"
                hidden
              />
              <span class="form-hint">
                Use the image icon in the toolbar to upload figures directly into Supabase Storage (${escapeHtml(SITE_CONFIG.uploads.allowedExtensionsLabel)}, max ${escapeHtml(SITE_CONFIG.uploads.maxFileSizeLabel)}).
              </span>
              <div id="inline-upload-status" class="form-hint" style="font-weight: 600; color: var(--color-brown-primary);" hidden></div>
            </div>
          </section>
        </div>

        <div>
          <section class="admin-card">
            <h2 class="admin-card__title" style="margin-bottom: 1rem;">Publishing</h2>

            <div class="form-group">
              <label for="article-status" class="form-label">Publication Status</label>
              <select id="article-status" class="form-select">
                <option value="draft" ${existingArticle?.status !== 'published' ? 'selected' : ''}>Draft (Hidden from Public)</option>
                <option value="published" ${existingArticle?.status === 'published' ? 'selected' : ''}>Published (Visible to Public)</option>
              </select>
            </div>

            <div class="form-group">
              <label for="article-category" class="form-label">Category</label>
              <input
                id="article-category"
                type="text"
                list="category-suggestions"
                class="form-input"
                maxlength="100"
                value="${escapeHtml(existingArticle?.category || '')}"
                placeholder="e.g., Toxicology"
              />
              <datalist id="category-suggestions">
                ${SITE_CONFIG.suggestedCategories
                  .map((cat) => `<option value="${escapeHtml(cat)}"></option>`)
                  .join('')}
              </datalist>
            </div>

            <div class="form-group">
              <label for="article-author-name" class="form-label">Author Display Name</label>
              <input
                id="article-author-name"
                type="text"
                class="form-input"
                maxlength="120"
                value="${escapeHtml(existingArticle?.author_name || SITE_CONFIG.brand.defaultAuthor)}"
              />
            </div>

            <div style="display: flex; flex-direction: column; gap: 0.65rem; margin-top: 1.25rem;">
              <button type="submit" id="save-publish-btn" class="btn btn--primary">
                ${existingArticle?.status === 'published' ? 'Save & Keep Published' : 'Publish Article'}
              </button>
              <button type="button" id="save-draft-btn" class="btn btn--secondary">
                Save as Draft
              </button>
            </div>
          </section>

          <section class="admin-card">
            <h2 class="admin-card__title" style="margin-bottom: 0.85rem;">Featured Image</h2>

            <div class="image-upload-box">
              <div id="featured-preview-wrap" ${featuredImageUrl ? '' : 'hidden'}>
                <img
                  id="featured-image-preview"
                  src="${escapeHtml(featuredImageUrl || '')}"
                  alt="Featured image preview"
                  class="image-preview-img"
                />
              </div>

              <div id="featured-placeholder-note" ${featuredImageUrl ? 'hidden' : ''} style="margin-bottom: 0.75rem; color: var(--color-text-muted); font-size: 0.88rem;">
                Select a ${escapeHtml(SITE_CONFIG.uploads.allowedExtensionsLabel)} image up to ${escapeHtml(SITE_CONFIG.uploads.maxFileSizeLabel)}.
              </div>

              <input
                type="file"
                id="featured-file-input"
                accept="image/jpeg,image/png,image/webp"
                hidden
              />

              <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center;">
                <button type="button" id="select-featured-btn" class="btn btn--secondary btn--sm">
                  ${featuredImageUrl ? 'Replace Image' : 'Upload Image'}
                </button>
                <button type="button" id="remove-featured-btn" class="btn btn--ghost btn--sm" ${featuredImageUrl ? '' : 'hidden'}>
                  Remove
                </button>
              </div>

              <div id="featured-upload-progress" class="upload-progress" hidden>
                <div id="featured-upload-bar" class="upload-progress__bar" style="width: 0%;"></div>
              </div>
              <div id="featured-upload-status" class="form-hint" style="margin-top: 0.5rem;"></div>
            </div>
          </section>

          <section class="admin-card">
            <h2 class="admin-card__title" style="margin-bottom: 0.85rem;">SEO Metadata</h2>

            <div class="form-group">
              <label for="article-seo-title" class="form-label">SEO Title</label>
              <input
                id="article-seo-title"
                type="text"
                class="form-input"
                maxlength="160"
                value="${escapeHtml(existingArticle?.seo_title || '')}"
                placeholder="Defaults to article title if left blank"
              />
            </div>

            <div class="form-group" style="margin-bottom: 0;">
              <label for="article-seo-desc" class="form-label">SEO Description</label>
              <textarea
                id="article-seo-desc"
                class="form-textarea"
                maxlength="320"
                placeholder="Defaults to short excerpt if left blank"
              >${escapeHtml(existingArticle?.seo_description || '')}</textarea>
            </div>
          </section>
        </div>
      </form>
    `,
  });

  bindAdminShellEvents();

  // Initialize Quill Rich Text Editor
  const inlineFileInput = document.getElementById('inline-image-file-input');
  const inlineUploadStatus = document.getElementById('inline-upload-status');

  const quill = new Quill('#article-quill-editor', {
    theme: 'snow',
    placeholder: 'Write your academic article here…',
    modules: {
      history: {
        delay: 800,
        maxStack: 100,
        userOnly: true,
      },
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic', 'underline', 'strike'],
          ['blockquote'],
          [{ list: 'ordered' }, { list: 'bullet' }],
          [{ align: [] }],
          ['link', 'image'],
          ['clean'],
        ],
        handlers: {
          image: () => {
            inlineFileInput?.click();
          },
        },
      },
    },
  });

  if (existingArticle?.content) {
    quill.clipboard.dangerouslyPasteHTML(sanitiseArticleHtml(existingArticle.content));
  }

  document.getElementById('quill-undo-btn')?.addEventListener('click', () => {
    quill.history.undo();
  });
  document.getElementById('quill-redo-btn')?.addEventListener('click', () => {
    quill.history.redo();
  });

  // Inline Image Upload to Supabase Storage
  inlineFileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    inlineFileInput.value = '';
    if (!file) return;

    if (inlineUploadStatus) {
      inlineUploadStatus.hidden = false;
      inlineUploadStatus.textContent = `Uploading "${file.name}"…`;
    }

    try {
      const { publicUrl } = await uploadArticleImage(file, {
        articleId: workingArticleId,
        folder: 'content',
      });

      const range = quill.getSelection(true) || { index: quill.getLength(), length: 0 };
      quill.insertEmbed(range.index, 'image', publicUrl, 'user');
      quill.setSelection(range.index + 1, 0);

      showToast('Inline image uploaded and inserted.', 'success');
    } catch (err) {
      showToast(err.message || 'Inline image upload failed.', 'error');
    } finally {
      if (inlineUploadStatus) {
        inlineUploadStatus.hidden = true;
        inlineUploadStatus.textContent = '';
      }
    }
  });

  // DOM References
  const titleInput = document.getElementById('article-title');
  const slugInput = document.getElementById('article-slug');
  const slugHint = document.getElementById('slug-status-hint');
  const excerptInput = document.getElementById('article-excerpt');
  const statusSelect = document.getElementById('article-status');
  const categoryInput = document.getElementById('article-category');
  const authorNameInput = document.getElementById('article-author-name');
  const seoTitleInput = document.getElementById('article-seo-title');
  const seoDescInput = document.getElementById('article-seo-desc');
  const errorBanner = document.getElementById('editor-errors');

  const featuredFileInput = document.getElementById('featured-file-input');
  const selectFeaturedBtn = document.getElementById('select-featured-btn');
  const removeFeaturedBtn = document.getElementById('remove-featured-btn');
  const featuredPreviewWrap = document.getElementById('featured-preview-wrap');
  const featuredPreviewImg = document.getElementById('featured-image-preview');
  const featuredPlaceholderNote = document.getElementById('featured-placeholder-note');
  const featuredProgressWrap = document.getElementById('featured-upload-progress');
  const featuredProgressBar = document.getElementById('featured-upload-bar');
  const featuredStatusText = document.getElementById('featured-upload-status');

  const savePublishBtn = document.getElementById('save-publish-btn');
  const saveDraftBtn = document.getElementById('save-draft-btn');

  // Auto-slug synchronization
  titleInput?.addEventListener('input', () => {
    if (!slugManuallyEdited && slugInput) {
      slugInput.value = slugify(titleInput.value);
    }
  });

  slugInput?.addEventListener('input', () => {
    slugManuallyEdited = true;
    const cleaned = slugify(slugInput.value);
    if (slugInput.value !== cleaned && !slugInput.value.endsWith('-')) {
      slugInput.value = cleaned;
    }
  });

  slugInput?.addEventListener('blur', async () => {
    const val = slugify(slugInput.value);
    slugInput.value = val;
    if (!val || !slugHint) return;
    const available = await isSlugAvailable(val, existingArticle?.id || null);
    if (!available) {
      slugHint.textContent = 'Warning: this slug is already used by another article.';
      slugHint.style.color = 'var(--color-danger-text)';
    } else {
      slugHint.textContent = `Available URL: /article/${val}`;
      slugHint.style.color = 'var(--color-success-text)';
    }
  });

  document.getElementById('regenerate-slug-btn')?.addEventListener('click', () => {
    if (!titleInput || !slugInput) return;
    slugManuallyEdited = false;
    slugInput.value = slugify(titleInput.value);
    slugInput.dispatchEvent(new Event('blur'));
  });

  // Update primary CTA label when status dropdown changes
  statusSelect?.addEventListener('change', () => {
    if (!savePublishBtn) return;
    if (statusSelect.value === 'published') {
      savePublishBtn.textContent =
        existingArticle?.status === 'published'
          ? 'Save & Keep Published'
          : 'Publish Article';
    } else {
      savePublishBtn.textContent = 'Save as Draft';
    }
  });

  // Featured Image Upload, Replace & Remove
  const updateFeaturedPreviewUI = () => {
    if (featuredImageUrl) {
      if (featuredPreviewWrap) featuredPreviewWrap.hidden = false;
      if (featuredPreviewImg) featuredPreviewImg.src = featuredImageUrl;
      if (featuredPlaceholderNote) featuredPlaceholderNote.hidden = true;
      if (selectFeaturedBtn) selectFeaturedBtn.textContent = 'Replace Image';
      if (removeFeaturedBtn) removeFeaturedBtn.hidden = false;
    } else {
      if (featuredPreviewWrap) featuredPreviewWrap.hidden = true;
      if (featuredPreviewImg) featuredPreviewImg.src = '';
      if (featuredPlaceholderNote) featuredPlaceholderNote.hidden = false;
      if (selectFeaturedBtn) selectFeaturedBtn.textContent = 'Upload Image';
      if (removeFeaturedBtn) removeFeaturedBtn.hidden = true;
    }
  };

  selectFeaturedBtn?.addEventListener('click', () => {
    featuredFileInput?.click();
  });

  featuredFileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    featuredFileInput.value = '';
    if (!file) return;

    const previousUploadedPath = featuredImagePath;

    if (selectFeaturedBtn) selectFeaturedBtn.disabled = true;
    if (featuredProgressWrap) featuredProgressWrap.hidden = false;
    if (featuredProgressBar) featuredProgressBar.style.width = '10%';
    if (featuredStatusText) featuredStatusText.textContent = `Uploading ${file.name}…`;

    try {
      const { path, publicUrl } = await uploadArticleImage(file, {
        articleId: workingArticleId,
        folder: 'featured',
        onProgress: (pct) => {
          if (featuredProgressBar) featuredProgressBar.style.width = `${pct}%`;
        },
      });

      featuredImageUrl = publicUrl;
      featuredImagePath = path;
      updateFeaturedPreviewUI();

      if (featuredStatusText) featuredStatusText.textContent = 'Featured image uploaded.';
      showToast('Featured image uploaded successfully.', 'success');

      // If replacing a previously uploaded temp/old image not saved on existingArticle, clean it up
      if (
        previousUploadedPath &&
        previousUploadedPath !== existingArticle?.featured_image_path
      ) {
        await deleteImageIfUnreferenced(previousUploadedPath, existingArticle?.id || null);
      }
    } catch (err) {
      if (featuredStatusText) featuredStatusText.textContent = err.message || 'Upload failed.';
      showToast(err.message || 'Featured image upload failed.', 'error');
    } finally {
      if (selectFeaturedBtn) selectFeaturedBtn.disabled = false;
      setTimeout(() => {
        if (featuredProgressWrap) featuredProgressWrap.hidden = true;
      }, 600);
    }
  });

  removeFeaturedBtn?.addEventListener('click', async () => {
    const pathToDelete = featuredImagePath;
    featuredImageUrl = '';
    featuredImagePath = '';
    updateFeaturedPreviewUI();
    if (featuredStatusText) featuredStatusText.textContent = 'Featured image removed (save to apply).';

    if (pathToDelete && pathToDelete !== existingArticle?.featured_image_path) {
      await deleteImageIfUnreferenced(pathToDelete, existingArticle?.id || null);
    }
  });

  const collectFormPayload = (overrideStatus = null) => {
    // Quill 2.x getSemanticHTML converts internal list/block markup into clean <ul>/<ol>/<p> HTML
    const rawHtml = quill.getSemanticHTML ? quill.getSemanticHTML() : quill.root.innerHTML;
    const hasTextOrImage =
      Boolean(stripHtmlToText(rawHtml)) || /<img\s/i.test(rawHtml);

    return {
      id: workingArticleId,
      title: titleInput?.value || '',
      slug: slugify(slugInput?.value || ''),
      excerpt: excerptInput?.value || '',
      content: hasTextOrImage ? rawHtml : '',
      featured_image: featuredImageUrl || null,
      featured_image_path: featuredImagePath || null,
      category: categoryInput?.value || '',
      status: overrideStatus || statusSelect?.value || 'draft',
      author_name: authorNameInput?.value || SITE_CONFIG.brand.defaultAuthor,
      seo_title: seoTitleInput?.value || '',
      seo_description: seoDescInput?.value || '',
    };
  };

  // Live Preview Modal
  document.getElementById('editor-preview-btn')?.addEventListener('click', () => {
    const draftData = collectFormPayload();
    openArticlePreviewModal({
      ...existingArticle,
      ...draftData,
      updated_at: new Date().toISOString(),
    });
  });

  // Save Handler (Draft or Publish)
  const submitArticle = async (targetStatus) => {
    if (isSubmitting) return;
    if (errorBanner) {
      errorBanner.hidden = true;
      errorBanner.innerHTML = '';
    }

    const payload = collectFormPayload(targetStatus);
    if (slugInput && payload.slug) slugInput.value = payload.slug;

    const validation = validateArticlePayload(payload);
    if (!validation.valid) {
      if (errorBanner) {
        errorBanner.hidden = false;
        errorBanner.innerHTML = validation.errors.map((err) => `<div>${escapeHtml(err)}</div>`).join('');
      }
      showToast(validation.errors[0], 'error');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    isSubmitting = true;
    if (savePublishBtn) savePublishBtn.disabled = true;
    if (saveDraftBtn) saveDraftBtn.disabled = true;

    try {
      let saved;
      if (isEditing) {
        saved = await updateArticle(existingArticle.id, payload, existingArticle);
        existingArticle = saved;
        showToast(
          saved.status === 'published'
            ? 'Article updated and published successfully.'
            : 'Draft updated successfully.',
          'success'
        );
      } else {
        saved = await createArticle(payload);
        showToast(
          saved.status === 'published'
            ? 'Article published successfully.'
            : 'Article saved as draft.',
          'success'
        );
        navigate(`/admin/articles/${encodeURIComponent(saved.id)}/edit`, { replace: true });
      }
    } catch (err) {
      if (errorBanner) {
        errorBanner.hidden = false;
        errorBanner.textContent = err.message || 'Unable to save article.';
      }
      showToast(err.message || 'Failed to save article.', 'error');
    } finally {
      isSubmitting = false;
      if (savePublishBtn) savePublishBtn.disabled = false;
      if (saveDraftBtn) saveDraftBtn.disabled = false;
    }
  };

  document.getElementById('article-editor-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    // Clicking the primary "Publish Article" button publishes drafts/new articles immediately;
    // if the user explicitly selected "draft" while editing a published article, respect that choice.
    const buttonSaysDraft = savePublishBtn?.textContent?.trim() === 'Save as Draft';
    const chosenStatus = buttonSaysDraft ? 'draft' : 'published';
    if (statusSelect) statusSelect.value = chosenStatus;
    submitArticle(chosenStatus);
  });

  saveDraftBtn?.addEventListener('click', () => {
    if (statusSelect) statusSelect.value = 'draft';
    submitArticle('draft');
  });
}
