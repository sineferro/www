// The parts of OpenAPI 3.1 that the API pages show.
export interface Schema {
  description?: string;
  const?: unknown;
  $ref?: string;
  type?: string | string[];
  format?: string;
  enum?: unknown[];
  oneOf?: Schema[];
  anyOf?: Schema[];
  not?: Schema;
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  multipleOf?: number;
  minItems?: number;
  maxItems?: number;
  maxLength?: number;
  maxProperties?: number;
}
interface Content {
  description?: string;
  content?: Record<string, { schema: Schema; example?: unknown }>;
}
export interface Parameter {
  name: string;
  in: string;
  required?: boolean;
  description?: string;
  schema: Schema;
  example?: unknown;
}
export interface Operation {
  operationId: string;
  summary?: string;
  description?: string;
  parameters?: Parameter[];
  requestBody?: Content;
  responses: Record<string, Content>;
  'x-max-body-bytes'?: number;
}
export interface Spec {
  info: { description?: string };
  'x-socket'?: string; // from sources.json, where the API is served over a Unix socket
  tags?: { name: string; description?: string }[];
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema>; securitySchemes?: Record<string, { type: string; description?: string }> };
}

export function find(spec: Spec, id: string) {
  for (const [path, item] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(item)) {
      if (operation.operationId === id) return { path, method: method.toUpperCase(), operation };
    }
  }
  throw new Error(`no operation ${id}`);
}

export const tokenOf = (spec: Spec) => Object.values(spec.components?.securitySchemes ?? {}).find(({ type }) => type === 'http');

export const jsonOf = (content?: Content) => content?.content?.['application/json'];

// What stands beside a reference adds to what it refers to: words of its own, or the values that one member has here.
export function deref(spec: Spec, { $ref, ...beside }: Schema): Schema {
  if (!$ref) return beside;
  const own = deref(spec, spec.components.schemas[$ref.split('/').at(-1)!]);
  const members = Object.entries(beside.properties ?? {}).map(([name, member]) => [name, { ...own.properties?.[name], ...member }]);
  return { ...own, ...beside, ...(own.properties && { properties: { ...own.properties, ...Object.fromEntries(members) } }) };
}

const choices = ({ oneOf, anyOf }: Schema) => oneOf ?? anyOf;

// The schema whose members are worth listing: that of a list, or of an object with any names, is its values'.
export function inner(spec: Spec, schema: Schema): Schema {
  const own = deref(spec, schema);
  if (own.items) return inner(spec, own.items);
  return !own.properties && typeof own.additionalProperties === 'object' ? inner(spec, own.additionalProperties) : own;
}

export function hasMembers(spec: Spec, schema: Schema): boolean {
  const own = inner(spec, schema);
  return Boolean(own.properties || choices(own)?.some((variant) => hasMembers(spec, variant)));
}

// The kinds of object that a schema allows. Choices without members of their own only say what goes together.
export function variantsOf(spec: Spec, schema: Schema): Schema[] {
  const own = inner(spec, schema);
  const variants = (choices(own) ?? []).map((variant) => inner(spec, variant)).filter(({ properties }) => properties);
  if (variants.length === 0) return [own];
  return variants.map((variant) => ({
    ...variant,
    properties: { ...own.properties, ...variant.properties },
    required: [...(own.required ?? []), ...(variant.required ?? [])],
  }));
}

// Which members go together, each rule as the words before their names.
export function rulesOf(spec: Spec, schema: Schema): { words: string; names: string[] }[] {
  const { oneOf, anyOf, not } = inner(spec, schema);
  const single = (variants?: Schema[]) =>
    variants?.every(({ required, properties }) => required?.length === 1 && !properties) ? variants.map((v) => v.required![0]) : [];
  return [
    { words: 'Exactly one of', names: single(oneOf) },
    { words: 'At least one of', names: single(anyOf) },
    { words: 'Not together:', names: not?.required ?? [] },
  ].filter(({ names }) => names.length > 1);
}

export const optionsOf = (schema: Schema) => (schema.const === undefined ? schema.enum : [schema.const]);

