// From packages and their imports to a drawing: groups of packages, the lines between them that say something, and places for
// both.

/**
 * @typedef {import('./dependencies.mjs').Package} Package
 * @typedef {{ name: string, packages: string[], uses: string[] }} Group `uses` has the groups that it imports, by name
 * @typedef {{ id: string, width: number, height: number, across?: boolean }} Box one that is `across` is as wide as the drawing
 * @typedef {{ from: string, to: string, kind?: string }} Line
 * @typedef {{ d: string, from: string[], to: string, kind: string, end: boolean }} Segment
 * @typedef {{ width: number, height: number, boxes: (Box & { x: number, y: number })[], segments: Segment[] }} Drawing
 */

/** All that is reached from some, without them unless a way leads back. */
export function reached(from, next) {
  const seen = new Set();
  const open = [...from];
  while (open.length > 0) {
    for (const one of next(open.pop())) {
      if (!seen.has(one)) open.push(one);
      seen.add(one);
    }
  }
  return seen;
}

/**
 * The packages that the project's programs are made of, and the others, which are for tests, examples or other programs. Of a
 * library, which may bring a tool too, only the commands are apart.
 * @param {Package[]} packages
 * @param {boolean} [isLibrary]
 */
export function parted(packages, isLibrary = false) {
  const imports = new Map(packages.map((one) => [one.path, one.imports]));
  const programs = packages.filter(({ path, main }) => main && /^(cmd\/[^/]+)?$/.test(path)).map(({ path }) => path);
  const made = new Set([...programs, ...reached(programs, (one) => imports.get(one) ?? [])]);
  const isIn = ({ path, main }) => (isLibrary ? !main : made.has(path));
  return { inside: packages.filter(isIn), outside: packages.filter((one) => !isIn(one)) };
}

/** The directory that a package is listed under. Those in internal/ are told apart. */
export const directoryOf = (path) =>
  path
    .split('/')
    .slice(0, path.startsWith('internal/') ? 2 : 1)
    .join('/');

/**
 * The packages by their directory. Go has no circle of packages, but directories can use each other. Then one is in several
 * parts, so that a drawing can go one way. Packages that are alone in their directory and use no other are one group, `base`, if there
 * are at least three of them.
 * @param {Package[]} packages
 * @returns {Group[]}
 */
export function groupsOf(packages) {
  const groupOf = new Map(packages.map(({ path }) => [path, path]));
  const usesOf = () => {
    const uses = new Map([...groupOf.values()].map((group) => [group, new Set()]));
    for (const { path, imports } of packages) {
      const group = groupOf.get(path);
      for (const one of imports) if (groupOf.has(one) && groupOf.get(one) !== group) uses.get(group).add(groupOf.get(one));
    }
    return uses;
  };
  const isCircle = (group) => {
    const uses = usesOf();
    return reached([group], (one) => uses.get(one)).has(group);
  };
  const directories = Map.groupBy(packages.map(({ path }) => path).sort(), directoryOf);
  for (const [directory, paths] of directories) {
    const parts = [];
    for (const path of paths) {
      const part = parts.find((one) => {
        groupOf.set(path, one);
        return !isCircle(one);
      });
      if (part) continue;
      parts.push(parts.length === 0 ? directory : `${directory}:${parts.length + 1}`);
      groupOf.set(path, parts.at(-1));
    }
  }
  const uses = usesOf();
  const alone = [...directories]
    .filter(([directory, paths]) => paths.length === 1 && uses.get(directory).size === 0)
    .map(([directory]) => directory);
  if (alone.length >= 3) for (const path of alone) groupOf.set(directories.get(path)[0], base);
  const merged = usesOf();
  return [...Map.groupBy(groupOf.keys(), (path) => groupOf.get(path))].map(([name, paths]) => ({
    name,
    packages: paths,
    uses: [...merged.get(name)].sort(),
  }));
}

/** The name of the group of those that use no other. No directory has it. */
export const base = '*';

/**
 * Without the lines that a longer way says too: if a uses b and b uses c, there is no line from a to c.
 * @param {Line[]} lines
 */
export function reduced(lines) {
  const next = Map.groupBy(lines, ({ from }) => from);
  const to = (one) => (next.get(one) ?? []).map((line) => line.to);
  return lines.filter(
    ({ from, to: end }) =>
      !reached(
        to(from).filter((one) => one !== end),
        to,
      ).has(end),
  );
}

