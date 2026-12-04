-- ============================================================================
-- Optional Demonstration Seed: Sample Articles (Clearly Labelled Sample Content)
-- ============================================================================
-- Run this in the Supabase SQL Editor AFTER running migrations 001-004 if you
-- want initial sample articles for testing. The administrator can edit or delete
-- these samples from the dashboard at any time.
--
-- No scientific findings, credentials, or real publication claims are invented.
-- ============================================================================

INSERT INTO public.articles (
  title,
  slug,
  excerpt,
  content,
  featured_image,
  category,
  status,
  author_name,
  seo_title,
  seo_description,
  published_at
)
VALUES
(
  '[Sample Article] Introduction to Toxicology',
  'introduction-to-toxicology',
  'Sample demonstration article outlining foundational concepts and scope in modern toxicology. Replace or delete via the Admin Dashboard.',
  '<p><em>Note: This is a sample demonstration article created for layout and publishing workflow testing. Replace this text with an authentic publication in the Admin Dashboard.</em></p><h2>Overview</h2><p>Toxicology examines how chemical, biological, and physical agents interact with living systems and how exposure parameters shape biological responses.</p><blockquote><p>Clear editorial structure helps readers navigate key definitions, methodologies, and scholarly references comfortably across desktop and mobile devices.</p></blockquote><h3>Key Areas Covered in Full Articles</h3><ul><li>Core terminology and foundational principles</li><li>Dose-response concepts and exposure assessment</li><li>Suggested reading and academic references</li></ul>',
  '/assets/sample-toxicology.svg',
  'Toxicology',
  'published',
  'Yakubu Adam',
  'Introduction to Toxicology — Sample Article',
  'Sample demonstration article introducing toxicology layout and formatting.',
  NOW() - INTERVAL '12 days'
),
(
  '[Sample Article] Understanding Neuropharmacology',
  'understanding-neuropharmacology',
  'Sample demonstration article showcasing rich-text formatting for neuropharmacology topics. Replace or delete via the Admin Dashboard.',
  '<p><em>Note: This is a sample demonstration article created for layout and publishing workflow testing.</em></p><h2>Scope of Neuropharmacology</h2><p>Neuropharmacology investigates how pharmacological compounds interact with neural pathways, receptors, and synaptic signalling mechanisms.</p><h3>Formatting Demonstration</h3><ol><li><strong>Structured headings</strong> organize multi-section academic essays.</li><li><strong>Ordered and bulleted lists</strong> present methodological steps clearly.</li><li><strong>Hyperlinks and inline figures</strong> support transparent scholarly communication.</li></ol>',
  '/assets/sample-neuropharmacology.svg',
  'Neuropharmacology',
  'published',
  'Yakubu Adam',
  'Understanding Neuropharmacology — Sample Article',
  'Sample demonstration article illustrating formatting for neuropharmacology essays.',
  NOW() - INTERVAL '8 days'
),
(
  '[Sample Article] Emerging Trends in Drug Discovery',
  'emerging-trends-in-drug-discovery',
  'Sample demonstration article illustrating editorial presentation for medicinal chemistry and drug discovery essays.',
  '<p><em>Note: This is a sample demonstration article created for layout and publishing workflow testing.</em></p><h2>Translational Perspectives</h2><p>Modern drug discovery integrates medicinal chemistry, target validation, and early safety pharmacology to improve candidate selection before clinical evaluation.</p><blockquote><p>Use the Rich Text Editor in the private dashboard to insert figures, citations, and structured commentary without writing HTML.</p></blockquote>',
  '/assets/sample-drug-discovery.svg',
  'Drug Discovery',
  'published',
  'Yakubu Adam',
  'Emerging Trends in Drug Discovery — Sample Article',
  'Sample demonstration article for drug discovery publications.',
  NOW() - INTERVAL '4 days'
),
(
  '[Sample Article] Environmental Toxicology and Public Health',
  'environmental-toxicology-and-public-health',
  'Sample demonstration article illustrating public health and environmental toxicology category filtering.',
  '<p><em>Note: This is a sample demonstration article created for layout and publishing workflow testing.</em></p><h2>Environmental Context</h2><p>Environmental toxicology evaluates how contaminants move through air, water, and food systems and informs evidence-based public health safeguards.</p><ul><li>Exposure monitoring frameworks</li><li>Risk communication for communities and policymakers</li><li>Interdisciplinary collaboration across laboratory and field sciences</li></ul>',
  '/assets/sample-environmental.svg',
  'Environmental Toxicology',
  'published',
  'Yakubu Adam',
  'Environmental Toxicology and Public Health — Sample Article',
  'Sample demonstration article for environmental toxicology and public health.',
  NOW() - INTERVAL '1 day'
)
ON CONFLICT (slug) DO NOTHING;