export function typeOf(spec: Spec, schema: Schema): string {
  const own = deref(spec, schema);
  const { type, items, format, additionalProperties: values } = own;
  if (optionsOf(own)) return optionsOf(own)!.length > 1 ? 'one of' : 'always';
  const types = [type ?? []].flat();
  if (types.length === 0 && choices(own)) return [...new Set(choices(own)!.map((variant) => typeOf(spec, variant)))].join(' or ');
  if (types.length === 0) return 'any JSON';
  const names = types.map((name) => {
    if (name === 'array' && items && optionsOf(deref(spec, items))) return `list, each ${typeOf(spec, items)}`;
    if (name === 'array') return items ? `list of ${plural(typeOf(spec, items))}` : 'list';
    if (name === 'object' && typeof values === 'object' && Object.keys(values).length > 0) return `object of ${plural(typeOf(spec, values))}`;
    return format === 'date-time' ? 'date and time' : name;
  });
  return names.join(' or ');
}

const plural = (name: string) => (/^(string|integer|number|boolean|object)$/.test(name) ? `${name}s` : name);

export function limitsOf(schema: Schema): string[] {
  const { minimum, maximum, multipleOf, maxLength, minItems, maxItems, maxProperties } = schema;
  return [
    minimum !== undefined && `at least ${minimum}`,
    maximum !== undefined && `at most ${maximum}`,
    multipleOf !== undefined && `a multiple of ${multipleOf}`,
    maxLength !== undefined && `at most ${maxLength} characters`,
    minItems !== undefined && `at least ${minItems}`,
    maxItems !== undefined && `at most ${maxItems}`,
    maxProperties !== undefined && `at most ${maxProperties}`,
  ].filter((limit) => limit !== false);
}

// A body with the required members, each a value of its type or a placeholder.
export function sample(spec: Spec, schema: Schema, name = 'value'): unknown {
  const own = deref(spec, schema);
  const options = optionsOf(own);
  if (options) return options[0];
  const [choice] = choices(own) ?? [];
  if (choice && !own.properties) return sample(spec, choice, name);
  const type = [own.type ?? 'string'].flat()[0];
  if (type === 'object') {
    const keys = [...(own.required ?? []), ...(choice?.required ?? [])];
    return Object.fromEntries(keys.map((key) => [key, sample(spec, own.properties?.[key] ?? {}, key)]));
  }
  if (type === 'array') return own.items ? [sample(spec, own.items, name)] : [];
  if (type === 'integer' || type === 'number') return own.minimum ?? 1;
  return type === 'boolean' ? true : `<${name}>`;
}

// The command that makes a call, given $O and, where the API has them, $AUTH and $S.
export function commandOf(spec: Spec, id: string): string {
  const { path, method, operation } = find(spec, id);
  const body = jsonOf(operation.requestBody);
  const command = ['curl -s'];
  if (method !== (body ? 'POST' : 'GET')) command.push(`-X ${method}`);
  if (spec['x-socket']) command.push('--unix-socket "$S"');
  if (tokenOf(spec)) command.push('-H "$AUTH"');
  if (body) {
    // A body of any JSON is a snapshot, which comes from a file.
    const known = body.example !== undefined || hasMembers(spec, body.schema);
    const example = oneLine(body.example ?? sample(spec, body.schema)).replaceAll("'", "'\\''");
    command.push(known ? `-d '${example}'` : '--data-binary @snap.json');
  }
  const params = operation.parameters ?? [];
  const valueOf = ({ name, example, schema }: Parameter) =>
    encodeURIComponent(String(example ?? optionsOf(deref(spec, schema))?.[0] ?? name.toUpperCase()));
  const filled = path.replace(/\{([^}]*)\}/g, (_, name) => valueOf(params.find((p) => p.in === 'path' && p.name === name)!));
  const query = params.filter((p) => p.in === 'query' && p.required).map((p) => `${p.name}=${valueOf(p)}`);
  command.push(query.length > 0 ? `"$O${filled}?${query.join('&')}"` : `$O${filled}`);
  return command.join(' ');
}

function oneLine(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(oneLine).join(', ')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  return `{${Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${oneLine(item)}`).join(', ')}}`;
}

// The body that all refusals have, if it is one.
export function refusalOf(spec: Spec): Schema | undefined {
  const refused = Object.values(spec.paths).flatMap((item) => Object.values(item)).flatMap(({ responses }) =>
    Object.entries(responses).filter(([status]) => !status.startsWith('2')).map(([, response]) => jsonOf(response)?.schema.$ref),
  );
  const refs = [...new Set(refused.filter((ref) => ref !== undefined))];
  return refs.length === 1 ? { $ref: refs[0] } : undefined;
}
