#!/usr/bin/env node
// Replace a file in download/files and keep the old one as an earlier version.
//
//   node tools/download-version.mjs <new-file> [<new-file> ...] [--note "what changed"] [--date YYYY-MM-DD]
//
// For each new file whose name already exists in download/files:
//   - the current file moves to download/versions/<name>-vN.<ext>
//   - download/files.json records it under "history" and the new file becomes vN+1
// A file with a new name is added as v1. Titles and notes in files.json are kept.

import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { basename, extname } from 'node:path';

const root = new URL('../download/', import.meta.url);
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); if (i < 0) { return ''; } const v = args[i + 1] || ''; args.splice(i, 2); return v; };
const note = opt('--note');
const date = opt('--date') || new Date().toISOString().slice(0, 10);
const inputs = args;
if (!inputs.length) { console.error('Usage: node tools/download-version.mjs <new-file> ... [--note ".."] [--date YYYY-MM-DD]'); process.exit(1); }

const jsonPath = new URL('files.json', root);
const meta = existsSync(jsonPath) ? JSON.parse(await readFile(jsonPath, 'utf8')) : [];
await mkdir(new URL('versions/', root), { recursive: true });

for (const src of inputs) {
  const name = basename(src);
  const ext = extname(name);
  const stem = basename(name, ext);
  const live = new URL('files/' + name, root);
  let entry = meta.find((m) => m.file === name);
  if (!entry) { entry = { file: name }; meta.push(entry); }

  if (existsSync(live)) {
    const old = entry.version || 'v1';
    const kept = `versions/${stem}-${old}${ext}`;
    if (existsSync(new URL(kept, root))) { throw new Error(`${kept} already exists`); }
    await copyFile(live, new URL(kept, root));
    entry.history = [...(entry.history || []), { version: old, date: entry.date || '', file: kept, ...(entry.versionNote ? { note: entry.versionNote } : {}) }];
    entry.version = 'v' + (parseInt(old.slice(1), 10) + 1);
    console.log(`${name}: ${old} kept as ${kept}, new file is ${entry.version}`);
  } else {
    entry.version = 'v1';
    console.log(`${name}: added as v1`);
  }
  await copyFile(src, live);
  entry.date = date;
  if (note) { entry.versionNote = note; } else { delete entry.versionNote; }
}
await writeFile(jsonPath, JSON.stringify(meta, null, 2) + '\n');
