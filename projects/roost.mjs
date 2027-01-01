/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/roost',
  license: 'BSD-3-Clause',
  pages: ['README.md', 'docs/**/*.md'],
  titles: { 'README.md': 'roost docs' },
  sidebar: [
    { label: 'Overview', slug: '' },
    'concepts',
    'security',
    'compatibility',
    {
      label: 'Guides',
      items: [
        'guides/first-roost',
        'guides/capture',
        'guides/record',
        'guides/characterize',
        'guides/author',
        'guides/layouts',
        'guides/plants',
        'guides/fill',
        'guides/old-roost',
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
