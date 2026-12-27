// The page within the editor. A click on a text changes it where it stands. The text goes into its field of Keystatic's form, which
// lies below the page, so that saving, drafts and undoing all of it are Keystatic's.
import { createStore, del, get, set, update } from 'idb-keyval';
import { langOf, type Part } from '../../src/home/markup.ts';
import { guard, moves, type Answer, type Draft, type Reason } from './guard.ts';
import { draftOf, settled, shownAs, typedInPlace } from './rules.ts';
import './page.css';

export interface Shown {
  page: string; // its address
  files: string[];
  broken?: string; // what is wrong with a file that cannot be read
  texts?: { path: string[] }[]; // of the files in copy/ that it is made from, if the page is what one edits
}
type Field = HTMLInputElement | HTMLTextAreaElement;
interface Place { index: number; open: Comment; close: Comment }

const save = () => [...document.querySelectorAll('button')].find(({ textContent }) => /^(Save|Create)$/.test(textContent!.trim()))?.click();
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, more: Partial<HTMLElementTagNameMap[K]>, ...inside: Node[]) => {
  const element = Object.assign(document.createElement(tag), more);
  element.append(...inside);
  return element;
};

// What was typed and not saved.
const drafts = createStore('keystatic', 'items');

/** Done once this tab is the only one with the editor. Tabs share what was typed and not saved, and would write over each other's. */
export const alone = () =>
  new Promise<void>((resolve) => {
    const elsewhere = make('section', { id: 'page-elsewhere' },
      make('h2', { textContent: 'The editor is open in another tab' }),
      make('p', { textContent: 'It works in one tab at a time. Go on there, or close that tab and come back to this one.' }),
    );
    let trying = false;
    const take = async () => {
      if (trying) return;
      trying = true;
      // A tab that was just closed or loaded anew takes a moment to let go.
      await navigator.locks.request('editor', { signal: AbortSignal.timeout(1000) }, () => {
        removeEventListener('focus', take);
        elsewhere.remove();
        resolve();
        return new Promise(() => {}); // for as long as the tab is there
      }).catch(() => document.body.append(elsewhere));
      trying = false;
    };
    addEventListener('focus', take);
    void take();
  });

