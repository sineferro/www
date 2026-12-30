// What the editor calls the fields of copy/, by their names there. A name that says it all has no line here.
export const labels: Record<string, string> = {
  hero: 'Top of the page',
  title: 'Heading',
  button: 'Button',
  lab: 'Second button',
  // a scenario
  rehearse: 'Scenario: Rehearse a deploy',
  bmc: 'Scenario: Break a BMC',
  runbook: 'Scenario: Stage an outage',
  cabling: 'Scenario: Check the cabling',
  find: 'Scenario: Find what is failing',
  short: 'Tab on a phone',
  ask: 'Question',
  from: 'Your tool, or what your machines give',
  beats: 'Steps',
  act: 'What happens',
  say: 'What a tool prints',
  today: 'What works today',
  href: 'Leads to',
  // the dial
  dial: 'The dial',
  warn: 'Warning',
  label: 'Name of the dial, for screen readers',
  switch: 'Switch below the dial',
  runs: 'What runs',
  good: 'Good for',
  not: 'Not for',
  since: 'First release that has it',
  sinceEach: 'First releases that have it',
  behind: 'When the docs are of an older release',
  rough: 'About the figures',
  mix: 'About mixing settings',
  mark: 'Name on the dial',
  // the engine
  engine: 'The engine',
  cool: 'Cool end',
  hot: 'Hot end',
  rest: 'After the hot end',
  // the capture
  capture: 'The capture loops',
  loops: 'Small labels of the capture loops',
  link: 'Link below',
  joint: 'Where the loops meet, in two lines',
  origins: 'Where a part comes from',
  told: 'You',
  inband: 'The server itself',
  guess: 'A stand-in',
  none: 'Nowhere yet',
  make: 'First loop',
  keep: 'Second loop',
  // the projects
  catalog: 'The projects',
  order: 'Below the heading',
  lines: 'What each is',
  beside: 'Parts and labs',
  library: 'The library',
  begin: 'Where to begin',
  // the rest
  labels: 'Small labels',
  tabs: 'The tabs, for screen readers',
  pause: 'Pause button, for screen readers',
  run: 'Play button, for screen readers',
  play: 'Play button, for screen readers',
  uses: 'The projects in a scenario, for screen readers',
  fails: 'Before a failure, for screen readers',
  real: 'Real machines',
  states: 'How far a project is',
  search: 'In search results and shared links',
};

const places: Record<string, string> = { 'scenarios.firmware': 'Scenario: Roll out firmware', 'search.title': 'Title', 'capture.loops': 'The two loops' };
const items: Record<string, string> = { beats: 'Step', strokes: 'Stroke', steps: 'Step', rounds: 'Round', joint: 'Line' };

export function labelOf(key: string, parent = '') {
  if (/^\d+$/.test(key)) return `${items[parent] ?? 'Item'} ${key}`;
  return places[`${parent}.${key}`] ?? labels[key] ?? key[0].toUpperCase() + key.slice(1);
}

export const notes: Record<string, string> = {
  'hero.title': 'The picture that shared links show has it too: public/social.png, which has to be drawn again.',
  say: 'Recorded from a real run. Run it again before you change it.',
  since: '{since} becomes the release.',
  behind: '{tag} becomes the release.',
};
