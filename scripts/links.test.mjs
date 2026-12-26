import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deadLinks } from './links.mjs';

const pages = new Map([
  ['/', '<a class="x" href="/a/#there">a</a> <a href="https://example.org/no">b</a> <a href="/feed.xml">c</a>'],
  ['/a/', '<h2 id="there">T</h2> <a href="#gone">d</a> <a href="../b/">e</a> <a href="/">f</a>'],
]);

test('a link to no page or to no heading is dead, and one to a file or elsewhere is not', () => {
  assert.deepEqual(deadLinks(pages, (address) => address === '/feed.xml'), ['/a/: #gone', '/a/: ../b/']);
});
