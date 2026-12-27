// Makes the build with BASE, a path such as /pr-preview/pr-1, work there: Astro puts the path before its own files, and not before
// the links that the pages write from the root. It also marks each page as a preview.
import { glob, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const amber = '#ffb000';
const style = `
  .not-live { position: fixed; z-index: 1000; inset: auto 0 0; display: flex; flex-wrap: wrap; gap: 0.25rem 1.5rem; justify-content: center; text-align: center; padding: 0.875rem 1rem 0.5rem; background: repeating-linear-gradient(-45deg, #111 0 10px, ${amber} 10px 20px) top / 100% 6px no-repeat ${amber}; color: #111; font: 600 1rem/1.4 system-ui, sans-serif; }
  .not-live a { color: inherit; }
  html::after { content: ''; position: fixed; z-index: 999; inset: 0; border: 4px solid ${amber}; pointer-events: none; }
  body { padding-bottom: 5rem; }`;

export function rebase(html, base) {
  const under = (address) => (address === base || address.startsWith(`${base}/`) ? address : base + address);
  return html
    .replace(/(<[a-z][^>]*?\s(?:href|src)=")(\/(?!\/)[^"]*)/g, (_, before, address) => before + under(address))
    .replace(/(<meta http-equiv="refresh" content="\d+;\s*url=)(\/(?!\/)[^"]*)/g, (_, before, address) => before + under(address));
}

// Says on each page that it is not the live site: in the tab, around the window, and along its foot, where it stays as one scrolls.
export function markPreview(html, base) {
  const number = /\d+$/.exec(base)?.[0];
  const what = number ? `Preview of pull request ${number}` : 'Preview';
  const [, origin] = /<link rel="canonical" href="(https?:\/\/[^/"]+)/.exec(html) ?? [];
  const live = origin ? ` <a href="${origin}/">Go to the live site</a>` : '';
  return html
    .replace('<title>', `<title>[${what}] `)
    .replace('</head>', () => `<style>${style}</style></head>`)
    .replace(/<body[^>]*>/, (body) => `${body}<aside class="not-live" aria-label="Preview"><span>${what}. This is not the live site.</span>${live}</aside>`);
}

if (import.meta.main) {
  const base = process.env.BASE;
  if (!base) throw new Error('BASE is not set');
  const dist = path.resolve(import.meta.dirname, '../dist');
  for await (const file of glob('**/*.html', { cwd: dist })) {
    const page = path.join(dist, file);
    await writeFile(page, markPreview(rebase(await readFile(page, 'utf8'), base), base));
  }
  // The domain is the site's, and not a preview's.
  await rm(path.join(dist, 'CNAME'), { force: true });
}
