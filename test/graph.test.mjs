import assert from 'node:assert/strict';
import { test } from 'node:test';
import { base, draw, groupsOf, parted, reached, reduced } from '../lib/graph.mjs';

const packages = (all, mains = []) =>
  Object.entries(all).map(([path, imports]) => ({ path, main: mains.includes(path), imports }));
const paths = (some) => some.map(({ path }) => path);

test('a program is made of what its commands reach, and the rest is apart', () => {
  const { inside, outside } = parted(
    packages({ 'cmd/a': ['b'], b: ['c'], c: [], fake: ['c'], 'dev/tool': [] }, ['cmd/a', 'dev/tool']),
  );
  assert.deepEqual(
    [paths(inside), paths(outside)],
    [
      ['cmd/a', 'b', 'c'],
      ['fake', 'dev/tool'],
    ],
  );
  assert.deepEqual(paths(parted(packages({ '': ['b'], b: [] }, [''])).inside), ['', 'b']);
});

test('a library is all of its packages but for its commands', () => {
  const { inside, outside } = parted(
    packages({ clock: [], 'cmd/release': ['cli'], cli: [], 'examples/lamp': ['clock'] }, ['cmd/release', 'examples/lamp']),
    true,
  );
  assert.deepEqual([paths(inside), paths(outside)], [['clock', 'cli'], ['cmd/release', 'examples/lamp']]);
});

test('packages are grouped by directory, each of internal/ by itself, with what the groups use', () => {
  const groups = groupsOf(
    packages({
      '': ['a', 'internal/x'],
      a: ['a/b'],
      'a/b': ['internal/x'],
      'internal/x': [],
      'internal/y': [],
      'internal/y/z': ['a'],
    }),
  );
  assert.deepEqual(groups, [
    { name: '', packages: [''], uses: ['a', 'internal/x'] },
    { name: 'a', packages: ['a', 'a/b'], uses: ['internal/x'] },
    { name: 'internal/x', packages: ['internal/x'], uses: [] },
    { name: 'internal/y', packages: ['internal/y', 'internal/y/z'], uses: ['a'] },
  ]);
});

test('a directory that is used by what it uses comes in parts, and no group is in a circle', () => {
  const groups = groupsOf(packages({ 'a/low': [], 'a/top': ['b/x'], 'a/up': ['a/top'], 'b/x': ['a/low'] }));
  assert.deepEqual(
    groups.map(({ packages }) => packages),
    [['a/low'], ['a/top', 'a/up'], ['b/x']],
  );
  const uses = new Map(groups.map(({ name, uses }) => [name, uses]));
  for (const { name } of groups) assert.equal(reached([name], (one) => uses.get(one)).has(name), false, name);
});

test('single packages that use no other are one group, from three on', () => {
  const all = { top: ['a', 'b', 'd/x'], a: [], b: [], 'd/x': [], 'd/y': [] };
  assert.equal(
    groupsOf(packages(all)).some(({ name }) => name === base),
    false,
  );
  const groups = groupsOf(packages({ ...all, c: [] }));
  assert.deepEqual(
    groups.find(({ name }) => name === base),
    { name: base, packages: ['a', 'b', 'c'], uses: [] },
  );
  assert.deepEqual(groups.find(({ name }) => name === 'top').uses, [base, 'd']);
});

const lines = (...all) => all.map((line) => ({ from: line[0], to: line[1] }));

test('a line goes if a longer way says the same, and stays if none does', () => {
  assert.deepEqual(reduced(lines('ab', 'bc', 'cd', 'ac', 'ad', 'ae')), lines('ab', 'bc', 'cd', 'ae'));
});

const boxes = (ids, width = 60) => [...ids].map((id) => ({ id, width, height: 20 }));

test('each box is above all that it uses, within the drawing, and over no other', () => {
  const some = lines('ab', 'ac', 'ad', 'be', 'ce', 'de', 'af', 'fe', 'ag', 'ah');
  for (const width of [130, 300, 1000]) {
    const { boxes: drawn, height, segments } = draw(boxes('abcdefgh'), some, { width });
    assert.equal(drawn.length, 8);
    const at = new Map(drawn.map((box) => [box.id, box]));
    for (const { from, to } of some) assert.ok(at.get(from).y + 20 < at.get(to).y, `${from} over ${to} at ${width}`);
    for (const box of drawn)
      assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, `${box.id} at ${width}`);
    for (const [i, one] of drawn.entries()) {
      for (const two of drawn.slice(i + 1))
        assert.ok(one.y !== two.y || one.x + one.width <= two.x || two.x + two.width <= one.x, `${one.id} and ${two.id}`);
    }
    for (const { from, to } of some)
      assert.ok(
        segments.some((way) => way.end && way.to === to && way.from.includes(from)),
        `${from} to ${to}`,
      );
  }
});

const numbers = (d) => d.match(/-?[\d.]+/g).map(Number);

test('a line that passes a row does so beside its boxes, and is whole', () => {
  const { boxes: drawn, segments } = draw(boxes('abc'), lines('ab', 'bc', 'ac'), { width: 300 });
  const b = drawn.find(({ id }) => id === 'b');
  const [first, last] = segments.filter(({ from, to }) => to === 'c' && from.includes('a'));
  assert.deepEqual([first.end, last.end], [false, true]);
  assert.deepEqual(numbers(first.d).slice(-2), numbers(last.d).slice(0, 2), 'the second goes on where the first ends');
  const x = numbers(last.d)[0];
  assert.ok(x < b.x || x > b.x + b.width);
});

test('lines of two kinds between two boxes stay two, and arrive side by side', () => {
  const { segments } = draw(
    boxes('ab'),
    [
      { from: 'a', to: 'b', kind: 'imports' },
      { from: 'a', to: 'b', kind: 'holds' },
    ],
    { width: 300 },
  );
  assert.deepEqual(
    segments.map(({ kind }) => kind),
    ['imports', 'holds'],
  );
  assert.notEqual(numbers(segments[0].d).at(-2), numbers(segments[1].d).at(-2));
});

test('a box that goes across is as wide as the drawing, and has its row for itself', () => {
  const { boxes: drawn } = draw([...boxes('abc'), { id: 'z', width: 10, height: 20, across: true }], lines('ab', 'az'), {
    width: 300,
  });
  const z = drawn.find(({ id }) => id === 'z');
  assert.deepEqual([z.x, z.width], [0, 300]);
  assert.ok(drawn.every(({ id, y }) => id === 'z' || y !== z.y));
});

test('a circle cannot be drawn', () => {
  assert.throws(() => draw(boxes('abc'), lines('ab', 'ba', 'ac'), { width: 300 }), /in a circle: a, b$/);
});
