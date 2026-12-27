// What a card of cuckoo's says of itself on its control socket, as a test breaks it.
// The answers are those of a run in all eight states with examples/connectx-7-ethernet.yaml, and each is a part of the status. Run it
// anew before you change the version.
import type { Switches } from './switches.ts';

export const ran = { cuckoo: 'v0.1.1' };

export const first = '"port":{"type":"ethernet","up":true,"connected":true}';

export const card: Switches = {
  cut: {
    on: { button: 'Pull the cable', test: 'Pulls the network cable', tool: '"up":false,"connected":false' },
    off: { button: 'Plug the cable in', test: 'Plugs the cable in again', tool: '"up":true,"connected":true' },
  },
  slow: {
    on: { button: 'Slow the PCIe link', test: 'Slows the PCIe link', tool: '"link":{"speed":"8GT/s","width":8}' },
    off: { button: 'Restore the PCIe link', test: 'Restores the PCIe link', tool: '"link":{"speed":"32GT/s","width":16}' },
  },
  gone: {
    on: { button: 'Drop it off the bus', test: 'Has the card fall off the bus', tool: '"cardFallOff":true' },
    off: { button: 'Power-cycle the card', test: 'Power-cycles the card, which is back', tool: '204' },
  },
};
