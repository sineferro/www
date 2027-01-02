// The data that the CI of a project keeps of its tests: artifacts of the runs on the commit that releases/action.yml pins.
// scripts/sync.mjs fetches them for the page in flamegraphs/. What could not be had is told there and never fails a build.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';

/**
 * @typedef {'timings' | 'profile'} Name
 * @typedef {'no-token' | 'gone' | 'refused' | 'unreachable' | 'large' | 'broken'} Missing
 * @typedef {{ name: string, kind: string, seconds: number, children?: Bar[] }} Bar
 * @typedef {{ import_path: string, work_seconds: number, elapsed_seconds: number,
 *   slowest: { name: string, seconds: number }[] }} Package
 * @typedef {{ tree: Bar, packages?: Package[] }} Data
 * @typedef {{ state: 'ok', url: string, seconds: number, data: Data } | { state: Missing }} Answer
 * @typedef {{ name: string, tag?: string, timings: Answer, profile: Answer }} Timed
 */

export const index = '.cache/flame.json';

const kinds = {
  timings: { workflow: 'ci.yml', file: 'totals.json', version: 2 },
  profile: { workflow: 'profile.yml', file: 'profile.json', version: 1 },
};

export const limits = { answer: 4 << 20, zip: 32 << 20, file: 128 << 20, bars: 2_000_000, depth: 500 };

class Miss extends Error {
  /** @param {Missing} state */
  constructor(state, status = 0) {
    super(status ? `${state}, HTTP ${status}` : state);
    this.state = state;
  }
}

const statuses = { 401: 'refused', 403: 'refused', 429: 'refused', 404: 'gone', 410: 'gone' };

// fetch drops the token where GitHub sends a download on to another host.
async function get(url, { token, timeout }, limit) {
  const parts = [];
  let size = 0;
  try {
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(timeout),
    });
    if (!res.ok) {
      await res.body?.cancel();
      throw new Miss(statuses[res.status] ?? 'unreachable', res.status);
    }
    for await (const part of res.body) {
      size += part.length;
      if (size > limit) throw new Miss('large');
      parts.push(part);
    }
  } catch (error) {
    if (error instanceof Miss) throw error;
    throw new Miss('unreachable');
  }
  return Buffer.concat(parts);
}

// One file of a zip, as upload-artifact writes it. Node has no reader of its own, and this is all of one that we need.
export function unzip(zip, name, limit) {
  const end = zip.lastIndexOf('PK\x05\x06', undefined, 'latin1');
  if (end < 0) throw new Miss('broken');
  let at = zip.readUInt32LE(end + 16);
  for (let left = zip.readUInt16LE(end + 10); left > 0; left -= 1) {
    const [method, packed] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20)];
    const [named, extra, comment] = [28, 30, 32].map((field) => zip.readUInt16LE(at + field));
    if (zip.toString('utf8', at + 46, at + 46 + named) === name) {
      const local = zip.readUInt32LE(at + 42);
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + packed);
      if (data.length !== packed || (method !== 0 && method !== 8)) throw new Miss('broken');
      if (method === 0 && packed > limit) throw new Miss('large');
      try {
        return method === 0 ? data : inflateRawSync(data, { maxOutputLength: limit });
      } catch (error) {
        throw new Miss(error.code === 'ERR_BUFFER_TOO_LARGE' ? 'large' : 'broken');
      }
    }
    at += 46 + named + extra + comment;
  }
  throw new Miss('broken');
}

const isSeconds = (value) => Number.isFinite(value) && value >= 0;
const isBar = (bar) => typeof bar?.name === 'string' && typeof bar.kind === 'string' && isSeconds(bar.seconds);

function isTree(tree) {
  const open = [[tree, 0]];
  for (let bars = 1; open.length > 0; bars += 1) {
    const [bar, depth] = open.pop();
    const children = bar?.children ?? [];
    if (!isBar(bar) || !Array.isArray(children) || bars > limits.bars || depth > limits.depth) return false;
    for (const child of children) open.push([child, depth + 1]);
  }
  return true;
}

