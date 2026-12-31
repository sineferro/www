import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fill, heat, nearest, press, redline, stops, tint, turn } from '../src/home/dial.ts';
import {
  crank, cycle, Engine, falls, head, loop, open, pin,
  piston, pose, rod, stroke, strokes, velocity, weight, climbs, strain, tooth, wheel,
} from '../src/home/engine.ts';
import { members, ran as captureRan } from '../src/demos/capture.ts';
import { card, ran as cardRan } from '../src/demos/card.ts';
import { ran as fabricRan, report } from '../src/demos/fabric.ts';
import { gpu, ran as gpuRan } from '../src/demos/gpu.ts';
import { flip, ran, start, turnOn } from '../src/demos/rack.ts';
import { depthOf, has, hasMark, isPart, released, releaseOf, skips, stateOf, tagOf, waiting } from '../src/home/facts.ts';
import { Player } from '../src/home/player.ts';
import projects from '../projects/index.mjs';
import { beside, capture, catalog, dial, engine, firmware, layers, library, scenarios, search, settings } from '../src/home/words.ts';
import { inOrder, names, sections } from '../src/home/sections.ts';
import copy from '../copy/home.json' with { type: 'json' };
import { textsOf } from '../lib/editor/marks.mjs';

const rests = [1, 2, 0];
const deck = (still = false) => new Player(rests, 4, still);
const go = (player, times) => {
  for (let i = 0; i < times; i++) player.next();
  return [player.at, player.beat];
};

test('the deck goes through the beats of a scenario, on to the next one, and from the last to the first', () => {
  assert.deepEqual(go(deck(), 3), [0, 3]);
  assert.deepEqual(go(deck(), 4), [1, 0]);
  assert.deepEqual(go(deck(), 12), [0, 0]);
});

test('a pointer or the focus holds the beats, which go on afterwards within the scenario', () => {
  const player = deck();
  player.hold(true);
  assert.equal(player.runs, false);
  player.hold(false);
  assert.equal(player.runs, true);
  assert.deepEqual(go(player, 5), [0, 1]);
});

test('a touch ends the flipping and not the beats', () => {
  const player = deck();
  player.touch();
  assert.equal(player.runs, true);
  assert.deepEqual(go(player, 4), [0, 0]);
});

test('pause stops all, and play goes on under the pointer that pressed it', () => {
  const player = deck();
  player.toggle();
  assert.equal(player.runs, false);
  player.hold(true);
  player.toggle();
  assert.equal(player.runs, true);
  assert.deepEqual(go(player, 4), [0, 0]);
});

test('a picked beat stays', () => {
  const player = deck();
  player.pick(2);
  assert.deepEqual([player.beat, player.runs, player.flipping], [2, false, false]);
});

test('with reduced motion nothing runs, and each scenario shows the beat that tells the most', () => {
  const player = deck(true);
  assert.deepEqual([player.beat, player.runs], [1, false]);
  player.show(1);
  assert.deepEqual([player.at, player.beat], [1, 2]);
  player.toggle();
  assert.equal(player.runs, true);
});

test('the arrows go round, Home and End to the ends, and another key is left alone', () => {
  const player = deck();
  const press = (key) => [player.key(key), player.at];
  assert.deepEqual(press('ArrowLeft'), [true, 2]);
  assert.deepEqual(press('ArrowRight'), [true, 0]);
  assert.deepEqual(press('ArrowDown'), [true, 1]);
  assert.deepEqual(press('ArrowUp'), [true, 0]);
  assert.deepEqual(press('End'), [true, 2]);
  assert.deepEqual(press('Home'), [true, 0]);
  assert.deepEqual(press('Tab'), [false, 0]);
});

test('a swipe to the left brings the next scenario, and scrolling none', () => {
  const player = deck();
  const swipe = (dx, dy) => (player.swipe(dx, dy), player.at);
  assert.equal(swipe(-80, 10), 1);
  assert.equal(swipe(80, 10), 0);
  assert.equal(swipe(-30, 0), 0);
  assert.equal(swipe(-80, 70), 0);
});

test('how far a project is comes from its entry and its release', () => {
  const from = [{ repo: 'o/out', tag: 'v1' }, { repo: 'o/later', unreleased: true }];
  assert.deepEqual(['out', 'later', 'idea'].map((name) => stateOf(name, from)), ['released', 'unreleased', 'developing']);
  assert.deepEqual(waiting(['out', 'later', 'idea'], from), ['later']);
});

