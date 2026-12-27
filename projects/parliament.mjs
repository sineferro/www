/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/parliament',
  license: 'BSD-3-Clause',
  pages: ['README.md', 'docs/**/*.md'],
  titles: { 'README.md': 'parliament docs' },
  api: {
    title: 'Operator API',
    spec: 'docs/reference/operator-api.json',
    address: 'http://ADDRESS',
    token: '$(cat TOKEN_FILE)',
  },
  sidebar: [
    { label: 'Overview', slug: '' },
    'concepts',
    'security',
    {
      label: 'Guides',
      items: [
        'guides/getting-started',
        'guides/making-a-site',
        'guides/your-own-rack',
        'guides/operator',
        'guides/scenarios',
        'guides/fabric-report',
        'guides/routes-report',
        'guides/lab',
        'guides/lab-trays',
        'guides/lab-site',
        'guides/lab-groups',
        'guides/lab-provisioner',
        'guides/lab-kvm',
      ],
    },
    { label: 'Reference', items: [{ autogenerate: { directory: 'reference' } }] },
    {
      label: 'Design',
      collapsed: true,
      items: [
        'design-decisions',
        'architecture',
        'implementation-notes',
        'stand-ins',
        'bounds',
        'development',
      ],
    },
  ],
};
