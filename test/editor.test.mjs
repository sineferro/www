import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { existsSync, globSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { createReader } from '@keystatic/core/reader';
import config from '../keystatic.config.ts';
import { guard, moves } from '../lib/editor/guard.ts';
import { editor, isLocal } from '../lib/editor/index.mjs';
import { comments, mark, textsOf } from '../lib/editor/marks.mjs';
import { patch, patches } from '../lib/editor/patches.mjs';
import { draftOf, settled, shownAs, typedInPlace } from '../lib/editor/rules.ts';
import { embeds, withImports } from '../lib/embeds.mjs';
import { editing } from '../scripts/links.mjs';
import { rich } from '../src/home/markup.ts';

const page = (body) => `---\ntitle: T\n---\n${body}`;

test('a page gets the imports of what it shows, once, and one that shows nothing is left alone', () => {
  assert.equal(withImports(page('<NodeDemo />\n')), page("\nimport NodeDemo from '#components/NodeDemo.astro';\n\n<NodeDemo />\n"));
  assert.match(withImports(page('<Scenario id="bmc" />\n')), /^import Scenario from /m);
  for (const start of ['* ', '  ', '1. ', '> ', '> - ']) assert.match(withImports(page(`${start}<NodeDemo />\n`)), /^import NodeDemo from /m, start);
  for (const body of ['Words.\n', 'A `<NodeDemo />` in words.\n', "\nimport NodeDemo from '#components/NodeDemo.astro';\n\n<NodeDemo />\n"]) {
    assert.equal(withImports(page(body)), page(body));
  }
});

test('all that a page can show is there', () => {
  for (const name of Object.keys(embeds)) assert.ok(existsSync(`src/components/${name}.astro`), name);
});

test('Keystatic can open all that it edits, and sees the words as they are', async () => {
  const { singletons, collections } = createReader(process.cwd(), config);
  const files = readdirSync('copy').filter((file) => file.endsWith('.json'));
  const edited = Object.values(config.singletons).flatMap(({ path }) => (path.startsWith('copy/') ? [`${path.slice(5)}.json`] : []));
  assert.deepEqual(files.sort(), edited.sort());
  for (const [name, { path }] of Object.entries(config.singletons)) {
    const read = await singletons[name].read();
    assert.ok(read, name);
    if (path.startsWith('copy/')) assert.equal(JSON.stringify(read), JSON.stringify(JSON.parse(readFileSync(`${path}.json`, 'utf8'))), `the editor would lose words of ${path}.json`);
  }
  await collections.news.all();
});

test('the editor runs on a dev server of this machine, and in no build', async () => {
  for (const host of [false, undefined, 'localhost', '127.0.0.1', '::1']) assert.equal(isLocal('dev', host, {}), true, `${host}`);
  for (const host of [true, '0.0.0.0', '192.168.1.5', 'example.org']) assert.equal(isLocal('dev', host, {}), false, `${host}`);
  assert.equal(isLocal('dev', '0.0.0.0', { EDITOR_HOST: 'container' }), true);
  for (const command of ['build', 'preview', 'sync']) assert.equal(isLocal(command, false, { EDITOR_HOST: 'container' }), false, command);
  const never = () => assert.fail('set something up');
  await editor().hooks['astro:config:setup']({
    command: 'build', config: { server: {} }, updateConfig: never, addMiddleware: never, injectRoute: never, injectScript: never,
  });
});

test('each text of a page is marked with its place in the file, and nothing else of the page changes', () => {
  const copy = { a: 'One', b: { 1: 'Two & 2', link: { href: '/x/' } }, c: 'Three' };
  assert.deepEqual(textsOf(copy).map(({ path }) => path.join('.')), ['a', 'b.1', 'b.link.href', 'c']);
  const marked = mark('home', copy);
  assert.equal(marked.b.link.href, '/x/');
  const page = (words) => `<title>${words.a}</title><p title="${words.c} > ${words.a}">${words.b[1]}</p><script>"${words.a}"</script><text>${words.c}</text>`;
  const html = comments(page(marked));
  assert.equal(html.replace(/<!--.*?-->/g, ''), page(copy));
  assert.deepEqual(html.match(/<!--.*?-->[^<]*/g), ['<!--copy home b.1-->Two & 2', '<!--/copy-->', '<!--copy home c-->Three', '<!--/copy-->']);
});

test('each picture in the news says what it shows', () => {
  for (const file of globSync('docs/news/**/*.mdx')) assert.doesNotMatch(readFileSync(file, 'utf8'), /!\[\s*\]\(/, `${file} has a picture without a description`);
});

test('a text has no character that its editor would not see', () => {
  for (const file of globSync('copy/*.json')) assert.doesNotMatch(readFileSync(file, 'utf8'), /[\u00a0\u00ad\u200b-\u200f\u2060-\u2064\ufeff]/, file);
});

const text = (bytes) => new TextDecoder().decode(bytes);
const bytes = (words) => new TextEncoder().encode(words);
const hash = (words) => createHash('sha1').update(`blob ${bytes(words).length}\0${words}`).digest('hex');
const home = ['singleton', 'home'];
const about = ['singleton', 'about'];
const create = ['collection-create', 'news'];
const pathOf = ([kind, name, slug = 'new']) => (kind === 'singleton' ? { home: 'copy/home.json', about: 'docs/about.mdx' }[name] : `docs/news/${slug}/index.mdx`);

// The files of a checkout, and a browser with what it keeps. A window does what Keystatic does, in its order: it knows the files as it was
// last told, and drops a draft as it opens the entry, to keep it again a moment later.
function checkout(files) {
  const kept = new Map();
  const store = {
    get: async (key) => kept.get(key.join('/')),
    set: async (key, draft) => void kept.set(key.join('/'), draft),
    update: async (key, change) => void kept.set(key.join('/'), change(kept.get(key.join('/')))),
    del: async (key) => void kept.delete(key.join('/')),
  };
  const load = async (answer = 'cancel', reads = true) => {
    const seen = [];
    let entry = home;
    let meanwhile = () => {};
    let asked = [];
    let broken = false;
    let time = 0;
    const guarded = guard({
      store,
      at: () => entry,
      broken: () => broken,
      own: () => [pathOf(entry), ...Object.keys(files).filter((path) => entry === home && path.startsWith('copy/home/'))],
      fetch: async (url, init) => {
        const [, sha, path] = /^\/api\/keystatic\/blob\/(\w+)\/(.+)$/.exec(url) ?? [];
        if (path) return hash(files[path]) === sha ? new Response(files[path]) : new Response('', { status: 404 });
        if (url === '/api/keystatic/update') {
          if (files.full) return new Response('No space left', { status: 500 });
          const { additions, deletions } = JSON.parse(init.body);
          await meanwhile();
          for (const { path, contents } of additions) files[path] = text(Buffer.from(contents, 'base64'));
          for (const { path } of deletions) delete files[path];
        }
        return Response.json(Object.entries(files).map(([path, words]) => ({ path, sha: hash(words), type: 'blob' })));
      },
      ask: async (reason, paths) => {
        seen.push(reason);
        asked = paths;
        return answer;
      },
      load: () => seen.push('load'),
      lost: async ({ files }) => void seen.push(`lost ${[...files.values()].map(text)}`),
    });
    await guarded.fetch('/api/keystatic/tree');
    const { drafts } = guarded;
    const typeAll = (all) => drafts.set(entry, { files: new Map(Object.entries(all).map(([path, words]) => [path, bytes(words)])), savedAt: new Date(++time), version: 1 });
    const type = (words, path = pathOf(entry)) => typeAll({ [path]: words });
    const open = async (key) => {
      entry = key;
      const draft = await drafts.get(key);
      if (draft && reads) drafts.read(draft.savedAt);
      await drafts.del(key);
      await wait(1);
      return draft && text([...draft.files.values()][0]);
    };
    const update = async (additions, deletions = []) => {
      for (const [, words] of additions) drafts.written(words, () => [words, words]);
      const all = additions.map(([path, words]) => ({ path, contents: Buffer.from(words).toString('base64') }));
      return (await guarded.fetch('/api/keystatic/update', { body: JSON.stringify({ additions: all, deletions: deletions.map((path) => ({ path })) }) })).status;
    };
    return { ...guarded, seen, asked: () => asked, breaks: (now) => (broken = now), open, type, typeAll, update, during: (what) => (meanwhile = what), save: (words, path = pathOf(entry)) => update([[path, words]]) };
  };
  return { load, store, kept: () => [...kept].flatMap(([name, draft]) => (draft ? [`${name}: ${text([...draft.files.values()][0])}`] : [])) };
}

test('a save does not undo what something else changed, unless one says so', async () => {
  const files = { [pathOf(home)]: 'old', [pathOf(about)]: 'about' };
  const { load, kept } = checkout(files);
  const first = await load();
  await first.open(home);
  assert.deepEqual([await first.save('mine'), await first.save('mine 2'), first.seen], [200, 200, []]);
  files[pathOf(about)] = 'another file';
  assert.equal(await first.save('mine 3'), 200);
  files[pathOf(home)] = 'theirs';
  await first.type('mine 4');
  assert.equal(await first.changed(pathOf(home)), true);
  assert.deepEqual([await first.save('mine 4'), files[pathOf(home)], first.seen, kept()], [409, 'theirs', ['changed'], ['singleton/home: mine 4']]);

  const loads = await load('load');
  await loads.open(home);
  assert.deepEqual([await loads.save('mine 4'), files[pathOf(home)], loads.seen, kept()], [409, 'theirs', ['changed', 'load'], []]);

  const replaces = await load('replace');
  await replaces.open(home);
  files[pathOf(home)] = 'theirs 2';
  assert.deepEqual([await replaces.save('mine'), files[pathOf(home)], await replaces.save('mine 2'), replaces.seen], [200, 'mine', 200, ['changed']]);
});

test('a piece that something else changed is not deleted', async () => {
  const one = ['collection', 'news', 'one'];
  const files = { [pathOf(one)]: 'old' };
  const window = await checkout(files).load();
  await window.open(one);
  files[pathOf(one)] = 'theirs';
  assert.deepEqual([await window.update([], [pathOf(one)]), files[pathOf(one)], window.seen], [409, 'theirs', ['changed']]);
});

test('a new piece does not take the place of another, and is still there after one is asked', async () => {
  const files = {};
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(create);
  await window.type('mine');
  files[pathOf(create)] = 'theirs';
  assert.deepEqual([await window.save('mine'), files[pathOf(create)], window.seen, kept()], [409, 'theirs', ['taken'], ['collection-create/news: mine']]);
  assert.equal(await window.save('mine', 'docs/news/newer/index.mdx'), 200);
  assert.deepEqual(kept(), []);
});

test('a draft is held against the files it began with, however often it is opened', async () => {
  const files = { [pathOf(home)]: 'old', [pathOf(about)]: 'old' };
  const { load, kept } = checkout(files);
  const first = await load();
  await first.open(home);
  await first.type('mine'); // and the browser crashes
  const same = await load();
  assert.deepEqual([await same.open(home), await same.changed(pathOf(home)), await same.stale()], ['mine', false, false]);

  files[pathOf(home)] = 'theirs';
  for (let n = 1; n < 4; n++) {
    const again = n === 2 ? same : await load(); // in the same window, or anew
    if (n === 2) await again.open(about);
    if (n === 2) assert.equal(await again.save('mine'), 200, 'an entry has its own');
    assert.equal(await again.open(home), 'mine');
    assert.deepEqual(kept(), ['singleton/home: mine'], 'not dropped as it is opened');
    if (n > 1) await again.type('mine');
    assert.equal(await again.changed(pathOf(home)), true);
    assert.deepEqual([await again.save('mine'), files[pathOf(home)]], [409, 'theirs'], `${n}`);
  }
  const last = await load('replace');
  await last.open(home);
  assert.deepEqual([await last.save('mine'), await last.save('mine 2'), last.seen], [200, 200, ['changed']]);
});

// The home page: its own file, and one for each scenario.
const [own, one, two] = [pathOf(home), 'copy/home/scenarios/one.mdx', 'copy/home/scenarios/two.mdx'];
const three = () => ({ [own]: 'own', [one]: 'one', [two]: 'two' });

test('a save does not undo what others made of a file that nobody touched here', async () => {
  const files = three();
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(home);
  files[one] = 'theirs';
  assert.deepEqual([await window.save('mine'), window.seen], [200, ['load']], 'the form is made anew, as it has the old one');
  // Keystatic knows the new one by now, so it takes the old one in the form for a change.
  await window.typeAll({ [own]: 'mine 2', [one]: 'one', [two]: 'two' });
  assert.equal(await window.update([[own, 'mine 2'], [one, 'one']]), 200);
  assert.deepEqual([files, window.seen], [{ [own]: 'mine 2', [one]: 'theirs', [two]: 'two' }, ['load', 'load']]);
  assert.deepEqual([kept().length, await (await load()).open(home), kept()], [1, undefined, []], 'nothing of it is a draft');
});

test('a file that was changed here and elsewhere is asked about, by its name', async () => {
  const files = three();
  const { load } = checkout(files);
  const window = await load();
  await window.open(home);
  await window.save('mine');
  files[one] = 'theirs';
  files[two] = 'theirs too';
  assert.deepEqual([await window.update([[own, 'mine 2'], [one, 'mine'], [two, 'two']]), window.seen, window.asked()], [409, ['changed'], [one]]);
  assert.deepEqual(files, { [own]: 'mine', [one]: 'theirs', [two]: 'theirs too' });
  const again = await load('replace');
  await again.open(home);
  files[one] = 'theirs 2';
  assert.deepEqual([await again.update([[one, 'mine']]), files[one], files[two]], [200, 'mine', 'theirs too']);
});

test('a draft has the files that nobody touched as they are by now', async () => {
  const files = three();
  const { load } = checkout(files);
  const window = await load();
  await window.open(home);
  await window.typeAll({ [own]: 'mine', [one]: 'one', [two]: 'two' });
  files[one] = 'theirs';
  const again = await load();
  await again.open(home);
  const { files: back, version, began, savedAt } = await again.drafts.get(home);
  again.drafts.read(savedAt);
  assert.deepEqual([version, began], [1, undefined], 'as Keystatic made it');
  assert.deepEqual([...back.values()].map(text), ['mine', 'theirs', 'two']);
  assert.deepEqual([await again.save('mine'), again.seen, files[one]], [200, [], 'theirs']);

  await again.typeAll({ [own]: 'mine', [one]: 'mine too', [two]: 'two' });
  const unread = await load('cancel', false);
  await unread.open(home);
  await wait(1);
  assert.deepEqual(unread.seen, ['lost mine too'], 'only what was typed is shown');
});

test('a file that is laid out in another way than the editor does is not one that somebody changed', async () => {
  const home0 = '{ "a": "one",  "b": "two" }';
  const files = { [own]: home0, [one]: 'one' };
  const { load } = checkout(files);
  const start = async () => {
    const window = await load();
    await window.fetch(`/api/keystatic/blob/${hash(home0)}/${own}`);
    await window.open(home);
    return window;
  };
  const laidOut = '{\n  "a": "one",\n  "b": "two"\n}\n';
  const window = await start();
  assert.deepEqual([await window.update([[own, laidOut], [one, 'mine']]), files], [200, { [own]: home0, [one]: 'mine' }]);
  files[own] = 'theirs';
  assert.deepEqual([await window.update([[own, laidOut], [one, 'mine 2']]), window.seen, files], [200, ['load'], { [own]: 'theirs', [one]: 'mine 2' }]);
  files[own] = home0;
  const typing = await start();
  await typing.typeAll({ [own]: laidOut, [one]: 'mine 3' });
  files[own] = 'theirs';
  const again = await load();
  await again.open(home);
  assert.deepEqual([await again.update([[own, 'theirs'], [one, 'mine 3']]), again.seen, files], [200, [], { [own]: 'theirs', [one]: 'mine 3' }], 'nor in a draft');
  files[own] = home0;
  const other = await start();
  await other.update([[own, laidOut.replace('two', 'three')], [one, 'mine 2']]);
  assert.equal(files[own], laidOut.replace('two', 'three'));
});

test('what was typed waits until a broken file of the page is mended', async () => {
  const { load, kept } = checkout(three());
  const window = await load();
  await window.open(home);
  await window.typeAll({ [own]: 'mine' });
  const meanwhile = await load();
  meanwhile.breaks(true);
  assert.deepEqual([await meanwhile.open(home), meanwhile.seen, kept().length], [undefined, [], 1]);
  assert.equal(await (await load()).open(home), 'mine');
});

test('the dev server marks the texts of each document, and reads one anew that goes and comes back', async () => {
  let plugins;
  await editor().hooks['astro:config:setup']({
    command: 'dev', config: { server: {} }, updateConfig: ({ vite }) => ({ plugins } = vite), addMiddleware() {}, injectRoute() {}, injectScript() {},
  });
  const watcher = new EventEmitter();
  const told = [];
  plugins.find(({ name }) => name === 'mark-copy').configureServer({ watcher, environments: { ssr: { moduleGraph: { onFileChange: (file) => told.push(file) } } } });
  const load = plugins.find(({ name }) => name === 'mark-copy').load;
  for (const [name, mark] of [['scenarios/bmc', '\uE000home scenarios.bmc.ask\uE001'], ['capture', '\uE000home capture.loops.keep.steps.4.name\uE001']]) {
    const id = `${resolve(`copy/home/${name}.mdx`)}?raw`;
    assert.ok(load.call({ environment: { name: 'ssr' } }, id).includes(mark), name);
    assert.equal(load.call({ environment: { name: 'client' } }, id), undefined);
  }
  const file = resolve('copy/home/scenarios/bmc.mdx');
  for (const event of ['unlink', 'add']) for (const path of [file, resolve('src/a.ts')]) watcher.emit(event, path);
  assert.deepEqual(told, [file, file]);
});

test('a save of one entry does not hide what became of another', async () => {
  const files = { ...three(), [pathOf(about)]: 'old' };
  const window = await checkout(files).load();
  await window.open(about);
  files[one] = 'theirs';
  assert.deepEqual([await window.save('mine'), window.seen, await window.stale()], [200, [], true]);
});

test('once a draft was dropped, the form is of the file as it is', async () => {
  const files = { [pathOf(home)]: 'old' };
  const { load, kept } = checkout(files);
  const first = await load();
  await first.open(home);
  await first.type('mine');
  files[pathOf(home)] = 'theirs';
  const again = await load();
  await again.open(home);
  await again.type('mine');
  await again.drafts.del(home); // "Reset changes"
  assert.deepEqual([kept(), await again.has(home)], [[], false]);
  await again.type('mine 2');
  assert.deepEqual([await again.save('mine 2'), again.seen], [200, []]);
});

test('a draft that is what the file has by now is none', async () => {
  const files = { [pathOf(home)]: 'old' };
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(home);
  await window.type('mine');
  files[pathOf(home)] = 'mine';
  const again = await load();
  assert.deepEqual([await again.open(home), kept(), await again.save('mine 2')], [undefined, [], 200]);
});

test('a draft that could be of any files is asked about', async () => {
  const { load, store } = checkout({ [pathOf(home)]: 'old' });
  await store.set(home, { files: new Map([[pathOf(home), bytes('mine')]]), savedAt: new Date() });
  const window = await load();
  assert.deepEqual([await window.open(home), await window.save('mine'), window.seen], ['mine', 409, ['changed']]);
});

test('a draft with one new file and one that is there is still a draft', async () => {
  const one = ['collection', 'news', 'one'];
  const files = { [pathOf(one)]: 'old', 'public/news/one/a.png': 'a' };
  const { load, store } = checkout(files);
  await store.set(one, { files: new Map([[pathOf(one), bytes('mine')], ['public/news/one/a.png', bytes('a')]]), savedAt: new Date(), began: {} });
  assert.equal(await (await load()).open(one), 'mine');
});

test('a save that fails leaves the draft and what it began with', async () => {
  const files = { [pathOf(home)]: 'old' };
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(home);
  await window.type('mine');
  files.full = 'yes';
  assert.deepEqual([await window.save('mine'), kept()], [500, ['singleton/home: mine']]);
  delete files.full;
  assert.deepEqual([await window.save('mine'), window.seen], [200, []]);
});

test('nothing is said of the files before Keystatic knows them', async () => {
  const files = { [pathOf(home)]: 'old' };
  const answer = async () => Response.json([{ path: pathOf(home), sha: hash('old') }]);
  const draft = { files: new Map([[pathOf(home), bytes('old')]]), savedAt: new Date() };
  const { fetch, stale, drafts } = guard({ at: () => home, broken: () => false, fetch: answer, store: { get: async () => draft, del: async () => {} } });
  const [old, none] = [stale(), drafts.get(home)];
  await wait(1);
  await fetch('/api/keystatic/tree');
  assert.deepEqual([await old, await none], [false, undefined]);
});

test('what is typed during a save is kept, as begun with what was saved', async () => {
  const files = { [pathOf(home)]: 'old' };
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(home);
  await window.type('mine');
  window.during(() => window.type('mine and more'));
  assert.equal(await window.save('mine'), 200);
  assert.deepEqual(kept(), ['singleton/home: mine and more']);
  const again = await load();
  assert.deepEqual([await again.open(home), await again.save('mine and more'), again.seen], ['mine and more', 200, []]);
});

test('a piece that moves or goes leaves no draft at its old address', async () => {
  const one = ['collection', 'news', 'one'];
  const files = { [pathOf(one)]: 'old' };
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(one);
  await window.type('mine');
  assert.equal(await window.update([['docs/news/two/index.mdx', 'mine']], [pathOf(one)]), 200);
  assert.deepEqual([kept(), files], [[], { 'docs/news/two/index.mdx': 'mine' }]);
  assert.deepEqual([moves([{ path: 'docs/news/a/index.mdx' }]), moves([{ path: 'public/news/a/b.png' }])], [true, false]);
});

test('a draft that Keystatic cannot read is shown before it goes', async () => {
  const files = { [pathOf(home)]: 'old' };
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(home);
  await window.type('mine');
  const again = await load('cancel', false);
  await again.open(home);
  await wait(1);
  assert.deepEqual([again.seen, kept()], [['lost mine'], []]);
  const read = await load();
  await read.open(home);
  await read.type('mine');
  await read.open(about);
  await read.type('mine too');
  const both = await load('cancel', false);
  const [, there] = await Promise.all([both.drafts.get(home), both.drafts.get(about)]);
  both.drafts.read(there.savedAt);
  await wait(1);
  assert.deepEqual([both.seen, kept()], [['lost mine'], ['singleton/about: mine too']], 'the one that it could read stays');
  await read.open(home);
  await read.type('mine');
  const good = await load();
  await good.open(home);
  assert.deepEqual([good.seen, kept().includes('singleton/home: mine')], [[], true]);
});

test('the editor knows when Keystatic has older files than there are', async () => {
  const files = { [pathOf(home)]: 'old', [pathOf(about)]: 'old', 'package.json': 'old' };
  const { load } = checkout(files);
  const window = await load();
  await window.open(home);
  files['package.json'] = 'new';
  assert.equal(await window.stale(), false);
  files[pathOf(about)] = 'theirs';
  assert.equal(await window.stale(), true);
  await window.type('mine');
  files[pathOf(home)] = 'theirs';
  const newer = await load();
  await newer.open(home);
  assert.equal(await newer.stale(), false, 'an old draft would have it load the page for ever');
  delete files[pathOf(about)];
  assert.equal(await newer.stale(), true);
  const last = await load();
  files['docs/news/new/index.mdx'] = 'theirs';
  assert.equal(await last.stale(), true);
});

test('a save and a draft have the bytes that Keystatic wrote, as it knows them by their hash', async () => {
  const files = { [pathOf(about)]: 'old' };
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(about);
  const words = 'import that\r\n\n\u00e9\n';
  await window.type(words);
  assert.deepEqual(kept(), [`singleton/about: ${words}`]);
  await window.save(words);
  assert.equal(files[pathOf(about)], words);
});

test('a text that would lose something in its file is not saved', async () => {
  const files = { [pathOf(about)]: 'old' };
  const { load, kept } = checkout(files);
  const window = await load();
  await window.open(about);
  const save = async (text, read) => {
    window.drafts.written(text, read);
    window.drafts.written('', () => assert.fail('another text'));
    await window.type(text);
    const said = await window.fetch('/api/keystatic/update', { body: JSON.stringify({ additions: [{ path: pathOf(about), contents: Buffer.from(`---\n---\n${text}`).toString('base64') }], deletions: [] }) });
    return [said.status, files[pathOf(about)], kept().length, said.ok ? '' : await said.text()];
  };
  const why = (near) => `Not saved. The file cannot keep this text as it is. ${near}`;
  assert.deepEqual(await save('one', () => ['one\n\uFFFC two  ', 'one \uFFFC']), [422, 'old', 1, why('Something is lost near "one two".')]);
  assert.deepEqual(await save('two', () => ['two', 'two,one']), [422, 'old', 1, why('Something is lost near "two".')]);
  assert.deepEqual(await save('three', () => assert.fail('no such tag')), [422, 'old', 1, why('The editor could not open it again.')]);
  assert.deepEqual(await save('part', () => ['part', 'part', false]), [422, 'old', 1, why('Something would move out of its list or quote. Look for an empty line in one.')]);
  const unknown = await window.fetch('/api/keystatic/update', { body: JSON.stringify({ additions: [{ path: pathOf(about), contents: btoa('---\n---\nnever written') }], deletions: [] }) });
  assert.deepEqual([unknown.status, await unknown.text()], [422, why('The editor could not check it. Copy it, and load this page again.')]);
  window.drafts.written('early', () => ['early', '']);
  for (let other = 0; other < 50; other++) window.drafts.written(`other ${other}`, () => ['', '']);
  const early = await window.fetch('/api/keystatic/update', { body: JSON.stringify({ additions: [{ path: pathOf(about), contents: btoa('---\n---\nearly') }], deletions: [] }) });
  assert.equal(await early.text(), why('Something is lost near "early".'), 'the home page writes seven with each letter');
  assert.deepEqual(await save('four', () => ['fo ur', 'four\n']), [200, '---\n---\nfour', 1, '']);
});

test('each change to Keystatic has its place there', () => {
  const dist = 'node_modules/@keystatic/core/dist';
  const code = readdirSync(dist).filter((file) => file.endsWith('.js') && !/\.(node|worker|react-server)\./.test(file)).map((file) => readFileSync(`${dist}/${file}`, 'utf8')).join('');
  for (const [what, from] of patches) assert.equal(code.split(from).length - 1, what === 'a draft could be read' ? 3 : 1, what);
  for (const [what, , to] of patches) assert.ok(patch(code).includes(to), what);
});

test('a draft is looked for where Keystatic keeps it', () => {
  const keys = {
    '/keystatic': [],
    '/keystatic/singleton/home': ['singleton', 'home'],
    '/keystatic/collection/news': ['collection', 'news'],
    '/keystatic/collection/news/item/a%20b': ['collection', 'news', 'a b'],
    '/keystatic/collection/news/create': ['collection-create', 'news'],
    '/keystatic/collection/news/create?duplicate=one': ['collection-create', 'news', 'one'],
  };
  for (const [address, key] of Object.entries(keys)) assert.deepEqual(draftOf(new URL(address, 'http://localhost')), key, address);
});

test('the editor shows a text as the site does', () => {
  assert.deepEqual(shownAs(['hero', 'title'], 'A *b* [c](/d/)'), ['A *b* [c](/d/)']);
  assert.deepEqual(shownAs(['hero', 'text'], 'A *b*'), ['A ', { text: 'b' }]);
  assert.equal(shownAs(['dial', 'since'], 'From {since} on'), undefined);
  assert.deepEqual(shownAs(['dial', 'intro'], 'With {braces}'), ['With {braces}']);
  assert.equal(typedInPlace(['hero', 'title'], 'A *b*'), true);
  for (const [path, text] of [['hero.text', 'A *b*'], ['hero.text', '[c](/d/)'], ['dial.since', 'x'], ['scenarios.bmc.beats.1.say', 'x']]) {
    assert.equal(typedInPlace(path.split('.'), text), false, path);
  }
  const used = globSync('src/components/**/*.astro').flatMap((file) => readFileSync(file, 'utf8').match(/<Words text=/g) ?? []);
  assert.equal(used.length, rich.length, 'the texts that Words.astro shows are those in `rich`');
  for (const file of ['home', 'layers']) {
    const texts = textsOf(JSON.parse(readFileSync(`copy/${file}.json`, 'utf8')));
    if (file === 'home') for (const path of rich) assert.ok(texts.some((text) => text.path.join('.') === path), path);
    for (const { path, text } of texts) if (/\]\(|\*\S.*\*/.test(text) && path.at(-1) !== 'say') assert.ok(rich.includes(path.join('.')), path.join('.'));
  }
});

test('a text that was clicked and not typed in stays as it was', () => {
  assert.equal(settled(undefined, 'As  it was'), 'As  it was');
  assert.equal(settled('  ', 'Before'), 'Before');
  assert.equal(settled(' in-\u2060band\n now ', 'Before'), 'in-band now');
});

test('a build with the editor in it is found', () => {
  for (const text of ['<!--copy home hero.title-->', 'a \uE001', 'fetch("/api/keystatic/tree")', '#page-pane{}']) assert.match(text, editing);
  assert.doesNotMatch('<p>Copy the home page, <!--copy--> and edit it with Keystatic.</p>', editing);
});
