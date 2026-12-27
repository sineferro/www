import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { search } from './home/words';

// What a search engine and a shared link say of the home page is in copy/, with its other words.
export const onRequest = defineRouteMiddleware(({ locals }) => {
  const { id, head } = locals.starlightRoute;
  if (id !== '') return;
  for (const entry of head) {
    if (entry.tag === 'title') entry.content = search.title;
    const { name, property } = entry.attrs ?? {};
    if (name === 'description' || property === 'og:description') entry.attrs!.content = search.description;
  }
});
