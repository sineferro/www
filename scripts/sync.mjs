// Writes the projects' docs, at the commits of releases/action.yml or from the directories LOCAL_DOCS names, into src/content/docs.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { glob, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { apiDocument, apiPage } from './api.mjs';
import { convert, slugOf, titleOf } from './markdown.mjs';
import { hasDocs, localTrees, readSources } from './sources.mjs';

const root = path.resolve(import.meta.dirname, '..');
const all = readSources();
const local = localTrees(process.env.LOCAL_DOCS, all);
const sources = all.filter((source) => hasDocs(source, local));

// An earlier build may have had them.
for (const source of all) {
  if (!sources.includes(source)) await rm(path.join(root, 'src/content/docs', source.base), { recursive: true, force: true });
}

async function fetchTree({ repo, commit }) {
  const dir = path.join(root, '.cache', `${repo.replace('/', '-')}-${commit}`);
  if (existsSync(dir)) return dir;
  const res = await fetch(`https://codeload.github.com/${repo}/tar.gz/${commit}`);
  if (!res.ok) throw new Error(`${repo} at ${commit}: HTTP ${res.status}`);
  const partial = `${dir}.partial`;
  await rm(partial, { recursive: true, force: true });
  await mkdir(partial, { recursive: true });
  execFileSync('tar', ['xz', '-C', partial, '--strip-components=1'], { input: Buffer.from(await res.arrayBuffer()) });
  await rename(partial, dir);
  return dir;
}

// A project may have one or a list.
const apisOf = ({ api = [] }) => [api].flat();

const read = new Map();
for (const source of sources) {
  const tree = local.get(source.repo) ?? (await fetchTree(source));
  const texts = new Map();
  for await (const file of glob(source.pages, { cwd: tree })) texts.set(file, await readFile(path.join(tree, file), 'utf8'));
  const titles = new Map([...texts].map(([file, text]) => [file, titleOf(text, file, source)]));
  for (const { spec, title } of apisOf(source)) titles.set(spec, title);
  read.set(source.repo, { source, tree, texts, titles });
}

for (const { source, tree, texts, titles } of read.values()) {
  const pages = new Map();
  for (const api of apisOf(source)) {
    const { spec, guide } = api;
    const text = await readFile(path.join(tree, spec), 'utf8');
    const own = { ...source, api };
    const document = apiDocument(JSON.parse(text), texts.get(guide), own, titles, read);
    pages.set(`${slugOf(spec)}.json`, JSON.stringify(document));
    pages.set(`${slugOf(spec)}.mdx`, apiPage(document, own));
  }
  for (const [file, text] of texts) pages.set(`${slugOf(file) || 'index'}.md`, convert(text, file, source, titles, read));
  const out = path.join(root, 'src/content/docs', source.base);
  // A running dev server drops the pages it sees deleted, so only what differs is touched.
  const stale = new Set(await Array.fromAsync(glob('**/*.{md,mdx,json}', { cwd: out })));
  for (const [page, body] of pages) {
    const target = path.join(out, page);
    if (stale.delete(page) && (await readFile(target, 'utf8')) === body) continue;
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, body);
  }
  for (const page of stale) await rm(path.join(out, page));
  console.log(`${source.repo} ${local.get(source.repo) ?? source.tag}: ${pages.size} files`);
}
