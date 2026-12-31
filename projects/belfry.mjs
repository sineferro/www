/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/belfry',
  license: 'BSD-3-Clause',
  follows: 'main',
  except: 'data that others published, which has licences of its own',
  pages: ['README.md', 'docs/**/*.md', 'bfb/README.md', 'examples/*/README.md', 'labs/README.md', 'labs/*/README.md'],
  titles: { 'README.md': 'belfry docs' },
  sidebar: [
    { label: 'Overview', slug: '' },
    {
      label: 'Examples',
      items: ['examples/server', 'examples/server-with-dpu', 'examples/capture', 'examples/github-actions'],
    },
    {
      label: 'Labs',
      items: [
        { label: 'All labs', slug: 'labs' },
        { autogenerate: { directory: 'labs' } },
      ],
    },
    'bfb',
    'look-around',
    'design-decisions',
  ],
};
