import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { home } from '../lib/site.mjs';
import { markPreview, rebase } from '../scripts/rebase.mjs';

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

test('the previews are at the address of the site', () => {
  const workflow = readFileSync(new URL('../.github/workflows/site.yml', import.meta.url), 'utf8');
  assert.match(workflow, new RegExp(`pages-base-url: ${new URL(home).host}\n`));
});

test('a preview says so in its tab and on the page, and leads to the live site', () => {
  const page = '<html><head><title>tyto</title><link rel="canonical" href="https://a.dev/pr-preview/pr-7/tyto/"/></head><body class="x"><p>Words</p></body></html>';
  const marked = markPreview(page, '/pr-preview/pr-7');
  assert.match(marked, /<title>\[Preview of pull request 7\] tyto<\/title>/);
  assert.match(marked, /<body class="x"><aside class="not-live"[^>]*><span>Preview of pull request 7\. This is not the live site\.<\/span> <a href="https:\/\/a\.dev\/">/);
  assert.ok(marked.endsWith('</aside><p>Words</p></body></html>'));
});
