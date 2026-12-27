// The documents in copy/home: what each of them may have is in scenario.ts and capture.ts. Here is how one is read, and how the editor
// writes one and keeps what somebody wrote by hand around the words that changed.
import { dump, FAILSAFE_SCHEMA, load } from 'js-yaml';
import type { List, ListItem, Node, Paragraph, PhrasingContent, RootContent } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { mdxFromMarkdown, mdxToMarkdown } from 'mdast-util-mdx';
import { toMarkdown } from 'mdast-util-to-markdown';
import { mdxjs } from 'micromark-extension-mdxjs';

export type Link = { text: string; href: string };

const nothing = '\u00a0'; // where a text is empty for now, as one that is being written
const line = (text: string) => text.replace(/\s*[\r\n]\s*/g, ' ');
const isComment = (node: Node) => node.type === 'mdxFlowExpression' && /^\s*\/\*[^]*\*\/\s*$/.test((node as Node & { value: string }).value);

const partsOf = (document: string) => {
  const [, head = '', body] = /^(?:---\n([^]*?\n)---\n)?([^]*)$/.exec(document)!;
  return { head, body, above: head && head.split('\n').length + 1 };
};
const treeOf = (body: string) => fromMarkdown(body, { extensions: [mdxjs()], mdastExtensions: [mdxFromMarkdown()] }).children;

/** Opens a document. All that it cannot read has to fail, as the next save would else drop it. */
export function open(document: string, name: string) {
  const failAt = (what: string, line?: number, column?: number): never => {
    // Astro shows the place that `loc` gives.
    throw Object.assign(new Error(`${name}: ${what}${line ? ` (${line}:${column})` : ''}`), { loc: { file: name, line: line ?? 1, column: column ?? 1 } });
  };
  const fail = (what: string, { position }: Node) => failAt(what, position?.start.line, position?.start.column);
  const parsed = <T>(parse: () => T, hint = '') => {
    try {
      return parse();
    } catch (error) {
      const { message, line, column, mark } = error as Error & { line?: number; column?: number; mark?: { line: number; column: number } };
      const [what] = message.split('\n')[0].split(/ \(\d+:\d+\)$/);
      return failAt(`it cannot be read. ${what}${hint}`, line ?? (mark && mark.line + 1), column ?? (mark && mark.column + 1));
    }
  };

  const { head, body, above } = partsOf(document.replaceAll('\r\n', '\n'));
  // With the lines above each part, so that an error has the line of the file.
  const top = parsed(() => load(`\n${head}`, { schema: FAILSAFE_SCHEMA }) ?? {}) as Record<string, string>;
  const blocks = parsed(() => treeOf('\n'.repeat(above || 0) + body), '. If you mean the character, write \\{ or \\<').filter((node) => !isComment(node));
  const code = (node: Node & { value: string }, where: string) =>
    fail(/^\s*\/\*/.test(node.value) ? 'a comment needs lines of its own between two paragraphs, with an empty line on either side' : `${where} has a "{". Write \\{ for the character`, node);
  for (const node of blocks) if (node.type === 'mdxFlowExpression') code(node, 'a paragraph');

  /** The words of a text that has no markup. */
  const plain = (nodes: PhrasingContent[], where: string, hint = '') => {
    const words = nodes.map((node): string => {
      if (node.type === 'text') return node.value;
      if (node.type === 'break') return '\n';
      if (node.type === 'mdxTextExpression') return code(node, where);
      if (node.type === 'mdxJsxTextElement') return fail(`${where} has a "<". Write \\< for the character`, node);
      return fail(`${where} can only have plain words, and has "${node.type}"${hint}`, node);
    });
    const text = line(words.join(''));
    return text === nothing ? '' : text;
  };
  /** The paragraph of a step. */
  const only = ({ children: [words, extra] }: ListItem, where: string) => {
    if (extra || (words && words.type !== 'paragraph')) return fail(`${where} can only be one paragraph`, extra ?? words);
    return (words as Paragraph | undefined)?.children ?? [];
  };
  /** The link that a paragraph consists of, if it does. */
  const linkIn = (node: Node | undefined): Link | undefined => {
    const [link, more] = node?.type === 'paragraph' ? (node as Paragraph).children : [];
    if (link?.type !== 'link' || more) return;
    if (link.title) return fail('nothing shows the title of the link', link);
    return { text: plain(link.children, 'the link'), href: link.url };
  };
  return { top, blocks, fail, failAt, plain, only, linkIn };
}

