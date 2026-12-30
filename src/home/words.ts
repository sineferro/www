// The words of the home page and of the layers on the About page, from copy/, joined with what is not theirs to say: which projects
// take part, which beat fails, and what is labelled where in a drawing. How far a project is comes from projects/ and
// releases/action.yml, and never stands here.
import layersCopy from '../../copy/layers.json' with { type: 'json' };
import { copyWith } from './copy.ts';
import type { State } from './facts.ts';

export type Name = 'tyto' | 'roost' | 'parliament' | 'flightpath' | 'owlet' | 'cuckoo' | 'codex' | 'augury';

export interface Beat {
  act: string;
  say?: string; // what a tool prints or gets, set as code
  note?: string; // words of ours, where there is no such line
  outcome?: 'good' | 'fails';
  lost?: boolean; // the request gets no answer, so the light on the line does not come back
}

export interface Scenario {
  id: 'rehearse' | 'bmc' | 'firmware' | 'runbook' | 'cabling' | 'find';
  tab: string;
  short: string; // the tab on a phone
  ask: string;
  tool?: string;
  beats: Beat[];
  rest: number; // the beat that shows where nothing moves, counted from 0
  uses: Name[]; // the line goes down to the last step that one of these is on
  last?: Name[]; // those of them that only the last beat is on. The waves rest until then
  half?: Name[]; // what codex or augury reads how things should be from. It is lit less, as it does nothing by itself
  real?: { from: keyof typeof deck.real; by: string }; // where real machines are the way in and no tool of yours is: which, and what comes from them
  today: string; // what is true now. The projects that are not released are named after it
  link: { text: string; href: string };
  labels: [text: string, x: number, y: number, beat?: number][]; // in the drawing, of 560 by 320
}

// The line does not break in "3 a.m." or "in-band". That is set here, as nobody would see it in the copy.
const set = <T>(copy: T): T =>
  JSON.parse(JSON.stringify(copy).replace(/(?<=\d) (?=[ap]\.m\.)/g, '\u00a0').replace(/(?<=\bin-)(?=band)/gi, '\u2060'));
const home = set(copyWith<never>((read) => read()));
const { rehearse, bmc, firmware: updates, runbook, cabling, find } = home.scenarios;

export const { hero, engine, search } = home;
export const deck = home.labels;
export const states: Record<State | 'rolling', string> = deck.states;

type Words = Pick<Scenario, 'tab' | 'short' | 'ask' | 'today' | 'link'> & { from: string; beats: Record<string, Pick<Beat, 'act' | 'say' | 'note'>> };
type Rest = Pick<Scenario, 'id' | 'rest' | 'uses' | 'last' | 'half' | 'labels'> & {
  real?: keyof typeof deck.real;
  marks?: Record<number, Pick<Beat, 'outcome' | 'lost'>>; // of a beat, by its number
};

const scenario = ({ from, beats, ...words }: Words, { real, marks = {}, ...rest }: Rest): Scenario => ({
  ...words,
  ...rest,
  ...(real ? { real: { from: real, by: from } } : { tool: from }),
  beats: Object.values(beats).map((beat, i) => ({ ...beat, ...marks[i] })),
});

export const scenarios = [
  scenario(rehearse, {
    id: 'rehearse',
    marks: { 1: { outcome: 'fails', lost: true } },
    rest: 3,
    uses: ['parliament', 'flightpath', 'tyto', 'roost', 'owlet', 'cuckoo'],
    labels: [
      ['simulated', 110, 12],
      ['rack 1', 48, 40],
      ['cut', 118, 40, 1],
      ['procedure', 274, 244],
      ['your room', 444, 12],
    ],
  }),
  scenario(bmc, {
    id: 'bmc',
    marks: { 0: { outcome: 'good' }, 1: { outcome: 'fails' }, 2: { outcome: 'fails', lost: true }, 3: { outcome: 'fails' } },
    rest: 2,
    uses: ['tyto', 'roost'],
    labels: [
      ['your tool', 44, 254],
      ['BMC', 224, 212],
      ['the machine', 356, 306],
    ],
  }),
  scenario(updates, {
    id: 'firmware',
    marks: { 0: { outcome: 'good' }, 1: { outcome: 'fails' }, 2: { outcome: 'fails' } },
    rest: 3,
    uses: ['parliament', 'tyto', 'roost'],
    labels: [
      ['tray 5', 30, 88],
      ['tray 3', 30, 180],
      ['your tool', 472, 306],
      ['stalled', 280, 180, 1],
      ['stalled', 280, 180, 2],
      ['stalled', 280, 180, 3],
      ['still 1.0', 280, 88, 2],
      ['still 1.0', 280, 88, 3],
    ],
  }),
  scenario(runbook, {
    id: 'runbook',
    marks: { 1: { outcome: 'fails' }, 3: { outcome: 'good' } },
    rest: 1,
    uses: ['parliament', 'tyto', 'roost'],
    labels: [
      ['runbook', 46, 238],
      ['tray 5', 230, 88],
      ['tray 2', 230, 226],
      ['your alert', 522, 154],
      ['you', 112, 268, 0],
      ['snapshot', 422, 300, 0],
      ['restored', 422, 300, 2],
    ],
  }),
  scenario(cabling, {
    id: 'cabling',
    real: 'cluster',
    marks: { 1: { outcome: 'fails' }, 3: { outcome: 'good' } },
    rest: 1,
    uses: ['codex', 'parliament', 'flightpath'],
    half: ['roost'],
    labels: [
      ['spine', 376, 21],
      ['leaf 1', 24, 109],
      ['leaf 2', 536, 109],
      ['host 1', 76, 308],
      ['host 3', 348, 308],
      ['waits', 212, 308, 0],
      ['waits', 484, 308, 0],
      ['waits', 212, 308, 2],
      ['waits', 484, 308, 2],
    ],
  }),
  scenario(find, {
    id: 'find',
    real: 'machine',
    rest: 2,
    uses: ['augury', 'tyto', 'roost'],
    last: ['tyto', 'roost'],
    half: ['roost'],
    labels: [
      ['CPU', 280, 77],
      ['switch', 58, 146],
      ['switch', 280, 146],
      ['switch', 502, 146],
      ['riser', 176, 146],
      ['GPUs', 176, 285],
      ['network', 280, 285],
      ['disks', 384, 285],
      ['6 alerts', 112, 26, 0],
      ['6 parts to swap?', 112, 26, 1],
      ['1 switch', 112, 26, 2],
      ['1 part to replace', 112, 26, 3],
      ['simulated', 490, 25, 3],
    ],
  }),
];

