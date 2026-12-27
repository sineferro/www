// Keystatic writes a whole file from its form, whatever has become of the file since. So each save is first held against the files
// that the form was made from. If one of them was changed by something else (a pull, a text editor), a person decides.
//
// The form can also be made from a draft: what was typed and not saved, which Keystatic brings back. So each draft is kept here with the
// files that it began with.
//
// An entry can have several files. One that nobody touched in the form is as it began there, so what others made of it stays.

type Files = Record<string, string>; // the hash of each file, by its path
type Key = string[];
type Read = () => [typed: string, readBack: string, inItsPlace?: boolean];
export interface Draft { files: Map<string, Uint8Array<ArrayBuffer>>; savedAt: Date }
interface Kept extends Draft { began?: Files; same?: string[] } // same: those of its files that nobody touched
export type Answer = 'replace' | 'load' | 'cancel';
export type Reason = 'changed' | 'taken'; // taken: a new file is to go where there is one by now
interface Around {
  fetch: typeof fetch;
  store: {
    get: (key: Key) => Promise<Kept | undefined>;
    set: (key: Key, draft: Kept) => Promise<void>;
    update: (key: Key, change: (draft?: Kept) => Kept | undefined) => Promise<void>;
    del: (key: Key) => Promise<void>;
  };
  at: () => Key; // the entry that is open
  ask: (reason: Reason, paths: string[]) => Promise<Answer>;
  load: () => void; // the entry anew
  own: () => string[]; // the files of the entry that is open
  broken: () => boolean; // whether that entry has a file that cannot be read. What was typed waits until it can
  lost: (draft: Draft) => Promise<void>; // shows a draft that Keystatic cannot read. Done once it may go
}