test('a release leads to its own page, and a project without one to none', () => {
  const from = [{ repo: 'o/out', tag: 'v1' }, { repo: 'o/later', unreleased: true }];
  assert.deepEqual(releaseOf('out', from), { tag: 'v1', href: 'https://github.com/o/out/releases/tag/v1' });
  assert.deepEqual(['later', 'idea'].map((name) => releaseOf(name, from)), [undefined, undefined]);
  assert.equal(releaseOf('open', [{ repo: 'o/open', tag: 'main' }]).href, 'https://github.com/o/open/tree/main');
});

test('the styles of the demos leave the marks alone, whose masks a fill would close', () => {
  const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const marks = new Set(['mark', 'project-mark', 'part', 'drawn', 'late', 'ends', 'line', 'thin']);
  const names = [...read('styles/demo.css').replace(/\/\*.*?\*\//gs, '').matchAll(/\.([a-z][\w-]*)/g)].map(([, name]) => name);
  assert.deepEqual(names.filter((name) => marks.has(name)), []);
  assert.match(read('components/Hero.astro'), /'drawn'/);
});

test('a demo shows answers of the release whose docs are here', () => {
  assert.equal(ran.parliament, tagOf('parliament'));
  assert.equal(fabricRan.flightpath, tagOf('flightpath'));
  assert.equal(gpuRan.owlet, tagOf('owlet'));
  assert.equal(cardRan.cuckoo, tagOf('cuckoo'));
  assert.equal(captureRan.roost, tagOf('roost'));
  assert.match(readFileSync(new URL('../src/components/NodeDemo.astro', import.meta.url), 'utf8'), new RegExp(`from tyto ${tagOf('tyto')} serving`));
});

test('either feed holds up the rack, and only without both do its trays go dark and come back off', () => {
  const tools = ({ steps }) => steps.map(({ tool }) => tool);
  for (const [one, two] of [[0, 1], [1, 0]]) {
    const held = flip(start, one);
    assert.equal(held.rack.trays, 'on');
    assert.deepEqual(tools(held), ['200 "PowerState":"On"']);
    const dark = flip(held.rack, two);
    assert.equal(dark.rack.trays, 'dark');
    assert.deepEqual(tools(dark), ['Connection reset by peer']);
    const back = flip(dark.rack, one);
    assert.equal(back.rack.trays, 'off');
    assert.deepEqual(tools(back), ['Connection reset by peer', '200 "PowerState":"Off"']);
    assert.deepEqual(tools(flip(back.rack, two)), ['200 "PowerState":"Off"']);
    assert.deepEqual(turnOn(back.rack).rack, { feeds: back.rack.feeds, trays: 'on' });
  }
});

test('the report of a network fails for each change of its cables, and only the pulled one costs throughput', () => {
  const says = [[false, false], [true, false], [false, true], [true, true]].map((cables) => report(...cables));
  assert.deepEqual(says.map((lines) => lines['exit code']), ['0', '1', '1', '1']);
  assert.deepEqual(says.map((lines) => lines['worst-case throughput']), ['1', '1', '3/4 at leaf-1', '3/4 at leaf-1']);
  assert.deepEqual(says.map((lines) => lines['rail-optimized'].slice(0, 3)), ['yes', 'no:', 'yes', 'no:']);
  assert.deepEqual(says.map((lines) => lines['does not fit'].split('\n').length), [1, 1, 1, 2]);
});

test('each switch of a demo has another answer on than off', () => {
  for (const { on, off } of [...Object.values(gpu), ...Object.values(card)]) {
    for (const key of ['button', 'test', 'tool']) assert.notEqual(on[key], off[key]);
  }
  assert.deepEqual(members.filter(({ raw, clean }) => raw === clean).map(({ member }) => member), ['Model']);
});

test('a mark in the lists of projects is grey until the project is released', () => {
  const at = (entry) => ['belfry', [{ repo: 'o/belfry', ...entry }]];
  assert.deepEqual([{ unreleased: true }, { tag: 'v1' }].map((entry) => released(...at(entry))), [false, true]);
  assert.equal(released('codex', []), false);
  const source = (name) => readFileSync(new URL(`../src/components/${name}.astro`, import.meta.url), 'utf8');
  for (const [name, count] of [['home/Tiles', 1], ['Layers', 2]]) {
    const marks = source(name).match(/<Mark [^>]*>/g);
    assert.equal(marks.length, count);
    for (const mark of marks) assert.match(mark, /grey=\{!released\(/, name);
  }
});

test('the marks of the parts have colours of their own, and those of the programs do not', () => {
  assert.deepEqual(['owlet', 'cuckoo', 'qemu-build', 'belfry'].filter((name) => !isPart(name)), []);
  assert.deepEqual(['tyto', 'roost', 'parliament', 'flightpath', 'updraft', 'codex', 'augury'].filter(isPart), []);
  const marks = new URL('../src/assets/marks/', import.meta.url);
  for (const file of readdirSync(marks)) assert.doesNotMatch(readFileSync(new URL(file, marks), 'utf8'), /stop-color="#/, file);
});

test('the line goes to the deepest project that takes part, and past the data center where none is there', () => {
  assert.equal(depthOf(['parliament', 'codex']), 1);
  assert.equal(depthOf(['cuckoo', 'tyto']), 3);
  assert.equal(skips(['tyto', 'roost']), true);
  assert.equal(skips(['tyto', 'flightpath']), false);
});

test('what came with a release is there once its docs are of that release or a later one', () => {
  const at = (tag) => [{ repo: 'o/tyto', tag }];
  assert.deepEqual(['v0.4.0', 'v0.5.0', 'v0.5.1', 'v0.10.0', 'v1.0.0'].map((tag) => has('v0.5.0', at(tag))), [false, true, true, true, true]);
  assert.equal(has('v0.5.1', at('v0.5.0')), false);
  assert.equal(has('v0.5.0', []), false);
});

test('the dial has a stop for each setting, all equally far apart, and real hardware is the last', () => {
  assert.equal(stops.length, settings.length);
  assert.equal(settings.at(-1).name, copy.dial.settings.real.name);
  assert.deepEqual(stops.slice(1).map((stop, i) => stop - stops[i]), [65, 65, 65, 65]);
});

test('the dial turns to the stop nearest to the hand', () => {
  assert.deepEqual(stops.map(nearest), [0, 1, 2, 3, 4]);
  assert.deepEqual([-98, -97, 97, 98].map(nearest), [0, 1, 3, 4]);
});

test('a hand is at an angle from the top, and not past the ends of the dial', () => {
  assert.equal(turn(0, -50, 100), 0);
  assert.equal(turn(50, 0, 100), 90);
  assert.equal(turn(-50, 0, 100), -90);
  assert.equal(turn(10, 90, 100), 130);
  assert.equal(turn(-10, 90, 100), -130);
  assert.equal(turn(5, 5, 100), undefined);
});

test('the arc fills with the dial, all the way to real hardware', () => {
  assert.deepEqual(stops.map(fill), [0, 65, 130, 195, 260]);
  assert.equal(fill(-100), 30);
  const css = readFileSync(new URL('../src/styles/home-dial.css', import.meta.url), 'utf8');
  stops.forEach((stop, i) => assert.ok(css.includes(`.stop-${i} :checked) { --fill: ${fill(stop)}; --turn: ${stop}deg;`), `stop ${i}`));
});

test('each stop of the dial that leads to a guide says since which release it is there', () => {
  for (const { name, link, since } of [...settings, ...Object.values(firmware)]) if (link) assert.match(since ?? '', /^v\d/, name);
});

test('the arc of the dial goes from blue to green and on to white without a break, and has no red', () => {
  assert.match(tint(stops[0]), /--signal-a/);
  assert.match(tint(redline), /--signal-white\) 0%, var\(--signal-b/);
  assert.match(tint(stops[4]), /--signal-white\) 100%/);
  for (let angle = stops[0]; angle <= stops[4]; angle++) assert.doesNotMatch(tint(angle), /hot|redline/);
});

test('the redline begins where the system sees its parts, at once, and is hottest at real hardware', () => {
  assert.equal(settings[stops.indexOf(redline)].mark, copy.dial.settings.parts.mark);
  const [cool, hot] = ['var(--signal-b) %, var(--signal-a)', 'var(--hot) %, var(--redline)'];
  const at = (angle) => heat(angle).replace('color-mix(in oklab, ', '').replace(/\)$/, '').replace(/[\d.]+%/, '%');
  assert.deepEqual([stops[0], stops[2], redline - 1, redline, stops[4]].map(at), [cool, cool, cool, hot, hot]);
  const share = (angle) => Number(heat(angle).match(/([\d.]+)%/)[1]);
  assert.deepEqual([stops[0], stops[3] - 97.5, redline, stops[4]].map(share), [0, 50, 0, 100]);
});

test('the keys turn the dial, and stop at its ends', () => {
  assert.deepEqual(['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home', 'End'].map((key) => press(key, 2)), [3, 3, 1, 1, 0, 4]);
  assert.equal(press('ArrowRight', 4), 4);
  assert.equal(press('ArrowLeft', 0), 0);
  assert.equal(press('Tab', 1), undefined);
});

test('no text of the dial says that a simulated setting is like real hardware', () => {
  // The title asks for fidelity, and claims none.
  const { title, ...rest } = dial;
  assert.match(title, /^How much fidelity .*\?$/);
  const words = JSON.stringify([settings, firmware, rest, engine, capture, layers]);
  assert.doesNotMatch(words, /realistic|faithful|accura|fidelity|identical|almost|(just|same) (like|as) (a|the) real|as on real/i);
});

test('beside a project in development, the text says whose the output is, or that all is an illustration', () => {
  const developing = scenarios.filter(({ uses }) => uses.some((name) => stateOf(name) === 'developing'));
  assert.deepEqual(developing.map(({ id }) => id), ['cabling', 'find']);
  for (const { id, beats, today } of developing) {
    for (const words of ['in development', 'illustration']) assert.ok(today.includes(words), `the last paragraph of ${id}.mdx has to say "${words}", as a project in it is not there yet`);
    assert.equal(beats.some(({ say }) => say), /lines above are from parliament and flightpath/.test(today), `only if ${id}.mdx has \`output\`, its last paragraph has to say that "The lines above are from parliament and flightpath"`);
  }
});

test('augury alone looks for the failing part, and a simulation joins it only in the last beat', () => {
  const { uses, last } = scenarios.find(({ id }) => id === 'find');
  assert.deepEqual(uses.filter((name) => !last.includes(name)), ['augury']);
  assert.ok(last.length > 0 && scenarios.every(({ uses, last = [] }) => last.every((name) => uses.includes(name))));
});

test('roost is lit less where codex and augury read from it how a thing should be', () => {
  assert.deepEqual(scenarios.filter(({ half }) => half).map(({ id, half }) => [id, half]), [['cabling', ['roost']], ['find', ['roost']]]);
});

test('you cause the outage before the alert fires, and only then take the snapshot', () => {
  const [{ act }] = scenarios.find(({ id }) => id === 'runbook').beats;
  assert.match(act, /^You .*on purpose.*alert fires.*snapshot/, 'step 1 of runbook.mdx has to say that you cause it "on purpose", then that the "alert fires", then the "snapshot"');
});

test('each scenario has four beats, and shows one of them at rest', () => {
  for (const { id, beats, rest } of scenarios) {
    assert.equal(beats.length, 4, id);
    assert.ok(beats[rest], id);
    for (const { act, say, note } of beats) assert.ok(!say !== !note, act);
  }
});

const around = Array.from({ length: cycle / 15 }, (_, i) => i * 15);
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} and ${b}`);
const numbers = (text) => text.match(/-?[\d.]+/g).map(Number);

test('the rod of the engine reaches from the piston to the pin of the crank, as drawn too', () => {
  // As an svg turns the point (x, 0) by an angle.
  const turned = (x, by) => [x * Math.cos((by * Math.PI) / 180), x * Math.sin((by * Math.PI) / 180)];
  for (const angle of around) {
    const { x, y } = pin(angle);
    near(Math.hypot(x, y), crank, `crank at ${angle}`);
    near(Math.hypot(x - piston(angle), y), rod, `rod at ${angle}`);
    const [wrist, , lean] = numbers(pose(angle).rod.transform);
    const [bigX, bigY] = turned(rod, lean);
    const [pinX, pinY] = turned(-crank, numbers(pose(angle).crank.transform)[0]);
    assert.ok(Math.abs(wrist + bigX - pinX) < 0.1 && Math.abs(bigY - pinY) < 0.1, `drawn at ${angle}`);
  }
});

test('the piston goes away from the head in intake and power, and to it in compression and exhaust', () => {
  assert.deepEqual([90, 270, 450, 630].map((angle) => strokes[stroke(angle)]), ['intake', 'compression', 'power', 'exhaust']);
  for (const angle of around) assert.equal(piston(angle + 1) > piston(angle), stroke(angle) % 2 === 0, `at ${angle}`);
  assert.equal(stroke(cycle), 0);
});

test('each valve opens in its own stroke, and both are shut in compression and power', () => {
  assert.deepEqual([90, 270, 450, 630].map((angle) => open('intake', angle)), [1, 0, 0, 0]);
  assert.deepEqual([90, 270, 450, 630].map((angle) => open('exhaust', angle)), [0, 0, 0, 1]);
  for (const angle of around) assert.ok(open('intake', angle) * open('exhaust', angle) === 0);
});

test('the spark is there at the beginning of power alone', () => {
  assert.deepEqual([0, 270, 359, 365, 450, 630].filter((angle) => pose(angle).spark.opacity > 0), [365]);
});

test('compression takes a bug out of the redline, down to the colour of its own stop and no further', () => {
  const colours = (angle) => [0, 1, 2].map((j) => pose(angle)[`bug${j}`].stroke);
  assert.deepEqual(colours(179), [0, 1, 2].map(() => heat(stops[4])));
  for (const colour of colours(200)) assert.match(colour, /--redline/);
  assert.deepEqual(colours(359), falls.slice(0, 3).map(({ column }) => heat(stops[column])));
});

const fallen = (angle) => falls.filter((_, i) => pose(angle)[`fallen${i}`].style === 'transform: translateY(0%); opacity: 1').length;
const height = (angle, name) => numbers(pose(angle)[name].transform)[1];
const needle = (angle) => numbers(pose(angle).needle.transform)[0];

test('each exhaust stroke puts its bugs into the counter, and takes quality and the needle up and the wait down', () => {
  for (let i = 1; i < climbs; i++) {
    const [before, half, after] = [i * cycle + 540, i * cycle + 630, (i + 1) * cycle - 1];
    assert.deepEqual([fallen(before), fallen(after)], [i * 3, i * 3 + 3]);
    for (const [a, b] of [[before, half], [half, after]]) {
      assert.ok(height(b, 'quality') < height(a, 'quality') - 5 && height(b, 'wait') > height(a, 'wait') + 5, `weights in cycle ${i}`);
      assert.ok(needle(b) > needle(a) + 10, `needle in cycle ${i}`);
    }
    near(needle(before - 400), needle(before), 'the needle at rest between');
  }
});

test('the needle and the weights are at the same share of their way, on one rope', () => {
  const way = weight.low - weight.high;
  for (let angle = 360; angle <= climbs * cycle; angle += 45) {
    const share = (needle(angle) + 110) / 220;
    assert.ok(Math.abs((weight.low - height(angle, 'quality')) / way - share) < 0.001, `at ${angle}`);
    assert.ok(Math.abs(height(angle, 'quality') + height(angle, 'wait') - weight.low - weight.high) < 0.05, `at ${angle}`);
  }
});

test('the top is held for a cycle and a little more, and the needle strains there past the end of its scale', () => {
  const top = climbs * cycle;
  assert.equal(loop, top + cycle);
  assert.ok(needle(top - 180) < 110);
  for (let angle = top; angle <= loop + 130; angle += 5) assert.equal(velocity(angle), 1, `at ${angle}`);
  const held = Array.from({ length: 100 }, (_, i) => needle(top + 200 + i * 5));
  assert.ok(Math.min(...held) > 111 && Math.max(...held) > 118 && Math.max(...held) < 125);
  for (let angle = 360; angle < loop + 360; angle += 5) assert.ok(Math.abs(strain(angle + 5) - strain(angle)) < 2, `at ${angle}`);
});

test('the wheel and the belt go on by whole spokes and teeth in a loop, so neither leaps', () => {
  const turns = loop / 360;
  const whole = (x, what) => assert.ok(Math.abs(x - Math.round(x)) < 0.01, `${what}: ${x}`);
  whole((5 * turns * wheel.pulley) / wheel.rim, 'spokes');
  whole((2 * Math.PI * wheel.pulley * turns) / tooth, 'teeth');
});

test('a bug goes out through the pipe without a leap, and is behind all else once it is round the bend', () => {
  const at = (angle) => {
    const { bug0, behind0 } = pose(angle);
    assert.ok(Number(bug0.opacity) + Number(behind0.opacity) === 1, `one at ${angle}`);
    const [x, y] = numbers(bug0.transform);
    return { x, y, behind: behind0.opacity === '1' };
  };
  const changes = [];
  for (let angle = 541; angle < 639; angle += 1) {
    const [here, next] = [at(angle), at(angle + 1)];
    assert.ok(Math.hypot(next.x - here.x, next.y - here.y) < 18, `at ${angle}`);
    if (next.behind !== here.behind) changes.push(next);
  }
  assert.equal(changes.length, 1);
  assert.ok(changes[0].behind && changes[0].x < head && changes[0].y < -80);
  assert.deepEqual([pose(640).bug0.opacity, pose(640).behind0.opacity], ['0', '0']);
});

test('most tests come down to the cool side, and none of the engine stay with real hardware', () => {
  const columns = [0, 1, 2, 3, 4].map((column) => falls.filter((bug) => bug.column === column).length);
  assert.equal(columns[4], 0);
  assert.ok(columns[3] < Math.min(...columns.slice(0, 3)));
  assert.ok(Math.max(...columns) <= 7, 'one row of the counter');
});

test('all is cleared before the next bugs fall, and nothing leaps where the loop begins anew', () => {
  assert.deepEqual([fallen(0), fallen(360), velocity(0), velocity(360)], [falls.length, 0, 1, 0]);
  assert.deepEqual([359.9, 360].map((angle) => Math.round(pose(angle).quality.opacity)), [0, 0]);
  for (let angle = 0; angle < loop; angle += 5) assert.ok(Math.abs(velocity(angle + 5) - velocity(angle)) < 0.06, `at ${angle}`);
  assert.deepEqual(pose(loop), pose(0));
});

test('the engine turns faster as the velocity goes up, and its still has all the bugs', () => {
  const step = (angle) => {
    const running = new Engine(false);
    running.angle = angle;
    running.frame(0);
    running.frame(10);
    return running.angle - angle;
  };
  assert.ok(step(400) < step(2200) && step(2200) < step(4200) && step(4200) > 1.8 * step(400) && step(4200) < 2.5 * step(400));
  assert.equal(fallen(new Engine(true).angle), falls.length);
  assert.equal(velocity(new Engine(true).angle), 1);
  assert.equal(fallen(new Engine(false).angle), 0);
});

test('the engine runs only while it is wanted and in view', () => {
  const runs = [];
  const running = new Engine(false);
  const note = () => runs.push(running.runs);
  note();
  running.seen = true;
  note();
  for (let i = 0; i < 4; i++) (running.toggle(), note());
  running.toggle();
  running.seen = false;
  running.seen = true;
  note();
  assert.deepEqual(runs, [false, true, false, true, false, true, false]);
  const still = new Engine(true);
  still.seen = true;
  assert.equal(still.runs, false);
  still.toggle();
  assert.equal(still.runs, true);
});

test('the engine turns by the time between two frames, and makes no leap after a rest', () => {
  const running = new Engine(false);
  const from = running.angle;
  running.frame(1000);
  assert.equal(running.angle, from);
  running.frame(1016);
  const step = running.angle - from;
  assert.ok(step > 0);
  running.frame(1048);
  const three = running.angle - from;
  assert.ok(three > 2.9 * step && three < 3.1 * step);
  running.rest();
  running.frame(900000);
  near(running.angle - from, three, 'after a rest');
  running.frame(990000);
  assert.ok(running.angle - from < 20 * step);
});

test('the words of the engine: one for each stroke, HOOTL named once, and no number', () => {
  assert.equal(Object.keys(engine.strokes).length, strokes.length);
  const words = textsOf(engine).map(({ text }) => text).join('\n');
  assert.equal(words.match(/HOOTL/g)?.length, 1, 'the words of the engine name HOOTL once');
  assert.doesNotMatch(words, /\d|\u2014/, 'the words of the engine claim no number');
});

test('who looks for a mock finds the word at the modelled machine and its BMC, and no recording or firmware has it', () => {
  const mocks = (text) => /\bmock/.test(JSON.stringify(text));
  assert.deepEqual(settings.map(mocks), [false, true, false, false, false]);
  assert.deepEqual(Object.keys(firmware).filter((id) => mocks(firmware[id])), ['off']);
  assert.ok(mocks(catalog.lines.tyto));
  const [, tyto] = /^description: (.+)$/m.exec(readFileSync(new URL('../docs/tyto/index.mdx', import.meta.url), 'utf8'));
  for (const description of [search.description, tyto]) assert.match(description, /\bmock\b.*\bBMC\b/);
});

test('one loop makes the model from a capture, and the next one holds it to production', () => {
  const [make, keep] = capture.loops.map(({ steps }) => steps);
  assert.deepEqual([make.length, keep.length], [6, 4]);
  assert.match(make[4].text, /capture/, 'step 5 of the first loop has to say that it compares with the capture');
  assert.match(keep[2].text, /yours to judge/, 'step 3 of the second loop has to say that the result is "yours to judge"');
  assert.match(capture.note, /says nothing/, 'the note has to say what a capture "says nothing" of');
});

test('each point on the way adds to the model and takes nothing from it, and heat is a stand-in until production', () => {
  const worth = { none: 0, guess: 1, told: 2, inband: 2, redfish: 2, production: 3 };
  const sums = Object.values(capture.rounds).map((_, round) => capture.parts.reduce((sum, { from }) => sum + worth[from[round]], 0));
  assert.ok(sums.every((sum, i) => i === 0 || sum > sums[i - 1]), sums);
  for (const { name, from } of capture.parts) from.slice(1).forEach((at, i) => assert.ok(worth[at] >= worth[from[i]], name));
  assert.deepEqual(capture.parts.find(({ name }) => name === 'Heating').from, ['guess', 'guess', 'production']);
});

test('the PCI bus of a model comes from the server itself, as no Redfish capture has it', () => {
  assert.deepEqual(capture.parts.find(({ name }) => name === 'PCI bus').from, ['none', 'inband', 'inband']);
  assert.match(capture.loops[0].steps[0].text, /Redfish.*In-\u2060band, on the server itself/);
});

test('a light that is lost grows where it stands', () => {
  // `scale` would grow its way along the line too, and so throw it off.
  assert.doesNotMatch(readFileSync(new URL('../src/home/deck.ts', import.meta.url), 'utf8'), /\bscale: /);
});

const besides = beside.projects.map(({ name }) => name);

test('each project with a file in projects/ is on the home page, and belfry is past development', () => {
  const names = [...Object.keys(catalog.lines), ...Object.keys(catalog.beside), ...Object.keys(catalog.library)];
  for (const { repo } of projects) assert.ok(names.includes(repo.split('/')[1]), repo);
  assert.equal(stateOf('belfry') === 'developing', false);
});

test('the layers have the programs once, those in development on top, and the tiles go up through them', () => {
  const up = layers.toReversed().flatMap(({ projects }) => projects.map(({ name }) => name));
  assert.deepEqual(up, Object.keys(catalog.lines));
  assert.deepEqual(layers.map(({ projects }) => projects.some(({ name }) => stateOf(name) === 'developing')), [true, false, false]);
});

test('what goes with the programs is no layer, and the home page and the About page have the same of it', () => {
  assert.deepEqual(besides, Object.keys(catalog.beside));
  assert.deepEqual(besides.filter((name) => name in catalog.lines), []);
});

test('the library stands apart from the programs and their parts, on the home page and the About page', () => {
  const names = library.projects.map(({ name }) => name);
  assert.deepEqual(names, Object.keys(catalog.library));
  assert.deepEqual(names.filter((name) => name in catalog.lines || besides.includes(name)), []);
});

test('a project without a mark is shown without one, and only that', () => {
  assert.deepEqual(['tyto', 'cuckoo', 'qemu-build', 'nobody'].map(hasMark), [true, true, true, false]);
  for (const name of ['home/Tiles', 'Layers', 'Hero']) {
    assert.match(readFileSync(new URL(`../src/components/${name}.astro`, import.meta.url), 'utf8'), /hasMark\(/, name);
  }
});

test('the home page has the sections that are listed, each once and in that order', () => {
  assert.deepEqual(inOrder(['catalog', 'dial', 'catalog', 'gone']), ['catalog', 'dial']);
  assert.deepEqual(sections, JSON.parse(readFileSync('copy/order.json', 'utf8')).sections);
  const page = readFileSync('src/components/home/Sections.astro', 'utf8');
  for (const name of Object.keys(names)) assert.match(page, new RegExp(`[{ ]${name}: [A-Z]`));
});