const isPackage = (one) =>
  typeof one?.import_path === 'string' &&
  isSeconds(one.work_seconds) &&
  isSeconds(one.elapsed_seconds) &&
  Array.isArray(one.slowest) &&
  one.slowest.every((test) => typeof test?.name === 'string' && isSeconds(test.seconds));

/** @returns {Data} */
export function parsed(text, name) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Miss('broken');
  }
  const known = data?.kind === name && data.version === kinds[name].version && isTree(data.tree);
  if (!known || (name === 'timings' && !(Array.isArray(data.packages) && data.packages.every(isPackage))))
    throw new Miss('broken');
  return name === 'timings' ? { tree: data.tree, packages: data.packages } : { tree: data.tree };
}

async function ask({ repo, commit, tag }, name, options) {
  const { workflow, file } = kinds[name];
  const api = `${options.api}/repos/${repo}/actions`;
  const json = async (url) => {
    const text = await get(url, options, limits.answer);
    try {
      return JSON.parse(text);
    } catch {
      throw new Miss('broken');
    }
  };
  const { workflow_runs: runs } = await json(`${api}/workflows/${workflow}/runs?head_sha=${commit}&status=success&per_page=50`);
  if (!Array.isArray(runs)) throw new Miss('broken');
  // A run on the tag is how a release's data is made again. A pull request's run is of other code than its commit says.
  const own = runs.filter((run) => (run.head_branch === 'main' || run.head_branch === tag) && run.event !== 'pull_request');
  for (const run of own.slice(0, 3)) {
    const { artifacts } = await json(`${api}/runs/${Number(run.id)}/artifacts?name=${name}`);
    if (!Array.isArray(artifacts)) throw new Miss('broken');
    const artifact = artifacts.find((one) => one.name === name && !one.expired);
    if (!artifact) continue;
    const zip = await get(`${api}/artifacts/${Number(artifact.id)}/zip`, options, limits.zip);
    let text;
    try {
      text = unzip(zip, file, limits.file).toString('utf8');
    } catch (error) {
      throw error instanceof Miss ? error : new Miss('broken');
    }
    const seconds = (Date.parse(run.updated_at) - Date.parse(run.run_started_at)) / 1000;
    const url = `https://github.com/${repo}/actions/runs/${Number(run.id)}`;
    return { url, seconds: isSeconds(seconds) ? seconds : 0, data: parsed(text, name) };
  }
  throw new Miss('gone');
}

const readJson = async (file) => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return undefined;
  }
};

/**
 * What is there is asked for once and kept by its commit. What is missing is asked for again by the next build that has a
 * token, and a build without one says what the last one with it found.
 * @param {{ name: string, repo: string, tag?: string, commit?: string }[]} sources
 * @returns {Promise<Timed[]>}
 */
export async function timedOf(sources, { token, api, cache = '.cache/flame', file = index, timeout = 30_000, log = console.log }) {
  const options = { token, api: api || 'https://api.github.com', timeout };
  const before = (await readJson(file)) ?? [];
  await mkdir(cache, { recursive: true });
  const timed = await Promise.all(
    sources
      .filter(({ commit }) => /^[0-9a-f]{40}$/.test(commit ?? ''))
      .map(async (source) => {
        const { name, repo, tag, commit } = source;
        const last = before.find((one) => one.name === name && one.commit === commit);
        const answers = {};
        for (const kind of /** @type {Name[]} */ (Object.keys(kinds))) {
          const kept = path.join(cache, `${repo.replace('/', '-')}-${commit}-${kind}.json`);
          let found = await readJson(kept);
          if (!found && token) {
            try {
              found = await ask(source, kind, options);
              await writeFile(kept, JSON.stringify(found));
            } catch (error) {
              if (!(error instanceof Miss)) throw error;
              log(`${repo} ${tag} ${kind}: ${error.message}`);
              answers[kind] = { state: error.state };
              continue;
            }
          }
          // The data of a past answer is gone with its file.
          const said = last?.[kind]?.state;
          answers[kind] = found ? { state: 'ok', ...found } : { state: said && said !== 'ok' ? said : 'no-token' };
        }
        return { name, tag, commit, ...answers };
      }),
  );
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(timed));
  return timed;
}
