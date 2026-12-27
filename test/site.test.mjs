import assert from 'node:assert/strict';
import { test } from 'node:test';
import { docsSidebar, redirectsOf, sidebarOf, siteOf } from '../lib/site.mjs';

const sidebar = [
  { label: 'Overview', slug: '' },
  'concepts',
  { label: 'Guides', items: ['guides/serve', { label: 'Reference', items: [{ autogenerate: { directory: 'reference' } }] }] },
  { label: 'Elsewhere', link: 'https://example.org' },
];
const all = [
  { repo: 'o/one', name: 'one', tag: 'v1', sidebar, moved: { two: ['guides/a'], gone: ['guides/b'] } },
  { repo: 'o/two', name: 'two', unreleased: true, sidebar: ['concepts'] },
];
const none = new Map();

test('the whole site has each project under its name, and a project alone is at the root of its own', () => {
  const whole = siteOf({}, all);
  assert.deepEqual([whole.address, whole.alone, whole.projects.map(({ base }) => base)], ['https://www.sineferro.dev', false, ['one/docs', 'two/docs']]);
  const one = siteOf({ PROJECT: 'one' }, all);
  assert.deepEqual([one.title, one.address, one.alone, one.projects.map(({ base }) => base)], ['one', 'https://one.sineferro.dev', true, ['']]);
});

test('SITE wins over either address, and has no path', () => {
  for (const PROJECT of [undefined, 'one']) assert.equal(siteOf({ PROJECT, SITE: 'https://example.org' }, all).address, 'https://example.org');
  assert.throws(() => siteOf({ SITE: 'https://example.org/docs' }, all), /no path/);
});

test('a project that is not there is an error', () => {
  assert.throws(() => siteOf({ PROJECT: 'three' }, all), /three is not in projects/);
});

test('the sidebar of the docs leads to where they are', () => {
  assert.deepEqual(docsSidebar({ base: 'one/docs', sidebar }), [
    { label: 'Overview', slug: 'one/docs' },
    'one/docs/concepts',
    { label: 'Guides', items: ['one/docs/guides/serve', { label: 'Reference', items: [{ autogenerate: { directory: 'one/docs/reference' } }] }] },
    { label: 'Elsewhere', link: 'https://example.org' },
  ]);
  assert.deepEqual(docsSidebar({ base: '', sidebar }), sidebar);
});

test('the whole site has a group for each project, with the docs of one that is not released only where they are local', () => {
  const two = (local) => sidebarOf(siteOf({}, all), local).find(({ label }) => label === 'two').items;
  assert.deepEqual(two(none), [{ label: 'About two', slug: 'two' }]);
  assert.deepEqual(two(new Map([['o/two', '/c']])), [{ label: 'About two', slug: 'two' }, 'two/docs/concepts']);
  assert.deepEqual(sidebarOf(siteOf({ PROJECT: 'one' }, all), none), sidebar);
});

test('a page that moved leads to where it is now, if that is on the site', () => {
  assert.deepEqual(redirectsOf(siteOf({}, all)), { '/one/docs/guides/a/': '/two/docs/guides/a/' });
  assert.deepEqual(redirectsOf(siteOf({ PROJECT: 'one' }, all)), {});
});
