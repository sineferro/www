import { readFileSync } from 'node:fs';
import path from 'node:path';

// The release and its commit of each project that has one, by its repo.
export function pinsOf(text) {
  const pins = new Map();
  for (const line of text.split('\n').filter((line) => /^\s*-?\s*uses:/.test(line))) {
    const [, repo, commit, tag] = line.match(/uses: ([\w.-]+\/[\w.-]+)@([0-9a-f]{40}) # (\S+)$/) ?? [];
    if (!repo) throw new Error(`releases/action.yml: "${line.trim()}" is not "uses: OWNER/REPO@FULL-COMMIT # TAG"`);
    if (pins.has(repo)) throw new Error(`releases/action.yml has ${repo} twice`);
    pins.set(repo, { tag, commit });
  }
  return pins;
}

// Each project with its release. One without is not released yet.
export function withReleases(sources, pins) {
  for (const repo of pins.keys()) {
    if (!sources.some((source) => source.repo === repo)) throw new Error(`${repo} is in releases/action.yml and not in sources.json`);
  }
  return sources.map((source) => ({ ...source, ...(pins.get(source.repo) ?? { unreleased: true }) }));
}

/**
 * npm runs every script in the root of the repository.
 * @returns {{ repo: string, base: string, license: string, except?: string, tag?: string, unreleased?: boolean }[]}
 */
export const readSources = () =>
  withReleases(JSON.parse(readFileSync('sources.json', 'utf8')), pinsOf(readFileSync('releases/action.yml', 'utf8')));

// The directories LOCAL_DOCS names, such as tyto=../tyto,qemu-build=../qemu-build, by the repo each stands in for.
export function localTrees(value, sources) {
  const repos = new Map(sources.map(({ repo }) => [repo.split('/')[1], repo]));
  const pairs = (value || '').split(',').filter(Boolean).map((pair) => {
    const [name, ...rest] = pair.split('=');
    const dir = rest.join('=');
    if (!repos.has(name) || !dir) {
      throw new Error(`LOCAL_DOCS: ${pair} is not <project>=<directory>, for a project in sources.json`);
    }
    return [repos.get(name), path.resolve(dir)];
  });
  return new Map(pairs);
}

// Whether the build has the project's docs: there is nothing to fetch of one that is not released.
export function hasDocs({ repo, unreleased }, local) {
  return !unreleased || local.has(repo);
}

/**
 * The version that links to a project's files on GitHub lead to.
 * @param {{ tag?: string, unreleased?: boolean }} source
 */
export function refOf({ unreleased, tag }) {
  return unreleased ? 'main' : tag;
}
