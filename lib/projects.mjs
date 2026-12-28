import { readFileSync } from 'node:fs';
import path from 'node:path';
import projects from '../projects/index.mjs';

/**
 * What the site knows of a project. Paths are of its repository, and those of `sidebar` and `moved` are of its docs.
 * @typedef {object} Project
 * @property {string} repo
 * @property {string} license
 * @property {string} [follows] the branch whose docs the site has, for a project that has no releases
 * @property {string} [except] what of it has another license
 * @property {string[]} pages the files that become pages
 * @property {Record<string, string>} titles of files whose heading does not do
 * @property {Record<string, string[]>} [moved] pages that are now another project's, by its name
 * @property {object | object[]} [api]
 * @property {NonNullable<import('@astrojs/starlight/types').StarlightUserConfig['sidebar']>} sidebar
 */

/** @typedef {Project & { name: string, tag?: string, commit?: string, unreleased?: boolean }} Released */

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

/**
 * Each project with its name and its release, or the branch that it follows. One with neither is not released yet.
 * @template {{ repo: string, follows?: string }} T
 * @param {T[]} sources
 * @param {Map<string, { tag: string, commit: string }>} pins
 * @returns {(T & { name: string, tag?: string, commit?: string, unreleased?: boolean })[]}
 */
export function withReleases(sources, pins) {
  for (const repo of pins.keys()) {
    if (!sources.some((source) => source.repo === repo)) throw new Error(`${repo} is in releases/action.yml and not in projects/`);
  }
  return sources.map((source) => {
    const branch = source.follows && { tag: source.follows, commit: `refs/heads/${source.follows}` };
    return { ...source, name: source.repo.split('/')[1], ...(pins.get(source.repo) ?? (branch || { unreleased: true })) };
  });
}

/**
 * npm runs every script in the root of the repository.
 * @returns {Released[]}
 */
export const readProjects = () => withReleases(projects, pinsOf(readFileSync('releases/action.yml', 'utf8')));

// The directories LOCAL_DOCS names, such as tyto=../tyto,qemu-build=../qemu-build, by the repo each stands in for.
export function localTrees(value, sources) {
  const repos = new Map(sources.map(({ repo }) => [repo.split('/')[1], repo]));
  const pairs = (value || '').split(',').filter(Boolean).map((pair) => {
    const [name, ...rest] = pair.split('=');
    const dir = rest.join('=');
    if (!repos.has(name) || !dir) {
      throw new Error(`LOCAL_DOCS: ${pair} is not <project>=<directory>, for a project in projects/`);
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
