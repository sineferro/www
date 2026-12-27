// Starlight reads pages from one directory only. Everything in it is a copy, of docs/ or of a project's docs, and git has none of it.
import { glob, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { withImports } from './embeds.mjs';

export const own = path.resolve('docs');
export const built = path.resolve('src/content/docs');

export async function readPages(dir, patterns) {
  const pages = new Map();
  for await (const file of glob(patterns, { cwd: dir })) pages.set(file, await readFile(path.join(dir, file), 'utf8'));
  return pages;
}

// A running dev server drops the pages it sees deleted, so only what differs is touched.
export async function writePages(pages, dir = built) {
  const stale = await readPages(dir, '**/*.{md,mdx,json}');
  for (const [page, body] of pages) {
    const before = stale.get(page);
    stale.delete(page);
    if (before === body) continue;
    const target = path.join(dir, page);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, body);
  }
  for (const page of stale.keys()) await rm(path.join(dir, page));
}

// Has the dev server follow edits in docs/.
/** @returns {import('astro').AstroIntegration} */
export const followOwn = () => ({
  name: 'follow-own-pages',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.watcher.add(own);
      server.watcher.on('all', async (event, file) => {
        const page = path.relative(own, file);
        if (page.startsWith('..') || !/\.mdx?$/.test(page)) return;
        const target = path.join(built, page);
        if (event === 'unlink') return rm(target, { force: true });
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, withImports(await readFile(file, 'utf8')));
      });
    },
  },
});
