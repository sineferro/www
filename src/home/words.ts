// The words of the home page below its heading: the six scenarios, the dial, the engine, the capture, the tiles
// of the projects, and what stands under those. The layers of the About page are here too.
// A link is written as [text](/address/). How far a project is comes from sources.json and releases/action.yml, and never stands here.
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

export const states: Record<State, string> = {
  released: 'Released',
  unreleased: 'Not released yet',
  developing: 'In development',
};

export const scenarios: Scenario[] = [
  {
    id: 'rehearse',
    tab: 'Rehearse a deploy',
    short: 'Deploy',
    ask: 'Your racks arrive in 90 days. Are you ready?',
    tool: 'Tinkerbell',
    beats: [
      {
        act: 'You simulate the racks, and your real provisioner installs them.',
        note: 'With cuckoo, the installer can find a network card on the PCI bus',
      },
      { act: 'You cut the power feed of rack 1 while its disks are written.', say: 'Connection reset by peer', outcome: 'fails', lost: true },
      {
        act: 'The feed is back, but the machines stay off. You add their restart to your procedure.',
        say: '"PowerState":"Off"',
      },
      {
        act: 'The racks arrive. You install them by the procedure that you have rehearsed.',
        note: 'Faults that nobody modeled can still show here',
      },
    ],
    rest: 3,
    uses: ['parliament', 'flightpath', 'tyto', 'roost', 'owlet', 'cuckoo'],
    today:
      'We ran the rehearsal on virtual machines, without cuckoo, and on no real rack. Tinkerbell 0.26 finished once the machines booted again. In MAAS 3.8 we had to release them and deploy them again.',
    link: { text: 'What parliament does', href: '/parliament/' },
    labels: [
      ['simulated', 110, 12],
      ['rack 1', 48, 40],
      ['cut', 118, 40, 1],
      ['procedure', 274, 244],
      ['your room', 444, 12],
    ],
  },
  {
    id: 'bmc',
    tab: 'Break a BMC',
    short: 'BMC',
    ask: 'Your tool breaks when a BMC, the small computer that manages a server, hangs. Can you make one hang in every CI run?',
    tool: 'a CI job',
    beats: [
      { act: 'Your tool asks for the power state.', say: '200 "PowerState":"On"', outcome: 'good' },
      { act: 'You have the BMC refuse one request. Your tool asks again.', say: '503', outcome: 'fails' },
      { act: 'You hang the BMC. The machine behind it runs on.', note: 'No answer until your tool gives up', outcome: 'fails', lost: true },
      { act: 'You have the BMC refuse a firmware image.', note: 'The update fails, and nothing is written', outcome: 'fails' },
    ],
    rest: 2,
    uses: ['tyto', 'roost'],
    today: "You can do this now, on the invented machine in tyto’s repository.",
    link: { text: 'Test a tool against a node', href: '/tyto/docs/guides/test-a-tool/' },
    labels: [
      ['your tool', 44, 254],
      ['BMC', 224, 212],
      ['the machine', 356, 306],
    ],
  },
  {
    id: 'firmware',
    tab: 'Roll out firmware',
    short: 'Update',
    ask: 'One update in the rack stalls. Does your tool notice, or say that it is done?',
    tool: 'a firmware updater',
    beats: [
      { act: 'Your tool updates the BMCs of six trays.', note: 'Each BMC takes the image and starts a task', outcome: 'good' },
      { act: 'You stall the update of tray 3. It never gets past half.', say: '"TaskState":"Running"', outcome: 'fails' },
      { act: 'Nobody has reset the BMC of tray 5, so it still runs the old version.', say: '"Version":"1.0"', outcome: 'fails' },
      { act: 'Your tool should read the version of each BMC, and name both trays.', note: 'If it says that all is done, mend it' },
    ],
    rest: 3,
    uses: ['parliament', 'tyto', 'roost'],
    today:
      'We ran this on six simulated trays, with a script as the tool. Ironic updated such a BMC too, without a stall. It expects the BMC to restart by itself, and ours waits for a reset. After five minutes Ironic went on without an error, and the BMC still ran the old version.',
    link: { text: 'Updates that fail', href: '/tyto/docs/guides/operator/#firmware-updates' },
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
  },
  {
    id: 'runbook',
    tab: 'Stage an outage',
    short: 'Outage',
    ask: 'Have the 3\u00a0a.m. failure at 3\u00a0p.m. Does your runbook work?',
    tool: 'an alert and its runbook',
    beats: [
      { act: 'You overheat a card in tray 2 on purpose, and your alert fires. You take a snapshot of the rack.', say: '"Reading":45.0' },
      {
        act: 'Your third step turns off tray 5. It counts from the top, and the rack counts from the bottom.',
        say: '"PowerState":"Off"',
        outcome: 'fails',
      },
      { act: 'You restore the snapshot. Tray 5 is on again, and tray 2 is still hot.', say: 'restore: alert-fires' },
      { act: 'You mend the step and go again. Now it turns off tray 2.', say: '"PowerState":"Off"', outcome: 'good' },
    ],
    rest: 1,
    uses: ['parliament', 'tyto', 'roost'],
    today:
      'We ran the side of the rack with parliament, on six modeled trays. The alert and the runbook are yours to bring. You can do the same on one machine now, with tyto alone.',
    link: { text: 'Hold a sensor past its threshold', href: '/tyto/docs/guides/ipmi/#sensors' },
    labels: [
      ['runbook', 46, 238],
      ['tray 5', 230, 88],
      ['tray 2', 230, 226],
      ['your alert', 522, 154],
      ['you', 112, 268, 0],
      ['snapshot', 422, 300, 0],
      ['restored', 422, 300, 2],
    ],
  },
  {
    id: 'cabling',
    tab: 'Check the cabling',
    short: 'Cables',
    ask: 'A job on your cluster is slow, and every link is up. Is it the cabling?',
    real: { from: 'cluster', by: 'its cables, and its design' },
    beats: [
      { act: 'One job runs on all hosts, and it is slow. The others wait for host 3.', note: 'Every machine says that it is well' },
      { act: 'codex finds two cables of host 3 that are not as designed.', say: 'host-3/card1 from leaf-2 to leaf-1', outcome: 'fails' },
      {
        act: 'Six pairs of cards go over the spine, and the job waits.',
        say: '42 of 48 pairs and 7 of 8 hosts are right',
      },
      {
        act: 'You swap the two plugs, and the job runs at its full speed.',
        say: '48 of 48 pairs and 8 of 8 hosts are right',
        outcome: 'good',
      },
    ],
    rest: 1,
    uses: ['codex', 'parliament', 'flightpath'],
    half: ['roost'],
    today:
      'codex is in development. The lines above are from parliament and flightpath, for 8 hosts in a file. The slow job is an illustration: we measured none. parliament can read a real InfiniBand network too, tried on simulated ones only. The same check judges a design before it is built.',
    link: { text: 'Judge a network by its cables', href: '/parliament/' },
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
  },
  {
    id: 'find',
    tab: 'Find what is failing',
    short: 'Find',
    ask: 'Two GPUs, two network cards and two disks are gone. What failed?',
    real: { from: 'machine', by: 'telemetry and probes' },
    beats: [
      { act: 'Six devices of one machine are gone, each with an alert of its own.', note: 'You start from a real machine' },
      { act: 'It looks like six failures, so you would swap six parts.', note: 'All six may be good' },
      { act: 'augury follows the PCIe tree upwards. All six hang under one switch, on a riser.', note: 'Your roost says what hangs on what' },
      {
        act: 'One part to replace, not six. Not sure? Take it out of a simulated machine, and compare.',
        note: 'Only here does a simulation take part',
      },
    ],
    rest: 2,
    uses: ['augury', 'tyto', 'roost'],
    last: ['tyto', 'roost'],
    half: ['roost'],
    today:
      'augury is in development, and this is an illustration. Today tyto can take a riser or a switch out of a simulated machine, and all that your data hangs on it goes too. It does not model how a switch fails by itself, and the diagnosis is your own.',
    link: { text: 'Take a part out', href: '/tyto/docs/guides/operator/#the-calls' },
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
  },
];

