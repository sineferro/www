import assert from 'node:assert/strict';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { readPages, writePages } from '../lib/pages.mjs';

test('the pages become those given: stale ones go, and one that is the same is not touched', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'pages-'));
  t.after(() => rm(dir, { recursive: true }));
  await writePages(new Map([['a.md', 'A'], ['b/c.mdx', 'C'], ['b/d.json', '{}']]), dir);
  const { mtimeMs } = await stat(path.join(dir, 'a.md'));
  const next = new Map([['a.md', 'A'], ['b/c.mdx', 'other']]);
  await writePages(next, dir);
  assert.deepEqual(await readPages(dir, '**/*.{md,mdx,json}'), next);
  assert.equal((await stat(path.join(dir, 'a.md'))).mtimeMs, mtimeMs);
});
