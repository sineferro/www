import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

export const onRequest = defineRouteMiddleware(({ locals }) => {
  const route = locals.starlightRoute;
  const project = route.id.split('/')[0];
  const own = route.sidebar.find((entry) => entry.type === 'group' && entry.label === project);
  if (own?.type !== 'group') {
    // A piece of news is of no project, so it has no sidebar.
    route.sidebar = [];
    route.hasSidebar = false;
    return;
  }
  route.sidebar = own.entries;
  const { prev, next } = route.pagination;
  if (!prev?.href.startsWith(`/${project}/`)) route.pagination.prev = undefined;
  if (!next?.href.startsWith(`/${project}/`)) route.pagination.next = undefined;
});
