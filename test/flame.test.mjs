import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { label, laid, page, time } from '../lib/flame.mjs';
import { zoomed } from '../lib/zoom.mjs';

const read = async (name) => JSON.parse(await readFile(new URL(`flame/${name}`, import.meta.url), 'utf8'));
const [totals, profile] = await Promise.all([read('totals.json'), read('profile.json')]);

test('each bar is below its parent and as wide as its share, and those too thin or too deep are counted', () => {
  const places = (options) => laid(totals.tree, options).bars.map(({ name, row, left, width }) => [name, row, left, width]);
  assert.deepEqual(places().slice(0, 4), [
    ['ci', 0, 0, 1],
    ['unit / tests', 1, 0, 1],
    ['github.com/o/a/wire', 2, 0.0001, 0.6],
    [`Test<script>"&'`, 3, 0.0001, 0.5],
  ]);
  assert.equal(laid(totals.tree).left, 1);
  assert.equal(laid(totals.tree, { least: 0.3 }).left, 2);
  assert.equal(laid(totals.tree, { deepest: 2 }).left, 5);
});

test('a child is no wider than what is left of its parent', () => {
  const child = { name: 'b', kind: 'test', seconds: 0.75 };
  const { bars } = laid({ name: 'a', kind: 'package', seconds: 1, children: [child, child] });
  assert.deepEqual(bars.map(({ width }) => width), [1, 0.75, 0.25]);
});

test('times are told in the units that suit them, and a label leaves out the start of a path', () => {
  assert.deepEqual([0, 0.034, 9.5, 42.4, 125, 7500].map(time), ['0 s', '0.03 s', '9.5 s', '42 s', '2 min 5 s', '2 h 5 min']);
  assert.equal(label({ name: 'github.com/o/a/net/wire', kind: 'package' }), 'net/wire');
  assert.equal(label({ name: 'github.com/o/a/net.(*Conn[go.shape.int]).read', kind: 'function' }), 'net.(*Conn[go.shape.int]).read');
  assert.equal(label({ name: 'a.Do[example.com/b.T]', kind: 'function' }), 'a.Do[example.com/b.T]');
});

const ok = (data, seconds = 720) => ({ state: 'ok', url: 'https://github.com/o/a/actions/runs/7', seconds, data });
const gone = { state: 'gone' };

test('a project with data has its graphs, its tables, its version and how long CI took', () => {
  const html = page([{ name: 'a', tag: 'v1.0.0', timings: ok(totals), profile: ok(profile) }]);
  assert.match(html, /<h2 id="a">a <small>v1\.0\.0<\/small><\/h2>/);
  assert.match(html, /CI took 12 min 0 s \(<a href="https:\/\/github\.com\/o\/a\/actions\/runs\/7">/);
  assert.match(html, /add up to 10 s of work/);
  assert.match(html, /Left out: 1 bars/);
  assert.match(html, /title="one: 2 s of work, 20\.0%"/);
  // The slowest first: by work, and by own time.
  assert.match(html, /<th scope="row">&#60;b&#62;<\/th><td>7 s<\/td><td>1 min 15 s<\/td>.*<th scope="row">wire</s);
  assert.match(html, /Test&#60;i&#62;.*TestA/s);
  assert.match(html, /net\.\(\*Conn\[go\.shape\.int\]\)\.read<\/th><td>0\.75 s<\/td><td>75\.0%.*testing\.tRunner<\/th><td>0\.25 s/s);
  assert.match(html, /title="github\.com\/o\/a\/net\.\(\*Conn\[go\.shape\.int\]\)\.read: 0\.75 s of CPU time, 75\.0%"/);
  assert.doesNotMatch(html, /Without data/);
});

test('names are text from outside and make no HTML', () => {
  const html = page([{ name: 'a', tag: '<v>', timings: ok(totals), profile: gone }]);
  assert.doesNotMatch(html, /<script|<i>|<b>|<v>/);
  assert.match(html, /title="Test&#60;script&#62;&#34;&#38;&#39;: 5 s of work/);
});

test('the page says what is missing, and why', () => {
  const html = page([
    { name: 'a', tag: 'v1', timings: ok(totals), profile: { state: 'refused' } },
    { name: 'b', tag: 'v2', timings: gone, profile: ok(profile) },
    { name: 'c', tag: 'v3', timings: gone, profile: gone },
    { name: 'd', tag: 'v4', timings: { state: 'no-token' }, profile: { state: 'no-token' } },
    { name: 'e', tag: 'v5', timings: ok(totals), profile: ok({ tree: { name: 'all', kind: 'all', seconds: 0 } }) },
  ]);
  assert.match(html, /<h2 id="a">.*No CPU profile\.<\/strong> GitHub did not let/s);
  assert.match(html, /<h2 id="b">.*No time of the tests\.<\/strong> GitHub has none.*CPU time of the tests/s);
  assert.match(html, /Without data.*<li>c v3: GitHub has none.*<li>d v4: This build did not fetch it/s);
  assert.match(html, /<h2 id="e">.*Its run measured no CPU time/s);
  assert.doesNotMatch(html, /<h2 id="c">/);
  assert.match(html, /<a href="#a">a<\/a>, <a href="#b">b<\/a>, <a href="#e">e<\/a>/);
});

test('a pick fills the width with the bar, those under it and those on it', () => {
  const bars = [
    { left: 0, width: 100, row: 0 },
    { left: 0, width: 40, row: 1 },
    { left: 40, width: 60, row: 1 },
    { left: 40, width: 30, row: 2 },
    { left: 0, width: 40, row: 2 },
  ];
  const full = { left: 0, width: 100 };
  assert.deepEqual(zoomed(bars, bars[2]), [full, null, full, { left: 0, width: 50 }, null]);
  assert.deepEqual(zoomed(bars, bars[0]), bars.map(({ left, width }) => ({ left, width })));
});
