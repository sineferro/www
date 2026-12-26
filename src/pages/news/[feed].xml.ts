import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { posts } from '../../posts';

// A build with no news has no feed.
export async function getStaticPaths() {
  return (await posts()).length > 0 ? [{ params: { feed: 'rss' } }] : [];
}

export async function GET({ site }: APIContext) {
  return rss({
    title: 'Sine Ferro news',
    description: 'Notes from the Sine Ferro projects.',
    site: site!,
    items: (await posts()).map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.date,
      link: `/${id}/`,
    })),
  });
}