export const text = (words: string): PhrasingContent => ({ type: 'text', value: line(words) || nothing });
export const paragraph = (...children: PhrasingContent[]): Paragraph => ({ type: 'paragraph', children });
export const heading = (depth: 1 | 2, words: string): RootContent => ({ type: 'heading', depth, children: [text(words)] });
export const linkTo = ({ text: words, href }: Link) => paragraph({ type: 'link', url: href, children: words ? [text(words)] : [] });
export const code = (words: string): PhrasingContent => ({ type: 'inlineCode', value: line(words) || ' ' });
/** Two texts, the second on a line of its own. */
export const lines = (above: PhrasingContent | string, below: PhrasingContent) =>
  typeof above === 'string' ? paragraph({ type: 'text', value: `${line(above) || nothing}\n` }, below) : paragraph(above, { type: 'text', value: '\n' }, below);
export const steps = (paragraphs: Paragraph[]): List => ({ type: 'list', ordered: true, spread: false, children: paragraphs.map((words) => ({ type: 'listItem', spread: false, children: [words] })) });

// MDX takes a line that starts with one of these for code.
const unsafe = [['i', 'mport'], ['e', 'xport']].map(([character, after]) => ({ character, after, atBreak: true, inConstruct: 'phrasing' as const }));
const markdown = (children: RootContent[], bulletOrdered: '.' | ')' = '.') => toMarkdown({ type: 'root', children }, { extensions: [mdxToMarkdown(), { unsafe }], rule: '-', bulletOrdered });
const yaml = (top: object) => dump(top, { lineWidth: -1 });

interface Format<Words> {
  read: (document: string) => Words;
  top?: (words: Words) => Record<string, string>;
  blocks: (words: Words) => RootContent[];
}

/** Writes documents of a format. Of the one that the words were read from, it keeps all but the paragraphs and lines that say something else. */
export const writer = <Words>({ read, top = () => ({}), blocks }: Format<Words>) => (words: Words, source?: string) => {
  const head = top(words);
  const anew = `${Object.keys(head).length > 0 ? `---\n${yaml(head)}---\n\n` : ''}${markdown(blocks(words))}`;
  if (source === undefined) return anew;
  const text = source.replaceAll('\r\n', '\n');
  const was = read(text);
  const old = partsOf(text);
  const now = `${old.head && `---\n${changedTop(old.head, top(was), head)}---\n`}${changedBody(old.body, blocks(was), blocks(words))}`;
  const best = same(now, anew) ? now : anew; // where it was written in some rarer way, the words count for more
  return best === text ? source : source.includes('\r\n') ? best.replaceAll('\n', '\r\n') : best;

  function same(...documents: string[]) {
    try {
      const [one, other] = documents.map(read).map((words) => JSON.stringify([top(words), blocks(words)]));
      return one === other;
    } catch {
      return false;
    }
  }
};

// Only the lines whose words are others, so that the comments stay.
function changedTop(head: string, was: Record<string, string>, words: Record<string, string>) {
  let now = head;
  for (const [key, value] of Object.entries(words)) {
    if (value === was[key]) continue;
    now = now.replace(new RegExp(`^${key}:.*(\\n[ \\t].*)*`, 'm'), (old) => {
      const [comment = ''] = /(^|\s)#.*$/.exec(old.replace(/^\w+:\s*("(\\[^]|[^"\\])*"|'(''|[^'])*')?/, '')) ?? [];
      return `${yaml({ [key]: value }).trimEnd()}${comment && ` ${comment.trim()}`}`;
    });
  }
  return now;
}

const apart = (nodes: RootContent[]) => nodes.flatMap((node): (RootContent | ListItem)[] => (node.type === 'list' ? node.children : [node]));

function changedBody(body: string, was: RootContent[], words: RootContent[]) {
  const places = apart(treeOf(body).filter((node) => !isComment(node)));
  const bullet = /^\d+\)/m.test(body) ? ')' : '.';
  const written = (nodes: RootContent[]) => nodes.flatMap((node) => (node.type === 'list' ? node.children.map((item, i) => markdown([{ ...node, start: i + 1, children: [item] }], bullet)) : [markdown([node])]));
  const [before, after] = [written(was), written(words)];
  let now = '';
  let at = 0;
  places.forEach(({ position }, i) => {
    if (before[i] === after[i]) return;
    now += body.slice(at, position!.start.offset) + after[i].replace(/\n+$/, '');
    at = position!.end.offset!;
  });
  return now + body.slice(at);
}
