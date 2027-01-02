import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { limits, timedOf, unzip, parsed } from '../lib/artifacts.mjs';

const read = (name) => readFile(new URL(`flame/${name}`, import.meta.url), 'utf8');
const [totals, profile] = await Promise.all([read('totals.json'), read('profile.json')]);

// A zip of some files, deflated unless stored.
function zipOf(files, { stored = false } = {}) {
  const locals = [];
  const central = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const plain = Buffer.from(text);
    const data = stored ? plain : deflateRawSync(plain);
    const head = (size, signature, shift) => {
      const out = Buffer.alloc(size);
      out.writeUInt32LE(signature, 0);
      out.writeUInt16LE(stored ? 0 : 8, 8 + shift);
      out.writeUInt32LE(crc32(plain), 14 + shift);
      out.writeUInt32LE(data.length, 18 + shift);
      out.writeUInt32LE(plain.length, 22 + shift);
      out.writeUInt16LE(Buffer.byteLength(name), 26 + shift);
      return out;
    };
    const entry = head(46, 0x02014b50, 2);
    entry.writeUInt32LE(at, 42);
    central.push(entry, Buffer.from(name));
    locals.push(head(30, 0x04034b50, 0), Buffer.from(name), data);
    at += 30 + Buffer.byteLength(name) + data.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...locals, directory, end]);
}

