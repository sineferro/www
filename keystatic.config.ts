// What Keystatic edits: the home page, where it stands; the About page with its picture of the layers; and the news.
import { createElement } from 'react';
import { collection, config, fields, singleton, type ComponentSchema } from '@keystatic/core';
import { block } from '@keystatic/core/content-components';
import layers from './copy/layers.json' with { type: 'json' };
import { document as documentOf } from './lib/editor/document.ts';
import { labelOf, notes } from './lib/editor/labels.ts';
import { textsOf } from './lib/editor/marks.mjs';
import { embeds } from './lib/embeds.mjs';
import * as loops from './src/home/capture.ts';
import { copyWith } from './src/home/copy.ts';
import * as scenario from './src/home/scenario.ts';
import { names } from './src/home/sections.ts';

// The fields of a file are the texts that it has, so words can change here, and what the page is made of cannot.
type Copy = { [key: string]: string | Copy };
const fieldsOf = (copy: Copy, path: string[] = []): Record<string, ComponentSchema> =>
  Object.fromEntries(
    Object.entries(copy).map(([key, value]) => {
      const label = labelOf(key, path.at(-1));
      if (typeof value !== 'string') return [key, fields.object(fieldsOf(value, [...path, key]), { label })];
      const description = notes[[...path, key].join('.')] ?? notes[key];
      return [key, fields.text({ label, description, multiline: value.length > 40, validation: { isRequired: true } })];
    }),
  );
// One that cannot be read only stops the home page here, which then says why.
const broken: string[] = [];
const home = copyWith<undefined>((read) => {
  try {
    return read();
  } catch (error) {
    broken.push((error as Error).message);
    return undefined;
  }
});
const documentAt = <Words extends scenario.Words | loops.Words>(path: string[], words: Words | undefined, { read, write }: { read: (text: string, name: string) => Words; write: (words: Words, source?: string) => string }) => {
  const empty = words ?? ({} as Words);
  return documentOf(labelOf(path.at(-1)!, path.at(-2)), fieldsOf(empty as Copy, path), { empty, read: (text) => read(text, `copy/home/${path.join('/')}.mdx`), write });
};
const scenarios = Object.fromEntries(scenario.ids.map((id) => [id, documentAt(['scenarios', id], home.scenarios[id], scenario)]));
const words = (label: string, name: string, copy: Copy, others = {}) =>
  singleton({ label, path: `copy/${name}`, format: { data: 'json' }, schema: { ...fieldsOf(copy), ...others } });

const ownName = (name: string) => name.replace(/(\.\w+)?$/, (type) => `-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}${type}`);

// Shows the thing itself in the text.
const show = (name: string, props = {}) =>
  createElement('iframe', { src: `/embed/${name}?${new URLSearchParams(props)}`, title: name, style: { display: 'block', width: '100%', border: 0 } });
const { Scenario, ...plain } = embeds;
const components = {
  ...Object.fromEntries(Object.entries(plain).map(([name, label]) => [name, block({ label, schema: {}, ContentView: () => show(name) })])),
  Scenario: block({
    label: Scenario,
    schema: {
      id: fields.select({
        label: 'Scenario',
        options: Object.entries(home.scenarios).map(([value, words]) => ({ label: words?.tab ?? value, value })),
        defaultValue: 'rehearse',
      }),
      beat: fields.select({ label: 'Step', options: ['1', '2', '3', '4'].map((value) => ({ label: value, value })), defaultValue: '1' }),
    },
    ContentView: ({ value }) => show('Scenario', value),
  }),
};
const summary = (description: string) => fields.text({ label: 'Summary', description, multiline: true, validation: { isRequired: true } });

if (typeof document !== 'undefined') {
  const pages = {
    home: { page: '/', broken: broken.join('\n'), files: ['copy/home.json', 'copy/home/capture.mdx', ...scenario.ids.map((id) => `copy/home/scenarios/${id}.mdx`)], texts: broken.length > 0 ? [] : textsOf(home) },
    order: { page: '/', files: ['copy/order.json'] },
    layers: { page: '/about/', files: ['copy/layers.json'], texts: textsOf(layers) },
    about: { page: '/about/', files: ['docs/about.mdx'] },
  };
  const { alone, mount } = await import('./lib/editor/page.ts');
  await alone(); // Keystatic starts once this module is done
  mount((path) => {
    const [, name] = /^\/keystatic\/singleton\/(\w+)/.exec(path) ?? [];
    if (name in pages) return { name, ...pages[name as keyof typeof pages] };
    const [, post] = /^\/keystatic\/collection\/news\/item\/([^/]+)/.exec(path) ?? [];
    return post ? { name: post, page: `/news/${post}/`, files: [`docs/news/${post}/index.mdx`] } : undefined;
  });
}

export default config({
  storage: { kind: 'local' },
  ui: {
    brand: { name: 'Sine Ferro', mark: () => createElement('img', { src: '/favicon.svg', alt: '', width: 24 }) },
    navigation: ['home', 'order', 'about', 'layers', 'news'],
  },
  collections: {
    news: collection({
      label: 'News',
      // A directory for each, so that the list of the news, docs/news/index.mdx, is not among them.
      path: 'docs/news/*/',
      slugField: 'title',
      entryLayout: 'content',
      format: { contentField: 'content' },
      columns: ['date', 'draft'],
      schema: {
        title: fields.slug({
          name: { label: 'Title', validation: { isRequired: true } },
          slug: { label: 'Address', description: 'The end of its link. Leave it once the piece is out.' },
        }),
        description: summary('In the list of the news, in search results and in shared links'),
        date: fields.date({ label: 'Date', description: 'With a date to come, the piece goes out on that day.', defaultValue: { kind: 'today' }, validation: { isRequired: true } }),
        draft: fields.checkbox({ label: 'Draft', description: 'Only you see a draft. Clear this to have it published with the site.', defaultValue: true }),
        content: fields.mdx({
          label: 'Text',
          components,
          // Each picture has a name of its own, as each screenshot comes as image.png, and one would take the place of the other.
          options: { image: { directory: 'public/news', publicPath: '/news/', transformFilename: ownName } },
        }),
      },
    }),
  },
  singletons: {
    home: words('Home page', 'home', { ...home, scenarios: {}, capture: {} }, { scenarios: fields.object(scenarios, { label: labelOf('scenarios') }), capture: documentAt(['capture'], home.capture, loops) }),
    about: singleton({
      label: 'About',
      path: 'docs/about',
      entryLayout: 'content',
      format: { contentField: 'content' },
      schema: {
        title: fields.text({ label: 'Title', validation: { isRequired: true } }),
        description: summary('In search results and in shared links'),
        template: fields.ignored(),
        content: fields.mdx({ label: 'Text', components, options: { image: false } }),
      },
    }),
    order: singleton({
      label: 'Home page: the sections',
      path: 'copy/order',
      format: { data: 'json' },
      schema: {
        sections: fields.array(
          fields.select({ label: 'Section', options: Object.entries(names).map(([value, label]) => ({ label, value })), defaultValue: 'scenarios' }),
          {
            label: 'Sections',
            description: 'Drag them into the order you want. One that you take out is not shown, and "Add" brings it back. Other pages link to the capture loops and the projects, so those links have to change before you take one of the two out.',
            itemLabel: ({ value }) => names[value as keyof typeof names],
            validation: { length: { min: 1 } },
          },
        ),
      },
    }),
    layers: words('About: the layers', 'layers', layers),
  },
});
