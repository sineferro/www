// The engine under the dial, without a page: where each part of it is at an angle of the crank, and when it runs. All is in the
// units of its drawing, from the middle of the crankshaft, with y down as in an svg. The engine lies on its side, with its head
// at the left. Angle 0 is the beginning of the intake stroke, where the piston is nearest to the head.
import { heat, stops } from './dial.ts';

export const crank = 58;
export const rod = 150;
export const strokes = ['intake', 'compression', 'power', 'exhaust'] as const;
export const cycle = 180 * strokes.length;

export const bore = 64;
export const crown = 30; // of the piston, from its pin
export const head = -(crank + rod + crown + 44);
export const port = 34; // the valves, off the middle line: the intake below it, and the exhaust above
const ride = crown + 18; // the middle of a bug before the crown, from the pin

// The exhaust goes round a bend, behind the engine and all else, and out by the lower edge of the card. It leans by some degrees
// and gets narrower with the distance.
const pipe = { x: -300, y: -60, radius: 26, wide: 18, lean: 12.5, long: 880, thin: 9 };

// The crank drives a wheel by a belt. In its middle is a drum, which takes hold in the exhaust strokes, and moves two weights by
// a rope over the blocks above them: quality up, and the wait down.
export const wheel = { x: 290, pulley: 12, rim: 44.21, drum: 14 };
export const rope = { off: 100, y: -92, block: 8 };
export const weight = { low: 66, high: -52, half: 18 };
export const tooth = (2 * Math.PI * wheel.pulley * 14) / 33; // in a loop the belt goes on by whole teeth, and the wheel by whole spokes

// The stop of the dial that the test for each bug comes down to, three from each cycle.
const catches = [
  [3, 1, 2], [1, 2, 0], [1, 2, 1], [0, 1, 2], [1, 0, 3], [1, 2, 0], [0, 2, 0],
];
export const climbs = 6; // cycles that take the quality up. The one after them is at the top
export const hot = 2; // bugs that only real hardware shows, and that no engine takes away
export const loop = cycle * catches.length;
const leaves = 540; // the exhaust stroke, in which each bug makes its way through the pipe, and falls to its stop below the card
const [trip, fall] = [100, 36];
export const falls = catches.flat().map((column, i) => ({ column, start: Math.floor(i / 3) * cycle + leaves + (i % 3) * 20 }));
const clear = 360; // what one loop did is gone by this angle of the next

const rad = (angle: number) => (angle * Math.PI) / 180;
const within = (angle: number, length: number) => ((angle % length) + length) % length;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const between = (a: number, b: number, x: number) => a + (b - a) * x;

export function stroke(angle: number): number {
  return Math.floor(within(angle, cycle) / 180);
}

// The pin of the crank, which the big end of the rod goes round with.
export function pin(angle: number) {
  return { x: -crank * Math.cos(rad(angle)), y: -crank * Math.sin(rad(angle)) };
}

// Where the piston's pin is on the middle line.
export function piston(angle: number): number {
  const { x, y } = pin(angle);
  return x - Math.sqrt(rod ** 2 - y ** 2);
}

export function open(valve: 'intake' | 'exhaust', angle: number): number {
  return strokes[stroke(angle)] === valve ? Math.sin(rad(within(angle, 180))) : 0;
}

// Where a stop of the dial is along the cylinder: the coolest at the head, and real hardware at the end of the stroke.
const [near, far] = [piston(0) - ride, piston(180) - ride];
export function level(stop: number): number {
  return between(near, far, (stop - stops[0]) / (stops[4] - stops[0]));
}

function dialAt(x: number): number {
  return between(stops[0], stops[4], clamp((x - near) / (far - near)));
}

export function waiting(j: number): number {
  return head - 40 - j * 32;
}

// The angle since the loop began, which goes on into the next one until all is cleared.
const since = (angle: number) => clear + within(angle - clear, loop);
const cleared = (angle: number) => ease((since(angle) - loop - 130) / (clear - 130));

