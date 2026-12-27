import { site } from '../../lib/site.mjs';

// GitHub Pages takes the domain of the site from this file.
export const GET = () => new Response(`${new URL(site.address).host}\n`);
