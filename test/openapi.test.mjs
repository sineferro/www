import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commandOf, deref, hasMembers, refusalOf, rulesOf, sample, typeOf, variantsOf } from '../src/openapi.ts';

const text = { type: 'string' };
const json = (schema, example) => ({ content: { 'application/json': { schema, example } } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const reasons = { ...ref('Reason'), properties: { reason: { enum: ['past'] } } };
const spec = {
  components: {
    schemas: {
      Move: {
        type: 'object',
        properties: { link: text, to: text, loss: { type: 'number' }, at: text, after: text },
        required: ['link'],
        oneOf: [{ required: ['to'] }, { required: ['loss'] }],
        not: { required: ['at', 'after'] },
      },
      Reason: { type: 'object', description: 'Old.', properties: { reason: { type: 'string', description: 'Why.' }, by: text } },
      Empty: { type: 'object', properties: {} },
    },
    securitySchemes: { token: { type: 'http' } },
  },
  paths: {
    '/move': { post: { operationId: 'move', requestBody: json(ref('Move'), { link: "it's", to: ['a', 1] }), responses: { 400: json(reasons) } } },
    '/load': { put: { operationId: 'load', requestBody: json({}), responses: { default: json(ref('Reason')) } } },
    '/n/{name}': {
      get: {
        operationId: 'read',
        parameters: [
          { name: 'name', in: 'path', required: true, schema: text },
          { name: 'of', in: 'query', required: true, schema: { enum: ['a b', 'c'] } },
          { name: 'max', in: 'query', schema: text },
        ],
        responses: { 200: json(ref('Empty')) },
      },
      post: { operationId: 'again', parameters: [{ name: 'name', in: 'path', example: 'n1', schema: text }], responses: {} },
      delete: { operationId: 'drop', parameters: [{ name: 'name', in: 'path', schema: text }], responses: {} },
    },
  },
};

for (const [id, want] of [
  ['move', `curl -s -H "$AUTH" -d '{"link": "it'\\''s", "to": ["a", 1]}' $O/move`],
  ['load', 'curl -s -X PUT -H "$AUTH" --data-binary @snap.json $O/load'],
  ['read', 'curl -s -H "$AUTH" "$O/n/NAME?of=a%20b"'],
  ['again', 'curl -s -X POST -H "$AUTH" $O/n/n1'],
  ['drop', 'curl -s -X DELETE -H "$AUTH" $O/n/NAME'],
]) {
  test(`the command of ${id}`, () => assert.equal(commandOf(spec, id), want));
}

test('a command for an API over a socket names the socket, and no token where there is none', () => {
  const over = { ...spec, components: { ...spec.components, securitySchemes: undefined }, 'x-socket': 'PATH' };
  assert.equal(commandOf(over, 'drop'), 'curl -s -X DELETE --unix-socket "$S" $O/n/NAME');
});

test('what stands beside a reference adds to it', () => {
  const { description, properties } = deref(spec, { ...reasons, description: 'New.' });
  assert.equal(description, 'New.');
  assert.deepEqual(properties, { reason: { type: 'string', description: 'Why.', enum: ['past'] }, by: text });
});

test('choices without members of their own are rules, not kinds', () => {
  assert.deepEqual(variantsOf(spec, ref('Move')).map(({ properties }) => Object.keys(properties)), [['link', 'to', 'loss', 'at', 'after']]);
  assert.deepEqual(rulesOf(spec, ref('Move')), [
    { words: 'Exactly one of', names: ['to', 'loss'] },
    { words: 'Not together:', names: ['at', 'after'] },
  ]);
  assert.deepEqual(sample(spec, ref('Move')), { link: '<link>', to: '<to>' });
});

test('choices with members are kinds', () => {
  const schema = { anyOf: [ref('Reason'), ref('Empty')] };
  assert.deepEqual(variantsOf(spec, schema).map(({ properties }) => Object.keys(properties)), [['reason', 'by'], []]);
  assert.deepEqual(rulesOf(spec, schema), []);
});

test('an object with any names has the members of its values', () => {
  const map = { type: 'object', additionalProperties: ref('Reason') };
  assert.equal(hasMembers(spec, map), true);
  assert.equal(typeOf(spec, map), 'object of objects');
  assert.equal(hasMembers(spec, { type: 'object', additionalProperties: {} }), false);
});

test('a list of fixed values', () => {
  assert.equal(typeOf(spec, { type: 'array', items: { enum: ['a', 'b'] } }), 'list, each one of');
  assert.equal(typeOf(spec, { const: 'a' }), 'always');
});

test('the body of refusals is shown where they have one alone', () => {
  assert.deepEqual(refusalOf(spec), ref('Reason'));
  const paths = { ...spec.paths, '/x': { get: { operationId: 'x', responses: { 404: json(ref('Empty')) } } } };
  assert.equal(refusalOf({ ...spec, paths }), undefined);
});
