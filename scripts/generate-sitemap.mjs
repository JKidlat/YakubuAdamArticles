import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadDotEnv() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) return;

  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function generateSitemap() {
  loadDotEnv();

  const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const supabaseKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const rawSiteUrl = (process.env.VITE_SITE_URL || 'https://articles.yourdomain.com')
    .trim()
    .replace(/\/$/, '');

  const staticRoutes = [
    { loc: `${rawSiteUrl}/`, changefreq: 'weekly', priority: '1.0' },
    { loc: `${rawSiteUrl}/publications`, changefreq: 'daily', priority: '0.9' },
  ];

  const articleRoutes = [];

  if (
    supabaseUrl &&
    supabaseKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseKey.includes('your-supabase-anon')
  ) {
    try {
      const endpoint = `${supabaseUrl}/rest/v1/articles?select=slug,updated_at,published_at&status=eq.published&order=published_at.desc`;
      const res = await fetch(endpoint, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
      });

      if (res.ok) {
        const rows = await res.json();
        for (const row of rows) {
          if (!row?.slug) continue;
          const lastmod = (row.updated_at || row.published_at || '').slice(0, 10);
          articleRoutes.push({
            loc: `${rawSiteUrl}/article/${encodeURIComponent(row.slug)}`,
            lastmod,
            changefreq: 'monthly',
            priority: '0.8',
          });
        }
        console.log(`[sitemap] Included ${articleRoutes.length} published article(s) from Supabase.`);
      } else {
        console.warn(`[sitemap] Supabase query returned HTTP ${res.status}; generating baseline sitemap.`);
      }
    } catch (err) {
      console.warn(`[sitemap] Skipped live Supabase lookup (${err.message}); generating baseline sitemap.`);
    }
  } else {
    console.log('[sitemap] Supabase env vars not configured yet; generating baseline sitemap.');
  }

  const allUrls = [...staticRoutes, ...articleRoutes];
  const xmlEntries = allUrls
    .map((entry) => {
      const lastmodTag = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${lastmodTag}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlEntries}
</urlset>
`;

  const outputPath = resolve(process.cwd(), 'public', 'sitemap.xml');
  writeFileSync(outputPath, xml, 'utf8');
  console.log(`[sitemap] Wrote ${outputPath}`);
}

generateSitemap();
