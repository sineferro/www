import { getCollection } from 'astro:content';

// The news, newest first. Drafts show only on the dev server.
export async function posts() {
  const all = await getCollection('docs', ({ data }) => data.date && (import.meta.env.DEV || !data.draft));
  return all.sort((a, b) => b.data.date!.getTime() - a.data.date!.getTime());
}

export const day = (date: Date) => date.toLocaleDateString('en', { dateStyle: 'long', timeZone: 'UTC' });
