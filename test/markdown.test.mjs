import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convert, slugOf, titleOf } from '../lib/markdown.mjs';

const source = { repo: 'o/r', tag: 'v1', base: 'r', titles: { 'README.md': 'R' } };
const titles = new Map([
  ['README.md', 'R'],
  ['docs/concepts.md', 'Concepts'],
  ['docs/reference/api.json', 'API'],
]);
const page = (text, file = 'docs/guides/serve.md') =>
  convert(text, file, source, new Map([...titles, [file, titleOf(text, file, source)]]));

test('slugs', () => {
  assert.equal(slugOf('README.md'), '');
  assert.equal(slugOf('ROADMAP.md'), 'roadmap');
  assert.equal(slugOf('docs/guides/serve.md'), 'guides/serve');
  assert.equal(slugOf('labs/README.md'), 'labs');
  assert.equal(slugOf('labs/maas/README.md'), 'labs/maas');
});

test('the heading becomes the title', () => {
  const out = page('<!-- generated -->\n\n# Run `serve`: a "node"\n\nText.\n');
  assert.match(out, /^---\ntitle: "Run serve: a \\"node\\""\n/);
  assert.doesNotMatch(out, /^# /m);
  assert.match(out, /Text\./);
});

test('a title set for the file wins over its heading', () => {
  assert.match(page('# Long name\n', 'README.md'), /title: "R"/);
});

const mark = '<img src="docs/r.svg" alt="" width="150" align="right">\n';
const badges = '[![unit tests][tests badge]][tests] [![release][release badge]][releases]\n';
const banner = `${mark}\n${badges}`;
const badge = '[tests badge]: https://example.org/unit.svg\n';

test('the mark and the badges at the top of a README are left out', () => {
  for (const top of [banner, `${badges}\n${mark}`, '[![check](https://example.org/a.svg)](https://example.org/a)\n']) {
    const out = page(`# Long name\n\n${top}\n${badge}\nText.\n`, 'README.md');
    assert.match(out, /---\n\n\[tests badge\]: https:\/\/example.org\/unit.svg\n\nText\.\n$/, top);
  }
});

test('other images and links stay, as does all that is under the first words', () => {
  for (const kept of [
    '<img src="docs/lab.svg" alt="A lab">',
    '![A lab](https://example.org/lab.png)',
    '[![A lab](https://example.org/lab.png)](https://example.org/lab) is what you get.',
    '[Concepts](https://example.org/concepts)',
    `Text.\n\n${banner.trim()}`,
  ]) {
    assert.ok(page(`# Long name\n\n${banner}\n${kept}\n`, 'README.md').endsWith(`---\n\n${kept}\n`), kept);
  }
  assert.ok(page(`# T\n\n${banner}`).includes(banner.trim()), 'a page that is no README');
});

test('a page without a heading is an error', () => {
  assert.throws(() => page('Text.\n\n```\n# comment\n```\n'), /no top-level heading/);
});

for (const [name, target, want] of [
  ['page', '../concepts.md', '/r/concepts/'],
  ['API document', '../reference/api.json', '/r/reference/api/'],
  ['anchor on a page', '../concepts.md#layers', '/r/concepts/#layers'],
  ['readme', '../../README.md#why', '/r/#why'],
  ['file that is not a page', '../../node/doc.go', 'https://github.com/o/r/blob/v1/node/doc.go'],
  ['own anchor', '#here', '#here'],
  ['external', 'https://example.org/a.md', 'https://example.org/a.md'],
]) {
  test(`link to ${name}`, () => assert.ok(page(`# T\n\n[a](${target})\n`).includes(`[a](${want})`)));
}

test('a directory is the page of its README, by a link from anywhere', () => {
  const pages = new Map([['README.md', 'All'], ['labs/README.md', 'Labs'], ['labs/maas/README.md', 'MAAS']]);
  const own = { ...source, base: 'r' };
  const to = (target, file, of = own, others) =>
    convert(`# T\n\n[a](${target})\n`, file, of, new Map([...pages, [file, 'T']]), others).match(/\[a\]\(([^)]*)\)/)[1];
  assert.equal(to('labs', 'README.md'), '/r/labs/');
  assert.equal(to('../maas#what', 'labs/mpi/README.md'), '/r/labs/maas/#what');
  assert.equal(to('common', 'README.md'), 'https://github.com/o/r/blob/v1/common');
  const others = new Map([['o/r', { source: own, titles: pages }]]);
  const other = { ...source, repo: 'o/z', base: 'z' };
  assert.equal(to('https://github.com/o/r/tree/main/labs/maas#what', 'README.md', other, others), '/r/labs/maas/#what');
});

