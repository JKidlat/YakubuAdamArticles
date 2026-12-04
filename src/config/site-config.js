/**
 * Site Configuration
 * ------------------
 * Edit this file to update the public copy, navigation links, contact placeholders,
 * social media placeholders, and upload constraints without touching application logic.
 */

export const SITE_CONFIG = {
  brand: {
    firstName: 'YAKUBU',
    lastName: 'ADAM',
    fullName: 'Yakubu Adam',
    tagline: 'Toxicologist | Lecturer | Researcher',
    shortBio:
      'Toxicologist, lecturer, and drug discovery scientist sharing academic articles, research insights, and scientific publications.',
    defaultAuthor: 'Yakubu Adam',
  },

  hero: {
    eyebrow: 'Toxicologist | Lecturer | Researcher',
    headingPrefix: 'Articles, and',
    headingAccent: 'Researches',
    introduction:
      'Explore research insights, academic articles, and publications covering toxicology, neuropharmacology, medicinal chemistry, drug discovery and related scientific fields.',
  },

  listings: {
    sectionTitle: 'Latest Articles & Publications',
    emptyMessage: 'New articles and publications will appear here soon.',
    noSearchResultsMessage:
      'No published articles matched your search or category filter.',
    searchPlaceholder: 'Search articles by title or topic…',
  },

  navigation: {
    // Set external portfolio URL if hosted on a separate domain (e.g. 'https://yakubuadam.com')
    // Leave as '/' or '#about' / '#contact' for smooth in-page sections on this site.
    portfolioUrl: '#about',
    items: [
      { label: 'Home', path: '/', type: 'route' },
      { label: 'Publications', path: '/publications', type: 'route' },
      { label: 'About', path: '/#about', type: 'anchor', sectionId: 'about' },
      { label: 'Contact', path: '/#contact', type: 'anchor', sectionId: 'contact' },
    ],
  },

  about: {
    title: 'About This Publications Platform',
    description:
      'This dedicated academic portal curates articles, research summaries, and scholarly essays authored and managed by Yakubu Adam across toxicology, neuropharmacology, medicinal chemistry, and translational drug discovery.',
    focusAreas: [
      'Toxicology',
      'Neuropharmacology',
      'Medicinal Chemistry',
      'Drug Discovery',
      'Environmental Toxicology',
    ],
  },

  contact: {
    title: 'Academic Inquiries & Correspondence',
    description:
      'For research collaborations, lecture invitations, or academic inquiries, use the official contact channels configured below.',
    // Replace these placeholders in configuration before production launch.
    emailPlaceholder: 'Contact email: Configure in src/config/site-config.js',
    emailHref: '',
    officePlaceholder: 'Academic affiliation & office details: Configure in site-config.js',
    socialLinks: [
      { label: 'Google Scholar', url: '', placeholder: 'Add Google Scholar profile URL' },
      { label: 'ORCID', url: '', placeholder: 'Add ORCID profile URL' },
      { label: 'LinkedIn', url: '', placeholder: 'Add LinkedIn profile URL' },
      { label: 'ResearchGate', url: '', placeholder: 'Add ResearchGate profile URL' },
    ],
  },

  seo: {
    siteName: 'Yakubu Adam Academic Publications',
    defaultTitle: 'Yakubu Adam — Articles & Academic Publications',
    defaultDescription:
      'Explore research insights, academic articles, and publications covering toxicology, neuropharmacology, medicinal chemistry, drug discovery and related scientific fields.',
    siteUrl: import.meta.env?.VITE_SITE_URL || '',
  },

  uploads: {
    bucketName: 'article-images',
    maxFileSizeBytes: 5 * 1024 * 1024, // 5 MB configurable limit
    maxFileSizeLabel: '5 MB',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensionsLabel: 'JPEG, PNG, or WebP',
  },

  suggestedCategories: [
    'Toxicology',
    'Neuropharmacology',
    'Medicinal Chemistry',
    'Drug Discovery',
    'Environmental Toxicology',
    'Public Health',
  ],
};
