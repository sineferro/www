import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiDocument, apiPage, callsOf, notesOf, prefixOf } from '../lib/api.mjs';

const guide = `# Guide

| Path | Answers |
|---|---|
| \`protocol/faults\` | the faults, see [serve.md](serve.md) and [below](#faults) |

| Act | Body | Answers | On |
|---|---|---|---|
| \`clock-advance\` | \`{"by": "90s"}\`, a duration | 200 | any node |
| \`pins-set\` | \`{"path", "value"}\` | 204 | modelled, a part |
| \`pins-clear\` | the same without \`value\` | 200, the pins | the same |

| Status | Means |
|---|---|
| \`400\` | refused |
`;
const op = (operationId) => ({
  post: { operationId, requestBody: { content: { 'application/json': { schema: {} } } }, responses: { 200: { description: 'OK' } } },
});
const spec = {
  paths: {
    '/a': op('protocol-faults'), '/b': op('clock-advance'), '/c': op('pins-set'),
    '/d': op('extra'), '/e': op('pins-clear'),
  },
};
const source = {
  repo: 'o/r',
  tag: 'v1',
  base: 'r',
  api: {
    title: 'Some API',
    spec: 'docs/reference/some-api.json', guide: 'docs/guides/op.md', about: 'explains.',
    notes: { extra: { On: 'modelled' } },
    groups: { Clock: ['clock'], Faults: ['protocol', 'pins'] },
  },
};
const titles = new Map([
  ['docs/guides/op.md', 'Guide'],
  ['docs/guides/serve.md', 'Serve'],
]);
const joined = apiDocument(spec, guide, source, titles);
const page = apiPage(joined, source);
const callOf = (document, id) => callsOf(document).find(({ operationId }) => operationId === id);

test('notes come from the tables of calls only', () => {
  const notes = notesOf(guide);
  assert.deepEqual([...notes.keys()], ['protocol-faults', 'clock-advance', 'pins-set', 'pins-clear']);
  assert.deepEqual(notes.get('pins-set'), { Body: '`{"path", "value"}`', Answers: '204', On: 'modelled, a part' });
});

test('a path is known without its query', () => {
  const notes = notesOf('| Path | Answers |\n|---|---|\n| `machine/changes?after=7` | the changes |\n');
  assert.deepEqual([...notes.keys()], ['machine-changes']);
});

test('a cell that means the row above says so', () => {
  const { Body, On } = notesOf(guide).get('pins-clear');
  assert.equal(Body, 'the same as `pins-set` without `value`');
  assert.equal(On, 'modelled, a part');
});

