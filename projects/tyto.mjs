/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/tyto',
  license: 'BSD-3-Clause',
  pages: ['README.md', 'docs/**/*.md'],
  titles: { 'README.md': 'tyto docs' },
  // Pages that went to another project's docs, at the same path there.
  moved: {
    roost: [
      'guides/author',
      'guides/capture',
      'guides/first-roost',
      'guides/record',
      'reference/capabilities',
      'reference/capture-format',
      'reference/roost',
      'reference/sanitize-report',
      'reference/trace-format',
    ],
  },
  api: {
    title: 'Operator API',
    spec: 'docs/reference/operator-api.json',
    address: 'http://127.0.0.1:9443',
    token: '$TYTO_ADMIN_TOKEN',
  },
  sidebar: [
    { label: 'Overview', slug: '' },
    'concepts',
    {
      label: 'Guides',
      items: [
        'guides/test-a-tool',
        'guides/serve',
        'guides/operator',
        'guides/ipmi',
        'guides/host-vm',
        'guides/cloud-init',
        'guides/host-program',
        'guides/emulate',
        'guides/scenarios',
        'guides/run-scenarios',
        'guides/github-action',
        'guides/characterize',
        'guides/compare',
        'guides/add-a-capability',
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
    'security',
  ],
};
