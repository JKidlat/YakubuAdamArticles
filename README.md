# Yakubu Adam — Academic Publications & Article Management Platform

A production-ready academic publishing platform built for **Yakubu Adam** (Toxicologist, Lecturer, Researcher & Drug Discovery Scientist) using **HTML5, CSS3, Vanilla JavaScript (ES6+), Vite, Supabase, and Firebase Hosting**.

## Features

- **Public Editorial Website**:
  - Matches the warm cream (`#FEF8E6`), dark brown (`#754A08` / `#602E23`), and gold (`#E5A21A`) brand palette of the Yakubu Adam portfolio.
  - Dynamic article listing from Supabase (`status = 'published'` only) in a responsive 3 / 2 / 1 column grid.
  - Clean History API URLs (`/`, `/publications`, `/article/:slug`) with search and dynamic category filtering.
  - Comfortable editorial reading view with DOMPurify-sanitized HTML, dynamic SEO meta tags, Open Graph tags, canonical URLs, and `ScholarlyArticle` JSON-LD.
- **Private Admin Dashboard (`/admin/login`, `/admin/dashboard`)**:
  - Protected by Supabase Auth + PostgreSQL Row Level Security (`public.is_admin()`).
  - Live database statistics (Total, Published, Drafts) and recently updated articles.
  - Full **Quill** rich text editor (headings, formatting, lists, blockquotes, links, alignment, undo/redo, and direct Supabase Storage inline image uploads).
  - Featured image upload/preview/replace/remove (JPEG, PNG, WebP up to 5 MB) stored in Supabase Storage (`article-images`) with unreferenced image cleanup on delete.
  - Draft/Publish/Unpublish/Preview workflow and SEO metadata fields.
  - Administrator team management via Supabase Edge Function (`manage-admins`) with CSPRNG auto-generated passwords and self-service password updates.

## Project Structure

```text
yakubu-adam-publications/
├── index.html
├── package.json
├── vite.config.js
├── firebase.json
├── .firebaserc.example
├── .env.example
├── .gitignore
├── .github/workflows/deploy.yml
├── public/
│   ├── favicon.svg
│   ├── robots.txt
│   └── assets/
├── scripts/
│   └── generate-sitemap.mjs
├── src/
│   ├── main.js
│   ├── config/
│   │   ├── site-config.js
│   │   └── supabase.js
│   ├── services/
│   │   ├── admin-service.js
│   │   ├── article-service.js
│   │   ├── auth-service.js
│   │   └── storage-service.js
│   ├── public/
│   │   ├── article.js
│   │   ├── components.js
│   │   ├── home.js
│   │   └── navigation.js
│   ├── admin/
│   │   ├── admin-components.js
│   │   ├── articles.js
│   │   ├── auth-guard.js
│   │   ├── dashboard.js
│   │   ├── editor.js
│   │   ├── login.js
│   │   ├── profile.js
│   │   └── team.js
│   ├── styles/
│   │   ├── admin.css
│   │   ├── global.css
│   │   ├── public.css
│   │   └── variables.css
│   └── utils/
│       ├── notifications.js
│       ├── router.js
│       ├── sanitise-html.js
│       ├── seo.js
│       └── validation.js
├── supabase/
│   ├── config.toml
│   ├── functions/manage-admins/index.ts
│   ├── migrations/
│   │   ├── 001_initial_schema.sql
│   │   ├── 002_rls_policies.sql
│   │   ├── 003_storage_setup.sql
│   │   └── 004_admin_helpers.sql
│   ├── seed/
│   │   ├── promote_primary_admin.sql
│   │   └── sample_articles.sql
│   └── tests/
│       └── verify_rls_policies.sql
└── docs/
    └── DEPLOYMENT_AND_SETUP.md
```

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project.
3. Run Supabase migrations (`supabase/migrations/001` through `004`) and create the first administrator as detailed in [docs/DEPLOYMENT_AND_SETUP.md](docs/DEPLOYMENT_AND_SETUP.md).
4. Start local development:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```

See **[docs/DEPLOYMENT_AND_SETUP.md](docs/DEPLOYMENT_AND_SETUP.md)** for full Supabase, Edge Function, Firebase Hosting, custom subdomain DNS, lecturer guide, and troubleshooting instructions.
