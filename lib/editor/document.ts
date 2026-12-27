// A field for texts that are in a document of their own. Keystatic keeps it beside the file of the page, by the name of the field.
import { createElement, type ReactElement } from 'react';
import type { BasicFormField, ComponentSchema, ContentFormField } from '@keystatic/core';

type Texts = { [key: string]: string | Texts };
type Leaf = BasicFormField<string, string, string>;
type Fields = Record<string, ComponentSchema>;
const inside = (field: ComponentSchema) => (field.kind === 'object' ? (field.fields as Fields) : undefined);

function inputs(fields: Fields, value: Texts, onChange: (value: Texts) => void, forceValidation: boolean): ReactElement[] {
  return Object.entries(fields).map(([key, field]) => {
    const change = (now: string | Texts) => onChange({ ...value, [key]: now });
    const deeper = inside(field);
    if (!deeper) return createElement((field as Leaf).Input, { key, value: value[key] as string, onChange: change, autoFocus: false, forceValidation });
    const label = legend((field as { label?: string }).label);
    return createElement('fieldset', { key, className: 'document' }, label, ...inputs(deeper, value[key] as Texts, change, forceValidation));
  });
}
const legend = (text?: string) => createElement('legend', { key: 'legend' }, text);

const shapeOf = (value: Texts): string => Object.entries(value).map(([key, text]) => (typeof text === 'string' ? key : `${key}(${shapeOf(text)})`)).join();
const wordsOf = (value: Texts): string => Object.values(value).map((text) => (typeof text === 'string' ? text : wordsOf(text))).join(' ');

function check(fields: Fields, value: Texts) {
  for (const [key, field] of Object.entries(fields)) {
    const deeper = inside(field);
    if (deeper) check(deeper, value[key] as Texts);
    else (field as Leaf).validate(value[key] as string);
  }
}

export function document<Value extends Texts>(label: string, fields: Fields, { empty, read, write }: { empty: Value; read: (text: string) => Value; write: (value: Value, source?: string) => string }): ContentFormField<Value, Value, Value> {
  let source: string | undefined; // the text that the form was last made from
  const parse = (_: unknown, { content }: { content: Uint8Array | undefined }): Value => {
    if (!content) throw new Error(`${label}: its file is not there`);
    const text = new TextDecoder().decode(content);
    const value = read(text);
    // The fields are those of the file as this page was loaded.
    if (shapeOf(value) !== shapeOf(empty)) throw new Error(`${label} has other parts than it had. Load this page again. If it says so once more, start the dev server anew.`);
    source = text;
    return value;
  };
  return {
    kind: 'form',
    formKind: 'content',
    contentExtension: '.mdx',
    defaultValue: () => empty,
    Input: ({ value, onChange, forceValidation }) =>
      createElement('fieldset', { className: 'document' }, legend(label), ...inputs(fields, value, onChange as (value: Texts) => void, forceValidation)),
    parse,
    // guard.ts sees to it that the file has all that was typed.
    serialize(value) {
      const text = write(value, source);
      (globalThis as { keptDrafts?: { written(text: string, read: () => [string, string]): void } }).keptDrafts?.written(text, () => [wordsOf(value), wordsOf(read(text))]);
      return { value: undefined, content: new TextEncoder().encode(text), other: new Map(), external: new Map() };
    },
    validate(value) {
      check(fields, value);
      return value;
    },
    reader: { parse: (value, extra) => parse(value, extra) },
  };
}