const filesOf = (entries: { path: string; sha: string; type?: string }[]): Files =>
  Object.fromEntries(entries.filter(({ path, type }) => type !== 'tree' && /^(copy|docs|public\/news)\//.test(path)).map(({ path, sha }) => [path, sha]));

// As git has it, and Keystatic.
async function hashOf(contents: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest('SHA-1', await new Blob([`blob ${contents.length}\0`, contents]).arrayBuffer());
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
const textOf = (base64: string) => new TextDecoder().decode(bytesOf(base64));

const bare = (text: string) => text.replace(/\s+/g, '');

export function guard({ fetch, store, at, ask, load, own, broken, lost }: Around) {
  let given: Files = {}; // what Keystatic was last told, which it makes its forms from
  let seen: Files = {}; // the files as this window loaded them, and as it wrote them since
  let told = () => {};
  const ready = new Promise<void>((resolve) => (told = resolve));
  const nameOf = (key: Key) => key.join('/');
  const began = new Map<string, Files>(); // what a form was made from, if that is not what Keystatic was last told
  // Keystatic drops each draft that it brings back, and keeps it again a moment later. Until then the drop does not count.
  const brought = new Map<string, { savedAt: number; read: boolean }>();
  let texts: { text: string; read: Read }[] = []; // the last ones that Keystatic wrote
  const originals = new Map<string, string>(); // the JSON files that Keystatic has read, by their hash
  // A file can be laid out in another way than Keystatic writes it. With the same words in it, nobody has changed it.
  const untouched = (contents: Uint8Array<ArrayBuffer>, hash: string, base: string | undefined) => {
    if (hash === base) return true;
    const original = originals.get(base ?? '');
    return original !== undefined && JSON.stringify(JSON.parse(original)) === JSON.stringify(JSON.parse(new TextDecoder().decode(contents)));
  };
  const from = (key: Key) => began.get(nameOf(key)) ?? given;
  const now = async () => filesOf(await (await fetch('/api/keystatic/tree', { headers: { 'no-cors': '1' } })).json());
  const blob = async (path: string) => {
    if (!given[path]) return;
    const response = await fetch(`/api/keystatic/blob/${given[path]}/${path}`, { headers: { 'no-cors': '1' } });
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
  };
  const drop = (key: Key) => {
    began.delete(nameOf(key));
    return store.del(key);
  };

  // The form is not made anew after a save, so nobody would see that a text lost something on its way into the file.
  function missingIn(file: string) {
    const written = texts.find(({ text }) => text && file.endsWith(text));
    if (!written) return /^---\n[^]*?\n?---\s*$/.test(file) ? '' : 'The editor could not check it. Copy it, and load this page again.';
    try {
      const [typed, back, inItsPlace = true] = written.read();
      const kept = bare(back);
      if (bare(typed) === kept) return inItsPlace ? '' : 'Something would move out of its list or quote. Look for an empty line in one.';
      let at = 0;
      for (let same = 0; at < typed.length; at++) if (bare(typed[at]) && typed[at] !== kept[same++]) break;
      const near = typed.slice(Math.max(0, at - 20), at + 20).replaceAll('\uFFFC', ' ').replace(/\s+/g, ' ').trim();
      return `Something is lost near "${near}".`;
    } catch {
      return 'The editor could not open it again.';
    }
  }

  const drafts = {
    async get(key: Key) {
      if (broken()) return;
      const name = nameOf(key);
      const [kept] = await Promise.all([store.get(key), ready]);
      if (!kept) return void began.delete(name);
      const { began: before, same: alike = [], ...rest } = kept; // the rest is Keystatic's, which reads no draft without it
      const base = { ...before }; // without it, the draft could be of any files
      const typed: Draft['files'] = new Map();
      const draft: Draft = { ...rest, files: new Map(kept.files) };
      let same = true;
      for (const [path, contents] of kept.files) {
        const hash = await hashOf(contents);
        const mine = !alike.includes(path) && !untouched(contents, hash, base[path]);
        const theirs = !mine && given[path] !== base[path] && (await blob(path));
        if (theirs) {
          draft.files.set(path, theirs);
          base[path] = given[path];
        } else if (mine ? hash !== given[path] : given[path] !== base[path]) same = false;
        if (mine) typed.set(path, contents);
      }
      if (same) return void (await drop(key));
      began.set(name, base);
      const state = { savedAt: draft.savedAt.getTime(), read: false };
      brought.set(name, state);
      // Keystatic reads it at once, and says nothing if it cannot. The form then has the file, and would be kept in place of the draft.
      setTimeout(() => {
        if (!state.read) void lost({ ...draft, files: typed }).then(() => drop(key));
      });
      return draft;
    },
    read(savedAt: Date) {
      for (const state of brought.values()) if (state.savedAt === savedAt.getTime()) state.read = true;
    },
    async set(key: Key, draft: Draft) {
      brought.delete(nameOf(key));
      const base = from(key);
      // Once a pull has changed a file, there is no telling any more.
      const same: string[] = [];
      for (const [path, contents] of draft.files) if (path.endsWith('.json') && untouched(contents, await hashOf(contents), base[path])) same.push(path);
      return store.set(key, { ...draft, began: base, same });
    },
    /** Takes note of a text as it goes into a file, and of how to read it back. */
    written(text: string, read: Read) {
      // The home page alone has seven, and writes them anew with each letter.
      texts = [{ text, read }, ...texts.filter((other) => other.text !== text).slice(0, 99)];
    },
    del: async (key: Key) => (broken() || brought.has(nameOf(key)) ? undefined : drop(key)),
  };

  async function save(input: RequestInfo | URL, init: RequestInit) {
    const key = at();
    const { additions: all, deletions } = JSON.parse(init.body as string) as Record<'additions' | 'deletions', { path: string; contents: string }[]>;
    const base = from(key);
    const files = await now();
    const mine = await Promise.all(all.map(async ({ path, contents }) => !untouched(bytesOf(contents), await hashOf(bytesOf(contents)), base[path])));
    const additions = all.filter(({ path }, i) => mine[i] || !(path in files));
    const missing = additions.filter(({ path }) => path.endsWith('.mdx')).map(({ contents }) => missingIn(textOf(contents))).find(Boolean);
    if (missing) return new Response(`Not saved. The file cannot keep this text as it is. ${missing}`, { status: 422 });
    const others = [...additions, ...deletions].map(({ path }) => path).filter((path) => files[path] !== base[path]);
    if (others.length > 0) {
      const reason = others.some((path) => path in base || path in given) ? 'changed' : 'taken';
      const answer = await ask(reason, others);
      if (answer === 'load') {
        await drop(key);
        load();
      }
      if (answer !== 'replace') {
        const why = reason === 'taken' ? 'Another piece has this address.' : 'The file was changed outside this window.';
        return new Response(`Not saved. ${why}`, { status: 409 });
      }
    }
    const response = await fetch(input, { ...init, body: JSON.stringify({ additions, deletions }) });
    if (!response.ok) return response;
    given = filesOf(await response.clone().json());
    const written = (files: Files) => {
      const now = { ...files };
      for (const { path } of additions) now[path] = given[path];
      for (const { path } of deletions) delete now[path];
      return now;
    };
    seen = written(seen);
    // The form is now of the files that were written, and of the others as they were. What was typed meanwhile is kept with those, and
    // nothing if the entry has moved.
    if (key[0] === 'collection-create' || moves(deletions)) await drop(key);
    else {
      const mine = written(base);
      began.set(nameOf(key), mine);
      await store.update(key, (typed) => typed && { ...typed, began: mine });
      if (own().some((path) => given[path] !== mine[path])) load();
    }
    return response;
  }

  return {
    drafts,
    has: async (key: Key) => Boolean(await store.get(key)),
    /** Whether a file is not the one that the form was made from. */
    async changed(...paths: string[]) {
      const files = await now();
      return paths.some((path) => files[path] !== from(at())[path]);
    },
    /** Whether there are other files than this window has loaded. It cannot open one that has changed. */
    async stale() {
      await ready;
      const files = await now();
      return Object.keys({ ...files, ...seen }).some((path) => files[path] !== seen[path]);
    },
    async fetch(input: RequestInfo | URL, init?: RequestInit) {
      if (input === '/api/keystatic/update') return save(input, init!);
      const response = await fetch(input, init);
      const [, hash] = /^\/api\/keystatic\/blob\/(\w+)\/.*\.json$/.exec(String(input)) ?? [];
      if (hash && response.ok) originals.set(hash, await response.clone().text());
      if (input === '/api/keystatic/tree' && response.ok) {
        given = seen = filesOf(await response.clone().json());
        told();
      }
      return response;
    },
  };
}

/** Whether a piece gets another address with these, or goes. */
export const moves = (deletions: { path: string }[]) => deletions.some(({ path }) => /^docs\/news\/[^/]+\/index\.mdx$/.test(path));