// How high the quality is, from 0 to 1, and so how fast a team goes. The exhaust strokes take it up by a step each, to the top.
export function velocity(angle: number): number {
  const steps = catches.slice(0, climbs).reduce((sum, _, i) => sum + ease((since(angle) - i * cycle - leaves) / 180), 0);
  return (steps / climbs) * (1 - cleared(angle));
}

// How far the needle is past the end of its scale, in degrees: at the top each power stroke pushes it, and it trembles.
export function strain(angle: number): number {
  const top = ease((since(angle) - climbs * cycle) / 200) * (1 - cleared(angle));
  const push = stroke(angle) === 2 ? Math.sin(rad(within(angle, 180))) : 0;
  return top * (5 + 2 * Math.sin(rad(angle * 6)) + 6 * push);
}

// Along the middle of the pipe, or beside it: first round the bend, and then straight on.
function along(done: number, aside = 0) {
  const { x, y, radius, wide, lean, long, thin } = pipe;
  const bend = 180 + lean;
  const turned = rad(Math.min(done / 0.25, 1) * bend);
  const far = clamp((done - 0.25) / 0.75);
  const r = radius + aside * between(wide, thin, far);
  return {
    x: x - r * Math.sin(turned) + far * long * Math.cos(rad(lean)),
    y: y + r * Math.cos(turned) + far * long * Math.sin(rad(lean)),
    size: between(1, 0.5, far),
  };
}

// The two walls of the pipe, as a path.
export function walls(): string {
  return [1, -1]
    .map((aside) => {
      const r = pipe.radius + aside * pipe.wide;
      const [bent, end] = [along(0.25, aside), along(1, aside)];
      return `M${head} ${n(pipe.y + r)} H${pipe.x} A${r} ${r} 0 1 1 ${n(bent.x)} ${n(bent.y)} L${n(end.x)} ${n(end.y)}`;
    })
    .join(' ');
}

// Out by the valve, and along the pipe. Once it is round the bend, all else is before it.
function fly(done: number, from: { x: number; y: number }) {
  const out = 0.2;
  if (done < out) {
    const gone = done / out;
    return { x: between(from.x, pipe.x, gone), y: between(from.y, -port, ease(gone * 1.6)), size: 1, behind: false };
  }
  const way = (done - out) / (1 - out);
  return { ...along(way), behind: way >= 0.25 };
}

const n = (x: number) => String(Number(x.toFixed(2)));
const move = (x: number, y: number) => `translate(${n(x)} ${n(y)})`;