export const deck = {
  tabs: 'Scenarios',
  pause: 'Pause the display',
  play: 'Play the display',
  tool: 'Your tool',
  real: { cluster: 'Your cluster', machine: 'Your machine' },
  uses: 'Projects that take part',
  fails: 'Failure:',
  developing: '(in development)',
};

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
export const settings: (Setting & { mark: string })[] = [
  {
    name: 'Recorded answers',
    mark: 'Recorded',
    runs: 'Nothing of the machine. tyto plays back the answers that a BMC once gave.',
    good: 'Tools that only read, such as an inventory, and parsers that meet the odd answers of one BMC.',
    not: 'Anything that acts. Power and readings stand still, and writes are refused.',
    time: 'Next to none, as nothing boots. But somebody has to capture that BMC first.',
    size: 'Very light. It fits an ordinary CI runner.',
    since: 'v0.1.0',
    link: { text: 'Replay a capture', href: '/tyto/docs/guides/serve/#replay-a-sanitized-capture' },
  },
  {
    name: 'A modeled machine',
    mark: 'Modeled',
    runs: 'This is the mock: none of the software of the machine runs. But it follows no script. A model of the machine gives the answers, so they change together. Turn the power off, and Redfish, IPMI and the sensors all tell it.',
    good: 'Power, updates and alerts, in every CI run.',
    not: 'What goes on inside the machine. There is no system to log in to.',
    time: 'Seconds, even for a rack of them. Your test steps the clock past a boot, and does not sit through it.',
    size: 'Tens of MB of memory for a GPU server, where many share one tyto, and next to no processor. Many fit an ordinary CI runner.',
    since: 'v0.3.0',
    sinceEach: 'From tyto v0.1.0 on, with IPMI from v0.3.0 on.',
    link: { text: 'Test against a modeled machine', href: '/tyto/docs/guides/test-a-tool/' },
  },
  {
    name: 'An operating system boots',
    mark: 'Boots',
    runs: 'A real operating system, from your own image, in a virtual machine behind the BMC.',
    good: 'Installers, network boot, the serial console, and a shutdown that the system itself answers.',
    not: 'Drivers and agents for parts that a virtual machine lacks.',
    time: 'About half a minute with KVM until you can log in, and some minutes for an installation. The clock cannot be stepped.',
    size: 'As heavy as any virtual machine: 2 GB of memory, unless you set another size. A few fit a CI runner. Whole racks belong in a lab on Kubernetes.',
    since: 'v0.4.0',
    link: { text: 'Run the host in a virtual machine', href: '/tyto/docs/guides/host-vm/' },
  },
  {
    name: 'The system sees its parts',
    mark: 'Sees its parts',
    runs: "The same system, with Linux’s own driver on a network card that cuckoo simulates. owlet has its programs see the GPUs of the simulated server.",
    good: 'Drivers, agents and monitors that run inside the machine.',
    not: 'Use without work of your own yet: you put owlet into the system, and start cuckoo beside it for each card.',
    time: 'That of a boot, and of all that your drivers and agents do after it.',
    size: 'The virtual machine, and an ordinary program beside it for each card. That needs no module or privilege on the host.',
    since: 'v0.7.0',
    sinceEach: 'owlet from tyto v0.6.0 on, cuckoo from tyto v0.7.0 on.',
    needs: ['owlet', 'cuckoo'],
    link: { text: 'What cuckoo simulates', href: '/cuckoo/' },
  },
  {
    name: 'Real hardware',
    mark: 'Real hardware',
    runs: 'All of it, on hardware of your own. None of our projects stands in for anything here.',
    good: 'Performance, real timing, the faults that nobody modeled, and the final word before you ship.',
    not: 'Failure on demand. It is hard to make it fail when you want, and what a test breaks stays broken.',
    time: 'The most. You wait for your turn on a machine, and then for each of its boots.',
    size: 'Hardware that you have to own.',
  },
];

