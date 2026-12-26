import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rebase } from './rebase.mjs';

const at = (html) => rebase(html, '/pr-preview/pr-1');

test('a link from the root goes under the path, once', () => {
  assert.equal(at('<a class="x" href="/tyto/#a">'), '<a class="x" href="/pr-preview/pr-1/tyto/#a">');
  assert.equal(at('<a href="/">'), '<a href="/pr-preview/pr-1/">');
  assert.equal(at(at('<img src="/a.svg">')), '<img src="/pr-preview/pr-1/a.svg">');
  assert.equal(at('<a href="/pr-preview/pr-10/">'), '<a href="/pr-preview/pr-1/pr-preview/pr-10/">');
});

test('a redirect goes under the path', () => {
  assert.equal(at('<meta http-equiv="refresh" content="0;url=/roost/">'), '<meta http-equiv="refresh" content="0;url=/pr-preview/pr-1/roost/">');
});

test('other links and text are left alone', () => {
  for (const html of ['<a href="https://a.b/c">', '<a href="//a.b/c">', '<a href="#x">', '<a href="b/">', '<code>href="/x"</code>']) assert.equal(at(html), html);
});

test('the site, its domain at GitHub Pages and its previews have one address', () => {
  const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
  const domain = read('public/CNAME').trim();
  assert.match(read('astro.config.mjs'), new RegExp(`SITE \\|\\| 'https://${domain}'`));
  assert.match(read('.github/workflows/site.yml'), new RegExp(`pages-base-url: ${domain}\n`));
});