const serve = async (t, handler) => {
  const server = createServer(handler).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${server.address().port}`;
};

const commit = 'a'.repeat(40);
const source = { name: 'a', repo: 'o/a', tag: 'v1.0.0', commit };
const runs = [
  { id: 9, head_branch: 'topic', event: 'push' },
  { id: 8, head_branch: 'main', event: 'pull_request' },
  { id: 7, head_branch: 'main', event: 'push', run_started_at: '2027-01-01T10:00:00Z', updated_at: '2027-01-01T10:12:00Z' },
];

/**
 * A stand-in for GitHub's API and the other host that it sends a download on to. `odd` answers a request in its own way.
 */
async function github(t, odd = () => false) {
  const asked = [];
  const stored = [];
  const files = { timings: zipOf({ 'folded.txt': 'x', 'totals.json': totals }), profile: zipOf({ 'profile.json': profile }) };
  const store = await serve(t, (req, res) => {
    stored.push(req.headers.authorization);
    res.end(files[req.url.slice(1)]);
  });
  const api = await serve(t, (req, res) => {
    asked.push(req.url);
    assert.equal(req.headers.authorization, 'Bearer secret');
    const url = new URL(req.url, 'http://api');
    if (odd(url, res)) return;
    const json = (value) => res.end(JSON.stringify(value));
    const [, workflow] = url.pathname.match(/workflows\/(\w+)\.yml\/runs$/) ?? [];
    if (workflow) return json({ workflow_runs: runs });
    const kind = url.searchParams.get('name');
    if (kind) return json({ artifacts: [{ id: kind === 'timings' ? 1 : 2, name: kind, expired: false }] });
    const [, id] = url.pathname.match(/artifacts\/(\d)\/zip$/) ?? [];
    res.writeHead(302, { location: `${store}/${id === '1' ? 'timings' : 'profile'}` }).end();
  });
  return { api, asked, stored, files };
}

async function build(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'flame-'));
  t.after(() => rm(dir, { recursive: true }));
  const log = [];
  return {
    log,
    run: (options, sources = [source]) =>
      timedOf(sources, {
        token: 'secret',
        cache: path.join(dir, 'flame'),
        file: path.join(dir, 'flame.json'),
        log: (line) => log.push(line),
        ...options,
      }),
    index: async () => JSON.parse(await readFile(path.join(dir, 'flame.json'), 'utf8')),
    dir,
  };
}

const states = ([{ timings, profile }]) => [timings.state, profile.state];

test('the data of the run of main is fetched once, and the token stays with GitHub', async (t) => {
  const { api, asked, stored } = await github(t);
  const { run, index } = await build(t);
  const first = await run({ api });
  assert.deepEqual(states(first), ['ok', 'ok']);
  const { timings } = first[0];
  assert.deepEqual([timings.url, timings.seconds], ['https://github.com/o/a/actions/runs/7', 720]);
  assert.equal(timings.data.tree.seconds, 10);
  assert.ok(asked.includes(`/repos/o/a/actions/workflows/ci.yml/runs?head_sha=${commit}&status=success&per_page=50`));
  assert.ok(asked.includes('/repos/o/a/actions/runs/7/artifacts?name=profile'));
  assert.deepEqual(stored, [undefined, undefined]);
  assert.deepEqual(await index(), first);

  const requests = asked.length;
  assert.deepEqual(await run({ api }), first);
  assert.deepEqual(await run({ api, token: undefined }), first);
  assert.equal(asked.length, requests);

  assert.deepEqual(states(await run({ api }, [{ ...source, commit: 'b'.repeat(40) }])), ['ok', 'ok']);
  assert.equal(asked.length, 2 * requests);
});

test('a run on the tag of the release makes its data again', async (t) => {
  const { api } = await github(t, (url, res) => {
    if (!url.pathname.endsWith('/runs')) return false;
    res.end(JSON.stringify({ workflow_runs: [{ ...runs[2], head_branch: 'v1.0.0', event: 'workflow_dispatch' }] }));
    return true;
  });
  assert.deepEqual(states(await (await build(t)).run({ api })), ['ok', 'ok']);
});

test('without a token nothing is asked, and a project without a commit is none', async (t) => {
  const { api, asked } = await github(t);
  const { run } = await build(t);
  const sources = [source, { name: 'b', repo: 'o/b', tag: 'main', commit: 'refs/heads/main' }, { name: 'c', repo: 'o/c' }];
  const found = await run({ api, token: '' }, sources);
  assert.deepEqual([found.length, states(found), asked], [1, ['no-token', 'no-token'], []]);
});

const answer = (status, body) => (url, res) => {
  res.writeHead(status).end(body);
  return true;
};
const onZip = (act) => (url, res) => url.pathname.endsWith('/zip') && (act(res), true);
const inZip = (files) => onZip((res) => res.end(zipOf(files)));
const artifacts = (list) => (url, res) =>
  url.searchParams.has('name') && (res.end(JSON.stringify({ artifacts: list })), true);
const both = (state) => [state, state];

for (const [what, odd, expected] of [
  ['no run of the commit', answer(200, '{"workflow_runs":[]}'), both('gone')],
  ['no such workflow', answer(404, ''), both('gone')],
  ['no artifact', artifacts([]), both('gone')],
  ['an expired artifact', artifacts([{ id: 1, name: 'timings', expired: true }]), both('gone')],
  ['a download that is gone', onZip((res) => res.writeHead(410).end()), both('gone')],
  ['a token that GitHub refuses', answer(403, ''), both('refused')],
  ['a failing server', answer(502, ''), both('unreachable')],
  ['an answer that is cut off', (url, res) => (res.write('{"work', () => res.destroy()), true), both('unreachable')],
  ['a zip that is cut off', onZip((res) => res.write('PK', () => res.destroy())), both('unreachable')],
  ['a zip too large', onZip((res) => res.end(Buffer.alloc(limits.zip + 1))), both('large')],
  ['an answer that is no JSON', answer(200, '<html>'), both('broken')],
  ['what is no zip', onZip((res) => res.end('nothing')), both('broken')],
  ['a zip without the file', inZip({ 'other.json': totals }), both('broken')],
  ['a file that is no JSON', inZip({ 'totals.json': '{', 'profile.json': '[' }), both('broken')],
  [
    'an older form of the file',
    inZip({ 'totals.json': totals.replace('"version": 2', '"version": 1'), 'profile.json': totals }),
    both('broken'),
  ],
  [
    'a bar without a time',
    inZip({ 'totals.json': totals.replace('"seconds": 2}', '"seconds": "2"}'), 'profile.json': profile }),
    ['broken', 'ok'],
  ],
]) {
  test(`${what} is told and not kept`, async (t) => {
    const bad = await github(t, odd);
    const good = await github(t);
    const { run, log } = await build(t);
    assert.deepEqual(states(await run({ api: bad.api })), expected);
    assert.equal(log.length, expected.filter((state) => state !== 'ok').length);
    assert.match(log[0], new RegExp(`^o/a v1\\.0\\.0 timings: ${expected[0]}`));
    assert.doesNotMatch(log.join(), /secret/);
    // A build without a token says the same.
    assert.deepEqual(states(await run({ api: bad.api, token: undefined })), expected);
    assert.deepEqual(states(await run({ api: good.api })), ['ok', 'ok']);
  });
}

test('a server that does not answer is given up on', async (t) => {
  const api = await serve(t, () => {});
  assert.deepEqual(states(await (await build(t)).run({ api, timeout: 50 })), both('unreachable'));
});

test('no network at all is no error', async (t) => {
  assert.deepEqual(states(await (await build(t)).run({ api: 'http://127.0.0.1:1' })), both('unreachable'));
});

test('a zip gives a file of it, stored or deflated, up to a size', () => {
  for (const stored of [false, true]) {
    const zip = zipOf({ 'a.txt': 'first', 'b.txt': 'second' }, { stored });
    assert.equal(unzip(zip, 'b.txt', 6).toString(), 'second');
    assert.throws(() => unzip(zip, 'b.txt', 5), { state: 'large' });
  }
});

test('a CPU profile of half a million calls is taken', () => {
  const children = Array.from({ length: 500_000 }, () => ({ name: 'f', kind: 'function', seconds: 0 }));
  const text = JSON.stringify({ kind: 'profile', version: 1, tree: { name: 'tests', kind: 'run', seconds: 1, children } });
  assert.equal(parsed(text, 'profile').tree.children.length, children.length);
});
