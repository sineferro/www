// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import linksValidator from 'starlight-links-validator';
import words from './copy/home.json' with { type: 'json' };
import { editor } from './lib/editor/index.mjs';
import { followOwn } from './lib/pages.mjs';
import { local, redirectsOf, sidebarOf, site } from './lib/site.mjs';

// A preview of a pull request is served under a path. scripts/rebase.mjs puts it before the links that the pages write from the root.
const base = process.env.BASE || undefined;
if (base && !/^(\/[\w.-]+)+$/.test(base)) throw new Error(`BASE must be a path like /pr-preview/pr-1: ${base}`);

// Cloudflare Web Analytics counts views and load times without cookies. Its token is public, as every page carries it.
const token = process.env.CF_ANALYTICS;
const analytics = {
  tag: /** @type {const} */ ('script'),
  attrs: {
    type: 'module',
    src: 'https://static.cloudflareinsights.com/beacon.min.js',
    'data-cf-beacon': JSON.stringify({ token }),
  },
};

export default defineConfig({
  site: site.address,
  base,
  redirects: redirectsOf(site),
  integrations: [
    ...(site.alone ? [] : [followOwn(), editor()]),
    starlight({
      title: site.title,
      logo: { dark: './src/assets/mark-dark.svg', light: './src/assets/mark-light.svg', alt: '' },
      // The page of a project alone has no words for all of them.
      description: site.alone ? undefined : 'Open source tools to test server, rack and network software without the hardware. They start with a mock BMC that speaks Redfish and IPMI.',
      favicon: '/favicon.svg',
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: new URL('/social.png', site.address).href } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: `Sine Ferro: ${words.hero.title}` } },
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
      routeMiddleware: site.alone ? [] : ['./src/sidebar.ts', './src/search.ts'],
      // It sees no id in a component. scripts/links.mjs does, and checks these too.
      // It knows no links without the base. Those of a preview are checked in the build at the root before it, and by scripts/links.mjs.
      plugins: base ? [] : [linksValidator({ exclude: ['/#capture', '/#catalog', '#catalog'] })],
      sidebar: sidebarOf(site, local),
    }),
  ],
});
