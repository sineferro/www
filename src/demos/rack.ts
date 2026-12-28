// The rack of parliament's getting started: two feeds, a shelf on each, and a busbar that either shelf holds up for four trays.
// The answers are those of a run of examples/small-rack. Run it anew before you change a version.
import type { Step } from './log.ts';

export const ran = { parliament: 'v0.5.0', tyto: 'v0.15.0' };

export type Rack = { feeds: [boolean, boolean]; trays: 'on' | 'off' | 'dark' };
export const start: Rack = { feeds: [true, true], trays: 'on' };

const reset = 'Connection reset by peer';
const power = (state: string) => `200 "PowerState":"${state}"`;

export function flip({ feeds, trays }: Rack, feed: 0 | 1): { rack: Rack; steps: Step[] } {
  const next: [boolean, boolean] = [...feeds];
  next[feed] = !feeds[feed];
  const [name, other] = feed === 0 ? [1, 2] : [2, 1];
  const answer = power(trays === 'on' ? 'On' : 'Off');
  if (!next[feed]) {
    return next.some(Boolean)
      ? { rack: { feeds: next, trays }, steps: [{ test: `Cuts feed ${name}, and shelf ${other} holds the busbar`, tool: answer }] }
      : { rack: { feeds: next, trays: 'dark' }, steps: [{ test: `Cuts feed ${name}, and the busbar falls`, tool: reset }] };
  }
  if (trays !== 'dark') return { rack: { feeds: next, trays }, steps: [{ test: `Restores feed ${name}`, tool: answer }] };
  return {
    rack: { feeds: next, trays: 'off' },
    steps: [
      { test: `Restores feed ${name}, and the BMCs start`, tool: reset },
      { test: 'Waits about 10 s for them', tool: power('Off') },
    ],
  };
}

export function turnOn({ feeds }: Rack): { rack: Rack; steps: Step[] } {
  return {
    rack: { feeds, trays: 'on' },
    steps: [
      { test: 'Has the tool turn the trays on', tool: power('PoweringOn') },
      { test: 'Waits for the machines', tool: power('On') },
    ],
  };
}
