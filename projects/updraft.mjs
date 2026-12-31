/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/updraft',
  license: 'Apache-2.0',
  pages: ['README.md', 'docs/**/*.md'],
  titles: { 'README.md': 'updraft docs' },
  sidebar: [
    { label: 'Overview', slug: '' },
    {
      label: 'Guides',
      items: ['guide', 'containment-and-doors'],
    },
    {
      label: 'Mathematics',
      items: ['math/power', 'math/limits', 'math/inside', 'math/room', 'math/loop'],
    },
    { label: 'Reference', items: [{ autogenerate: { directory: 'reference' } }] },
    {
      label: 'Design',
      collapsed: true,
      items: ['design', 'stand-ins'],
    },
  ],
};
