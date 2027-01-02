/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/flightpath',
  license: 'Apache-2.0',
  pages: ['README.md', 'docs/**/*.md'],
  titles: { 'README.md': 'flightpath docs' },
  api: [
    {
      title: 'Operator API',
      spec: 'docs/reference/operator-api.json',
      address: 'http://127.0.0.1:8440',
      token: '$(cat run/token)',
    },
    {
      title: 'UFM API',
      spec: 'docs/reference/ufm-api.json',
      address: 'http://127.0.0.1:8443',
      token: '$(cat ufm-token)',
    },
  ],
  sidebar: [
    { label: 'Overview', slug: '' },
    'concepts',
    {
      label: 'Guides',
      items: [
        'guides/alone',
        'guides/cabling',
        'guides/fabric-report',
        'guides/ethernet',
        'guides/split',
        'guides/devices',
        'guides/infiniband',
        'guides/nvlink',
        'guides/embed',
        'guides/container',
      ],
    },
    {
      label: 'Mathematics',
      items: [
        { label: 'Every figure and its source', slug: 'math/figures' },
        'math/topology',
        'math/rails',
        'math/dragonfly',
        'math/routes',
        'math/rates',
        'math/predictions',
        'math/sources',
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
        'security',
        'stand-ins',
        'bounds',
        'development',
      ],
    },
  ],
};
