// What the projects use of one another, read from the files that say so: go.mod and the import statements, Dockerfiles, and
// the files that name the images a project starts. scripts/sync.mjs writes it down for the pages in dependencies/.
import { existsSync, readFileSync } from 'node:fs';
import { glob, readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * @typedef {'imports' | 'holds' | 'starts'} Kind
 * @typedef {{ path: string, main: boolean, imports: string[] }} Package a Go package, by its directory, and '' is the root
 * @typedef {{ path: string, by: string[] }} Import a package of the other project, and the packages here that import it
 * @typedef {{ from: string, to: string, kind: Kind, version?: string, at: string[], packages: Import[] }} Use
 * @typedef {{ name: string, repo: string, tag?: string, packages: Package[] }} Part
 * @typedef {{ projects: Part[], uses: Use[] }} Dependencies
 */

export const file = '.cache/dependencies.json';

/** @returns {Dependencies} */
export const readDependencies = () => JSON.parse(readFileSync(file, 'utf8'));

// The import paths of a Go file, and the name of its package. Imports come before all else in a file, so what looks like one in
// a string further down is none.
export function readGo(text) {
  const token = /\s+|\/\/[^\n]*|\/\*[^]*?\*\/|"[^"\n]*"|`[^`]*`|[\p{L}_][\p{L}\p{N}_]*|[^]/uy;
  const words = [];
  for (const [word] of text.matchAll(new RegExp(token.source, 'gu'))) {
    if (!/^(\s|\/\/|\/\*)/.test(word)) words.push(word);
  }
  const imports = [];
  let at = words[0] === 'package' ? 2 : words.length;
  const isPath = (word) => /^["`]/.test(word ?? '');
  const one = () => {
    while (at < words.length && !isPath(words[at])) at += 1; // a name, a dot or an underscore
    imports.push(words[at++].slice(1, -1));
  };
  for (;;) {
    while (words[at] === ';') at += 1;
    if (words[at] !== 'import') return { name: words[1], imports };
    at += 1;
    if (words[at] !== '(') one();
    else for (at += 1; words[at] !== ')'; words[at] === ';' && (at += 1)) one();
    if (words[at] === ')') at += 1;
  }
}

// The modules that go.mod requires, with their versions and the line of each. What is only indirect is not its own.
export function readModule(text) {
  const requires = new Map();
  text.split('\n').forEach((line, i) => {
    const [, module, version, rest] = line.match(/^\s*(?:require\s+)?([\w.-]+\.[\w-]+\/\S+)\s+(v\S+)(.*)$/) ?? [];
    if (module && !rest.includes('// indirect') && !rest.includes('=>')) requires.set(module, { version, line: i + 1 });
  });
  return { module: text.match(/^module\s+(\S+)/m)?.[1], requires };
}

/**
 * What a Dockerfile puts into its image, or what another file has started: each project of the owner that the lines name.
 * @param {string} name of the file
 * @returns {{ to: string, kind: Kind, version?: string, line: number }[]}
 */
export function readImages(name, text, owner, names) {
  const docker = /^Dockerfile|\.Dockerfile$/.test(path.basename(name));
  const defaults = new Map([...text.matchAll(/^ARG\s+(\w+)=(\S+)/gm)].map((found) => [found[1], found[2]]));
  const named = new RegExp(
    `(?:ghcr\\.io/${owner}/([\\w-]+)(?::([\\w.-]+))?|github\\.com/${owner}/([\\w-]+)(?:\\.git#(\\S+)|/releases/download))`,
    'g',
  );
  return text.split('\n').flatMap((line, i) => {
    if (/^\s*#/.test(line) || (docker && !/^\s*(FROM|ADD|COPY)\s/.test(line))) return [];
    const whole = docker ? line.replace(/\$\{(\w+)\}/g, (as, arg) => defaults.get(arg) ?? as) : line;
    return [...whole.matchAll(named)].flatMap(([, image, tag, repo, ref]) => {
      // An image such as parliament-relay is one of parliament's.
      const to = names
        .filter((one) => (image ?? repo) === one || image?.startsWith(`${one}-`))
        .sort((a, b) => b.length - a.length)[0];
      const version = [tag, ref].find((one) => /^v?\d/.test(one ?? ''));
      return to ? [{ to, kind: docker ? 'holds' : 'starts', version, line: i + 1 }] : [];
    });
  });
}

const under = (dir, file) => dir === '.' || file === dir || file.startsWith(`${dir}/`);

/** @returns {Promise<(Package & { outside: string[] })[]>} */
async function packagesOf(tree, module) {
  const files = await Array.fromAsync(
    glob('**/*.go', { cwd: tree, exclude: (name) => /^([._].*|testdata|vendor|node_modules)$/.test(path.basename(name)) }),
  );
  const others = (await Array.fromAsync(glob('**/go.mod', { cwd: tree }))).map(path.dirname).filter((dir) => dir !== '.');
  const packages = new Map();
  for (const file of files.sort()) {
    if (/(^|\/)([._][^/]*|testdata|vendor)\//.test(file) || file.endsWith('_test.go') || others.some((dir) => under(dir, file)))
      continue;
    const text = await readFile(path.join(tree, file), 'utf8');
    if (/^\/\/go:build ignore\s*$/m.test(text)) continue;
    const { name, imports } = readGo(text);
    const dir = path.dirname(file) === '.' ? '' : path.dirname(file);
    const found = packages.get(dir) ?? { path: dir, main: name === 'main', all: new Set() };
    for (const one of imports) found.all.add(one);
    packages.set(dir, found);
  }
  return [...packages.values()]
    .sort((a, b) => (a.path < b.path ? -1 : 1))
    .map(({ path, main, all }) => {
      const own = [...all].filter((one) => under(module, one)).map((one) => one.slice(module.length + 1));
      return { path, main, imports: own.sort(), outside: [...all].filter((one) => !under(module, one)) };
    });
}

/**
 * @param {{ source: { name: string, repo: string, tag?: string }, tree: string }[]} trees
 * @returns {Promise<Dependencies>}
 */
export async function dependenciesOf(trees) {
  const names = trees.map(({ source }) => source.name);
  const projects = [];
  const uses = [];
  for (const { source, tree } of trees) {
    const { name, repo, tag } = source;
    const [owner] = repo.split('/');
    const part = { name, repo, tag, packages: [] };
    projects.push(part);
    if (existsSync(path.join(tree, 'go.mod'))) {
      const { module, requires } = readModule(await readFile(path.join(tree, 'go.mod'), 'utf8'));
      const packages = await packagesOf(tree, module);
      part.packages = packages.map(({ outside, ...own }) => own);
      for (const to of names.filter((one) => one !== name)) {
        const other = `github.com/${owner}/${to}`;
        const by = new Map();
        for (const { path, outside } of packages) {
          for (const one of outside.filter((one) => under(other, one))) by.set(one, [...(by.get(one) ?? []), path]);
        }
        const required = requires.get(other);
        if (by.size > 0 && !required) throw new Error(`${repo} imports ${other}, which its go.mod does not require`);
        if (!required) continue;
        const imported = [...by].sort().map(([one, by]) => ({ path: one.slice(other.length + 1), by }));
        uses.push({
          from: name,
          to,
          kind: 'imports',
          version: required.version,
          at: [`go.mod#L${required.line}`],
          packages: imported,
        });
      }
    }
    const files = await Array.fromAsync(glob('**/{Dockerfile*,*.Dockerfile,*.yaml,*.yml,*.env}', { cwd: tree }));
    for (const file of files.sort()) {
      // Those are of tests and texts, and not of what is given out.
      if (/(^|\/)(\.[^/]*|testdata|docs)\//.test(file)) continue;
      for (const { to, kind, version, line } of readImages(file, await readFile(path.join(tree, file), 'utf8'), owner, names)) {
        if (to === name) continue;
        const known = uses.find((use) => use.from === name && use.to === to && use.kind === kind);
        const use = known ?? { from: name, to, kind, version, at: [], packages: [] };
        if (!known) uses.push(use);
        use.version ??= version;
        use.at.push(`${file}#L${line}`);
      }
    }
  }
  return { projects, uses };
}
