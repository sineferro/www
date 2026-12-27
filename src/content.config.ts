import { glob, readFile } from 'node:fs/promises';
import { defineCollection } from 'astro:content';
import type { Loader, LoaderContext } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { isScheduled } from './dates';
import type { Spec } from './openapi';

// The site has no piece whose day has not come. A build with no news has no page for it either.
const pages = docsLoader();
const loader: typeof pages = {
  ...pages,
  name: 'site-docs-loader',
  load: async (context) => {
    await pages.load(context);
    const live = import.meta.env.PROD && import.meta.env.BASE_URL === '/';
    for (const { id, data } of live ? context.store.values() : []) if (data.date && isScheduled(data.date as Date)) context.store.delete(id);
    const news = context.store.values().some(({ data }) => data.date && !data.draft);
    if (import.meta.env.PROD && !news) context.store.delete('news');
  },
};

// The OpenAPI documents beside the pages, with their descriptions, which are Markdown, as HTML.
const apis: Loader = {
  name: 'openapi-loader',
  load: async ({ store, renderMarkdown }) => {
    store.clear();
    for await (const file of glob('**/reference/*.json', { cwd: docs })) {
      const spec = JSON.parse(await readFile(`${docs}/${file}`, 'utf8'));
      store.set({ id: file.replace(/\.json$/, ''), data: await rendered(spec, renderMarkdown) });
    }
  },
};
const docs = 'src/content/docs';

async function rendered<T>(value: T, renderMarkdown: LoaderContext['renderMarkdown']): Promise<T> {
  if (Array.isArray(value)) return (await Promise.all(value.map((item) => rendered(item, renderMarkdown)))) as T;
  if (value === null || typeof value !== 'object') return value;
  const entries = Object.entries(value).map(async ([key, item]) => {
    if (key === 'example' || key === 'examples') return [key, item];
    const words = key === 'description' && typeof item === 'string';
    return [key, words ? (await renderMarkdown(item)).html : await rendered(item, renderMarkdown)];
  });
  return Object.fromEntries(await Promise.all(entries));
}

export const collections = {
  apis: defineCollection({ loader: apis, schema: z.custom<Spec>() }),
  // A page with a date is a piece of news. One that is unreleased is of a project that has no release yet.
  docs: defineCollection({
    loader,
    schema: docsSchema({ extend: z.object({ date: z.coerce.date().optional(), unreleased: z.boolean().optional() }) }),
  }),
};