// The BMC's side, which is a choice of its own wherever there is a simulated machine.
export const firmware: Record<'none' | 'off' | 'on' | 'real', Pick<Setting, 'name' | 'runs'> & Partial<Setting>> = {
  none: { name: 'No BMC runs', runs: 'A recording is only answers. Turn the dial on for a machine that firmware can run on.' },
  off: {
    name: 'The BMC is mocked by tyto',
    runs: 'No firmware. tyto answers by the data in your roost.',
    good: 'Every fault that tyto has: one refused request, a hang, a stale answer, an update that stalls.',
    not: 'Bugs of the firmware itself.',
    time: 'Adds no time.',
    since: 'v0.2.1',
    sinceEach: 'From tyto v0.1.0 on, with updates that stall from v0.2.1 on.',
    link: { text: 'The faults', href: '/tyto/docs/guides/test-a-tool/#4-break-the-protocol' },
  },
  on: {
    name: 'The BMC runs its own firmware',
    runs: 'The firmware, in an emulator. You bring the image, such as a public build of OpenBMC, and tyto plays the board around it.',
    good: 'What the firmware does by itself: its Redfish, its logins, its restarts.',
    not: 'Snapshots, a stepped clock, or a fault for one request. Some images need chips that the emulator lacks.',
    time: 'Slow to start: minutes, where processors are scarce.',
    size: 'About 1 GB of memory and two processors more, for each BMC.',
    since: 'v0.5.0',
    link: { text: 'Run a BMC from its firmware image', href: '/tyto/docs/guides/emulate/' },
  },
  real: { name: "The BMC is the hardware’s own", runs: 'Its firmware runs on its own chip, and there is nothing to switch.' },
};