test('a file name as link text becomes the title of the page', () => {
  const out = page('# T\n\n[concepts.md](../concepts.md#layers), [doc.md](../../node/doc.md)\n');
  assert.ok(out.includes('[Concepts](/r/concepts/#layers), [doc.md](https://github.com/'));
});

test('a link whose text began on the line before', () => {
  assert.ok(page('# T\n\n[a\nb](../concepts.md)\n').includes('[a\nb](/r/concepts/)'));
});

test('code blocks are left alone', () => {
  const code = '````\n# comment\n```\n[a](../concepts.md)\n````';
  const out = page(`# T\n\n${code}\n\n[b](../concepts.md)\n`);
  assert.ok(out.includes(code));
  assert.ok(out.includes('[b](/r/concepts/)'));
});

test('a base of several segments', () => {
  const out = convert('# A\n\n[b](concepts.md#layers)\n', 'docs/a.md', { ...source, base: 'r/docs' }, titles);
  assert.match(out, /\]\(\/r\/docs\/concepts\/#layers\)/);
});

const other = { source: { repo: 'o/s', tag: 'v2', base: 's/docs' }, titles: new Map([['README.md', 'S'], ['docs/roost.md', 'Roost']]) };
for (const [name, target, want] of [
  ['page of another project', 'https://github.com/o/s/blob/main/docs/roost.md#rules', '/s/docs/roost/#rules'],
  ['page of another project at its pin', 'https://github.com/o/s/blob/v2/README.md', '/s/docs/'],
  ['page of another project at another version', 'https://github.com/o/s/blob/v1/docs/roost.md', 'https://github.com/o/s/blob/v1/docs/roost.md'],
  ['file of another project that is not a page', 'https://github.com/o/s/blob/main/LICENSE', 'https://github.com/o/s/blob/main/LICENSE'],
  ['page of a project that is not on the site', 'https://github.com/o/x/blob/main/README.md', 'https://github.com/o/x/blob/main/README.md'],
]) {
  test(`link to a ${name}`, () => {
    const out = convert(`# T\n\n[a](${target})\n`, 'docs/a.md', source, titles, new Map([['o/s', other]]));
    assert.ok(out.includes(`[a](${want})`), out);
  });
}

test('a link defined on a line of its own', () => {
  const text = '# T\n\n[a][x], [b][y]\n\n[x]: concepts.md#layers\n[y]: https://github.com/o/s/blob/main/docs/roost.md\n';
  const out = convert(text, 'docs/a.md', source, titles, new Map([['o/s', other]]));
  assert.ok(out.includes('[a][x], [b][y]\n\n[x]: /r/concepts/#layers\n[y]: /s/docs/roost/\n'), out);
});

test('the pages of a project that is not released say so, and lead to its main branch', () => {
  const out = convert('# A\n\n[b](../go.mod)\n', 'docs/a.md', { ...source, tag: undefined, unreleased: true }, titles);
  assert.match(out, /^editUrl: false\nunreleased: true\n---$/m);
  assert.match(out, /\]\(https:\/\/github\.com\/o\/r\/blob\/main\/go\.mod\)/);
  assert.doesNotMatch(page('# T\n'), /unreleased/);
});
