/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/updraft',
  license: 'Apache-2.0',
  pages: ['README.md', 'docs/**/*.md'],
  titles: { 'README.md': 'updraft docs' },
  api: [
    {
      title: 'Operator API',
      spec: 'docs/reference/operator-api.json',
      address: 'http://127.0.0.1:8080',
      token: '$(cat token)',
    },
    {
      title: 'Pod API',
      spec: 'docs/reference/pod-api.json',
      address: 'http://localhost',
      socket: '/run/updraft/p1',
      token: '$(cat /run/updraft/pods.token)',
    },
  ],
  sidebar: [
    { label: 'Overview', slug: '' },
    {
      label: 'Guides',
      items: ['guide', 'guides/plant', 'containment-and-doors', 'guides/pods', 'guides/container'],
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
