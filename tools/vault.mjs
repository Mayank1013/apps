#!/usr/bin/env node
// Private vault tool: seals pages into /vault so they are not readable on the public site.
// The 4-digit code is read from the VAULT_CODE environment variable, never from the command line.
//
//   VAULT_CODE=… node tools/vault.mjs add <page.html> --name "Name" [--description ".."] [--tag ".."] [--art ".."] [--date YYYY-MM-DD] [--k <existing id>]
//   VAULT_CODE=… node tools/vault.mjs list
//   VAULT_CODE=… node tools/vault.mjs get <id> [out.html]
//   VAULT_CODE=… node tools/vault.mjs remove <id>
//   VAULT_CODE=… NEW_VAULT_CODE=… node tools/vault.mjs rekey
//
// Format: PBKDF2-SHA256 (600k rounds) -> AES-256-GCM. Same parameters as shared/vault.js.

import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { webcrypto as c } from 'node:crypto';

const ITER = 600000;
const dir = new URL('../vault/', import.meta.url);
const te = new TextEncoder();
const td = new TextDecoder();
const b64 = (u8) => Buffer.from(u8).toString('base64');
const unb64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));
const hex = (u8) => Buffer.from(u8).toString('hex');

function need(name) {
  const v = process.env[name];
  if (!/^\d{4}$/.test(v || '')) { throw new Error(`${name} must be set to a 4-digit code`); }
  return v;
}

async function keyFor(code, salt, iter) {
  const m = await c.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveKey']);
  return c.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, m,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, bytes) {
  const iv = c.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await c.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
  return { iv: b64(iv), ct: b64(ct) };
}
async function unseal(key, item) {
  return new Uint8Array(await c.subtle.decrypt({ name: 'AES-GCM', iv: unb64(item.iv) }, key, unb64(item.ct)));
}

async function open(code) {
  const file = new URL('index.json', dir);
  if (!existsSync(file)) {
    const head = { v: 1, iter: ITER, salt: b64(c.getRandomValues(new Uint8Array(16))) };
    return { head, key: await keyFor(code, unb64(head.salt), ITER), apps: [] };
  }
  const head = JSON.parse(await readFile(file, 'utf8'));
  const key = await keyFor(code, unb64(head.salt), head.iter);
  let apps;
  try { apps = JSON.parse(td.decode(await unseal(key, head.manifest))).apps; }
  catch { throw new Error('Wrong code for this vault'); }
  return { head, key, apps };
}

async function save({ head, key, apps }) {
  await mkdir(dir, { recursive: true });
  head.manifest = await seal(key, te.encode(JSON.stringify({ apps })));
  await writeFile(new URL('index.json', dir), JSON.stringify(head, null, 2) + '\n');
}

function flags(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { out[argv[i].slice(2)] = argv[++i]; } else { out._.push(argv[i]); }
  }
  return out;
}

const [cmd, ...rest] = process.argv.slice(2);
const a = flags(rest);

if (cmd === 'add') {
  const v = await open(need('VAULT_CODE'));
  if (!a._[0] || !a.name) { throw new Error('usage: add <page.html> --name "Name"'); }
  const html = await readFile(a._[0]);
  const old = a.k ? v.apps.find((x) => x.k === a.k) : null;
  if (a.k && !old) { throw new Error('No such id: ' + a.k); }
  const k = old ? old.k : hex(c.getRandomValues(new Uint8Array(8)));
  const entry = {
    k, name: a.name, description: a.description || '', tag: a.tag || 'App', art: a.art || 'app',
    date: a.date || new Date().toISOString().slice(0, 10),
  };
  v.apps = old ? v.apps.map((x) => (x.k === k ? entry : x)) : [...v.apps, entry];
  await mkdir(dir, { recursive: true });
  await writeFile(new URL(k + '.json', dir), JSON.stringify(await seal(v.key, html)) + '\n');
  await save(v);
  console.log(k);
} else if (cmd === 'list') {
  const v = await open(need('VAULT_CODE'));
  for (const x of v.apps) { console.log(x.k, x.date, x.tag, x.name); }
} else if (cmd === 'get') {
  const v = await open(need('VAULT_CODE'));
  const html = await unseal(v.key, JSON.parse(await readFile(new URL(a._[0] + '.json', dir), 'utf8')));
  if (a._[1]) { await writeFile(a._[1], html); } else { process.stdout.write(html); }
} else if (cmd === 'remove') {
  const v = await open(need('VAULT_CODE'));
  v.apps = v.apps.filter((x) => x.k !== a._[0]);
  await rm(new URL(a._[0] + '.json', dir), { force: true });
  await save(v);
} else if (cmd === 'rekey') {
  const oldV = await open(need('VAULT_CODE'));
  const salt = c.getRandomValues(new Uint8Array(16));
  const key = await keyFor(need('NEW_VAULT_CODE'), salt, ITER);
  for (const x of oldV.apps) {
    const f = new URL(x.k + '.json', dir);
    const html = await unseal(oldV.key, JSON.parse(await readFile(f, 'utf8')));
    await writeFile(f, JSON.stringify(await seal(key, html)) + '\n');
  }
  await save({ head: { v: 1, iter: ITER, salt: b64(salt) }, key, apps: oldV.apps });
} else {
  console.error('commands: add | list | get | remove | rekey (see the header of this file)');
  process.exit(1);
}