test('every call is on the page once, in its group, and one of no group under Other', () => {
  const order = [...page.matchAll(/^## (.*)|<ApiCall api="[^"]*" id="([^"]*)"/gm)].map((m) => m[1] ?? m[2]);
  assert.deepEqual(order, ['Clock', 'clock-advance', 'Faults', 'protocol-faults', 'pins-set', 'pins-clear', 'Other', 'extra']);
});

test('a body that is whole JSON is an example', () => {
  const exampleOf = (id) => callOf(joined, id).requestBody.content['application/json'].example;
  assert.deepEqual(exampleOf('clock-advance'), { by: '90s' });
  assert.equal(exampleOf('pins-set'), undefined);
});

test('notes read on their own', () => {
  assert.match(callOf(joined, 'protocol-faults').responses[200].description, /^The faults, see/);
  assert.equal(callOf(joined, 'pins-set').description, 'Available on: a node served with `--platform`, a part');
  assert.equal(callOf(joined, 'clock-advance').responses[200].description, 'OK');
  assert.equal(callOf(joined, 'pins-clear').responses[200].description, 'The pins');
});

test('links of the guide lead to pages', () => {
  const { description } = callOf(joined, 'protocol-faults').responses[200];
  assert.match(description, /\[Serve\]\(\/r\/guides\/serve\/\)/);
  assert.match(description, /\[below\]\(\/r\/guides\/op\/#faults\)/);
  assert.equal(joined.info.description, '[Guide](/r/guides/op/) explains.');
});

test('a call that only one of the two has is an error', () => {
  const join = (text) => () => apiDocument(spec, text, source, titles);
  assert.throws(join(guide.replace('pins-set', 'pins-put')), /same calls: pins-set, pins-put$/);
  assert.throws(join(guide.replace('| Act |', '| Call |')), /same calls: clock-advance/);
});

const own = {
  info: { description: 'See [the guide](../guides/op.md#acts)\nand [the source](../../go.mod).' },
  tags: [{ name: 'notes', description: 'Texts.' }, { name: 'Empty' }, { name: 'Site' }],
  paths: {
    '/v0/a': { get: { operationId: 'all', summary: 'Everything', tags: ['Site'], responses: {} } },
    '/v0/notes/{name}': {
      delete: { operationId: 'notes-delete', summary: 'Drop', tags: ['notes'], responses: {} },
      get: { operationId: 'notes', summary: 'Read', tags: ['notes'], responses: {} },
    },
    '/v0/z': { get: { operationId: 'last', summary: 'Last', tags: ['Undeclared'], responses: {} } },
  },
  components: { securitySchemes: { key: { type: 'http', scheme: 'basic', description: 'The file has it.' } } },
};
const alone = { ...source, api: { title: 'UFM API', spec: source.api.spec, address: 'http://h:1', token: '$T' } };
const document = apiDocument(own, undefined, alone, titles);

test('a document with words of its own needs no guide, and does not take one', () => {
  assert.deepEqual(callOf(document, 'notes'), own.paths['/v0/notes/{name}'].get);
  assert.deepEqual(apiDocument(own, guide, { ...alone, api: { ...source.api, ...alone.api } }, titles), document);
});

test('sections are the tags in their order, and then those that are not declared', () => {
  const order = [...apiPage(document, alone).matchAll(/^## (.*)|<ApiCall api="r\/reference\/some-api" id="([^"]*)"/gm)];
  // The space in the first heading keeps its id from being that of the call.
  assert.deepEqual(order.map((m) => m[1] ?? m[2]), ['Notes&#32;', 'notes', 'notes-delete', 'Site', 'all', 'Undeclared', 'last']);
});

test('the address and the header of the commands come from the document and the source', () => {
  const text = apiPage(document, alone);
  assert.match(text, /^O=http:\/\/h:1\/v0\nAUTH="Authorization: Basic \$T"$/m);
  assert.match(text, /^description: "Every call of the UFM API,/m);
  assert.deepEqual(Object.keys(document.paths), ['/a', '/notes/{name}', '/z']);
  assert.doesNotMatch(apiPage({ ...document, components: {} }, alone), /AUTH/);
});

test('the page of an API over a socket begins with its path', () => {
  const over = apiDocument(own, undefined, { ...alone, api: { ...alone.api, socket: 'PATH' } }, titles);
  const text = apiPage({ ...over, components: {} }, alone);
  assert.match(text, /set the path of the socket and the address:\n\n```sh\nS=PATH\nO=http:\/\/h:1\/v0\n```/);
});

test('links in the document lead to pages, or to the files of its version', () => {
  assert.equal(document.info.description, 'See [the guide](/r/guides/op/#acts)\nand [the source](https://github.com/o/r/blob/v1/go.mod).');
});

test('an example is left as it is', () => {
  const body = { content: { 'application/json': { example: { description: '[a](../guides/op.md)' } } } };
  const paths = { '/a': { post: { operationId: 'a', summary: 'A', tags: ['A'], requestBody: body, responses: {} } } };
  assert.deepEqual(callOf(apiDocument({ paths }, undefined, alone, titles), 'a').requestBody, body);
});

test('a call without a summary or a tag is an error where there is no guide', () => {
  assert.throws(() => apiDocument(spec, undefined, alone, titles), /no summary or no tag of protocol-faults, clock-advance/);
});

test('what all paths begin with is whole segments, and no parameter', () => {
  assert.equal(prefixOf(['/v0/facts/bus', '/v0/facts-x']), '/v0');
  assert.equal(prefixOf(['/v0/a/{id}/b', '/v0/a/{id}/c']), '/v0/a');
  assert.equal(prefixOf(['/a', '/b']), '');
  assert.equal(prefixOf(['/v0/a']), '/v0');
});
