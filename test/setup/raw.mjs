// Node has no `?raw`, which gives the text of a file.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  load: (url, context, next) =>
    url.endsWith('?raw') ? { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(readFileSync(new URL(url.slice(0, -4)), 'utf8'))};` } : next(url, context),
});
