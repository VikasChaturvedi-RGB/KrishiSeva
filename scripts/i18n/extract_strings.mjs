#!/usr/bin/env node
// ============================================================================
// i18n step 1 — collect every Hindi (Devanagari) string the app can show.
//   node scripts/i18n/extract_strings.mjs
// Sources: web_simulator/*.html text + title/placeholder/aria-label, every string
// and template literal in web_simulator/*.js, and the crop/soil datasets.
// Template literals: `${expr}` → {0},{1}…; HTML tags split a string into the
// separate text nodes the browser will create. Output: scripts/i18n/source-strings.json
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalise, hashKey } from './i18n-common.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WEB = path.join(root, 'web_simulator');
const DEVA = /[ऀ-ॿ]/;
const out = new Map(); // key → { text, placeholders, files:Set }

function add(text, file) {
  // split on HTML tags and line breaks into text-node-sized pieces
  for (let piece of String(text).split(/<[^>]*>|\\n|\n/)) {
    // Fragments of tags built by string concatenation (…" placeholder="6 अंक">):
    // keep only the human-visible attribute values, never markup
    if (/^["']|\s[a-z-]+=["']|["']\s*\/?>?$/i.test(piece) && /=["']/.test(piece)) {
      for (const m of piece.matchAll(/(?:placeholder|title|aria-label|alt)=["']([^"']+)["']/gi)) add(m[1], file);
      continue;
    }
    piece = normalise(piece.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&'));
    if (!piece || !DEVA.test(piece) || piece.length > 1200) continue;
    // skip pure placeholder noise like "{0} {1}"
    if (!piece.replace(/\{\d+\}/g, '').match(DEVA)) continue;
    const k = hashKey(piece);
    const e = out.get(k) || { text: piece, placeholders: (piece.match(/\{\d+\}/g) || []).length, files: new Set() };
    e.files.add(file);
    out.set(k, e);
  }
}

// `${a} text ${b}` → "{0} text {1}" (handles nested braces/backticks inside ${})
function templateToPattern(body) {
  let res = '', i = 0, n = 0;
  while (i < body.length) {
    if (body[i] === '\\') { res += body[i + 1] || ''; i += 2; continue; }
    if (body[i] === '$' && body[i + 1] === '{') {
      let depth = 1, j = i + 2;
      while (j < body.length && depth) { if (body[j] === '{') depth++; else if (body[j] === '}') depth--; j++; }
      res += `{${n++}}`; i = j; continue;
    }
    res += body[i++];
  }
  return res;
}

function scanJs(src, file) {
  let i = 0;
  const L = src.length;
  while (i < L) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { const e = src.indexOf('\n', i); i = e < 0 ? L : e; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? L : e + 2; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1, s = '';
      while (j < L && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') { s += src[j + 1]; j += 2; } else s += src[j++]; }
      if (DEVA.test(s)) add(s, file);
      i = j + 1; continue;
    }
    if (c === '`') {
      let j = i + 1, depth = 0;
      while (j < L) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === '$' && src[j + 1] === '{') { depth++; j += 2; continue; }
        if (depth && src[j] === '}') { depth--; j++; continue; }
        if (!depth && src[j] === '`') break;
        j++;
      }
      const body = src.slice(i + 1, j);
      if (DEVA.test(body)) add(templateToPattern(body), file);
      i = j + 1; continue;
    }
    i++;
  }
}

function scanHtml(src, file) {
  src = src.replace(/<script[\s\S]*?<\/script>/gi, (m) => { scanJs(m, file); return ' '; }).replace(/<style[\s\S]*?<\/style>/gi, ' ');
  for (const m of src.matchAll(/>([^<>]+)</g)) if (DEVA.test(m[1])) add(m[1], file);
  for (const m of src.matchAll(/\s(?:title|placeholder|aria-label|alt)="([^"]+)"/g)) if (DEVA.test(m[1])) add(m[1], file);
}

function walkData(o, file) {
  if (typeof o === 'string') { if (DEVA.test(o)) add(o, file); return; }
  if (Array.isArray(o)) { o.forEach((v) => walkData(v, file)); return; }
  if (o && typeof o === 'object') Object.values(o).forEach((v) => walkData(v, file));
}

for (const f of fs.readdirSync(WEB)) {
  const p = path.join(WEB, f);
  if (f.endsWith('.html')) scanHtml(fs.readFileSync(p, 'utf8'), f);
  // locales22.js already holds per-language strings (incl. Marathi/Konkani in Devanagari)
  else if (f.endsWith('.js') && f !== 'sw.js' && f !== 'locales22.js' && f !== 'i18n-runtime.js') scanJs(fs.readFileSync(p, 'utf8'), f);
}
for (const f of ['crop-variety-almanac.json', 'soil-zone-atlas.json']) {
  walkData(JSON.parse(fs.readFileSync(path.join(root, 'backend/src/data', f), 'utf8')), f);
}

const strings = [...out.entries()].map(([key, e]) => ({ key, text: e.text, placeholders: e.placeholders, files: [...e.files].sort() }))
  .sort((a, b) => a.text.localeCompare(b.text));
const file = path.join(root, 'scripts/i18n/source-strings.json');
fs.writeFileSync(file, JSON.stringify({ generatedAt: new Date().toISOString(), count: strings.length, strings }, null, 1) + '\n');
console.log(`✓ ${strings.length} strings (${strings.reduce((n, s) => n + s.text.length, 0)} chars, ${strings.filter((s) => s.placeholders).length} templates) → scripts/i18n/source-strings.json`);
