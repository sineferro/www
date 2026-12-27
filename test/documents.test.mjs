// The documents of the home page, and what the editor makes of them.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import config from '../keystatic.config.ts';
import * as loops from '../src/home/capture.ts';
import { ids, read, write } from '../src/home/scenario.ts';

const fileOf = (id) => readFileSync(`copy/home/scenarios/${id}.mdx`, 'utf8');
// One for the tests, so that the words of the site can change.
const bmc = `---
tab: Break a BMC
short: BMC
from: a CI job
---

# Your tool breaks when a BMC, the small computer that manages a server, hangs. Can you make one hang in every CI run?

1. Your tool asks for the power state.
   \`200 "PowerState":"On"\`
2. You have the BMC refuse one request. Your tool asks again.
   \`503\`
3. You hang the BMC. The machine behind it runs on.
   *No answer until your tool gives up*
4. You have the BMC refuse a firmware image.
   *The update fails, and nothing is written*

You can do this now, on the invented machine in tyto’s repository.

[Test a tool against a node](/tyto/docs/guides/test-a-tool/)
`;
const words = read(bmc);
const fieldOf = (id) => config.singletons.home.schema.scenarios.fields[id];
const parse = (field, text) => field.parse(undefined, { content: new TextEncoder().encode(text) });
const written = (field, value) => new TextDecoder().decode(field.serialize(value).content);

test('each document can be read, and the editor leaves one alone in which nobody changed a word', () => {
  assert.deepEqual(readdirSync('copy/home/scenarios').sort(), ids.map((id) => `${id}.mdx`).sort());
  for (const id of ids) {
    const words = read(fileOf(id), `copy/home/scenarios/${id}.mdx`);
    assert.deepEqual(read(write(words)), words, `the editor would lose words of ${id}.mdx`);
    const other = fileOf(id).replace(/^short: .*/m, '$& # a note');
    for (const text of [other, fileOf(id)]) assert.equal(written(fieldOf(id), parse(fieldOf(id), text)), text, `the editor would lay out ${id}.mdx anew`);
  }
});

