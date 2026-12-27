import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiDocument, apiPage, callsOf, prefixOf } from '../lib/api.mjs';

const source = { repo: 'o/r', tag: 'v1', base: 'r', api: { title: 'Some API', spec: 'docs/reference/some-api.json' } };
const titles = new Map([['docs/guides/op.md', 'Guide']]);
const callOf = (document, id) => callsOf(document).find(({ operationId }) => operationId === id);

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
const document = apiDocument(own, alone, titles);

test('a call keeps its own words', () => {
  assert.deepEqual(callOf(document, 'notes'), own.paths['/v0/notes/{name}'].get);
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
  const over = apiDocument(own, { ...alone, api: { ...alone.api, socket: 'PATH' } }, titles);
  const text = apiPage({ ...over, components: {} }, alone);
  assert.match(text, /set the path of the socket and the address:\n\n```sh\nS=PATH\nO=http:\/\/h:1\/v0\n```/);
});

test('links in the document lead to pages, or to the files of its version', () => {
  assert.equal(document.info.description, 'See [the guide](/r/guides/op/#acts)\nand [the source](https://github.com/o/r/blob/v1/go.mod).');
});

test('an example is left as it is', () => {
  const body = { content: { 'application/json': { example: { description: '[a](../guides/op.md)' } } } };
  const paths = { '/a': { post: { operationId: 'a', summary: 'A', tags: ['A'], requestBody: body, responses: {} } } };
  assert.deepEqual(callOf(apiDocument({ paths }, alone, titles), 'a').requestBody, body);
});

test('a call without a summary or a tag is an error', () => {
  const call = { operationId: 'a', summary: 'A', tags: ['A'], responses: {} };
  const of = (own) => () => apiDocument({ paths: { '/a': { post: { ...call, ...own } } } }, alone, titles);
  assert.doesNotThrow(of({}));
  for (const without of [{ summary: undefined }, { tags: undefined }, { tags: [] }]) assert.throws(of(without), /no summary or no tag of a$/);
});

test('what all paths begin with is whole segments, and no parameter', () => {
  assert.equal(prefixOf(['/v0/facts/bus', '/v0/facts-x']), '/v0');
  assert.equal(prefixOf(['/v0/a/{id}/b', '/v0/a/{id}/c']), '/v0/a');
  assert.equal(prefixOf(['/a', '/b']), '');
  assert.equal(prefixOf(['/v0/a']), '/v0');
});