const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);
const key = ({ to, kind = '' }) => `${kind} ${to}`;

/**
 * Boxes in rows, each above all that it uses. Lines of a kind to one box run together, and pass a row in a gap between its boxes.
 * @param {Box[]} boxes
 * @param {Line[]} lines
 * @param {{ width: number, gap?: number, lane?: number, rise?: number }} options
 * @returns {Drawing}
 */
export function draw(boxes, lines, { width, gap = 16, lane = 12, rise = 44 }) {
  const byId = new Map(boxes.map((box) => [box.id, box]));
  const uses = Map.groupBy(lines, ({ from }) => from);
  const users = Map.groupBy(lines, ({ to }) => to);
  const circle = boxes
    .map(({ id }) => id)
    .filter((id) => reached([id], (one) => (uses.get(one) ?? []).map(({ to }) => to)).has(id));
  if (circle.length > 0) throw new Error(`a drawing cannot go in a circle: ${circle.join(', ')}`);
  const depths = new Map();
  const depth = (id) => {
    if (!depths.has(id)) depths.set(id, 1 + Math.max(-1, ...(uses.get(id) ?? []).map(({ to }) => depth(to))));
    return depths.get(id);
  };
  // A box comes once all that use it are above. Of those, the one with the longest way below it comes first.
  const rows = [];
  const rowOf = new Map();
  const wait = new Set(
    boxes
      .map(({ id }) => id)
      .sort(
        (a, b) =>
          depth(b) - depth(a) || Number(Boolean(byId.get(a).across)) - Number(Boolean(byId.get(b).across)) || (a < b ? -1 : 1),
      ),
  );
  while (wait.size > 0) {
    const ready = [...wait].filter((id) => (users.get(id) ?? []).every(({ from }) => rowOf.has(from)));
    const row = [];
    for (const id of ready) {
      const box = byId.get(id);
      const passing = new Set(
        lines.filter(({ from, to }) => rowOf.has(from) && !rowOf.has(to) && to !== id && !row.includes(to)).map(key),
      ).size;
      const taken = sum(row.map((one) => byId.get(one).width + gap)) + passing * lane;
      if (row.length > 0 && (taken + box.width > width || box.across)) continue;
      row.push(id);
      if (box.across) break;
    }
    for (const id of row) {
      rowOf.set(id, rows.length);
      wait.delete(id);
    }
    rows.push(row);
  }

  // What stands in a row: its boxes, and a lane for each bundle of lines that passes.
  const places = rows.map((row) => row.map((id) => ({ id, width: byId.get(id).width, above: new Set(), below: new Set() })));
  const joints = new Map();
  for (const bundle of Map.groupBy(lines, key).values()) {
    const { to, kind = '' } = bundle[0];
    const start = Math.min(...bundle.map(({ from }) => rowOf.get(from)));
    let above = [];
    for (let at = start; at < rowOf.get(to); at += 1) {
      const here = bundle
        .filter(({ from }) => rowOf.get(from) === at)
        .map(({ from }) => ({ place: places[at].find(({ id }) => id === from), from: [from] }));
      const from = [...above, ...here];
      const next =
        at + 1 === rowOf.get(to)
          ? places[at + 1].find(({ id }) => id === to)
          : { width: lane - gap, above: new Set(), below: new Set() };
      if (!next.id) places[at + 1].push(next);
      for (const one of from) {
        one.place.below.add(next);
        next.above.add(one.place);
        joints.set(`${key(bundle[0])} ${at} ${one.from}`, { up: one.place, down: next, from: one.from, to, kind, at });
      }
      above = [{ place: next, from: from.flatMap((one) => one.from) }];
    }
  }

  // The order in the rows: each place goes to the middle of its neighbours, up and down in turns. The best that was seen is kept.
  const middle = (near, other) => (near.size > 0 ? sum([...near].map((one) => other.indexOf(one))) / near.size : undefined);
  const crossings = () =>
    sum(
      places.slice(1).map((row, i) => {
        const pairs = places[i].flatMap((up, a) => [...up.below].map((down) => [a, row.indexOf(down)]));
        return sum(pairs.map(([a, b], j) => pairs.slice(j + 1).filter(([c, d]) => (a - c) * (b - d) < 0).length));
      }),
    );
  let best = { count: crossings(), rows: places.map((row) => [...row]) };
  for (let turn = 0; turn < 24 && best.count > 0; turn += 1) {
    const down = turn % 2 === 0;
    const order = places.keys().toArray();
    for (const i of down ? order.slice(1) : order.reverse().slice(1)) {
      const other = places[down ? i - 1 : i + 1];
      const wish = new Map(places[i].map((place, at) => [place, middle(down ? place.above : place.below, other) ?? at]));
      places[i].sort((a, b) => wish.get(a) - wish.get(b));
    }
    const count = crossings();
    if (count < best.count) best = { count, rows: places.map((row) => [...row]) };
  }

  const at = new Map();
  for (const row of best.rows)
    spread(
      row,
      row.map(() => width / 2),
    );
  for (let turn = 0; turn < 16; turn += 1) {
    for (const row of turn % 2 ? best.rows.toReversed() : best.rows) {
      const wishes = row.map((place) => {
        const near = [...place.above, ...place.below];
        return near.length > 0 ? sum(near.map((one) => at.get(one))) / near.length : at.get(place);
      });
      spread(row, wishes);
    }
  }

  // All of it into the middle.
  const edges = best.rows
    .flat()
    .filter(({ id }) => !byId.get(id)?.across)
    .map((place) => [at.get(place) - place.width / 2, at.get(place) + place.width / 2]);
  const aside =
    edges.length > 0 ? (width - Math.min(...edges.map(([left]) => left)) - Math.max(...edges.map(([, right]) => right))) / 2 : 0;
  for (const [place, x] of at) at.set(place, x + aside);

  const tops = [];
  let height = 0;
  for (const row of rows) {
    const high = Math.max(...row.map((id) => byId.get(id).height));
    tops.push({ top: height, high });
    height += high + rise;
  }
  height -= rise;
  const drawn = best.rows.flatMap((row, i) =>
    row
      .filter(({ id }) => id)
      .map((place) => {
        const box = byId.get(place.id);
        return {
          ...box,
          width: box.across ? width : box.width,
          x: box.across ? 0 : round(at.get(place) - box.width / 2),
          y: tops[i].top,
        };
      }),
  );
  return { width, height, boxes: drawn, segments: segments() };

  // Moves a row as little as it can from where its places wish to be, with no two over each other: neighbours that would be go on
  // as one block, in the middle of their wishes.
  function spread(row, wishes) {
    const offsets = [];
    let end = 0;
    for (const { width: wide } of row) {
      offsets.push(end + wide / 2);
      end += wide + gap;
    }
    const room = Math.max(0, width - (end - gap));
    const blocks = [];
    wishes.forEach((wish, i) => {
      let block = { total: wish - offsets[i], count: 1 };
      while (blocks.length > 0 && blocks.at(-1).total / blocks.at(-1).count > block.total / block.count) {
        const before = blocks.pop();
        block = { total: before.total + block.total, count: before.count + block.count };
      }
      blocks.push(block);
    });
    const shifts = blocks.flatMap(({ total, count }) => Array(count).fill(Math.min(room, Math.max(0, total / count))));
    row.forEach((place, i) => at.set(place, offsets[i] + shifts[i]));
  }

  function segments() {
    // Lines of several kinds or to several boxes leave and reach a box side by side.
    const port = (place, joint, side) => {
      if (!place.id) return at.get(place);
      const all = [...joints.values()].filter((one) => one[side] === place);
      const ways = [...new Set(all.map((one) => (side === 'up' ? one.down : one.kind)))];
      const across = (way) => (side === 'up' ? at.get(way) : 0);
      ways.sort((a, b) => across(a) - across(b));
      const step = Math.min(14, (place.width - 24) / Math.max(1, ways.length - 1));
      return at.get(place) + (ways.indexOf(side === 'up' ? joint.down : joint.kind) - (ways.length - 1) / 2) * step;
    };
    return [...joints.values()].map((joint) => {
      const { up, down, from, to, kind, at: row } = joint;
      const x1 = round(port(up, joint, 'up'));
      const x2 = byId.get(down.id)?.across ? x1 : round(port(down, joint, 'down'));
      const y0 = tops[row].top + (up.id ? byId.get(up.id).height : 0);
      const y1 = tops[row].top + tops[row].high;
      const y2 = tops[row + 1].top;
      const bend = round((y1 + y2) / 2);
      return { d: `M${x1} ${y0}V${y1}C${x1} ${bend} ${x2} ${bend} ${x2} ${y2}`, from, to, kind, end: Boolean(down.id) };
    });
  }
}

const round = (number) => Math.round(number * 10) / 10;