export function mount(shownAt: (path: string) => (Shown & { name: string }) | undefined) {
  // Each save changes a file that the dev server follows, and it then has every tab reload. That would lose the place, the undoing
  // and the focus here. Vite takes its messages in turn, so one that is never done with holds back the rest.
  import.meta.hot?.on('vite:beforeFullReload', () => (document.querySelector('main form') ? new Promise(() => {}) : undefined));

  const heading = make('h2', {});
  const reasons = make('p', {});
  const which = make('pre', {});
  const question = make('dialog', { id: 'page-question' });
  const answers: [Answer, string][] = [['load', 'Load the changed text'], ['replace', 'Replace it with mine'], ['cancel', 'Not now']];
  question.append(
    heading,
    reasons,
    which,
    make('form', { method: 'dialog' }, ...answers.map(([value, textContent]) => make('button', { value, textContent, autofocus: value === 'cancel' }))),
  );
  const says: Record<Reason, [string, string]> = {
    changed: ['This was changed outside this window', 'A pull or another program changed a file that you changed here too. Saving now would undo that change. Loading it drops all that you have not saved on this page.'],
    taken: ['Another piece has this address', 'It came with a pull or from another program after you opened the editor. To keep both, choose "Not now" and change the address of yours.'],
  };
  const found = document.createElement('textarea');
  Object.assign(found, { readOnly: true, rows: 12, ariaLabel: 'What you typed' });
  const leftover = make('dialog', { id: 'page-leftover' },
    make('h2', { textContent: 'What you typed could not be put back' }),
    make('p', { textContent: 'You had not saved it, and the editor cannot read it. Copy what you need from here first.' }),
    found,
    make('form', { method: 'dialog' }, make('button', { value: 'drop', textContent: 'Drop it' })),
  );
  const guarded = guard({
    fetch: window.fetch.bind(window),
    store: { get: (key) => get(key, drafts), set: (key, draft) => set(key, draft, drafts), update: (key, change) => update<Draft | undefined>(key, change, drafts), del: (key) => del(key, drafts) },
    at: () => draftOf(location),
    ask: (reason, paths) => new Promise((resolve) => {
      [heading.textContent, reasons.textContent] = says[reason];
      which.textContent = paths.join('\n');
      question.querySelector<HTMLButtonElement>('[value=load]')!.hidden = reason === 'taken';
      question.returnValue = 'cancel';
      question.addEventListener('close', () => {
        if (question.returnValue === 'cancel') hint.textContent = 'Not saved.';
        resolve(question.returnValue as Answer);
      }, { once: true });
      question.showModal();
    }),
    // Typing takes a moment to be kept.
    load: () => {
      document.querySelector('main')!.inert = pane.inert = true;
      setTimeout(() => location.reload(), 500);
    },
    own: () => shown?.files ?? [],
    broken: () => Boolean(shownAt(location.pathname)?.broken),
    lost: ({ files }: Draft) => new Promise((resolve) => {
      const texts = [...files].filter(([path]) => /\.(mdx|json)$/.test(path)).map(([, contents]) => new TextDecoder().decode(contents));
      found.value = texts.join('\n');
      leftover.returnValue = '';
      leftover.onclose = () => (leftover.returnValue ? resolve() : leftover.showModal()); // Escape is not an answer
      leftover.showModal();
    }),
  });
  Object.assign(globalThis, { keptDrafts: guarded.drafts });
  window.fetch = async (input, init) => {
    // The form goes when a piece gets its address or another one, and what one typed meanwhile would go with it.
    const main = document.querySelector('main');
    const leaves = input === '/api/keystatic/update' && (draftOf(location)[0] === 'collection-create' || moves(JSON.parse(init!.body as string).deletions));
    if (leaves) main!.inert = true;
    try {
      return await guarded.fetch(input, init);
    } finally {
      if (leaves) main!.inert = false;
    }
  };
  let entry: string | undefined;
  // Typing takes a moment to be kept.
  let typed = 0;
  for (const type of ['beforeinput', 'input']) addEventListener(type, () => typed++, true);
  const enter = async () => {
    const name = draftOf(location).join('/');
    if (name === entry) return;
    entry = name;
    const before = typed;
    if ((await guarded.stale()) && name === entry && before === typed) location.reload();
  };
  // Back in this window, with nothing typed that could be lost: show the file as it is now.
  const back = async () => {
    if (!shown || document.querySelector('main form') === null) return;
    const before = typed;
    if ((await guarded.changed(...shown.files)) && !(await guarded.has(draftOf(location))) && before === typed) location.reload();
  };
  addEventListener('focus', back);

  const frame = make('iframe', { title: 'The page' });
  const hint = make('p', {});
  const button = (textContent: string, onclick: () => void) => make('button', { type: 'button', textContent, onclick });
  const press = (button: HTMLButtonElement, on: boolean) => button.setAttribute('aria-pressed', `${on}`);
  // A phone lays its scroll bar over the page.
  const slim = () => frame.contentDocument?.documentElement.style.setProperty('scrollbar-width', pane.classList.contains('phone') ? 'none' : 'auto');
  const phone = button('Phone', () => (press(phone, pane.classList.toggle('phone')), slim()));
  const fields = button('All fields', () => showFields(!document.body.classList.contains('with-fields')));
  const shut = button('Close', () => toggle(false));
  const pane = make('section', { id: 'page-pane', hidden: true, ariaLabel: 'The page' }, make('div', {}, hint, phone, fields, shut), frame);
  const preview = make('button', { id: 'page-preview', type: 'button', textContent: 'Show the page', hidden: true, onclick: () => toggle(true) });
  const problem = make('pre', {});
  const notice = make('section', { id: 'page-broken', hidden: true },
    make('h2', { textContent: 'This page cannot be edited for now' }),
    make('p', { textContent: 'One of its files has a mistake in it. Pass this on to somebody who can mend the file in a text editor. What you typed and did not save is kept, and the other pages can be edited.' }),
    problem,
    button('Try again', () => location.reload()),
  );
  document.body.append(pane, preview, notice, question, leftover);
  press(phone, false);

  let shown: ReturnType<typeof shownAt>;
  let places: Place[] = [];
  let last: string[] = []; // what the page was given of each field
  let typing: number | undefined; // the text that is being changed in the page

  const inputs = () => {
    const all = [...document.querySelectorAll<Field>('main form :is(input:not([type=hidden]), textarea)')];
    return all.length === shown?.texts?.length ? all : [];
  };
  const showFields = (on: boolean) => {
    document.body.classList.toggle('with-fields', on);
    press(fields, on);
  };
  const toggle = (on: boolean) => {
    pane.hidden = !on;
    preview.hidden = on || !shown || Boolean(shown.broken);
    if (on && shown) {
      frame.toggleAttribute('data-typed', Boolean(shown.texts));
      frame.src = shown.page;
    } else frame.removeAttribute('src');
  };

  const usual = () => (shown?.texts ? 'Click a text to change it. On a tab or a button, double-click.' : 'The page as you last saved it.');

  // Another entry was opened, or this one was closed.
  const follow = () => {
    void enter();
    const next = shownAt(location.pathname);
    if (next?.page !== shown?.page || next?.name !== shown?.name) {
      shown = next;
      places = [];
      last = [];
      typing = undefined;
      showFields(false);
      fields.hidden = !shown?.texts;
      shut.hidden = Boolean(shown?.texts);
      hint.textContent = usual();
      problem.textContent = shown?.broken ?? '';
      notice.hidden = !shown?.broken;
      toggle(Boolean(shown?.texts && !shown.broken));
    }
    const main = document.querySelector('main');
    // A page is beside the editor of its text if both fit, and otherwise over it, but never over the button that saves.
    const beside = !pane.hidden && !shown?.texts && innerWidth >= 1400;
    document.body.classList.toggle('beside', beside);
    if (shown && main && !beside) {
      const { left, right } = main.getBoundingClientRect();
      const top = main.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
      pane.style.inset = `${top}px ${innerWidth - right}px 0 ${left}px`;
      preview.style.left = `${left + 24}px`;
    } else pane.style.inset = '';
    if (main) notice.style.inset = `0 ${innerWidth - main.getBoundingClientRect().right}px 0 ${main.getBoundingClientRect().left}px`;
    sync();
  };

  // The site puts a few characters of its own into a text, which stay as long as the text does.
  const shows = (there: DocumentFragment, parts: Part[]) =>
    settled(there.textContent!, '') === parts.map((part) => (typeof part === 'string' ? part : part.text)).join('') &&
    `${[...there.children].map((element) => element.getAttribute('href'))}` === `${parts.flatMap((part) => (typeof part === 'string' ? [] : [part.href]))}`;

  // The page follows the form, whoever changed it: a field, a draft that was brought back, or a change that was undone.
  const sync = () => {
    if (places.length === 0) return;
    inputs().forEach(({ value }, index) => {
      if (value === last[index]) return;
      const first = last[index] === undefined; // the page is as the file was, and the form can have a draft
      last[index] = value;
      const now = shownAs(shown!.texts![index].path, value);
      if (index === typing || !now) return;
      for (const { open, close } of places.filter((place) => place.index === index)) {
        const range = frame.contentDocument!.createRange();
        range.setStartAfter(open);
        range.setEndBefore(close);
        if (first && shows(range.cloneContents(), now)) continue;
        range.deleteContents();
        for (const part of now) {
          if (typeof part === 'string') close.before(part);
          else {
            const element = frame.contentDocument!.createElement(part.href ? 'a' : 'i');
            element.textContent = part.text;
            if (part.href) element.setAttribute('href', part.href);
            else element.lang = langOf(part.text) ?? '';
            close.before(element);
          }
        }
      }
    });
  };

  const write = (index: number, text: string) => {
    const field = inputs()[index];
    if (!field) return;
    // React keeps the value of a field to itself, and takes a new one only this way.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const inPlace = ({ index, open, close }: Place) => {
    const node = open.nextSibling;
    if (!typedInPlace(shown!.texts![index].path, inputs()[index]?.value ?? '') || node?.nodeType !== 3 || node.nextSibling !== close) return;
    // A drawing has no room to type in.
    return open.parentElement?.namespaceURI === document.body.namespaceURI ? (node as Text) : undefined;
  };

  const toField = (index: number) => {
    showFields(true);
    const field = inputs()[index];
    field?.scrollIntoView({ block: 'center' });
    field?.focus();
  };

  const change = (place: Place, x: number, y: number) => {
    const node = inPlace(place);
    if (!node) return toField(place.index);
    const doc = frame.contentDocument!;
    const before = inputs()[place.index]?.value;
    if (before === undefined) return;
    const caret = doc.caretPositionFromPoint(x, y);
    const at = caret?.offsetNode === node ? caret.offset : node.length;
    const span = doc.createElement('span');
    span.contentEditable = 'plaintext-only';
    span.className = 'typing';
    node.replaceWith(span);
    span.append(node);
    typing = place.index;
    span.focus({ preventScroll: true });
    doc.getSelection()!.collapse(node, Math.min(at, node.length));
    let typed: string | undefined;
    span.addEventListener('input', () => write(place.index, settled(typed = span.textContent!, '')));
    span.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.isComposing || saves(event)) return;
      if (event.key === 'Escape' && typed !== undefined) typed = before;
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        span.blur();
      }
    });
    // A button takes the space bar for itself.
    span.addEventListener('keyup', (event) => (event.stopPropagation(), event.key === ' ' && event.preventDefault()));
    span.addEventListener('blur', () => {
      const now = settled(typed, before);
      if (typed !== undefined) write(place.index, now);
      typing = undefined;
      last[place.index] = '';
      span.replaceWith(now);
      sync();
    }, { once: true });
  };

  const saves = (event: KeyboardEvent) => {
    if (event.key !== 's' || !(event.metaKey || event.ctrlKey)) return false;
    event.preventDefault();
    save();
    return true;
  };

  const find = (target: Element, x: number, y: number) =>
    places.find(({ open, close }) => {
      const parent = open.parentElement;
      if (!parent || !(target.contains(parent) || parent.contains(target)) || !parent.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
      const range = frame.contentDocument!.createRange();
      range.setStartAfter(open);
      range.setEndBefore(close);
      return [...range.getClientRects()].some(({ left, right, top, bottom }) => x >= left - 2 && x <= right + 2 && y >= top - 2 && y <= bottom + 2);
    });

  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (!doc || !shown || doc.URL === 'about:blank') return;
    doc.head.append(Object.assign(doc.createElement('style'), {
      textContent: `astro-dev-toolbar { display: none } .typing { outline: 2px solid #0a93a8; outline-offset: 3px; border-radius: 2px; cursor: text }
        ::highlight(text) { background: #0a93a833 }`,
    }));
    slim();
    frame.contentWindow!.addEventListener('focus', back);
    doc.addEventListener('keydown', saves);
    // Another page has no form here, so its links stay shut.
    doc.addEventListener('click', (event) => {
      const link = (event.target as Element).closest?.('a[href]');
      if (link && !link.getAttribute('href')!.startsWith('#')) event.preventDefault();
    });
    const all: (Place & { file: string })[] = [];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_COMMENT);
    while (walker.nextNode()) {
      const comment = walker.currentNode as Comment;
      const [, file, path] = /^copy (\w+) (\S+)$/.exec(comment.data) ?? [];
      if (file) all.push({ file, index: shown.texts?.findIndex((text) => text.path.join('.') === path) ?? -1, open: comment, close: comment });
      else if (comment.data === '/copy' && all.length > 0) all.at(-1)!.close = comment;
    }
    if (!shown.texts) return;
    places = all.filter(({ file, index }) => file === shown!.name && index >= 0);
    last = [];
    sync();
    if (frame.contentWindow!.scrollY === 0 && places[0]?.open.parentElement!.getBoundingClientRect().top > frame.clientHeight * 0.8) {
      places[0].open.parentElement!.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    // Nothing should move under what one is changing.
    for (const pause of doc.querySelectorAll<HTMLElement>('[data-does=pause]')) pause.click();

    const { Highlight, CSS } = frame.contentWindow as unknown as typeof globalThis;
    doc.addEventListener('pointermove', ({ target, clientX, clientY }) => {
      const place = typing === undefined ? find(target as Element, clientX, clientY) : undefined;
      if (!place) return void CSS.highlights.delete('text');
      const range = doc.createRange();
      range.setStartAfter(place.open);
      range.setEndBefore(place.close);
      CSS.highlights.set('text', new Highlight(range));
    });
    const control = 'button, label, summary, a[href^="#"]';
    const clicked = (event: MouseEvent) => {
      const target = event.target as Element;
      if (target.closest('.typing')) return void (event.preventDefault(), event.stopPropagation());
      if (event.type === 'click' && target.closest(control)) return;
      const place = find(target, event.clientX, event.clientY);
      hint.textContent = place || !/\S/.test(target.textContent!) ? usual() : 'That one is part of the page itself, and does not change here.';
      if (!place) return;
      event.preventDefault();
      event.stopPropagation();
      change(place, event.clientX, event.clientY);
    };
    doc.addEventListener('click', clicked, true);
    doc.addEventListener('dblclick', clicked, true);
  });

  setInterval(follow, 150);
}
