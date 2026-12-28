#!/usr/bin/env node
// Monthly: re-open every official source behind the Modern Agriculture figures and record whether it
// still answers and whether its content changed (sha256). The app shows "checked on <date>" and, when
// a source changed, "source updated — figures being re-checked", so old numbers never look current.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SOURCES } from './sources.mjs';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'source-checks.json');
const UA = 'Mozilla/5.0 (compatible; MridakSourceCheck/1.0)';

let prev = {};
try { prev = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* first run */ }
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const out = {};
for (const [key, s] of Object.entries(SOURCES)) {
  const p = prev[key] || {};
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 60000);
    const r = await fetch(s.url, { headers: { 'User-Agent': UA }, signal: ctrl.signal, redirect: 'follow' });
    clearTimeout(t);
    const buf = Buffer.from(await r.arrayBuffer());
    const hash = r.ok ? crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16) : p.hash || null;
    const isPdf = buf.slice(0, 4).toString() === '%PDF';
    // HTML pages carry changing tokens, so only a PDF's hash is a real "content changed" signal
    const changed = r.ok && isPdf && p.hash && p.hash !== hash ? true : (p.changed && p.hash === hash) || false;
    out[key] = { date: today, status: r.status, ok: r.ok, hash, changed, since: changed ? (p.changed ? p.since : today) : null };
  } catch (e) {
    out[key] = { date: today, status: 0, ok: false, hash: p.hash || null, changed: !!p.changed, since: p.since || null, error: String(e.message || e).slice(0, 80) };
  }
  console.log(key.padEnd(8), out[key].status, out[key].ok ? 'ok' : 'NOT REACHABLE', out[key].changed ? 'CHANGED — review figures' : '');
}
fs.writeFileSync(FILE, JSON.stringify(out, null, 2) + '\n');
