// What Keystatic writes into a file, with our changes to it, and what it reads back.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { patch } from '../lib/editor/patches.mjs';

registerHooks({
  // Node would get a Keystatic without an editor.
  resolve(specifier, context, next) {
    const found = next(specifier, context);
    return { ...found, url: found.url.replace(/(\/@keystatic\/core\/dist\/.+)\.node\.js$/, '$1.js') };
  },
  load(url, context, next) {
    const loaded = next(url, context);
    return /\/@keystatic\/core\/dist\/[^/]+\.js$/.test(url) ? { ...loaded, source: patch(String(loaded.source)) } : loaded;
  },
});
const { default: config } = await import('../keystatic.config.ts');
const field = config.singletons.about.schema.content;
let noted;
globalThis.keptDrafts = { written: (text, read) => (noted = { text, read }) };

globalThis.document = { createElement: () => ({}) }; // for the menu of a table

const read = (text) => field.parse(undefined, { content: new TextEncoder().encode(text), other: new Map(), external: new Map(), slug: undefined });
const { schema } = read('');
const write = (doc) => new TextDecoder().decode(field.serialize({ doc, schema }, { slug: undefined }).content);
const words = (text) => (text ? [schema.text(text)] : []);
const p = (...content) => schema.nodes.paragraph.create(null, content.flatMap((part) => (typeof part === 'string' ? words(part) : part)));
const node = (name, ...content) => schema.nodes[name].create(null, content);
const code = (text) => node('code_block', ...words(text));
const list = (...items) => node('unordered_list', ...items.map((blocks) => node('list_item', ...blocks)));
const table = (...rows) => node('table', ...rows.map((cells, at) => node('table_row', ...cells.map((blocks) => node(at ? 'table_cell' : 'table_header', ...blocks)))));
const line = node('hard_break');
const text = (...blocks) => write(node('doc', ...blocks));

test('a line that MDX would take for code is written as words, and code is left alone', () => {
  for (const [blocks, written] of [
    [[p('import the file'), p('export it')], '&#x69;mport the file\n\n&#x65;xport it\n'],
    [[p('An import, important')], 'An import, important\n'],
    [[code('import a\nexport b')], '```\nimport a\nexport b\n```\n'],
    [[list([code('npm run a')]), p('import it')], '* ```\n  npm run a\n  ```\n\n&#x69;mport it\n'],
    [[p('one', line, 'import two')], 'one\\\n&#x69;mport two\n'],
  ]) {
    assert.equal(text(...blocks), written);
    assert.deepEqual(read(written).doc.toJSON(), node('doc', ...blocks).toJSON(), written);
  }
  assert.equal(write(read('&#105;mport it\n').doc), '&#x69;mport it\n');
});

test('a table cell keeps all of its words', () => {
  const written = text(table([[p('one'), p('two')], [list([p('three')], [p('four')])]], [[p('five'), code('six')], [p(), p('seven')]]));
  assert.equal(written.replace(/ +/g, ' '), '| one two | three four |\n| -------- | ---------- |\n| five six | seven |\n');
});

test('a point of a list keeps what is in it', () => {
  const demo = node('NodeDemo');
  for (const [blocks, written] of [
    [[list([p('one'), list([p()])])], '* one\n\n  *\n'],
    [[list([p('one'), list([p(), list([p()])])])], '* one\n\n  * *\n'],
    [[list([p('one'), list([p('two')])])], '* one\n  * two\n'],
    [[list([p(), demo])], '* <NodeDemo />\n'],
    [[list([p(), p(), p('one')])], '* one\n'],
  ]) {
    assert.equal(text(...blocks), written);
    const back = read(written).doc.firstChild.firstChild;
    assert.equal(back.childCount, blocks[0].firstChild.content.content.filter((block, at, all) => at === all.length - 1 || block.content.size > 0).length, written);
  }
});

test('a line break with nothing after it is not written', () => {
  assert.equal(text(p('one', line, line)), 'one\n');
  assert.equal(text(p('one', line, 'two')), 'one\\\ntwo\n');
});

test('what a file cannot keep is seen', () => {
  const same = (...blocks) => {
    const written = text(...blocks);
    assert.equal(noted.text, written);
    const [typed, back, inItsPlace] = noted.read();
    return [typed.replace(/\s+/g, '') === back.replace(/\s+/g, ''), inItsPlace];
  };
  assert.deepEqual(same(p('its words', line), code('a\n\nb'), list([p('is')]), node('NodeDemo'), p(), table([[p('one'), p('two')]], [[p()]])), [true, true]);
  assert.deepEqual(same(table([[p('one'), node('divider')]], [[p()]])), [false, true]);
  assert.deepEqual(same(list([p('one')]), list([p(), node('divider')])), [true, false], 'the list around the line is lost');
});
