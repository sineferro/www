// Fails for a link within the built site that leads nowhere. The check of the pages' sources does not see links in components.
import { glob, readFile } from 'node:fs/promises';
import path from 'node:path';

// pages maps the address of each page to its HTML, and has(address) tells of any other file.
export function deadLinks(pages, has) {
  const ids = new Map([...pages].map(([page, html]) => [page, new Set([...html.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]))]));
  const dead = [];
  for (const [page, html] of pages) {
    const links = new Set([...html.matchAll(/<a\s[^>]*?\bhref="([^"]*)"/g)].map((m) => m[1].replace(/&(?:amp|#38);/g, '&')));
    for (const link of links) {
      if (/^([a-z][a-z+.-]*:|\/\/)/i.test(link)) continue;
      const url = new URL(link, `http://site${page}`);
      const to = decodeURIComponent(url.pathname);
      const id = decodeURIComponent(url.hash.slice(1));
      const there = ids.has(to) ? !id || ids.get(to).has(id) : has(to);
      if (!there) dead.push(`${page}: ${link}`);
    }
  }
  return dead;
}

// What only the editor of the dev server has.
export const editing = /<!--copy \w+ \w|[\uE000-\uE002]|page-pane|data-typed|\/api\/keystatic/;

if (import.meta.main) {
  const dist = path.resolve(import.meta.dirname, '../dist');
  const base = process.env.BASE ?? '';
  const files = new Set((await Array.fromAsync(glob('**/*', { cwd: dist }))).map((file) => `${base}/${file}`));
  const pages = new Map();
  for (const file of files) {
    if (file.endsWith('.html')) pages.set(file.replace(/index\.html$/, ''), await readFile(path.join(dist, file.slice(base.length)), 'utf8'));
  }
  for (const file of files) {
    if (/\.(html|js|css)$/.test(file) && editing.test(await readFile(path.join(dist, file.slice(base.length)), 'utf8'))) {
      console.error(`The editor is in the build: ${file}`);
      process.exitCode = 1;
    }
  }
  const dead = deadLinks(pages, (address) => files.has(address));
  if (dead.length > 0) {
    console.error(`Links that lead nowhere:\n${dead.join('\n')}`);
    process.exitCode = 1;
  }
}
