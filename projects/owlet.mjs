/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/owlet',
  license: 'Apache-2.0',
  pages: ['README.md', 'docs/**/*.md'],
  titles: { 'README.md': 'owlet docs' },
  sidebar: [
    { label: 'Overview', slug: '' },
    'concepts',
    'security',
    {
      label: 'Guides',
      items: [
        'guides/try',
        'guides/install',
        'guides/gpus',
        'guides/inventory',
      ],
    },
    { label: 'Reference', items: [{ autogenerate: { directory: 'reference' } }] },
    {
      label: 'Design',
      collapsed: true,
      items: [
        'design-decisions',
        'architecture',
        'data-path',
        'implementation-notes',
        'bounds',
        'development',
      ],
    },
  ],
};
