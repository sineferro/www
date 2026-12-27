import { defineMiddleware } from 'astro:middleware';
import { comments } from './marks.mjs';

export const onRequest = defineMiddleware(async (_, next) => {
  const response = await next();
  if (!response.headers.get('content-type')?.startsWith('text/html')) return response;
  return new Response(comments(await response.text()), response);
});
