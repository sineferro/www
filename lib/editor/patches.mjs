// What the editor changes in Keystatic, as it has no setting for it. The dev server does this as it bundles Keystatic for the browser. A
// test fails once a new version has no such place.
import { createHash } from 'node:crypto';

const kept = 'globalThis.keptDrafts';

/** @type {[what: string, from: string, to: string][]} */
export const patches = [
  // guard.ts keeps what was typed and not saved.
  ['a draft is kept', 'return set(key, val, getStore());\n}\nfunction delDraft', `return ${kept}.set(key, val);\n}\nfunction delDraft`],
  ['a draft is dropped', 'function delDraft(key) {\n  return del(key, getStore());', `function delDraft(key) {\n  return ${kept}.del(key);`],
  ['a draft is looked for', 'function getDraft(key) {\n  return get(key, getStore());', `function getDraft(key) {\n  return ${kept}.get(key);`],
  ['a draft could be read', '}, stored.files);\n      return {', `}, stored.files);\n      ${kept}.read(stored.savedAt);\n      return {`],
  // It took a new piece for created as soon as it was sent, and dropped the draft. It can still be refused.
  ['a piece was created', 'const hasCreated = createResult.kind === "updated" || createResult.kind === "loading";', 'const hasCreated = createResult.kind === "updated";'],
  // After a save it made the form anew from the file. That lost what was typed meanwhile, and the place of the cursor.
  ['a piece was saved', 'setState({\n      state: initialState,\n      localTreeKey\n    });', 'setState({\n      state,\n      localTreeKey\n    });'],
  [
    'a page was saved',
    'setState({\n      localTreeKey,\n      state: initialState === null ? getInitialPropsValue(schema) : initialState\n    });\n  }',
    'setState({\n      localTreeKey,\n      state\n    });\n  }',
  ],
  // It had one form for all pieces, so one that followed another straight away began with the text of that.
  ['the form of a piece', 'itemSlug: parsedParams.slug\n      }, parsedParams.collection)', 'itemSlug: parsedParams.slug\n      }, `${parsedParams.collection}/${parsedParams.slug}`)'],
  // It showed "Loading" when a save brought other files with it, and then made the form anew from an old draft.
  ['a page is read', "const hasLoaded = currentBranch.kind === 'loaded';\n  return useData(", "const hasLoaded = currentBranch.kind === 'loaded';\n  const shown = useRef();\n  const read = useData("],
  [
    'a page is read again',
    'baseCommit, repoInfo, localTreeKey]));\n}',
    `baseCommit, repoInfo, localTreeKey]));
  if (read.kind !== 'loading') shown.current = { dirpath: args.dirpath, read };
  return shown.current?.dirpath === args.dirpath ? shown.current.read : read;
}`,
  ],
  // MDX takes a line that starts with "import" or "export" for code. The site does not build then, and Keystatic cannot open the file.
  // And guard.ts sees to it that the file has all that was typed.
  [
    'a text is written',
    `const mdx = toMarkdown(mdxNode, {
    extensions: [gfmAutolinkLiteralToMarkdown(), gfmStrikethroughToMarkdown(), gfmTableToMarkdown(), mdxToMarkdown()],
    rule: '-'
  });`,
    `const mdx = toMarkdown(mdxNode, {
    extensions: [gfmAutolinkLiteralToMarkdown(), gfmStrikethroughToMarkdown(), gfmTableToMarkdown(), mdxToMarkdown(), {
      unsafe: [['i', 'mport'], ['e', 'xport']].map(([character, after]) => ({ character, after, atBreak: true, inConstruct: 'phrasing' }))
    }],
    rule: '-'
  });
  const wordsOf = doc => doc.textBetween(0, doc.content.size, ' ', leaf => leaf.type.name === 'hard_break' ? ' ' : '\\uFFFC');
  // What the words are in, such as a list. A table cell only has words.
  const partsOf = doc => {
    const all = [];
    const go = (node, path) => {
      if (node.isLeaf ? node.type.name !== 'hard_break' && (!node.isText || node.text.trim()) && all.at(-1) !== path : false) all.push(path);
      node.forEach(child => go(child, path.endsWith('cell') || child.isLeaf ? path : \`\${path}/\${child.type.name.replace('table_header', 'table_cell')}\`));
    };
    go(doc, '');
    return all.join(' ');
  };
  ${kept}?.written(mdx, () => {
    const back = parseToEditorStateMDX(mdx, getEditorSchema(value.schema), other, external, slug).doc;
    return [wordsOf(value.doc), wordsOf(back), partsOf(value.doc) === partsOf(back)];
  });`,
  ],
  // It wrote only the first paragraph of a table cell.
  [
    'a table cell is written',
    'children: inline(cell.content.child(0).content)\n            };\n          })\n        };\n      })\n    };\n  }\n  if (node.type === schema.nodes.heading) {\n    return {\n      type: \'heading\',\n      depth',
    `children: (() => {
                const all = [];
                cell.descendants(block => {
                  if (!block.isTextblock) return;
                  const words = inline(block.content);
                  if (words.length) all.push(...(all.length ? [{ type: 'text', value: ' ' }] : []), ...words);
                  return false;
                });
                return all;
              })()
            };
          })
        };
      })
    };
  }
  if (node.type === schema.nodes.heading) {
    return {
      type: 'heading',
      depth`,
  ],
  // It wrote an empty point below another so that it was text, and one that starts with an empty line so that the rest was out of it.
  [
    'a point is written',
    "function convertListItem(listItemContent) {\n  return {\n    type: 'listItem',\n    spread: listItemContent.length === 2 &&",
    `function convertListItem(listItemContent) {
  const isEmpty = block => block?.type === 'paragraph' && block.children.length === 0;
  while (listItemContent.length > 1 && isEmpty(listItemContent[0])) listItemContent = listItemContent.slice(1);
  const [, list] = listItemContent;
  const startsEmpty = ([block]) => isEmpty(block) || (block.type === 'list' && startsEmpty(block.children[0].children));
  return {
    type: 'listItem',
    spread: !(list?.type === 'list' && startsEmpty(list.children[0].children)) && listItemContent.length === 2 &&`,
  ],
  // It wrote a line break at the end of a paragraph as a backslash.
  [
    'a line is written',
    'function _inline(fragment, state) {\n  return textblockChildren(fragment, text => ({',
    `function _inline(fragment, state) {
  while (fragment.lastChild?.type.name === 'hard_break') fragment = fragment.cut(0, fragment.size - 1);
  return textblockChildren(fragment, text => ({`,
  ],
  // It could not read an empty code block that it wrote.
  ['an empty code block', '}, schema.schema.text(node.value));', '}, node.value ? schema.schema.text(node.value) : undefined);'],
];

/** @param {string} code */
export const patch = (code) => patches.reduce((all, [, from, to]) => all.replaceAll(from, () => to), code);

/** @returns {import('vite').Rolldown.Plugin} */
export const patchKeystatic = () => ({
  // The name is part of what tells the dev server that its bundle is out of date.
  name: `patch-keystatic-${createHash('sha1').update(JSON.stringify(patches)).digest('hex').slice(0, 8)}`,
  transform: { filter: { id: /@keystatic\/core\/dist\/[^/]+\.js$/ }, handler: (code) => ({ code: patch(code), map: null }) },
});
