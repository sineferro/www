// A scenario is a document in copy/home/scenarios: the question, the four steps, what is true today, and a link. Each step has a line
// of its own below it: what a tool prints as `code`, or words of ours in *italics*.
import { code, heading, lines, linkTo, open, paragraph, steps, text, writer, type Link } from './markdown.ts';

export type Words = {
  tab: string;
  short: string;
  ask: string;
  from: string;
  beats: { [number: string]: { act: string; say?: string; note?: string } };
  today: string;
  link: Link;
};

// In the order of their tabs. The styles of the line count by it.
export const ids = ['rehearse', 'bmc', 'firmware', 'runbook', 'cabling', 'find'] as const;

export function read(document: string, name = 'a scenario'): Words {
  const { top: { tab, short, from, ...others }, blocks: [ask, list, today, last, more], fail, failAt, plain, only, linkIn } = open(document, name);
  if (!document.startsWith('---')) failAt('it has to start with a part between two lines of ---');
  for (const [key, value] of Object.entries({ tab, short, from })) if (typeof value !== 'string') failAt(`"${key}" is missing at the top`);
  if (Object.keys(others).length > 0) failAt(`nothing shows "${Object.keys(others)[0]}"`);

  if (!ask) return failAt('it has no words below the top');
  if (ask.type !== 'heading' || ask.depth !== 1) return fail('the question comes first, after a #', ask);
  if (list?.type === 'paragraph' && list.position!.start.line === ask.position!.end.line + 1) return fail('the question has to be on one line', list);
  if (list?.type !== 'list' || !list.ordered) return fail('the steps come after the question, each with a number', list ?? ask);
  if (list.children.length !== 4) return fail(`there are four steps, as the drawing goes with them, and here are ${list.children.length}`, list);
  const link = linkIn(last);
  if (today?.type !== 'paragraph' || !link) return fail('two paragraphs come after the steps, each with an empty line before it: what works today, and a link', last ?? today ?? list);
  if (more) return fail('nothing can come after the link', more);

  const beats = list.children.map((item, i) => {
    const where = `step ${i + 1}`;
    const nodes = only(item, where);
    const own = nodes.at(-1);
    const above = nodes.at(-2);
    const hint = (nodes: typeof own) => (['inlineCode', 'emphasis'].includes(nodes?.type ?? '') ? '. One line of code or italics can go below the words' : '');
    const act = (words: typeof nodes) => plain(words, where, hint(words.find(({ type }) => !['text', 'break'].includes(type))));
    const below = above?.type === 'break' || (above?.type === 'text' && above.value.endsWith('\n'));
    if (!below || (own?.type !== 'inlineCode' && own?.type !== 'emphasis')) {
      act(nodes);
      return fail(`${where} needs a line below its words, indented as they are: what a tool prints as \`code\`, or a note in *italics*`, item);
    }
    const words = act([...nodes.slice(0, -2), ...(above.type === 'text' ? [{ ...above, value: above.value.slice(0, -1) }] : [])]);
    return own.type === 'inlineCode' ? { act: words, say: own.value.trim() && own.value } : { act: words, note: plain(own.children, where) };
  });
  return { tab, short, ask: plain(ask.children, 'the question'), from, beats: Object.fromEntries(beats.map((beat, i) => [i + 1, beat])), today: plain(today.children, 'the last paragraph'), link };
}

export const write = writer<Words>({
  read,
  top: ({ tab, short, from }) => ({ tab, short, from }),
  blocks: ({ ask, beats, today, link }) => [
    heading(1, ask),
    steps(Object.values(beats).map(({ act, say, note = '' }) => lines(act, say !== undefined ? code(say) : { type: 'emphasis', children: [text(note)] }))),
    paragraph(text(today)),
    linkTo(link),
  ],
});
