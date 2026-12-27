// What the editor does with a text of copy/, by the path to it.
import { parts, rich, type Part } from '../../src/home/markup.ts';

const filled = ['since', 'sinceEach', 'behind']; // the build puts a release into these

/** What the site makes of a text, if the browser can tell. */
export const shownAs = (path: string[], text: string): Part[] | undefined =>
  filled.includes(path.at(-1)!) ? undefined : rich.includes(path.join('.')) ? parts(text) : [text];

/** Whether a text is typed on the page. One with a link, a recorded one and one that the build fills in are changed in their field. */
export const typedInPlace = (path: string[], text: string) => {
  const shown = shownAs(path, text);
  return path.at(-1) !== 'say' && shown?.length === 1 && typeof shown[0] === 'string';
};

/** The key that Keystatic keeps what was typed and not saved under, by the address of its form. */
export const draftOf = ({ pathname, search }: Pick<URL, 'pathname' | 'search'>) => {
  const [kind, name, doing, slug] = pathname.split('/').slice(2).map(decodeURIComponent);
  if (doing !== 'create') return [kind, name, slug].filter(Boolean);
  const from = new URLSearchParams(search).get('duplicate');
  return ['collection-create', name, ...(from ? [from] : [])];
};

/** What stays of a text once one is done with it. */
export const settled = (typed: string | undefined, before: string) => typed?.replace(/\s+/g, ' ').replaceAll('\u2060', '').trim() || before;
