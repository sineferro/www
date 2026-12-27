// The capture loops are a document, copy/home/capture.mdx, in the order of the page: each loop has its steps, and each round on the way
// has none. Below a line come the note and the link.
import type { Heading, List, Paragraph } from 'mdast';
import { heading, lines, linkTo, open, paragraph, steps, text, writer, type Link } from './markdown.ts';

type Named = { name: string; text: string };
type Loop = Named & { steps: { [number: string]: Named } };
export type Words = { title: string; text: string; loops: { make: Loop; keep: Loop }; rounds: { [number: string]: Named }; note: string; link: Link };

const counted = <T>(all: T[]) => Object.fromEntries(all.map((one, i) => [i + 1, one]));

export function read(document: string, name = 'the capture loops'): Words {
  const { top, blocks, fail, failAt, plain, only, linkIn } = open(document, name);
  if (Object.keys(top).length > 0) failAt(`nothing shows "${Object.keys(top)[0]}"`);
  let at = 0;
  const next = <T>(what: string, is: (node: (typeof blocks)[number]) => boolean): T => {
    const node = blocks[at++];
    if (node && is(node)) return node as T;
    // Its second line is then taken for the paragraph that comes next.
    const [above, below] = [blocks[at - 3], blocks[at - 2]];
    const wrapped = node?.type === 'paragraph' && below?.type === 'paragraph' && above?.type === 'heading' && below.position!.start.line === above.position!.end.line + 1;
    if (!node) return failAt(`it ends before ${what}`);
    // A line of --- right below a paragraph makes a heading of it.
    const underlined = node.type === 'heading' && node.position!.end.line > node.position!.start.line;
    return fail(`this has to be ${what}${wrapped ? '. The heading above has to be on one line' : underlined ? '. A line of --- needs an empty line before it' : ''}`, node);
  };
  const title = (depth: number, what: string) => plain(next<Heading>(`${what}, after ${'#'.repeat(depth)}`, (node) => node.type === 'heading' && node.depth === depth).children, what);
  const words = (what: string) => plain(next<Paragraph>(what, (node) => node.type === 'paragraph').children, what);

  const loop = (which: string, count: number): Loop => {
    const [name, text] = [title(2, `the heading of the ${which} loop`), words(`a paragraph on the ${which} loop`)];
    const list = next<List>(`the steps of the ${which} loop, each with a number`, (node) => node.type === 'list' && Boolean(node.ordered));
    if (list.children.length !== count) return fail(`the ${which} loop has ${count} steps, as it is drawn with them, and here are ${list.children.length}`, list);
    const steps = list.children.map((item, i) => {
      const where = `step ${i + 1} of the ${which} loop`;
      const [name, between, ...rest] = only(item, where);
      const own = name?.type === 'strong' && (between?.type === 'break' || (between?.type === 'text' && between.value.startsWith('\n')));
      if (!own) return fail(`${where} has to start with its name in **bold**, and its words go on the next line`, item);
      const words = between.type === 'text' ? [{ ...between, value: between.value.slice(1) }, ...rest] : rest;
      return { name: plain(name.children, where), text: plain(words, where) };
    });
    return { name, text, steps: counted(steps) };
  };
  const round = (which: string) => ({ name: title(2, `the heading of the ${which} round`), text: words(`a paragraph on the ${which} round`) });

  const all = {
    title: title(1, 'the heading'),
    text: words('a paragraph on the loops'),
    loops: { make: loop('first', 6), keep: loop('second', 4) },
    rounds: counted(['first', 'second', 'third'].map(round)),
    note: (next('a line of ---, with an empty line before it', (node) => node.type === 'thematicBreak'), words('the note')),
  };
  const last = next<Paragraph>('a link, alone in its paragraph', (node) => Boolean(linkIn(node)));
  if (blocks[at]) return fail('nothing can come after the link', blocks[at]);
  return { ...all, link: linkIn(last)! };
}

export const write = writer<Words>({
  read,
  blocks: ({ title, text: intro, loops, rounds, note, link }) => [
    heading(1, title),
    paragraph(text(intro)),
    ...[loops.make, loops.keep].flatMap((loop) => [
      heading(2, loop.name),
      paragraph(text(loop.text)),
      steps(Object.values(loop.steps).map((step) => lines({ type: 'strong', children: [text(step.name)] }, text(step.text)))),
    ]),
    ...Object.values(rounds).flatMap((round) => [heading(2, round.name), paragraph(text(round.text))]),
    { type: 'thematicBreak' },
    paragraph(text(note)),
    linkTo(link),
  ],
});
