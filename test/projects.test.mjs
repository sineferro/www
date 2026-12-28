import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { hasDocs, localTrees, pinsOf, readProjects, refOf, withReleases } from '../lib/projects.mjs';

const sources = [{ repo: 'o/one' }, { repo: 'o/two' }];

test('a local directory stands in for the project it names', () => {
  assert.deepEqual([...localTrees('two=../a=b,one=/c', sources)], [['o/two', path.resolve('../a=b')], ['o/one', '/c']]);
});

test('without the variable every project is pinned', () => {
  assert.equal(localTrees(undefined, sources).size, 0);
  assert.equal(localTrees('', sources).size, 0);
});

test('a project that is not there, or has no directory, is an error', () => {
  assert.throws(() => localTrees('three=/c', sources), /three=\/c is not/);
  assert.throws(() => localTrees('one=', sources), /one= is not/);
});

const commit = '0123456789abcdef0123456789abcdef01234567';

test('a release is a full commit with its tag beside it, as Dependabot writes them', () => {
  const pins = pinsOf(`# uses: o/not@v1\nruns:\n  steps:\n    - uses: o/one@${commit} # v1.2.0\n`);
  assert.deepEqual([...pins], [['o/one', { tag: 'v1.2.0', commit }]]);
});

test('a release without a full commit or without a tag is an error, as is a second one of the same project', () => {
  for (const uses of ['o/one@v1', 'o/one@v1 # v1', `o/one@${commit}`, `o/one@${commit.slice(1)} # v1`]) {
    assert.throws(() => pinsOf(`    - uses: ${uses}\n`), /is not "uses:/, uses);
  }
  assert.throws(() => pinsOf(`- uses: o/one@${commit} # v1\n- uses: o/one@${commit} # v2`), /o\/one twice/);
});

test('a project without a release is not released, and a release is of a project that is there', () => {
  const pin = { tag: 'v1', commit };
  assert.deepEqual(withReleases(sources, new Map([['o/two', pin]])), [{ repo: 'o/one', name: 'one', unreleased: true }, { repo: 'o/two', name: 'two', ...pin }]);
  assert.throws(() => withReleases(sources, new Map([['o/three', pin]])), /o\/three is in releases/);
});

test('a project that follows a branch has its docs from there, and is no unreleased one', () => {
  const [open] = withReleases([{ repo: 'o/open', follows: 'main' }], new Map());
  assert.deepEqual([open.tag, open.commit, open.unreleased], ['main', 'refs/heads/main', undefined]);
  assert.equal(readProjects().find(({ repo }) => repo === 'sineferro/belfry').tag, 'main');
});

test('the releases of the site itself can be read, and Dependabot looks where they are', () => {
  assert.equal(readProjects().find(({ repo }) => repo === 'sineferro/tyto').unreleased, undefined);
  assert.match(readFileSync('.github/dependabot.yml', 'utf8'), /directory: \/releases\n/);
});

test('a project that is not released has docs only where LOCAL_DOCS names it', () => {
  const local = localTrees('two=/c', sources);
  assert.equal(hasDocs({ repo: 'o/one', unreleased: true }, local), false);
  assert.equal(hasDocs({ repo: 'o/two', unreleased: true }, local), true);
  assert.equal(hasDocs({ repo: 'o/one', tag: 'v1' }, local), true);
});

test('links lead to the release, or to main before the first', () => {
  assert.equal(refOf({ tag: 'v1' }), 'v1');
  assert.equal(refOf({ unreleased: true }), 'main');
});
