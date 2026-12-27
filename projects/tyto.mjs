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
    guide: 'docs/guides/operator.md',
    about: "explains these calls with worked examples. A node answers 404 to a call it does not have, such as one of the machine's where it was served without `--platform`.",
    notes: {
      restore: {
        Body: 'a snapshot, as `snapshot` answers it',
        On: 'modelled',
      },
      'machine-changes': {
        Answers: 'what changed in the machine after an event, given by its `seq` as in `?after=7`: at most 4096 changes',
        On: 'modelled',
      },
    },
    groups: {
      'Status and requests': ['status', 'requests', 'redfish-requests', 'ipmi-requests'],
      Machine: ['machine', 'level'],
      Controller: ['controller', 'surface'],
      'Clock and schedule': ['clock', 'schedule'],
      'Faults, pins and desync': ['protocol', 'pins', 'desync'],
      'Firmware updates': ['updates', 'update'],
      Attestation: ['attestation'],
      'Snapshot and restore': ['snapshot', 'restore'],
    },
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
        'guides/host-program',
        'guides/emulate',
        'guides/scenarios',
        'guides/run-scenarios',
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
