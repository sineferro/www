/** @type {import('../lib/projects.mjs').Project} */
export default {
  repo: 'sineferro/libhootl',
  license: 'BSD-3-Clause',
  except: 'the data from DMTF, whose own BSD-3-Clause license is beside it',
  pages: ['README.md', 'docs/**/*.md', 'tools/README.md'],
  titles: { 'README.md': 'libhootl docs' },
  sidebar: [
    { label: 'Overview', slug: '' },
    { label: 'Guides', items: ['guides/program', 'guides/watching', 'guides/devices', 'guides/tests', 'guides/timings', 'guides/profile', 'guides/release', 'guides/run-release'] },
    { label: 'Tools for firmware images', slug: 'tools' },
    { label: 'Design', items: ['architecture', 'design-decisions', 'implementation-notes', 'bounds'] },
  ],
};