// The attributes of each part that moves, by its name.
export function pose(angle: number): Record<string, Record<string, string>> {
  const at = within(angle, cycle);
  const now = stroke(angle);
  const done = (at % 180) / 180; // of this stroke
  const x = piston(angle);
  const colour = heat(now === 0 ? stops[4] : dialAt(x - ride));
  // The weights go out of sight at the top and the bottom, and begin anew from there.
  const gone = cleared(angle);
  const risen = gone < 1 && gone > 0 ? 1 : velocity(angle);
  const shown = n(Math.min(1 - gone, ease((since(angle) - clear) / 80)));
  const high = between(weight.low, weight.high, risen);
  const low = between(weight.high, weight.low, risen);
  const parts: Record<string, Record<string, string>> = {
    piston: { transform: move(x, 0) },
    rod: { transform: `${move(x, 0)} rotate(${n((Math.asin(pin(angle).y / rod) * 180) / Math.PI)})` },
    crank: { transform: `rotate(${n(within(angle, 360))})` },
    intake: { transform: move(head + 16 * open('intake', angle), port) },
    exhaust: { transform: move(head + 16 * open('exhaust', angle), -port) },
    gas: {
      transform: `${move(head, 0)} scale(${n(x - crown - head)} 1)`,
      fill: now === 2 ? 'var(--signal-b)' : now === 3 ? 'var(--sl-color-gray-4)' : colour,
      opacity: n([0.14, 0.14 + 0.16 * done, 0.5 - 0.36 * done, 0.14 * (1 - done)][now]),
    },
    spark: { opacity: now === 2 ? n(clamp(1.6 - done * 8)) : '0' },
    queue: { transform: move(now === 0 ? -100 * (1 - ease((done - 0.3) / 0.7)) : 0, 0) },
    belt: { 'stroke-dashoffset': n(-rad(within(angle, loop)) * wheel.pulley) },
    wheel: { transform: `rotate(${n((within(angle, loop) * wheel.pulley) / wheel.rim)})` },
    drum: { transform: `rotate(${n((risen * (weight.low - weight.high) * 180) / Math.PI / wheel.drum)})` },
    quality: { transform: move(rope.off, high), opacity: shown },
    wait: { transform: move(-rope.off, low), opacity: shown },
    ropes: {
      d: `M${rope.off} ${rope.y} V${n(high - weight.half)} M${-rope.off} ${rope.y} V${n(low - weight.half)}`,
      opacity: shown,
    },
    qualityLevel: { 'stroke-dashoffset': n(1 - risen), opacity: shown },
    waitLevel: { 'stroke-dashoffset': n(risen), opacity: shown },
    needle: { transform: `rotate(${n(between(-110, 110, velocity(angle)) + strain(angle))})` },
    speed: { 'stroke-dashoffset': n(1 - velocity(angle)) },
  };

  // The three bugs of this cycle: in, up against the head, where they stay while they fire, and out.
  const first = Math.floor(within(angle, loop) / cycle) * 3;
  for (const [j, { column, start }] of falls.slice(first, first + 3).entries()) {
    const lane = (j - 1) * 36;
    const flown = clamp((within(angle, loop) - start) / trip);
    let spot = { x: near, y: lane, size: 1, behind: false };
    let turned = stops[column];
    if (now === 0) {
      const inlet = between(waiting(j), head + 16, ease((done - j * 0.08) / 0.4));
      const after = ease((done - 0.3 - j * 0.08) / (0.7 - j * 0.08));
      spot.x = between(inlet, x - ride, after);
      spot.y = between(port, lane, after);
      turned = stops[4];
    } else if (now === 1) {
      spot.x = x - ride;
      turned = Math.max(turned, dialAt(spot.x));
    } else if (now === 3) spot = fly(flown, spot);
    const bug = {
      transform: `${move(spot.x, spot.y)} scale(${n(spot.size)})`,
      stroke: heat(turned),
      fill: now < 2 ? 'var(--sl-color-bg)' : heat(turned),
    };
    parts[`bug${j}`] = { ...bug, opacity: spot.behind ? '0' : '1' };
    parts[`behind${j}`] = { ...bug, opacity: spot.behind && flown < 1 ? '1' : '0' };
  }

  // Each falls from the edge of the card, which hides it until then.
  for (const [i, { start }] of falls.entries()) {
    const fallen = clamp((since(angle) - start - trip) / fall);
    const seen = fallen > 0 ? n(1 - gone) : 0;
    parts[`fallen${i}`] = { style: `transform: translateY(${n(-300 * (1 - fallen ** 2))}%); opacity: ${seen}` };
  }
  return parts;
}

const [slowest, fastest] = [0.1, 0.22]; // degrees in a millisecond
const longest = 50; // a frame that comes later than this, as after a hidden tab, is no reason to leap

export class Engine {
  angle: number;
  wanted: boolean;
  seen = false;
  private last?: number;

  constructor(still: boolean) {
    this.wanted = !still;
    this.angle = still ? 100 : clear; // the still has all the bugs in the counter, and the needle high
  }

  get runs() {
    return this.wanted && this.seen;
  }

  toggle() {
    this.wanted = !this.wanted;
  }

  frame(time: number) {
    const speed = between(slowest, fastest, velocity(this.angle));
    if (this.last !== undefined) this.angle = (this.angle + Math.min(time - this.last, longest) * speed) % loop;
    this.last = time;
  }

  rest() {
    this.last = undefined;
  }
}
