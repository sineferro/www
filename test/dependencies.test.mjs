import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { dependenciesOf, readGo, readImages, readModule } from '../lib/dependencies.mjs';

test('the imports of a Go file are read in each form, and nothing that only looks like one', () => {
  const text = `// import "no/comment"
/* import "no/block" */
package one // import "no/canonical"

import "a"
import ( // "no/inside"
	"b"; "c"
	x "d/v2"
	. "e"
	_ \`f\`
)
import y "g"; import "h"

const s = \`
import "no/string"
\`
`;
  assert.deepEqual(readGo(text), { name: 'one', imports: ['a', 'b', 'c', 'd/v2', 'e', 'f', 'g', 'h'] });
  assert.deepEqual(readGo('package main\n\nfunc main() {}\n'), { name: 'main', imports: [] });
  assert.deepEqual(readGo('package main\n\nimport ()\n\nvar x = "no"\n'), { name: 'main', imports: [] });
});

test('go.mod has what is required, with its line, and not what is indirect or replaced', () => {
  const { module, requires } = readModule(`module github.com/o/a

go 1.27

require github.com/o/b v0.1.0

require (
	github.com/o/c v0.2.0
	github.com/o/d v0.3.0 // indirect
)

replace github.com/o/e v0.4.0 => github.com/o/f v0.5.0
`);
  assert.equal(module, 'github.com/o/a');
  assert.deepEqual(
    [...requires],
    [
      ['github.com/o/b', { version: 'v0.1.0', line: 5 }],
      ['github.com/o/c', { version: 'v0.2.0', line: 8 }],
    ],
  );
});

const names = ['site', 'node', 'emu', 'net'];
const images = (name, ...lines) =>
  readImages(name, lines.join('\n'), 'o', names).map(({ to, kind, version, line }) => [to, kind, version, line]);

test('a Dockerfile says what is in the image, by an image or by a source, and a label or a comment says nothing', () => {
  assert.deepEqual(
    images(
      'images/Dockerfile',
      '# FROM ghcr.io/o/net:v1',
      'ARG NODE=v0.2.0',
      'ARG NET',
      'ADD --keep-git-dir=true https://github.com/o/node.git#${NODE} /',
      'ADD https://github.com/o/net.git#${NET:?say-it} /',
      'FROM ghcr.io/o/emu:11.2.0-o-5@sha256:00 AS os',
      'LABEL source="https://github.com/o/node.git#v9"',
      'FROM ghcr.io/other/node:v3',
    ),
    [
      ['node', 'holds', 'v0.2.0', 4],
      ['net', 'holds', undefined, 5],
      ['emu', 'holds', '11.2.0-o-5', 6],
    ],
  );
});

test('another file says what is started: an image, one made of it, or a download', () => {
  assert.deepEqual(
    images(
      'compose.yaml',
      '    image: ${NODE:-ghcr.io/o/node:v0.2.0}',
      '    image: ghcr.io/o/site-guest:v0.6.0',
      '      FROM: https://github.com/o/net/releases/download',
      '    # image: ghcr.io/o/emu:v1',
      '    see: https://github.com/o/emu/issues',
      '    image: ghcr.io/o/nodes:v1',
    ),
    [
      ['node', 'starts', 'v0.2.0', 1],
      ['site', 'starts', 'v0.6.0', 2],
      ['net', 'starts', undefined, 3],
    ],
  );
});

async function trees(t, files) {
  const dir = await mkdtemp(path.join(tmpdir(), 'dependencies-'));
  t.after(() => rm(dir, { recursive: true }));
  for (const [file, text] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await writeFile(path.join(dir, file), text);
  }
  return [...new Set(Object.keys(files).map((file) => file.split('/')[0]))].map((name) => ({
    source: { name, repo: `o/${name}`, tag: 'v1' },
    tree: path.join(dir, name),
  }));
}
const go = (name, ...imports) => `package ${name}\n${imports.map((one) => `import "${one}"\n`).join('')}`;

test('the packages of a project are those of its program and its tools, without tests and other modules', async (t) => {
  const { projects, uses } = await dependenciesOf(
    await trees(t, {
      'site/go.mod': 'module github.com/o/site\nrequire github.com/o/lib v0.1.0\n',
      'site/main.go': go('main', 'fmt', 'github.com/o/site/fleet', 'github.com/o/lib/clock'),
      'site/fleet/fleet.go': go('fleet', 'github.com/o/lib/clock', 'github.com/o/library'),
      'site/fleet/fleet_test.go': go('fleet', 'github.com/o/lib/clock/clocktest'),
      'site/fleet/tool.go': `//go:build ignore\n\n${go('main', 'github.com/o/lib/tool')}`,
      'site/fleet/testdata/x.go': go('x', 'github.com/o/lib/x'),
      'site/_old/old.go': go('old', 'github.com/o/lib/old'),
      'site/clients/go.mod': 'module github.com/o/site/clients\n',
      'site/clients/clients.go': go('clients', 'github.com/o/lib/clients'),
      'site/images/Dockerfile': 'FROM ghcr.io/o/emu:v3\n',
      'site/.github/workflows/unit.yml': 'image: ghcr.io/o/lib:v1\n',
      'site/docs/lab.yaml': 'image: ghcr.io/o/lib:v1\n',
      'site/compose.yaml': 'image: ghcr.io/o/site:v1\nother: ghcr.io/o/emu:v2\nagain: ghcr.io/o/emu:v2\n',
      'lib/go.mod': 'module github.com/o/lib\n',
      'lib/clock/clock.go': go('clock', 'time'),
      'emu/build.sh': '',
    }),
  );
  assert.deepEqual(
    projects.map(({ name, packages }) => [name, packages]),
    [
      [
        'site',
        [
          { path: '', main: true, imports: ['fleet'] },
          { path: 'fleet', main: false, imports: [] },
        ],
      ],
      ['lib', [{ path: 'clock', main: false, imports: [] }]],
      ['emu', []],
    ],
  );
  assert.deepEqual(uses, [
    {
      from: 'site',
      to: 'lib',
      kind: 'imports',
      version: 'v0.1.0',
      at: ['go.mod#L2'],
      packages: [{ path: 'clock', by: ['', 'fleet'] }],
    },
    { from: 'site', to: 'emu', kind: 'starts', version: 'v2', at: ['compose.yaml#L2', 'compose.yaml#L3'], packages: [] },
    { from: 'site', to: 'emu', kind: 'holds', version: 'v3', at: ['images/Dockerfile#L1'], packages: [] },
  ]);
});

test('an import of a project that go.mod does not require is an error', async (t) => {
  const some = await trees(t, {
    'site/go.mod': 'module github.com/o/site\n',
    'site/a.go': go('main', 'github.com/o/lib'),
    'lib/go.mod': '',
  });
  await assert.rejects(dependenciesOf(some), /o\/site imports github\.com\/o\/lib, which its go\.mod does not require/);
});
