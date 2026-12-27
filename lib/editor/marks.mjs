// How the editor knows which text of a page is which text of copy/. The dev server puts each between two marks as it reads the file, so
// they go wherever the text goes, and turns them into comments in the finished page: <!--copy home hero.title-->text<!--/copy-->.
// No build has any of this.
// These are characters for private use, so no text has them.
const [open, middle, close] = ['\uE000', '\uE001', '\uE002'];

/**
 * The texts of a file, in its order, by the path to each.
 * @param {object} copy
 * @returns {{ path: string[], text: string }[]}
 */
export const textsOf = (copy) =>
  Object.entries(copy).flatMap(([key, value]) =>
    typeof value === 'string' ? [{ path: [key], text: value }] : textsOf(value).map(({ path, text }) => ({ path: [key, ...path], text })),
  );

/**
 * @param {string} name @param {object} copy @param {string[]} [path] where the copy is in that of the page
 * @returns {Record<string, any>}
 */
export const mark = (name, copy, path = []) =>
  Object.fromEntries(
    Object.entries(copy).map(([key, value]) => {
      if (typeof value !== 'string') return [key, mark(name, value, [...path, key])];
      return [key, key === 'href' ? value : `${open}${name} ${[...path, key].join('.')}${middle}${value}${close}`];
    }),
  );

const strip = (/** @type {string} */ text) => text.replace(/\uE000[^\uE001]*\uE001|\uE002/g, '');

/** @param {string} html */
export const comments = (html) =>
  html
    .replace(/<(script|style|title)\b[^]*?<\/\1>|<[a-z!/](?:"[^"]*"|'[^']*'|[^'">])*>/gi, strip)
    .replace(/\uE000([^\uE001]*)\uE001/g, '<!--copy $1-->')
    .replaceAll(close, '<!--/copy-->');
