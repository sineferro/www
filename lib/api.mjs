// Makes the page of an API out of its OpenAPI document.
import path from 'node:path/posix';
import { frontmatter, relinkText, slugOf } from './markdown.mjs';
import { refOf } from './projects.mjs';

// The document as the page shows it: every call with its words, links that lead to pages, and paths without what all share.
export function apiDocument(spec, source, titles, others) {
  const { api } = source;
  const document = withLinks(spec, (text) => relinkText(text, api.spec, source, titles, others));
  const wordless = callsOf(document).filter(({ summary, tags }) => !summary || !tags?.length);
  if (wordless.length > 0) {
    const ids = wordless.map(({ operationId }) => operationId).join(', ');
    throw new Error(`${source.repo}/${api.spec}: no summary or no tag of ${ids}`);
  }
  const prefix = prefixOf(Object.keys(document.paths));
  const paths = Object.entries(document.paths).map(([path, item]) => [path.slice(prefix.length), item]);
  const address = api.address ?? document.servers?.[0]?.url ?? 'http://ADDRESS';
  const socket = api.socket && { 'x-socket': api.socket };
  return { ...document, ...socket, servers: [{ url: address + prefix }], paths: Object.fromEntries(paths) };
}

export function apiPage(document, source) {
  const { api } = source;
  const file = slugOf(api.spec);
  const attr = `api=${JSON.stringify(path.join(source.base, file))}`;
  const scheme = Object.values(document.components?.securitySchemes ?? {}).find(({ type }) => type === 'http');
  const name = scheme && scheme.scheme[0].toUpperCase() + scheme.scheme.slice(1);
  const socket = document['x-socket'];
  const set = [...(socket ? [`S=${socket}`] : []), `O=${document.servers[0].url}`, ...(scheme ? [`AUTH="Authorization: ${name} ${api.token ?? 'TOKEN'}"`] : [])];

  const calls = callsOf(document);
  const ids = new Set(calls.map(({ operationId }) => operationId));
  const declared = (document.tags ?? []).map(({ name }) => name);
  const tags = new Set([...declared, ...calls.map(({ tags }) => tags[0])]);
  const sections = [...tags].map((tag) => [tag, calls.filter(({ tags }) => tags[0] === tag)]).filter(([, own]) => own.length > 0);

  const title = /^[A-Z][a-z]/.test(api.title) ? api.title[0].toLowerCase() + api.title.slice(1) : api.title;
  const description = `Every call of the ${title}, with what it takes and what it answers.`;
  return `${frontmatter({ title: api.title, description, editUrl: false, tableOfContents: { maxHeadingLevel: 2 } }, source)}
import ApiBrowser from '#components/ApiBrowser.astro';
import ApiCall from '#components/ApiCall.astro';
import ApiRefusal from '#components/ApiRefusal.astro';
import ApiWords from '#components/ApiWords.astro';

<ApiWords ${attr} />

To run the commands below, set ${socket ? 'the path of the socket and ' : ''}the address${scheme ? ' and the token' : ''}:

\`\`\`sh
${set.join('\n')}
\`\`\`

${scheme?.description ? `<ApiWords ${attr} token />\n\n` : ''}\
To generate a client, use [the OpenAPI document](https://github.com/${source.repo}/blob/${refOf(source)}/${api.spec}).

<ApiBrowser>

${sections.map(section).join('\n')}
</ApiBrowser>

<ApiRefusal ${attr} />
`;

  function section([tag, own]) {
    const words = document.tags?.find(({ name }) => name === tag)?.description ? `<ApiWords ${attr} tag=${JSON.stringify(tag)} />\n\n` : '';
    const list = own.map(({ operationId }) => `<ApiCall ${attr} id="${operationId}" />\n`).join('');
    const text = tag[0].toUpperCase() + tag.slice(1);
    // A link to a call has its operation id, so a heading that would have the same gives way: the space ends up in its id.
    const end = ids.has(tag.toLowerCase().replaceAll(' ', '-')) ? '&#32;' : '';
    return `<section>\n\n## ${text}${end}\n\n${words}${list}\n</section>\n`;
  }
}

const methods = ['get', 'put', 'post', 'patch', 'delete', 'head', 'options', 'trace'];

export function callsOf(spec) {
  return Object.values(spec.paths).flatMap((item) => methods.filter((method) => item[method]).map((method) => item[method]));
}

// The whole segments that all paths begin with, of which none is a parameter or all that a path has.
export function prefixOf(paths) {
  const [first, ...rest] = paths.map((path) => path.split('/').slice(0, -1));
  let end = first.findIndex((part, i) => part.startsWith('{') || rest.some((other) => other[i] !== part));
  if (end < 0) end = first.length;
  return first.slice(0, end).join('/');
}

function withLinks(value, link) {
  if (Array.isArray(value)) return value.map((item) => withLinks(item, link));
  if (value === null || typeof value !== 'object') return value;
  const entries = Object.entries(value).map(([key, item]) => {
    if (key === 'example' || key === 'examples') return [key, item];
    return [key, key === 'description' && typeof item === 'string' ? link(item) : withLinks(item, link)];
  });
  return Object.fromEntries(entries);
}
