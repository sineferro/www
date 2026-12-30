// The words of the pages in dependencies/, and what their drawings are made of.
import { readDependencies, type Kind, type Use } from '../lib/dependencies.mjs';

const { projects, uses: read } = readDependencies();
const place = (name: string) => projects.findIndex((one) => one.name === name);
const uses = read.toSorted((a, b) => place(a.to) - place(b.to));
export { projects, uses };

export const kinds: Record<Kind, { name: string; means: string }> = {
  imports: { name: 'Imports', means: 'It is compiled with Go packages of the other.' },
  holds: { name: 'Has in its image', means: 'Its container image has the other inside, as a program.' },
  starts: { name: 'Starts', means: 'It runs the image or the package that the other released.' },
};

export const packageCount = (count: number) => `${count} ${count === 1 ? 'package' : 'packages'}`;

/** What a project does with another, after its name. */
export function said({ to, kind, version, packages }: Use) {
  const other = version ? `${to} ${version}` : to;
  if (kind === 'imports') return `imports ${packageCount(packages.length)} of ${other}`;
  return kind === 'holds' ? `has ${other} in its image` : `starts ${other}`;
}

/** Where a file of a project says it, on GitHub. */
export function sources({ from, at }: Use) {
  const { repo, tag } = projects.find(({ name }) => name === from)!;
  return at.map((place) => ({
    text: place.replace(/#L(\d+)$/, ', line $1'),
    href: `https://github.com/${repo}/blob/${tag ?? 'main'}/${place}`,
  }));
}

/** What a page calls a package: the one at the root has no path. */
export const called = (path: string, project: string) => path || `${project} (the root)`;

/** The address of a package or a directory in the list of its page. */
export const anchor = (path: string) => `in-${(path || 'root').replaceAll('/', '-')}`;
