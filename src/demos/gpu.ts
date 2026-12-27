// What NVML gives of a GPU as owlet is told of its state, by the walk-through "Try it without a virtual machine".
// The answers are those of a run in all eight states, in which none changed with another's switch. Run it anew before you change
// the version.
import type { Switches } from './switches.ts';

export const ran = { owlet: 'v0.1.1' };

export const first = '"Temperature":"36"  "Throttle":"0x0"';

export const gpu: Switches = {
  hot: {
    on: { button: 'Heat the GPU', test: 'Heats the GPU to 91 degrees', tool: '"Temperature":"91"  "Throttle":"0x68"' },
    off: { button: 'Cool the GPU', test: 'Cools the GPU to 36 degrees', tool: '"Temperature":"36"  "Throttle":"0x0"' },
  },
  cut: {
    on: { button: 'Take a link down', test: 'Takes the second NVLink down', tool: '"Links":"1 0 "' },
    off: { button: 'Bring the link up', test: 'Brings the link up again', tool: '"Links":"1 1 "' },
  },
  bad: {
    on: { button: 'Report a fault', test: 'Reports a critical fault', tool: '"MemoryError":true' },
    off: { button: 'Clear the fault', test: 'Clears the fault', tool: '"MemoryError":false' },
  },
};
