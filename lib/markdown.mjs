import path from 'node:path/posix';
import { refOf } from './projects.mjs';

// README.md -> '', docs/guides/serve.md -> 'guides/serve', labs/maas/README.md -> 'labs/maas'
export function slugOf(file) {
  if (file === 'README.md') return '';
  return file.replace(/^docs\//, '').replace(/(\/README)?\.(md|json)$/, '').toLowerCase();
}

export function titleOf(text, file, source) {
  const heading = markCode(text).find(({ line, code }) => !code && /^# ./.test(line));
  if (!heading) throw new Error(`${source.repo}/${file}: no top-level heading to take the title from`);
  return source.titles[file] ?? heading.line.slice(2).replaceAll('`', '');
}

// titles maps every file that becomes a page to its title, and others does so for each project of the site, by its repo.
export function convert(text, file, source, titles, others = new Map()) {
  const lines = markCode(text);
  const heading = lines.findIndex(({ line, code }) => !code && /^# ./.test(line));
  lines.splice(heading, 1);
  if (file === 'README.md') lines.splice(heading, bannerOf(lines.slice(heading), source));
  const body = relinkLines(lines, file, source, titles, others);
  const editUrl = source.unreleased ? false : `https://github.com/${source.repo}/blob/main/${file}`;
  return frontmatter({ title: titles.get(file), editUrl }, source) + body.replace(/^\s*/, '\n');
}

// How many lines the project's mark and its badges take under the heading of its README. The site has a mark of its own, and says
// which release it shows.
function bannerOf(lines, source) {
  const mark = `<img src="docs/${source.repo.split('/')[1]}.svg"`;
  const badges = /^(\[!\[[^\]]*\](\[[^\]]*\]|\([^)]*\))\](\[[^\]]*\]|\([^)]*\))\s*)+$/;
  const end = lines.findIndex(({ line }) => line.trim() && !line.startsWith(mark) && !badges.test(line));
  return end < 0 ? lines.length : end;
}

export function frontmatter(fields, source) {
  const all = Object.entries(source.unreleased ? { ...fields, unreleased: true } : fields);
  return `---\n${all.map(([name, value]) => `${name}: ${JSON.stringify(value)}\n`).join('')}---\n`;
}

// Rewrites the links of a whole text, but for its code blocks.
export function relinkText(text, ...from) {
  return relinkLines(markCode(text), ...from);
}

function relinkLines(lines, ...from) {
  return lines.map(({ line, code }) => (code ? line : relink(line, ...from))).join('\n');
}

function relink(text, file, source, titles, others = new Map()) {
  const named = text.match(/^(\s{0,3}\[[^\]]+\]:\s+)(\S+)(.*)$/);
  if (named) return named[1] + resolve(named[2], file, source, titles, others).url + named[3];
  return text.replace(/\[([^[\]]*)\]\(([^)\s]+)\)|\]\(([^)\s]+)\)/g, link);

  function link(_, label, target, bareTarget) {
    const { url, title } = resolve(target ?? bareTarget, file, source, titles, others);
    if (label === undefined) return `](${url})`;
    return `[${title && /^[\w-]+\.(md|json)$/.test(label) ? title : label}](${url})`;
  }
}

function markCode(text) {
  let fence = '';
  return text.split('\n').map((line) => {
    const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    const code = Boolean(fence || mark);
    if (mark && !fence) fence = mark;
    else if (mark && mark.startsWith(fence) && line.trim() === mark) fence = '';
    return { line, code };
  });
}

function resolve(target, file, source, titles, others) {
  // Another project's file on GitHub is that project's page here, where it is one.
  const [, repo, ref, there, at = ''] = target.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|tree)\/([^/]+)\/([^#]+)(#.*)?$/) ?? [];
  const other = others.get(repo);
  const otherFile = other && fileAt(there, other.titles);
  if (otherFile && (ref === 'main' || ref === refOf(other.source))) return page(other.source, otherFile, at);
  if (/^([a-z][a-z+.-]*:|#|\/)/i.test(target)) return { url: target };
  const [rel, hash] = target.split('#');
  const full = path.normalize(path.join(path.dirname(file), rel));
  const anchor = hash ? `#${hash}` : '';
  const own = fileAt(full, titles);
  if (own) return { ...page(source, own, anchor), title: titles.get(own) };
  return { url: `https://github.com/${source.repo}/blob/${refOf(source)}/${full}${anchor}` };
}

// The file that is the page of a path: itself, or the README of a directory.
function fileAt(at, titles) {
  return [at, path.join(at, 'README.md')].find((file) => titles.has(file));
}

function page(source, file, anchor) {
  return { url: `${path.join('/', source.base, slugOf(file), '/')}${anchor}` };
}
