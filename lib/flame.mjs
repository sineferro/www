// From the bars of CI's data to the HTML of the page in flamegraphs/. Names are text from outside, so all is escaped here.

/**
 * @typedef {import('./artifacts.mjs').Bar} Bar
 * @typedef {import('./artifacts.mjs').Data} Data
 * @typedef {import('./artifacts.mjs').Timed} Timed
 * @typedef {{ name: string, kind: string, seconds: number, left: number, width: number, row: number }} Placed
 */

const escaped = (text) => String(text).replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
const number = (value) => value.toLocaleString('en-US');

export function time(seconds) {
  if (seconds < 10) return `${Number(seconds.toFixed(2))} s`;
  const whole = Math.round(seconds);
  if (whole < 60) return `${whole} s`;
  if (whole < 3600) return `${Math.floor(whole / 60)} min ${whole % 60} s`;
  const minutes = Math.round(whole / 60);
  return `${number(Math.floor(minutes / 60))} h ${minutes % 60} min`;
}

const share = (part, whole) => `${((100 * part) / (whole || 1)).toFixed(1)}%`;

/** A bar of all with one child says nothing that the child does not. */
const topOf = (tree) => (tree.kind === 'all' && tree.children?.length === 1 ? tree.children[0] : tree);

const countOf = (bar) => 1 + (bar.children ?? []).reduce((sum, child) => sum + countOf(child), 0);

/**
 * Each bar below its parent, and as wide as its share of the top one. Those too thin or too deep to see are counted.
 * @param {Bar} tree
 * @returns {{ bars: Placed[], left: number }}
 */
export function laid(tree, { least = 0.001, deepest = 40 } = {}) {
  const top = topOf(tree);
  const bars = [];
  let omitted = 0;
  const place = (bar, left, width, row) => {
    const { name, kind, seconds } = bar;
    bars.push({ name, kind, seconds, left, width, row });
    let at = left;
    for (const child of bar.children ?? []) {
      // Rounded times can add up to more than their parent.
      const part = Math.max(0, Math.min(child.seconds / (top.seconds || 1), left + width - at));
      if (part >= least && row + 1 < deepest) place(child, at, part, row + 1);
      else omitted += countOf(child);
      at += part;
    }
  };
  place(top, 0, 1, 0);
  return { bars, left: omitted };
}

