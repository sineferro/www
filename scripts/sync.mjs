// Writes the pages of the site: its own from docs/, and the projects' docs, at the commits of releases/action.yml or from the
// directories LOCAL_DOCS names. It fetches what the pages of dependencies/ and flamegraphs/ are drawn from.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { apiDocument, apiPage } from '../lib/api.mjs';
import { timedOf } from '../lib/artifacts.mjs';
import { withImports } from '../lib/embeds.mjs';
import { convert, slugOf, titleOf } from '../lib/markdown.mjs';
import { own, readPages, writePages } from '../lib/pages.mjs';
import { dependenciesOf, file as dependenciesFile } from '../lib/dependencies.mjs';
import { hasDocs } from '../lib/projects.mjs';
import { local, site } from '../lib/site.mjs';

const sources = site.projects.filter((source) => hasDocs(source, local));
if (site.alone && sources.length === 0) throw new Error(`${site.title} is not released yet: name its checkout in LOCAL_DOCS`);

async function fetchTree({ repo, commit, follows }) {
  const dir = path.resolve('.cache', `${repo.replace('/', '-')}-${follows ?? commit}`);
  if (follows) await rm(dir, { recursive: true, force: true });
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

const dependenciesPage = (name) => `---
title: ${JSON.stringify(`What ${name} is built with`)}
description: ${JSON.stringify(`The packages and programs of the other projects that ${name} uses, and how its own packages depend on each other.`)}
template: splash
editUrl: false
prev: false
next: false
---

import ProjectDependencies from '#components/ProjectDependencies.astro';

<ProjectDependencies name=${JSON.stringify(name)} />
`;

// A project may have one or a list.
const apisOf = ({ api = [] }) => [api].flat();

const read = new Map();
for (const source of sources) {
  const tree = local.get(source.repo) ?? (await fetchTree(source));
  const texts = await readPages(tree, source.pages);
  const titles = new Map([...texts].map(([file, text]) => [file, titleOf(text, file, source)]));
  for (const { spec, title } of apisOf(source)) titles.set(spec, title);
  read.set(source.repo, { source, tree, texts, titles });
}

const pages = new Map();
if (!site.alone) for (const [page, text] of await readPages(own, '**/*.{md,mdx}')) pages.set(page, withImports(text));
for (const { source, tree, texts, titles } of read.values()) {
  const before = pages.size;
  const add = (page, body) => pages.set(path.join(source.base, page), body);
  for (const api of apisOf(source)) {
    const { spec } = api;
    const text = await readFile(path.join(tree, spec), 'utf8');
    const document = apiDocument(JSON.parse(text), { ...source, api }, titles, read);
    add(`${slugOf(spec)}.json`, JSON.stringify(document));
    add(`${slugOf(spec)}.mdx`, apiPage(document, { ...source, api }));
  }
  for (const [file, text] of texts) add(`${slugOf(file) || 'index'}.md`, convert(text, file, source, titles, read));
  console.log(`${source.repo} ${local.get(source.repo) ?? source.tag}: ${pages.size - before} files`);
}
if (!site.alone) {
  // The token is read here and goes to GitHub alone.
  await timedOf(site.projects, { token: process.env.GITHUB_TOKEN, api: process.env.GITHUB_API_URL });
  const dependencies = await dependenciesOf([...read.values()]);
  await mkdir(path.dirname(dependenciesFile), { recursive: true });
  await writeFile(dependenciesFile, JSON.stringify(dependencies));
  for (const { name } of dependencies.projects) pages.set(`dependencies/${name}.mdx`, dependenciesPage(name));
}
await writePages(pages);
