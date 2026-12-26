// Makes the build with BASE, a path such as /pr-preview/pr-1, work there: Astro puts the path before its own files, and not before
// the links that the pages write from the root.
import { glob, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function rebase(html, base) {
  const under = (address) => (address === base || address.startsWith(`${base}/`) ? address : base + address);
  return html
    .replace(/(<[a-z][^>]*?\s(?:href|src)=")(\/(?!\/)[^"]*)/g, (_, before, address) => before + under(address))
    .replace(/(<meta http-equiv="refresh" content="\d+;\s*url=)(\/(?!\/)[^"]*)/g, (_, before, address) => before + under(address));
}

if (import.meta.main) {
  const base = process.env.BASE;
  if (!base) throw new Error('BASE is not set');
  const dist = path.resolve(import.meta.dirname, '../dist');
  for await (const file of glob('**/*.html', { cwd: dist })) {
    const page = path.join(dist, file);
    await writeFile(page, rebase(await readFile(page, 'utf8'), base));
  }
  // The domain is the site's, and not a preview's.
  await rm(path.join(dist, 'CNAME'), { force: true });
}
