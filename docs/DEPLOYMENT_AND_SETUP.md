# Deployment, Backend Setup & Lecturer Operations Guide

This guide covers every manual step required to connect your **Supabase** backend, create the initial administrator account, deploy to **Firebase Hosting**, attach a custom subdomain without affecting an existing root GitHub Pages portfolio, and manage articles day-to-day.

---

## 1. Supabase Backend Setup (Ordered Procedure)

### Step 1.1 — Create a Supabase Project (Free Tier)
1. Sign in at [supabase.com](https://supabase.com/) and click **New Project**.
2. Choose your organization, give the project a name (e.g., `yakubu-adam-publications`), generate a strong database password, and select a region close to your visitors.
3. Wait ~2 minutes for provisioning to finish.

### Step 1.2 — Run SQL Migrations in Exact Order
Open **Supabase Dashboard → SQL Editor → New query** and execute each migration file in order:

1. `supabase/migrations/001_initial_schema.sql` — Creates `profiles` and `articles` tables, constraints, indexes, and timestamp triggers.
2. `supabase/migrations/002_rls_policies.sql` — Creates `public.is_admin()`, role-escalation protection trigger, enables RLS on all tables, and applies strict public vs. admin policies.
3. `supabase/migrations/003_storage_setup.sql` — Creates the `article-images` storage bucket (5 MB limit; JPEG, PNG, WebP only) and admin-only upload/update/delete storage policies.
4. `supabase/migrations/004_admin_helpers.sql` — Adds the automatic profile sync trigger (`on_auth_user_created`) and safe image reference checking RPC (`is_image_path_referenced`).

*(Optional)* To test with 4 clearly labelled demonstration articles, also run:
5. `supabase/seed/sample_articles.sql` (or click **Load Sample Articles** inside the Admin Dashboard later).

### Step 1.3 — Verify RLS & Storage Setup
Run `supabase/tests/verify_rls_policies.sql` in the SQL Editor and confirm:
- `rowsecurity = true` for both `articles` and `profiles`.
- `article-images` bucket exists with `public = true` and `file_size_limit = 5242880`.
- Simulated `anon` queries see only `published` articles and `0` rows in `profiles`.

### Step 1.4 — Disable Public Sign-Ups (Critical Security Step)
1. Go to **Supabase Dashboard → Authentication → Providers → Email** (or **Sign In / Providers**).
2. Turn **OFF** *Allow new users to sign up* (or *Enable Sign Ups*) so visitors cannot register themselves.
3. Save changes.

### Step 1.5 — Create the First Administrator Account (`jansah.klintaps@gmail.com`)
1. Go to **Supabase Dashboard → Authentication → Users → Add user → Create new user**.
2. Enter:
   - **Email**: `jansah.klintaps@gmail.com`
   - **Password**: `JackJackYAA2` *(you can change this anytime inside the dashboard under Profile & Security)*
   - **Auto Confirm User**: **ON**
3. Click **Create user**.
4. Open **SQL Editor** and run `supabase/seed/promote_primary_admin.sql`:
   ```sql
   INSERT INTO public.profiles (id, email, full_name, role, is_primary)
   SELECT
     u.id,
     u.email,
     'Yakubu Adam Administrator',
     'admin',
     TRUE
   FROM auth.users u
   WHERE lower(u.email) = 'jansah.klintaps@gmail.com'
   ON CONFLICT (id) DO UPDATE
   SET
     role = 'admin',
     is_primary = TRUE,
     email = EXCLUDED.email,
     updated_at = NOW();
   ```
5. Verify the query returns 1 row with `role = 'admin'` and `is_primary = true`.

### Step 1.6 — Deploy the `manage-admins` Edge Function (For Adding/Removing Admins)
The dashboard's **Administrators** page lets the primary admin add new admins (with an auto-generated password) and remove secondary admins without exposing your `service_role` key to the browser.

Using the [Supabase CLI](https://supabase.com/docs/guides/cli):
```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy manage-admins --no-verify-jwt
```
*(Note: `--no-verify-jwt` avoids gateway preflight issues; `supabase/functions/manage-admins/index.ts` verifies the caller's JWT via `auth.getUser()` and verifies `profiles.role = 'admin'` on every request. `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically by Supabase Edge Runtime.)*

---

## 2. Frontend Environment Variables (`.env`)

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. In **Supabase Dashboard → Project Settings → API**:
   - Copy **Project URL** → paste into `VITE_SUPABASE_URL`
   - Copy **anon / public** key (or **Publishable key** `sb_publishable_...`) → paste into `VITE_SUPABASE_ANON_KEY`
3. Set `VITE_SITE_URL` to your planned public URL (for example `https://articles.yourdomain.com`).
4. **Never** put `service_role` or `sb_secret_...` in `.env` or any `VITE_` variable. `.env` is listed in `.gitignore` and must never be committed.

---

## 2B. Building & Testing Locally on `localhost`

Follow this process to review and test the complete application (public site, Supabase database, Storage uploads, and private admin dashboard) on your own computer before deploying live.

### Option A — Development Server (`http://localhost:5173`)
1. Ensure `.env` contains your valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. In **Supabase Dashboard → Authentication → URL Configuration**, verify `http://localhost:5173` and `http://localhost:5173/**` are listed under **Redirect URLs**.
3. Install dependencies and start Vite:
   ```bash
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173` in your browser.

### Option B — Production Build & Local Preview (`http://localhost:4173`)
Test the exact minified production bundle (`dist/`) locally:
```bash
npm run build
npm run preview
```
Open `http://localhost:4173` (or `http://localhost:5000` if testing Firebase rewrites directly with `npx firebase-tools emulators:start --only hosting`).

### Localhost Review & QA Test Flow
1. **Public Site**:
   - Visit `http://localhost:5173/` and verify the warm cream/brown/gold layout on desktop and mobile widths.
   - Verify search and category filters work and draft articles are hidden.
   - Click an article image, title, and **Read More** link to verify `/article/<slug>` loads and browser **Back** works.
   - Refresh directly on `/article/<slug>` to confirm clean History API URL handling.
2. **Private Admin Workflow**:
   - Try visiting `http://localhost:5173/admin/dashboard` while logged out — confirm you are redirected to `/admin/login`.
   - Sign in at `/admin/login` with `jansah.klintaps@gmail.com`.
   - Open **+ Create Article**, enter a title, format content in Quill, upload a featured image and an inline image, click **Save as Draft**, **Preview**, and then **Publish Article**.
   - Return to `/` and confirm the new article appears immediately.
   - Edit, unpublish, and delete a test article and confirm unreferenced images are cleaned up.
   - Test **Administrators** (add/remove secondary admin with auto-generated password) and **Profile & Security** (change password).

---

## 3. Official Website & Custom Domain Deployment & Testing Process

### Step 3.1 — Create a Firebase Project (Free Spark Plan)
1. Go to [console.firebase.google.com](https://console.firebase.google.com/) and create a new project (Google Analytics is optional).
2. Note your **Project ID**.

### Step 3.2 — Configure & Deploy via Firebase CLI
1. Install Firebase CLI globally (or run with `npx`):
   ```bash
   npm install -g firebase-tools
   ```
2. Authenticate:
   ```bash
   firebase login
   ```
3. Copy `.firebaserc.example` to `.firebaserc` and replace `your-firebase-project-id` with your actual Firebase Project ID (or run `firebase use --add`).
4. Set `VITE_SITE_URL` in `.env` to your official custom domain (e.g. `https://articles.yourdomain.com`), then build the production Vite bundle and sitemap:
   ```bash
   npm install
   npm run build
   ```
5. Deploy to Firebase Hosting:
   ```bash
   firebase deploy --only hosting
   ```
`firebase.json` is preconfigured to serve `dist/` and rewrite all paths (`**`) to `/index.html` so direct URLs like `/article/understanding-modern-toxicology` and `/admin/login` work on direct visit and refresh.

### Step 3.3 — Connect a Subdomain Safely (Without Affecting Your GitHub Pages Portfolio)
To host this publications site at a subdomain such as `articles.yourdomain.com` while keeping `yourdomain.com` and `www.yourdomain.com` pointing to your existing GitHub Pages portfolio:

1. In **Firebase Console → Hosting → Add custom domain**, enter your subdomain (e.g. `articles.yourdomain.com`). Do **not** enter the root domain (`yourdomain.com`) or `www`.
2. Firebase will show you:
   - A `TXT` verification record (for `@` or the subdomain host)
   - `A` record(s) or a `CNAME` record specifically for the subdomain host (`articles`).
3. Open your DNS provider (Cloudflare, Namecheap, GoDaddy, etc.):
   - **Leave all existing `@` (`A` records) and `www` (`CNAME` record) untouched** so your GitHub Pages portfolio stays online without interruption.
   - Add **only** the new DNS records for `articles` (and the verification `TXT` record if requested).
4. Wait for DNS propagation and automatic SSL certificate provisioning (usually 15 minutes to a few hours).
5. In **Supabase Dashboard → Authentication → URL Configuration**, update:
   - **Site URL**: `https://articles.yourdomain.com`
   - **Redirect URLs**: add `https://articles.yourdomain.com/**`
6. Rebuild and redeploy once `VITE_SITE_URL` matches your custom domain so `public/sitemap.xml` and canonical tags point to `https://articles.yourdomain.com`:
   ```bash
   npm run build
   firebase deploy --only hosting
   ```

### Step 3.4 — Post-Deployment Live Verification (Custom Domain)
1. Confirm `https://yourdomain.com` (your existing GitHub Pages portfolio) still loads unaffected.
2. Open `https://articles.yourdomain.com` over HTTPS (valid padlock/SSL certificate).
3. Open an article detail URL directly in a new incognito window and press **F5 / Refresh** to confirm Firebase Hosting SPA rewrites work.
4. Confirm `https://articles.yourdomain.com/sitemap.xml` and `https://articles.yourdomain.com/robots.txt` load cleanly.
5. Sign in at `https://articles.yourdomain.com/admin/login`, publish/edit/unpublish a test article, verify Storage images load over HTTPS, and check browser DevTools Console for zero errors.

---

## 4. GitHub & Automated Deployment (Optional CI/CD)

1. Push your repository to GitHub (verify `.env` and `.firebaserc` are ignored via `git status`).
2. To enable `.github/workflows/deploy.yml`, add these **Repository Secrets** in **GitHub → Settings → Secrets and variables → Actions**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SITE_URL`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_SERVICE_ACCOUNT` (generate via `firebase init hosting:github` or Google Cloud IAM service account JSON with Firebase Hosting Admin role)

---

## 5. SEO & Static SPA Crawler Notes (Free-Tier Architecture)

- This app dynamically updates `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph tags, and `ScholarlyArticle` JSON-LD on every route, and generates `public/sitemap.xml` during `npm run build` (`scripts/generate-sitemap.mjs`) alongside `public/robots.txt`.
- **Static Hosting Limitation**: Search engines like Googlebot execute JavaScript and index dynamic SPA metadata, whereas lightweight link-preview bots (WhatsApp, X/Twitter, LinkedIn, Facebook) usually inspect only the initial static `index.html` response without running JavaScript.
- **Free-Tier Alternative**: Firebase Cloud Functions require upgrading to the pay-as-you-go Blaze plan. If rich per-article link previews on WhatsApp/LinkedIn become a priority later while remaining on the free tier, you can place a free **Cloudflare Workers** proxy (100,000 requests/day free) in front of the subdomain to inject Open Graph `<meta>` tags from Supabase REST for `/article/*` bot requests.

---

## 6. How the Lecturer Will Manage Articles (User Manual)

1. **Sign In**: Visit `/admin/login` (e.g., `https://articles.yourdomain.com/admin/login`), enter your email and password, and click **Sign In to Dashboard**.
2. **Create an Article**:
   - Click **+ Create Article** from the sidebar or dashboard.
   - Enter the **Article Title** (the URL slug generates automatically, and can be refined).
   - Write a **Short Excerpt** (1–3 sentences shown on public cards).
   - Write and format the **Full Article Content** using the toolbar (Headings, Bold, Italic, Lists, Blockquotes, Links, Text Alignment, Undo/Redo).
   - Click the **Image** toolbar button to upload figures directly inside the article body.
   - Click **Upload Image** under **Featured Image** to select a JPEG, PNG, or WebP cover image (up to 5 MB).
   - Choose a **Category** and optionally refine **SEO Title / Description**.
3. **Preview & Publish**:
   - Click **Save as Draft** to keep working privately, or **Preview** to inspect the exact public layout before going live.
   - Click **Publish Article** when ready — it immediately appears on the public website.
4. **Edit, Unpublish, or Delete**:
   - Open **Articles** in the sidebar to search/filter all drafts and published works.
   - Click **Edit** to update text or swap the featured image, **Unpublish** to hide an article back to drafts, or **Delete** to remove an article and clean up unused images.
5. **Manage Password & Co-Administrators**:
   - Change your password anytime under **Profile & Security**.
   - As the primary administrator, open **Administrators** to add co-administrators (with auto-generated temporary passwords) or remove access.

---

## 7. Troubleshooting Guide

| Symptom | Cause & Resolution |
|---|---|
| "Supabase Configuration Required" screen | `.env` is missing or still has placeholder values. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart `npm run dev` or rebuild. |
| Login fails with "does not have administrator privileges" | The user exists in Supabase Auth, but has `role = 'restricted'` in `public.profiles`. Run `promote_primary_admin.sql` (or update `role = 'admin'` in SQL Editor). |
| Image upload fails with RLS or size error | Ensure the file is JPEG/PNG/WebP under 5 MB, migration `003_storage_setup.sql` ran, and you are signed in as an `admin`. |
| Direct visit to `/article/slug` or `/admin/login` returns 404 on Firebase | Check that `firebase.json` includes `"rewrites": [{ "source": "**", "destination": "/index.html" }]` and redeploy. |
| "Could not reach the manage-admins Edge Function" | Deploy `supabase/functions/manage-admins` using Supabase CLI (`npx supabase functions deploy manage-admins --no-verify-jwt`). |
| Changing copy on homepage intro or footer placeholders | Edit `src/config/site-config.js`, rebuild (`npm run build`), and redeploy. |