test('a save keeps what somebody wrote by hand around the words that changed', () => {
  const by = (from, to) => bmc.replace(from, () => to);
  const wrapped = by('machine behind it runs on.', 'machine behind it\n   runs on.');
  for (const source of [bmc, wrapped, wrapped.replaceAll('\n', '\r\n'), by('BMC\n', 'BMC\r\n'), by('short: BMC', "short: BMC # it's for phones"), by('2. You', '\n2. You')]) {
    assert.equal(write(read(source), source), source);
  }
  const top = `# it's "the" tab\ntab: "Break a # BMC" # it's short\nshort: 'It''s' # a phone's "tab"\nfrom: a\n  CI job\n`;
  const source = wrapped.replace(/tab: [^]*?\n---/, () => `${top}---`);
  const before = read(source);
  assert.deepEqual([before.tab, before.short, before.from], ['Break a # BMC', "It's", 'a CI job']);
  assert.equal(write({ ...before, tab: 'New', short: 'BMC # 2', from: 'b' }, source), source.replace('"Break a # BMC"', 'New').replace("'It''s'", "'BMC # 2'").replace('a\n  CI job', 'b'));
  const noted = source.replace('# Your', '{/* ours */}\n\n# Your').replace(/^4\. /m, '1. ').replace('\n\n[', '\n\n\n[');
  assert.equal(write({ ...before, today: 'Now.' }, noted), noted.replace(/You can do this now.*/, 'Now.'), 'all else stays');
  const { beats } = before;
  assert.equal(write({ ...before, beats: { ...beats, 2: { ...beats[2], say: '504' } } }, noted), noted.replace('503', '504'), 'the wrapped step below it too');
  const round = noted.replace(/^(\d)\./gm, '$1)');
  assert.equal(write({ ...before, beats: { ...beats, 2: { ...beats[2], say: '504' } } }, round), round.replace('503', '504'), 'and numbers like 1)');
  assert.match(write({ ...before, tab: 'New', today: '' }, noted), /# it's short\n[^]*ours/, 'also around a text that is empty');
  assert.equal(write({ ...words, tab: 'New' }, bmc.replaceAll('\n', '\r\n')), by('Break a BMC', 'New').replaceAll('\n', '\r\n'));
  const rare = by('tab: Break a BMC', '"tab": Break a BMC');
  assert.deepEqual(read(write({ ...words, tab: 'New' }, rare)), { ...words, tab: 'New' });
});

test('a document has its texts by what they are', () => {
  const { tab, ask, beats, link } = words;
  assert.deepEqual([tab, ask.startsWith('Your tool breaks'), Object.keys(beats)], ['Break a BMC', true, ['1', '2', '3', '4']]);
  assert.deepEqual(beats[1], { act: 'Your tool asks for the power state.', say: '200 "PowerState":"On"' });
  assert.equal(beats[3].note, 'No answer until your tool gives up');
  assert.equal(link.href, '/tyto/docs/guides/test-a-tool/');
});

test('one that is written by hand need not look like that of the editor', () => {
  const other = bmc
    .replace('tab: Break a BMC\nshort: BMC\n', 'short: "BMC"\ntab: Break a BMC\n')
    .replace('hangs. Can', 'hangs.\nCan')
    .replace(/\*([^*]+)\*/g, '_$1_')
    .replace(/^\d\./gm, '1.')
    .replaceAll('\n', '\r\n');
  assert.throws(() => read(other), /the question has to be on one line \(8:1\)$/);
  assert.deepEqual(read(other.replace('hangs.\r\nCan', 'hangs. Can')), words);
  assert.deepEqual(read(bmc.replace('machine behind it runs on.', 'machine behind it\n   runs on.')), words);
  assert.deepEqual(read(bmc.replace('again.\n   `503`', 'again.  \n   `503`')), words);
  assert.equal(read(bmc.replace('from: a CI job', 'from: 503')).from, '503');
  assert.equal(read(bmc.replace('from: a CI job', 'from: "job #5"')).from, 'job #5');
});

test('any text comes back as it was, also one that looks like markup', () => {
  const odd = ['', 'import x', '# a', '1. b', '- c', '*d* _e_', '`f`', '<g>', '{h}', '[i](j)', ' k ', '&amp;', '"l": \'m\'', '~', 'null', '\\', '---', 'n\u00a0o', '\uE000home 1\uE001p\uE002'];
  odd.forEach((_, at) => {
    const next = (by) => odd[(at + by) % odd.length];
    const all = {
      tab: next(0), short: next(1), ask: next(2), from: next(3),
      beats: { 1: { act: next(4), say: next(5) }, 2: { act: next(6), note: next(7) }, 3: { act: next(8), say: next(5) }, 4: { act: next(9), note: next(10) } },
      today: next(11), link: { text: next(12), href: '/a/#b' },
    };
    assert.deepEqual(read(write(all)), all);
  });
});

test('what nothing would show is refused, so that no save drops it', () => {
  for (const [from, to, why] of [
    ['---\ntab', 'tab', /between two lines/],
    ['short: BMC\n', '', /"short" is missing/],
    ['short: BMC\n', 'short: BMC\ncolor: red\n', /nothing shows "color"/],
    ['# Your', 'Your', /question comes first, after a # \(7:1\)$/],
    ['1. Your', '- Your', /there are four steps, as the drawing goes with them, and here are 3|steps come after/],
    ['   `503`', '   `503`\n   *And more*', /step 2 can only have plain words, and has "inlineCode". One line of code or italics can go below/],
    ['   `503`', '   **503**', /step 2 can only have plain words, and has "strong" \(12:4\)$/],
    ['again.\n   `503`', 'again. `503`', /has "inlineCode". One line of code or italics can go below/],
    ['one request', '{one} request', /step 2 has a "{"\. Write \\{ for the character \(11:28\)$/],
    ['one request', '<b>one</b> request', /step 2 has a "<"\. Write \\</],
    ['one request', 'one</b> request', /it cannot be read\. .* write \\{ or \\< \(11:32\)$/],
    ['short: BMC', 'short: BMC: hang', /it cannot be read\. bad indentation .*\(3:11\)$/],
    ['   `503`', '   `503`\n\n   More.', /step 2 can only be one paragraph/],
    ['the invented', 'the *invented*', /last paragraph can only have plain words/],
    ['/test-a-tool/)', '/test-a-tool/ "Title")', /nothing shows the title of the link/],
    ['/test-a-tool/)', '/test-a-tool/)\n\nMore.', /nothing can come after the link \(22:1\)$/],
    ['You can do this now', 'Another.\n\nYou can do this now', /two paragraphs come after the steps, each with an empty line before it: .* \(20:1\)$/],
    ['repository.\n\n', 'repository.\n', /two paragraphs come after the steps/],
    [bmc.slice(bmc.indexOf('---\n\n') + 4), '', /no words below the top/],
    ['tab: Break a BMC\nshort: BMC\nfrom: a CI job\n', '\n', /"tab" is missing at the top/],
    ['4. You', '4. More.\n   `ok`\n5. You', /there are four steps, .* here are 5 \(9:1\)$/],
    ['   `503`\n', '', /step 2 needs a line below its words/],
    ['one request', 'one {/* note */} request', /a comment needs lines of its own between two paragraphs/],
    ['# Your', '{note}\n\n# Your', /a paragraph has a "{"\. .* \(7:1\)$/],
  ]) {
    assert.ok(bmc.includes(from), from);
    assert.throws(() => read(bmc.replace(from, () => to), 'bmc.mdx'), (error) => why.test(error.message) && error.message.startsWith('bmc.mdx: '), to);
  }
});

test('the editor takes a file whose parts are others than its form has for none that it can edit', () => {
  const field = fieldOf('bmc');
  const { beats } = parse(field, fileOf('bmc'));
  const [at, { say, note }] = Object.entries(beats)[0];
  const other = write({ ...read(fileOf('bmc')), beats: { ...beats, [at]: { act: 'Else.', ...(say === undefined ? { say: note } : { note: say }) } } });
  assert.throws(() => parse(field, other), /has other parts than it had\. Load this page again/);
});

test('an error has its place, which Astro shows', () => {
  for (const [from, to, at] of [['one request', '{one} request', [11, 28]], ['short: BMC', 'short: BMC: hang', [3, 11]]]) {
    assert.throws(() => read(bmc.replace(from, to), 'bmc.mdx'), ({ loc }) => (assert.deepEqual(loc, { file: 'bmc.mdx', line: at[0], column: at[1] }), true));
  }
});

const capture = `# Loops

Two of them.

## Make it

First.

1. **One**
   a
2. **Two**
   b
3. **Three**
   c
4. **Four**
   d
5. **Five**
   e
6. **Six**
   f

## Keep it

Then.

1. **Run**
   g
2. **Measure**
   h
3. **Compare**
   i
4. **True up**
   j

## Round one

k

## Round two

l

## Round three

m

---

A note.

[On](/a/)
`;

test('the document of the capture loops can be read, and the editor leaves it alone', () => {
  const file = readFileSync('copy/home/capture.mdx', 'utf8');
  const field = config.singletons.home.schema.capture;
  assert.equal(written(field, parse(field, file)), file);
  assert.deepEqual(loops.read(loops.write(loops.read(file))), loops.read(file));
});

test('the capture loops have their texts by where they stand', () => {
  const words = loops.read(capture);
  assert.deepEqual([words.title, words.text, words.note, words.link], ['Loops', 'Two of them.', 'A note.', { text: 'On', href: '/a/' }]);
  assert.deepEqual([words.loops.make.name, words.loops.keep.text, words.loops.keep.steps[4]], ['Make it', 'Then.', { name: 'True up', text: 'j' }]);
  assert.deepEqual(words.rounds, { 1: { name: 'Round one', text: 'k' }, 2: { name: 'Round two', text: 'l' }, 3: { name: 'Round three', text: 'm' } });
  assert.equal(loops.write(words), capture);
});

test('a change to the capture loops leaves the rest as it was written', () => {
  const source = capture.replace('Two of them.', 'Two\nof them.').replace('   c', '   c\n   and more').replace('## Keep it', '{/* ours */}\n\nKeep it\n---').replace('\n---\n\nA', '\n***\n\nA').replace('**Run**\n', '__Run__  \n');
  const words = loops.read(source);
  assert.equal(loops.write(words, source), source);
  words.loops.make.steps[2].text = 'new';
  words.rounds[3].name = 'Last';
  assert.equal(loops.write(words, source), source.replace('   b\n', '   new\n').replace('Round three', 'Last'));
});

test('any words of the capture loops come back, also those that look like markup', () => {
  const odd = ['', 'import x', '# a', '1. b', '*d* _e_', '**f**', '<g>', '{h}', '[i](j)', ' k ', '---', '\\', '***'];
  odd.forEach((_, at) => {
    let n = at;
    const all = JSON.parse(JSON.stringify(loops.read(capture)), (key, value) => (typeof value === 'string' && key !== 'href' ? odd[n++ % odd.length] : value));
    assert.deepEqual(loops.read(loops.write(all)), all);
    assert.deepEqual(loops.read(loops.write(all, capture)), all);
  });
});

test('what the page of the capture loops would not show is refused, with its place', () => {
  for (const [from, to, why] of [
    ['# Loops', '---\na: b\n---\n\n# Loops', /nothing shows "a"/],
    ['# Loops', '# Loops\nand more', /this has to be the heading of the first loop, after ##\. The heading above has to be on one line \(4:1\)$/],
    ['## Make it\n\nFirst.', '## Make it', /this has to be a paragraph on the first loop \(7:1\)$/],
    ['4. **True up**\n   j\n', '', /the second loop has 4 steps, .* here are 3 \(26:1\)$/],
    ['**Two**\n   b', '**Two** b', /step 2 of the first loop has to start with its name in \*\*bold\*\*/],
    ['**Two**\n   b', 'Two\n   b', /step 2 of the first loop has to start with its name/],
    ['   b', '   *b*', /step 2 of the first loop can only have plain words/],
    ['   b', '   b\n\n   More.', /step 2 of the first loop can only be one paragraph/],
    ['m\n\n---', 'm\n---', /this has to be a paragraph on the third round\. A line of --- needs an empty line before it/],
    ['m\n\n---', 'm', /this has to be a line of ---, with an empty line before it/],
    ['[On](/a/)', 'On', /this has to be a link, alone in its paragraph/],
    ['\n[On](/a/)\n', '', /it ends before a link/],
    ['[On](/a/)', '[On](/a/ "Title")', /nothing shows the title of the link/],
    ['[On](/a/)', '[On](/a/)\n\nMore.', /nothing can come after the link/],
  ]) {
    assert.ok(capture.includes(from), from);
    assert.throws(() => loops.read(capture.replace(from, () => to), 'capture.mdx'), (error) => why.test(error.message) && error.message.startsWith('capture.mdx: '), to);
  }
});