export interface Setting {
  name: string; // as in the readout
  runs: string;
  good: string;
  not: string;
  time: string; // the cost that grows most from one setting to the next, so it comes first
  size: string;
  since?: string; // the first release of tyto that has it
  sinceEach?: string; // says it of each part, where they came with different releases. `since` is then the last of them
  needs?: Name[];
  link?: { text: string; href: string };
}

// From what only answers to hardware of your own. No text here says or hints how near a simulated setting is to the last one.
const { settings: { recorded, modeled, boots, parts, real }, firmware: side } = home.dial;
export const settings: (Setting & { mark: string })[] = [
  { ...recorded, since: 'v0.1.0' },
  { ...modeled, since: 'v0.3.0' },
  { ...boots, since: 'v0.4.0' },
  { ...parts, since: 'v0.7.0', needs: ['owlet', 'cuckoo'] },
  real,
];

// The BMC's side, which is a choice of its own wherever there is a simulated machine.
export const firmware: Record<'none' | 'off' | 'on' | 'real', Pick<Setting, 'name' | 'runs'> & Partial<Setting>> = {
  ...side,
  off: { ...side.off, since: 'v0.2.1' },
  on: { ...side.on, since: 'v0.5.0' },
};

export const dial = home.dial;
export const catalog = home.catalog satisfies { lines: Record<Exclude<Name, 'owlet' | 'cuckoo'>, string> };

// Where a part of a model comes from. The PCI bus is in no Redfish capture: `roost pci` writes it from what the server's own
// system lists. What is only a stand-in, tyto lists while it serves.
export type Origin = 'redfish' | 'inband' | 'told' | 'production' | 'guess' | 'none';

// How a machine of your own becomes a model, and the model is then held to production. The tools compare captures and listings.
// What goes beyond that is the reader's own work, and the text says so.
export const capture = {
  ...home.capture,
  ...home.loops,
  origins: home.loops.origins satisfies Record<Origin, string>,
  loops: (['make', 'keep'] as const).map((id) => ({ id, ...home.capture.loops[id], steps: Object.values(home.capture.loops[id].steps) })),
  parts: [
    { name: 'Controllers', from: ['redfish', 'redfish', 'redfish'] },
    { name: 'GPUs', from: ['redfish', 'redfish', 'redfish'] },
    { name: 'Firmware', from: ['redfish', 'redfish', 'redfish'] },
    { name: 'Readings', from: ['redfish', 'redfish', 'redfish'] },
    { name: 'PCI bus', from: ['none', 'inband', 'inband'] },
    { name: 'Boot time', from: ['guess', 'told', 'production'] },
    { name: 'Heating', from: ['guess', 'guess', 'production'] },
    { name: 'Lost supply', from: ['none', 'none', 'production'] },
  ] as { name: string; from: [Origin, Origin, Origin] }[],
};

// From the top down, as they are drawn. The two of a layer stand side by side.
const { names, lines } = layersCopy;
const layer = (name: string, ...projects: (keyof typeof lines)[]) => ({ name, projects: projects.map((name) => ({ name, text: lines[name] })) });
export const layers = [
  layer(names.design, 'codex', 'augury'),
  layer(names.many, 'parliament', 'flightpath'),
  layer(names.one, 'tyto', 'roost'),
];

// These are no layers. They go into tyto's machine, or are a part of tyto's, or use them all. So they stand below the picture.
export const beside = layer(names.beside, 'owlet', 'cuckoo', 'qemu-build', 'belfry');

// Nobody runs this one.
export const library = layer(names.library, 'libhootl');
