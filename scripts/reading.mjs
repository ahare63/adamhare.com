// Maintains src/data/reading.json, the books he is reading now, newest started first.
// Each entry: { key, line, started, cover, blurb }, where `line` is the books.md bullet
// without its "- " and `key` is coverKey of the book (the same key book:add uses).
// Run: npm run book:reading -- <draft.json from book:lookup --out> [--started 2026-12-18]
//      npm run book:reading -- --remove "<title>"
// book:add takes a book off this list when he finishes it.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const READING_JSON = new URL('../src/data/reading.json', import.meta.url);

export const serializeReading = (list) => `${JSON.stringify(list, null, 2)}\n`;

// Adds the draft's book at the front of the list; a book already on it is moved, not doubled.
export function startReading(list, draft, started) {
  if (!draft?.key || !draft?.bulletLine?.startsWith('- ')) throw new Error('draft needs key and bulletLine (from book:lookup --out)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(started)) throw new Error(`started must be YYYY-MM-DD, got "${started}"`);
  const entry = {
    key: draft.key,
    line: draft.bulletLine.slice(2),
    started,
    cover: draft.library?.cover ?? null,
    blurb: draft.library?.blurb ?? null,
  };
  return [entry, ...list.filter((e) => e.key !== draft.key)];
}

// Drops the entry with this key, or whose key starts with "<title>|" (case-insensitive).
export function stopReading(list, keyOrTitle) {
  const k = keyOrTitle.toLowerCase();
  return list.filter((e) => e.key !== k && !e.key.startsWith(`${k}|`));
}

function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    remove: { type: 'string' }, started: { type: 'string' },
  } });
  const list = JSON.parse(readFileSync(READING_JSON, 'utf-8'));
  let next;
  try {
    if (values.remove != null) next = stopReading(list, values.remove);
    else if (positionals.length === 1) {
      next = startReading(list, JSON.parse(readFileSync(positionals[0], 'utf-8')), values.started ?? new Date().toLocaleDateString('en-CA'));
    } else throw new Error('usage: book:reading <draft.json> [--started YYYY-MM-DD] | --remove "<title>"');
  } catch (err) {
    console.error(`reading: ${err.message}; nothing was changed`);
    process.exit(1);
  }
  if (next.length === list.length && values.remove != null) { console.error(`reading: "${values.remove}" is not on the list`); process.exit(1); }
  writeFileSync(READING_JSON, serializeReading(next));
  console.log(`reading.json: ${next.map((e) => e.line).join(' | ') || '(empty)'}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