export const dial = {
  title: 'How much fidelity does your test need?',
  intro: 'Turn the dial. The further, the more of the machine really runs, and the longer you wait for it.',
  warn: 'Do not measure performance on anything short of real hardware. Speeds and times here are those of the simulator.',
  label: 'What runs of the machine',
  switch: "Run the BMC’s own firmware",
  good: 'Good for',
  not: 'Not for',
  time: 'Time',
  size: 'Size',
  since: 'From tyto {since} on.',
  behind: 'The docs here are of {tag}.',
  rough: 'All figures are rough, and most are from one computer.',
  mix: '[parliament](/parliament/) sets each machine of a site by itself, so a few can boot an operating system while the rest are modeled.',
};

export const catalog = {
  title: 'The projects',
  order: 'From one machine and its data up to many machines and their network. [Why they are separate](/about/#why-they-are-separate)',
  lines: {
    tyto: 'One simulated server with a mock BMC, which speaks Redfish and IPMI. Your test cuts its power, hangs its BMC or fails its updates.',
    roost: "The data of a machine, for tyto to serve: captured from a real BMC and from the server’s own system, sanitized and checked.",
    parliament: 'A virtual data center, from one rack up: many machines, and the power, cooling and cables that they share.',
    flightpath: 'The network over those cables, inside parliament or by itself: InfiniBand, NVLink or Ethernet. It can also score one that is only planned.',
    codex: 'Will find where a real cluster differs from its design, such as a cable in the wrong port, and what that costs. Later, it will help to plan one. It will use parliament and flightpath.',
    augury: 'Will find the failing part of a real machine, such as the one switch behind six lost devices. You can then try out a suspicion on tyto.',
  } satisfies Record<Exclude<Name, 'owlet' | 'cuckoo'>, string>,
  beside: {
    owlet: 'The agent inside the machine. It gives the programs there the state of the simulated server, and shows them its GPUs.',
    cuckoo: "Simulated cards on the machine’s PCI bus, for the drivers that Linux already has. The first are network cards.",
    'qemu-build': 'The QEMU that tyto boots virtual machines with: a pinned, verified build with patches.',
    belfry: 'Simulated machines that anyone can start, and labs in which real open source tools work on them.',
  },
  // What one can do today. With belfry's first release this is to lead to its labs.
  begin:
    'No hardware needed: [test a tool against a simulated machine](/tyto/docs/guides/test-a-tool/), or [make your first roost](/roost/docs/guides/first-roost/).',
};

export const engine = {
  title: "Run each test sooner, where it’s cheapest",
  text: 'Testing with the hardware out of the loop, or HOOTL, is like an engine that runs on bugs. It shifts each failure left: from real hardware, where tests wait their turn, to your laptop or CI, where you see it right after the change that caused it.',
  strokes: [
    { name: 'Intake', text: 'Bugs come in, wherever they were found.' },
    { name: 'Compression', text: 'Squeeze each test to the cheapest setting that shows the bug.' },
    { name: 'Power', text: 'Each test fires on every change.' },
    { name: 'Exhaust', text: 'Velocity goes up, quality goes up, and the wait goes down.' },
  ],
  quality: 'Quality',
  wait: 'Wait',
  velocity: 'Velocity',
  cool: 'Found sooner, for less',
  hot: 'Some bugs stay hot.',
  rest: 'Only real hardware shows them.',
  pause: 'Pause the engine',
  run: 'Run the engine',
};

