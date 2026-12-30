// What the home page works out for itself, so that a release or another project in a scenario is one edit.
import { existsSync } from 'node:fs';
import { readProjects } from '../../lib/projects.mjs';
import { catalog, type Name } from './words.ts';

const sources: Source[] = readProjects();

export type State = 'released' | 'unreleased' | 'developing';
interface Source {
  repo: string;
  unreleased?: boolean;
  tag?: string;
}

// What is still in development has no file in projects/, and what is not released has none in releases/action.yml
// and follows no branch.
export function stateOf(name: string, from: Source[] = sources): State {
  const source = from.find(({ repo }) => repo.split('/')[1] === name);
  if (!source) return 'developing';
  return source.unreleased ? 'unreleased' : 'released';
}

// In the lists of the projects, only the marks of these have colour.
export const released = (name: string, from?: Source[]) => stateOf(name, from) === 'released';

// A part goes with the programs, as owlet does. Its mark has colours of its own.
export const isPart = (name: string) => name in catalog.beside;

// A project may have a page before it has a mark. qemu-build has an icon, which is drawn by a component of its own.
export const hasMark = (name: string) => ['', '-small'].some((size) => existsSync(`src/assets/marks/${name}${size}.svg`));

// The release whose docs are here, and its page. A project without releases is here at its main.
export function releaseOf(name: string, from: Source[] = sources): { tag: string; href: string } | undefined {
  const { repo, tag } = from.find(({ repo }) => repo.split('/')[1] === name) ?? {};
  return tag ? { tag, href: `https://github.com/${repo}/${tag === 'main' ? 'tree' : 'releases/tag'}/${tag}` } : undefined;
}

export const tagOf = (name: string, from: Source[] = sources) => from.find(({ repo }) => repo.split('/')[1] === name)?.tag;

// Whether the release of tyto whose docs are here has what came with `since`. Its pages are there only then.
export function has(since: string, from?: Source[]): boolean {
  const [tag, first] = [tagOf('tyto', from) ?? 'v0', since].map((version) => version.slice(1).split('.').map(Number));
  const at = first.findIndex((n, i) => n !== (tag[i] ?? 0));
  return at < 0 || (tag[at] ?? 0) > first[at];
}

// The steps of the way down: the data center, the machine, and what is inside it.
export const steps: Record<Name, number> = {
  parliament: 1,
  flightpath: 1,
  codex: 1,
  tyto: 2,
  roost: 2,
  augury: 2,
  owlet: 3,
  cuckoo: 3,
};
export const depthOf = (uses: Name[]) => Math.max(...uses.map((name) => steps[name]));

// Whether the line goes past the data center, straight to one machine.
export const skips = (uses: Name[]) => !uses.some((name) => steps[name] === 1);

export const waiting = (uses: Name[], from?: Source[]) => uses.filter((name) => stateOf(name, from) === 'unreleased');
