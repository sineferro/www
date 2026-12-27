// What a build is of: the whole site, or with PROJECT the docs of one project alone, at the root of a site of their own.
import { hasDocs, localTrees, readProjects } from './projects.mjs';

export const home = 'https://www.sineferro.dev';

/**
 * @typedef {import('./projects.mjs').Released & { base: string }} Placed a project with the path of its docs on this site
 * @typedef {{ title: string, address: string, alone: boolean, projects: Placed[] }} Site
 */

/**
 * @param {{ PROJECT?: string, SITE?: string }} env
 * @param {import('./projects.mjs').Released[]} all
 * @returns {Site}
 */
export function siteOf({ PROJECT, SITE }, all) {
  const address = new URL(SITE || (PROJECT ? `https://${PROJECT}.sineferro.dev` : home));
  // The pages link to each other from the root, so a site under a path would build and then break.
  if (address.pathname !== '/') throw new Error(`SITE must have no path: ${address}`);
  if (!PROJECT) {
    const projects = all.map((project) => ({ ...project, base: `${project.name}/docs` }));
    return { title: 'Sine Ferro', address: address.origin, alone: false, projects };
  }
  const project = all.find(({ name }) => name === PROJECT);
  if (!project) throw new Error(`PROJECT: ${PROJECT} is not in projects/`);
  return { title: PROJECT, address: address.origin, alone: true, projects: [{ ...project, base: '' }] };
}

/**
 * The sidebar of a project's docs, whose entries are paths within them.
 * @param {{ base: string, sidebar: import('./projects.mjs').Project['sidebar'] }} project
 * @returns {import('./projects.mjs').Project['sidebar']}
 */
export function docsSidebar({ base, sidebar }) {
  const at = (/** @type {string} */ page) => [base, page].filter(Boolean).join('/');
  return sidebar.map((entry) => {
    if (typeof entry === 'string') return at(entry);
    if ('items' in entry) return { ...entry, items: docsSidebar({ base, sidebar: entry.items }) };
    if ('autogenerate' in entry) return { ...entry, autogenerate: { ...entry.autogenerate, directory: at(entry.autogenerate.directory) } };
    return 'slug' in entry ? { ...entry, slug: at(entry.slug) } : entry;
  });
}

/**
 * On the whole site each group is a project, labelled with its path: src/sidebar.ts shows a page only its own project's.
 * @param {Site} site
 * @param {Map<string, string>} local
 */
export function sidebarOf({ alone, projects }, local) {
  if (alone) return docsSidebar(projects[0]);
  return projects.map((project) => ({
    label: project.name,
    items: [{ label: `About ${project.name}`, slug: project.name }, ...(hasDocs(project, local) ? docsSidebar(project) : [])],
  }));
}

/**
 * From where a page was to the docs that have it now, where both are on the site.
 * @param {Pick<Site, 'projects'>} site
 * @returns {Record<string, string>}
 */
export function redirectsOf({ projects }) {
  const moves = projects.flatMap(({ base, moved = {} }) =>
    Object.entries(moved).flatMap(([name, pages]) => {
      const to = projects.find((project) => project.name === name);
      return to ? pages.map((page) => [`/${base}/${page}/`, `/${to.base}/${page}/`]) : [];
    }),
  );
  return Object.fromEntries(moves);
}

const all = readProjects();
export const site = siteOf(process.env, all);
export const local = localTrees(process.env.LOCAL_DOCS, all);