// Where a part of a model comes from. The PCI bus is in no Redfish capture: `roost pci` writes it from what the server's own
// system lists. What is only a stand-in, tyto lists while it serves.
export type Origin = 'redfish' | 'inband' | 'told' | 'production' | 'guess' | 'none';

// How a machine of your own becomes a model, and the model is then held to production. The tools compare captures and listings.
// What goes beyond that is the reader's own work, and the text says so.
export const capture = {
  title: 'Capture, compare, correct, repeat',
  text: 'Characterizing a machine is a loop that leads into another. The first makes a model from one real machine, until it answers as its capture does. The second holds that model to your machines in production.',
  loops: [
    {
      id: 'make',
      name: 'First, characterize it',
      text: 'Each round fills in more of the model.',
      steps: [
        { name: 'Capture', text: 'roost reads the BMC over Redfish. In-\u2060band, on the server itself, you list its hardware with lspci and such.' },
        { name: 'Sanitize', text: 'Serial numbers, addresses and host names are replaced in both.' },
        { name: 'Build', text: 'roost writes down the parts that both show, with stand-ins for the rest.' },
        { name: 'Serve', text: 'tyto runs the model. Your test turns it off, and its answers follow.' },
        { name: 'Compare', text: 'tyto holds its answers against the capture, and lists where they differ.' },
        { name: 'Correct', text: 'You mend those, and put what you know in place of the stand-ins.' },
      ],
    },
    {
      id: 'keep',
      name: 'Then, true it up',
      text: 'Your telemetry and your incidents show what the model still gets wrong. Each one leads back to the next capture.',
      steps: [
        { name: 'Run', text: 'Your tools, tested on the model, go to work on the real machines.' },
        { name: 'Measure', text: 'Telemetry gives you heat and boot times. You capture machines there too, and record what your tools ask and get.' },
        { name: 'Compare', text: 'tyto compares the model with the new captures. Timing and load are yours to judge.' },
        { name: 'True up', text: 'You correct the model, and every test from then on has what production showed you.' },
      ],
    },
  ],
  joint: ['the model answers', 'as captured'],
  pause: 'Pause the loops',
  run: 'Run the loops',
  rounds: [
    { name: 'From its BMC', text: 'The parts that Redfish shows are there. It does not say how they behave.' },
    { name: 'From the server and you', text: 'In-band, the server lists its PCI bus, which Redfish does not show. You time a boot.' },
    { name: 'From production', text: 'In an incident a supply fails, and you capture that. Boot and heat now go by your telemetry.' },
  ],
  origins: {
    redfish: 'Redfish',
    inband: 'in-band',
    told: 'from you',
    production: 'production',
    guess: 'stand-in',
    none: 'not there yet',
  } satisfies Record<Origin, string>,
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
  note: 'This machine is made up. A capture says nothing beyond what one machine answered at one time, so production has the last word.',
  more: '[Walk through the first loop, no hardware needed](/tyto/docs/guides/characterize/)',
};

// From the top down, as they are drawn. The two of a layer stand side by side.
export const layers: { name: string; projects: { name: Name; text: string }[] }[] = [
  {
    name: 'Diagnosis and design',
    projects: [
      { name: 'codex', text: 'Finds where a real cluster differs from its design' },
      { name: 'augury', text: 'Finds the failing part of one real machine' },
    ],
  },
  {
    name: 'Many machines',
    projects: [
      { name: 'parliament', text: 'The power, cooling and cables that they share' },
      { name: 'flightpath', text: 'The network over those cables' },
    ],
  },
  {
    name: 'One machine',
    projects: [
      { name: 'tyto', text: 'The machine and its BMC' },
      { name: 'roost', text: 'The data that says which machine it is' },
    ],
  },
];

// These are no layers. They go into tyto's machine, or are a part of tyto's, or use them all. So they stand below the picture.
export const beside = {
  name: 'Parts and labs',
  projects: [
    { name: 'owlet', text: 'Shows the programs in the machine its state, such as that of its GPUs' },
    { name: 'cuckoo', text: "Cards on the machine’s PCI bus, first a network card" },
    { name: 'qemu-build', text: 'The QEMU that tyto boots virtual machines with' },
    { name: 'belfry', text: 'Machines to start from, and labs with real tools' },
  ],
};
