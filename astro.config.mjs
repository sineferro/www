// @ts-check
import { existsSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import linksValidator from 'starlight-links-validator';

const site = new URL(process.env.SITE || 'https://www.sineferro.dev');
// The pages link to each other from the root, so a site under a path would build and then break.
if (site.pathname !== '/') throw new Error(`SITE must have no path: ${site}`);

// A preview of a pull request is served under a path. scripts/rebase.mjs puts it before the links that the pages write from the root.
const base = process.env.BASE || undefined;
if (base && !/^(\/[\w.-]+)+$/.test(base)) throw new Error(`BASE must be a path like /pr-preview/pr-1: ${base}`);

// Cloudflare Web Analytics counts views and load times without cookies. Its token is public, as every page carries it.
const token = process.env.CF_ANALYTICS;
const analytics = {
  tag: /** @type {const} */ ('script'),
  attrs: {
    defer: true,
    src: 'https://static.cloudflareinsights.com/beacon.min.js',
    'data-cf-beacon': JSON.stringify({ token }),
  },
};

// The pages of tyto's docs that moved to roost's, at the same path under each.
const moved = [
  'guides/author',
  'guides/capture',
  'guides/first-roost',
  'guides/record',
  'reference/capabilities',
  'reference/capture-format',
  'reference/roost',
  'reference/sanitize-report',
  'reference/trace-format',
];

// The part of the sidebar for a project that is not released yet. scripts/sync.mjs writes its docs where LOCAL_DOCS names it.
/**
 * @template T
 * @param {string} project
 * @param {T[]} items
 */
const unreleased = (project, items) => (existsSync(`./src/content/docs/${project}/docs`) ? items : []);

// A page of tyto's docs, where they have it: main may be ahead of the release that releases/action.yml names, and has moved some away.
/** @param {string} page */
const has = (page) => existsSync(`./src/content/docs/tyto/docs/${page}.md`);
/** @param {string} page */
const newer = (page) => (has(page) ? [`tyto/docs/${page}`] : []);

export default defineConfig({
  site: site.origin,
  base,
  redirects: Object.fromEntries(moved.filter((page) => !has(page)).map((page) => [`/tyto/docs/${page}/`, `/roost/docs/${page}/`])),
  integrations: [
    starlight({
      title: 'Sine Ferro',
      logo: { dark: './src/assets/mark-dark.svg', light: './src/assets/mark-light.svg', alt: '' },
      description: 'Open source tools to test server, rack and network software without the hardware. They start with a mock BMC that speaks Redfish and IPMI.',
      favicon: '/favicon.svg',
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: new URL('/social.png', site).href } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: "Sine Ferro: Break the hardware you don’t have" } },
        ...(token ? [analytics] : []),
        ...(base ? [{ tag: /** @type {const} */ ('meta'), attrs: { name: 'robots', content: 'noindex' } }] : []),
      ],
      customCss: [
        '@fontsource-variable/red-hat-display',
        '@fontsource-variable/red-hat-text',
        '@fontsource-variable/red-hat-mono',
        './src/styles/site.css',
      ],
      components: {
        Hero: './src/components/Hero.astro',
        Footer: './src/components/Footer.astro',
        SocialIcons: './src/components/SocialIcons.astro',
        PageTitle: './src/components/PageTitle.astro',
      },
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/sineferro' }],
      routeMiddleware: './src/sidebar.ts',
      // It sees no id in a component. scripts/links.mjs does, and checks these too.
      // It knows no links without the base. Those of a preview are checked in the build at the root before it, and by scripts/links.mjs.
      plugins: base ? [] : [linksValidator({ exclude: ['/#capture', '/#catalog', '#catalog'] })],
      // Each top-level group is a project, labelled with its path: src/sidebar.ts shows a page only its own project's.
      sidebar: [
        {
          label: 'tyto',
          items: [
            { label: 'About tyto', slug: 'tyto' },
            { label: 'Overview', slug: 'tyto/docs' },
            'tyto/docs/concepts',
            {
              label: 'Guides',
              items: [
                'tyto/docs/guides/test-a-tool',
                'tyto/docs/guides/serve',
                'tyto/docs/guides/operator',
                'tyto/docs/guides/ipmi',
                'tyto/docs/guides/host-vm',
                ...newer('guides/host-program'),
                'tyto/docs/guides/emulate',
                'tyto/docs/guides/scenarios',
                'tyto/docs/guides/run-scenarios',
                'tyto/docs/guides/characterize',
                ...newer('guides/compare'),
                'tyto/docs/guides/add-a-capability',
              ],
            },
            { label: 'Reference', items: [{ autogenerate: { directory: 'tyto/docs/reference' } }] },
            {
              label: 'Design',
              collapsed: true,
              items: [
                'tyto/docs/design-decisions',
                'tyto/docs/architecture',
                'tyto/docs/data-path',
                'tyto/docs/implementation-notes',
                'tyto/docs/bounds',
                'tyto/docs/development',
              ],
            },
            'tyto/docs/security',
          ],
        },
        {
          label: 'roost',
          items: [
            { label: 'About roost', slug: 'roost' },
            { label: 'Overview', slug: 'roost/docs' },
            'roost/docs/concepts',
            'roost/docs/security',
            'roost/docs/compatibility',
            {
              label: 'Guides',
              items: [
                'roost/docs/guides/first-roost',
                'roost/docs/guides/capture',
                'roost/docs/guides/record',
                'roost/docs/guides/characterize',
                'roost/docs/guides/author',
                'roost/docs/guides/old-roost',
              ],
            },
            { label: 'Reference', items: [{ autogenerate: { directory: 'roost/docs/reference' } }] },
            {
              label: 'Design',
              collapsed: true,
              items: [
                'roost/docs/design-decisions',
                'roost/docs/architecture',
                'roost/docs/data-path',
                'roost/docs/implementation-notes',
                'roost/docs/bounds',
                'roost/docs/development',
              ],
            },
          ],
        },
        {
          label: 'parliament',
          items: [
            { label: 'About parliament', slug: 'parliament' },
            { label: 'Overview', slug: 'parliament/docs' },
            'parliament/docs/concepts',
            'parliament/docs/security',
            {
              label: 'Guides',
              items: [
                'parliament/docs/guides/getting-started',
                'parliament/docs/guides/making-a-site',
                'parliament/docs/guides/your-own-rack',
                'parliament/docs/guides/operator',
                'parliament/docs/guides/scenarios',
                'parliament/docs/guides/fabric-report',
                'parliament/docs/guides/routes-report',
                'parliament/docs/guides/lab',
                'parliament/docs/guides/lab-trays',
                'parliament/docs/guides/lab-site',
                'parliament/docs/guides/lab-groups',
                'parliament/docs/guides/lab-provisioner',
                'parliament/docs/guides/lab-kvm',
              ],
            },
            { label: 'Reference', items: [{ autogenerate: { directory: 'parliament/docs/reference' } }] },
            {
              label: 'Design',
              collapsed: true,
              items: [
                'parliament/docs/design-decisions',
                'parliament/docs/architecture',
                'parliament/docs/implementation-notes',
                'parliament/docs/stand-ins',
                'parliament/docs/bounds',
                'parliament/docs/development',
              ],
            },
          ],
        },
        {
          label: 'flightpath',
          items: [
            { label: 'About flightpath', slug: 'flightpath' },
            { label: 'Overview', slug: 'flightpath/docs' },
            'flightpath/docs/concepts',
            {
              label: 'Guides',
              items: [
                'flightpath/docs/guides/alone',
                'flightpath/docs/guides/cabling',
                'flightpath/docs/guides/fabric-report',
                'flightpath/docs/guides/ethernet',
                'flightpath/docs/guides/infiniband',
                'flightpath/docs/guides/nvlink',
                'flightpath/docs/guides/embed',
                'flightpath/docs/guides/container',
              ],
            },
            {
              label: 'Mathematics',
              items: [
                { label: 'Every figure and its source', slug: 'flightpath/docs/math/figures' },
                'flightpath/docs/math/topology',
                'flightpath/docs/math/rails',
                'flightpath/docs/math/dragonfly',
                'flightpath/docs/math/routes',
                'flightpath/docs/math/rates',
                'flightpath/docs/math/predictions',
                'flightpath/docs/math/sources',
              ],
            },
            { label: 'Reference', items: [{ autogenerate: { directory: 'flightpath/docs/reference' } }] },
            {
              label: 'Design',
              collapsed: true,
              items: [
                'flightpath/docs/design-decisions',
                'flightpath/docs/architecture',
                'flightpath/docs/implementation-notes',
                'flightpath/docs/security',
                'flightpath/docs/stand-ins',
                'flightpath/docs/bounds',
                'flightpath/docs/development',
              ],
            },
          ],
        },
        {
          label: 'owlet',
          items: [
            { label: 'About owlet', slug: 'owlet' },
            { label: 'Overview', slug: 'owlet/docs' },
            'owlet/docs/concepts',
            'owlet/docs/security',
            {
              label: 'Guides',
              items: [
                'owlet/docs/guides/try',
                'owlet/docs/guides/install',
                'owlet/docs/guides/gpus',
              ],
            },
            { label: 'Reference', items: [{ autogenerate: { directory: 'owlet/docs/reference' } }] },
            {
              label: 'Design',
              collapsed: true,
              items: [
                'owlet/docs/design-decisions',
                'owlet/docs/architecture',
                'owlet/docs/data-path',
                'owlet/docs/implementation-notes',
                'owlet/docs/bounds',
                'owlet/docs/development',
              ],
            },
          ],
        },
        {
          label: 'cuckoo',
          items: [
            { label: 'About cuckoo', slug: 'cuckoo' },
            { label: 'Overview', slug: 'cuckoo/docs' },
            'cuckoo/docs/concepts',
            'cuckoo/docs/security',
            {
              label: 'Guides',
              items: [
                'cuckoo/docs/guides/attach',
                'cuckoo/docs/guides/card-file',
                'cuckoo/docs/guides/control',
                'cuckoo/docs/guides/container',
                'cuckoo/docs/guides/guest',
              ],
            },
            { label: 'Reference', items: [{ autogenerate: { directory: 'cuckoo/docs/reference' } }] },
            {
              label: 'Design',
              collapsed: true,
              items: [
                'cuckoo/docs/design-decisions',
                'cuckoo/docs/architecture',
                'cuckoo/docs/data-path',
                'cuckoo/docs/implementation-notes',
                'cuckoo/docs/stand-ins',
                'cuckoo/docs/names',
                'cuckoo/docs/next',
                'cuckoo/docs/bounds',
                'cuckoo/docs/development',
              ],
            },
          ],
        },
        {
          label: 'belfry',
          items: [
            { label: 'About belfry', slug: 'belfry' },
            ...unreleased('belfry', [
              { label: 'Overview', slug: 'belfry/docs' },
              'belfry/docs/examples/server',
              {
                label: 'Labs',
                items: [
                  { label: 'All labs', slug: 'belfry/docs/labs' },
                  { autogenerate: { directory: 'belfry/docs/labs' } },
                ],
              },
              'belfry/docs/design-decisions',
            ]),
          ],
        },
        {
          label: 'qemu-build',
          items: [
            { label: 'About qemu-build', slug: 'qemu-build' },
            { label: 'Overview', slug: 'qemu-build/docs' },
          ],
        },
      ],
    }),
  ],
});
