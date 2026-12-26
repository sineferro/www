// The rules of the dial, without a page: its stops, and where a hand or a key turns it.

// In degrees from the top.
export const stops = [-130, -65, 0, 65, 130];
// Where the engine has its redline, as a rev counter does: from where the system sees its parts to real hardware.
export const redline = stops[3];
const [first, last] = [stops[0], stops[stops.length - 1]];

// The angle of a pointer that is dx to the right of the middle and dy below it, held within the dial. In the very middle
// a pointer has none.
export function turn(dx: number, dy: number, radius: number): number | undefined {
  if (Math.hypot(dx, dy) < radius * 0.15) return undefined;
  return Math.max(first, Math.min(last, (Math.atan2(dx, -dy) * 180) / Math.PI));
}

// How many degrees of the arc are filled.
export function fill(angle: number): number {
  return angle - first;
}

const cool = ['--signal-a', '--signal-b'];
function mix(angle: number, beyond: string[]): string {
  const [from, to, [a, b]] = angle < redline ? [first, redline, cool] : [redline, last, beyond];
  return `color-mix(in oklab, var(${b}) ${Math.round((100 * (angle - from)) / (to - from))}%, var(${a}))`;
}

// The colour at an angle of the arc: from blue to green, and on to white. Red would read as an error there.
export const tint = (angle: number) => mix(angle, ['--signal-b', '--signal-white']);

// The colour of a bug in the engine that shows at this angle: from blue to green, and from the redline on, at once, red.
export const heat = (angle: number) => mix(angle, ['--redline', '--hot']);

export function nearest(angle: number): number {
  const away = stops.map((stop) => Math.abs(stop - angle));
  return away.indexOf(Math.min(...away));
}

// A dial has ends, where radio buttons go round.
export function press(key: string, at: number): number | undefined {
  const end = stops.length - 1;
  const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, Home: 0, End: end }[key];
  return to === undefined ? undefined : Math.max(0, Math.min(end, to));
}
