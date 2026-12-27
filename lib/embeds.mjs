// What a page in docs/ can show without an import of its own, as Keystatic writes none.
export const embeds = {
  NodeDemo: 'tyto: a machine and its BMC',
  CaptureDemo: 'roost: a capture, sanitized',
  RackDemo: 'parliament: a rack and its feeds',
  FabricDemo: 'flightpath: the cables of a network',
  GpuDemo: 'owlet: the state of a GPU',
  CardDemo: 'cuckoo: a card on the PCI bus',
  Scenario: 'Home page: a step of a scenario',
  Layers: 'The layers of the projects',
};

// Where a line starts, in a list or a quote too.
const start = '^(?:[ \\t>]|[-*+] |\\d+[.)] )*';

/** @param {string} text */
export function withImports(text) {
  const missing = Object.keys(embeds).filter((name) => new RegExp(`${start}<${name}\\b`, 'm').test(text) && !text.includes(`import ${name} `));
  if (missing.length === 0) return text;
  const imports = missing.map((name) => `import ${name} from '#components/${name}.astro';\n`).join('');
  return text.replace(/^---\n[^]*?\n---\n/, (frontmatter) => `${frontmatter}\n${imports}\n`);
}