/** What a bar says, without the start of a path that is the same on all. The title has the whole. */
export const label = ({ name, kind }) => {
  if (kind === 'function') return name.slice(name.lastIndexOf('/', name.search(/[([]|$/)) + 1);
  return name.replace(/^github\.com\/[\w.-]+\/([\w.-]+\/)?/, '');
};

const shade = (name) => [...name].reduce((sum, sign) => (sum + sign.codePointAt(0)) % 3, 0);
const percent = (part) => Number((100 * part).toFixed(4));

/** @param {Bar} tree */
function graph(tree, what, unit) {
  const { bars, left } = laid(tree);
  const whole = bars[0].seconds;
  const rows = 1 + Math.max(...bars.map(({ row }) => row));
  const drawn = bars.map((bar) => {
    const title = `${bar.name}: ${time(bar.seconds)} of ${unit}, ${share(bar.seconds, whole)}`;
    const shaded = bar.kind === 'function' ? ` shade-${shade(bar.name)}` : '';
    const at = [percent(bar.left), percent(bar.width)];
    return (
      `<div class="bar ${escaped(bar.kind.replace(/[^a-z]/g, ''))}${shaded}" data-at="${at}" data-row="${bar.row}" ` +
      `style="left:${at[0]}%;width:${at[1]}%;top:calc(${bar.row} * var(--row))" title="${escaped(title)}">` +
      `<span>${escaped(label(bar))}</span></div>`
    );
  });
  const thin = left > 0 ? `<p class="left">Left out: ${number(left)} bars too thin or too deep to see.</p>` : '';
  return (
    `<div class="scroll not-content"><div class="flame" role="img" aria-label="${escaped(what)}. The table after it lists ` +
    `the slowest." style="height:calc(${rows} * var(--row))">${drawn.join('')}</div></div>${thin}`
  );
}

const table = (caption, heads, rows) =>
  rows.length === 0
    ? ''
    : `<table><caption>${caption}</caption><thead><tr>${heads.map((head) => `<th scope="col">${head}</th>`).join('')}</tr>` +
      `</thead><tbody>${rows
        .map(
          ([name, ...rest]) =>
            `<tr><th scope="row">${escaped(name)}</th>${rest.map((cell) => `<td>${escaped(cell)}</td>`).join('')}</tr>`,
        )
        .join('')}</tbody></table>`;

const most = (list, by, count = 10) => list.toSorted((a, b) => by(b) - by(a)).slice(0, count);

/** @param {Data} data */
export function slowest({ packages = [] }) {
  const tests = packages.flatMap(({ import_path: at, slowest }) => slowest.map((test) => ({ ...test, at })));
  const named = (name) => label({ name, kind: 'package' });
  return (
    table(
      'Slowest packages',
      ['Package', 'Work', 'Time passed'],
      most(packages, (one) => one.work_seconds).map((one) => [
        named(one.import_path),
        time(one.work_seconds),
        time(one.elapsed_seconds),
      ]),
    ) +
    table(
      'Slowest tests, without their subtests',
      ['Test', 'Package', 'Time'],
      most(tests, (one) => one.seconds).map((one) => [one.name, named(one.at), time(one.seconds)]),
    )
  );
}

/** The functions with the most CPU time of their own. */
export function hottest({ tree }) {
  const own = new Map();
  const open = [tree];
  while (open.length > 0) {
    const { name, kind, seconds, children = [] } = open.pop();
    for (const child of children) open.push(child);
    if (kind !== 'function') continue;
    const self = seconds - children.reduce((sum, child) => sum + child.seconds, 0);
    own.set(name, (own.get(name) ?? 0) + Math.max(0, self));
  }
  return table(
    'Functions with the most CPU time of their own',
    ['Function', 'CPU time', 'Share'],
    most([...own], ([, seconds]) => seconds)
      .filter(([, seconds]) => seconds > 0.0005)
      .map(([name, seconds]) => [name, time(seconds), share(seconds, tree.seconds)]),
  );
}

const why = {
  'no-token': 'This build did not fetch it, as it had no token for GitHub.',
  gone: 'GitHub has none for this release: it was never made, or is no longer kept. It is there again after CI runs on it again.',
  refused: 'GitHub did not let this build fetch it.',
  unreachable: 'This build could not fetch it from GitHub.',
  large: 'It is larger than this page takes.',
  broken: 'It is in a form that this page cannot read.',
};

const run = ({ url }) => `<a href="${escaped(url)}">the run</a>`;

/** @param {Timed} project */
function section({ name, tag, timings, profile }) {
  const head = `<h2 id="${escaped(name)}">${escaped(name)} <small>${escaped(tag)}</small></h2>`;
  let body = '';
  if (timings.state === 'ok') {
    const { data, seconds } = timings;
    body +=
      `<h3>Time of the tests</h3><p>CI took ${time(seconds)} (${run(timings)}). The bars add up to ` +
      `${time(data.tree.seconds)} of work: what runs side by side is counted each time.</p>` +
      graph(data.tree, `Flame graph of the time of the tests of ${name} ${tag}`, 'work') +
      slowest(data);
  } else body += `<p><strong>No time of the tests.</strong> ${why[timings.state]}</p>`;
  if (profile.state === 'ok' && profile.data.tree.seconds > 0) {
    body +=
      `<h3>CPU time of the tests and benchmarks</h3><p>${time(profile.data.tree.seconds)} of CPU time, from ` +
      `${run(profile)} that measures it.</p>` +
      graph(profile.data.tree, `Flame graph of the CPU time of ${name} ${tag}`, 'CPU time') +
      hottest(profile.data);
  } else if (profile.state === 'ok') body += '<p><strong>No CPU profile.</strong> Its run measured no CPU time.</p>';
  else body += `<p><strong>No CPU profile.</strong> ${why[profile.state]}</p>`;
  return `<section>${head}${body}</section>`;
}

/** @param {Timed[]} projects */
export function page(projects) {
  const has = ({ timings, profile }) => timings.state === 'ok' || profile.state === 'ok';
  const shown = projects.filter(has);
  const without = projects.filter((project) => !has(project));
  const jump =
    shown.length > 1
      ? `<p>${shown.map(({ name }) => `<a href="#${escaped(name)}">${escaped(name)}</a>`).join(', ')}</p>`
      : '';
  const rest =
    without.length === 0
      ? ''
      : `<section><h2 id="without-data">Without data</h2><ul>${without
          .map(({ name, tag, timings }) => `<li>${escaped(name)} ${escaped(tag)}: ${why[timings.state]}</li>`)
          .join('')}</ul></section>`;
  return jump + shown.map(section).join('') + rest;
}
