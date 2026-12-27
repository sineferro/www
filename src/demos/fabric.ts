// Lines of what `flightpath report` prints for examples/networks/rails.yaml and swapped.yaml, and for each of them without the cable
// from leaf 1 to spine 1. Run it anew before you change the version.
export const ran = { flightpath: 'v0.2.0' };

export const switches = {
  swap: { on: 'Swap two cables', off: 'Swap them back' },
  pull: { on: 'Pull a cable to a spine', off: 'Plug it in again' },
};

const move = '2 cables to move: host-3/hca0 from leaf-2 to leaf-1, host-3/hca1 from leaf-1 to leaf-2';
const uneven = 'more or fewer cables between the two than its neighbours have (0, most have 1): leaf-1 to spine-1';

export type Report = Record<'rail-optimized' | 'worst-case throughput' | 'does not fit' | 'exit code', string>;

export function report(swap: boolean, pull: boolean): Report {
  return {
    'rail-optimized': swap ? 'no: 2 cables to move' : 'yes: 4 rails, 1 on a leaf, 2 groups of 4',
    'worst-case throughput': pull ? '3/4 at leaf-1' : '1',
    'does not fit': [swap && move, pull && uneven].filter(Boolean).join('\n') || 'nothing',
    'exit code': swap || pull ? '1' : '0',
  };
}
