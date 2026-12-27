// Keystatic, at /keystatic of a dev server on this machine. It writes to the files of the checkout and asks nobody who they are, so
// it is off in every build, and on a server that others can reach.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as loops from '../../src/home/capture.ts';
import * as scenario from '../../src/home/scenario.ts';
import { mark } from './marks.mjs';
import { patchKeystatic } from './patches.mjs';

const here = (/** @type {string} */ file) => fileURLToPath(new URL(file, import.meta.url));

/** @param {string} command @param {string | boolean | undefined} host @param {NodeJS.ProcessEnv} env */
export const isLocal = (command, host, env = process.env) =>
  command === 'dev' && (!host || ['localhost', '127.0.0.1', '::1'].includes(String(host)) || env.EDITOR_HOST === 'container');

/** @returns {import('vite').Plugin} */
const markCopy = () => ({
  name: 'mark-copy',
  enforce: 'pre',
  // Astro leaves a file that the browser has too to the browser, and Vite only tells the server of one that changed. One that goes or
  // comes back, as with a git switch, would stay on the page as it was.
  configureServer: ({ watcher, environments }) => {
    for (const event of ['add', 'unlink']) {
      watcher.on(event, (/** @type {string} */ file) => {
        if (!path.relative('copy', file).startsWith('..')) for (const { moduleGraph } of Object.values(environments)) moduleGraph.onFileChange(file);
      });
    }
  },
  load(id) {
    // The browser gets the texts as they are: the editor's own fields are made from them.
    if (this.environment.name === 'client') return;
    const file = path.relative('copy', id.split('?')[0]);
    const text = () => readFileSync(`copy/${file}`, 'utf8');
    if (file === 'layers.json' || file === 'home.json') return JSON.stringify(mark(path.basename(file, '.json'), JSON.parse(text())));
    const [, document] = /^home\/([\w/]+)\.mdx\?raw$/.exec(`${file}${id.slice(id.indexOf('?'))}`) ?? [];
    if (!document) return;
    const { read, write } = /** @type {{ read: (text: string) => object, write: (words: any) => string }} */ (document === 'capture' ? loops : scenario);
    try {
      return `export default ${JSON.stringify(write(mark('home', read(text()), document.split('/'))))};`;
    } catch {
      // The page then says what is wrong with it.
    }
  },
});

/** @returns {import('astro').AstroIntegration} */
export const editor = () => ({
  name: 'editor',
  hooks: {
    'astro:config:setup': async ({ command, config, updateConfig, addMiddleware, injectRoute, injectScript, logger }) => {
      if (!isLocal(command, config.server.host)) {
        if (command === 'dev') logger.warn('Keystatic is off, as others can reach this server.');
        return;
      }
      const [react, keystatic] = await Promise.all([import('@astrojs/react'), import('@keystatic/astro')]);
      updateConfig({ integrations: [react.default(), keystatic.default()], vite: { plugins: [markCopy()], optimizeDeps: { rolldownOptions: { plugins: [patchKeystatic()] } } } });
      addMiddleware({ order: 'pre', entrypoint: here('middleware.mjs') });
      injectRoute({ pattern: '/embed/[name]', entrypoint: here('Embed.astro'), prerender: false });
      injectScript('page', `import ${JSON.stringify(here('frame.ts'))};`);
    },
  },
});
