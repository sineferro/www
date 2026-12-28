/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/cuckoo',
  license: 'Apache-2.0',
  except: 'the driver pib, which is under GPL-2.0-only OR BSD-2-Clause',
  pages: ['README.md', 'docs/**/*.md'],
  titles: { 'README.md': 'cuckoo docs' },
  api: {
    title: 'Operator API',
    spec: 'docs/reference/operator-api.json',
    socket: 'SOCKET_PATH',
    address: 'http://cuckoo',
  },
  sidebar: [
    { label: 'Overview', slug: '' },
    'concepts',
    'security',
    {
      label: 'Guides',
      items: [
        'guides/attach',
        'guides/bluefield',
        'guides/card-file',
        'guides/control',
        'guides/listed-device',
        'guides/container',
        'guides/guest',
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
        'stand-ins',
        'names',
        'next',
        'bounds',
        'development',
      ],
    },
  ],
};
