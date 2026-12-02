#!/usr/bin/env node
// ============================================================================
// Translate app texts by hand / with Claude instead of the Gemini API.
//
//   node scripts/i18n/manual_packs.mjs status
//   node scripts/i18n/manual_packs.mjs export --lang=mr [--size=150] [--dir=/tmp/x]
//        → <dir>/<lang>-01.json … each { "<key>": "<Hindi text>", … }
//   node scripts/i18n/manual_packs.mjs merge --lang=mr --file=<dir>/mr-01.out.json
//        → checks every translation with validTranslation() (placeholders kept,
//          right script, no leftover Hindi) and adds the good ones to
//          web_simulator/i18n/<lang>.json/.js; prints the keys it rejected.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, validTranslation, writePack } from './translate_packs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(root, 'scripts/i18n/source-strings.json');
const OUT = path.join(root, 'web_simulator/i18n');
const [cmd, ...rest] = process.argv.slice(2);
const args = Object.fromEntries(rest.map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v === undefined ? true : v]; }));

const { strings } = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const byKey = new Map(strings.map((s) => [s.key, s]));
function loadPack(lang) {
  const f = path.join(OUT, `${lang}.json`);
  const ex = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { strings: {} };
  const pack = { model: ex.model || 'manual', strings: {} };
  for (const [k, v] of Object.entries(ex.strings || {})) if (byKey.has(k)) pack.strings[k] = v;
  return pack;
}
const missing = (lang) => { const p = loadPack(lang); return strings.filter((s) => !p.strings[s.key]); };

if (cmd === 'status') {
  for (const lang of Object.keys(LANGS)) {
    const n = strings.length - missing(lang).length;
    console.log(`${lang.padEnd(4)} ${String(n).padStart(5)}/${strings.length}  ${(100 * n / strings.length).toFixed(1)}%`);
  }
} else if (cmd === 'export') {
  const lang = args.lang; if (!LANGS[lang]) throw new Error('unknown --lang');
  const size = Number(args.size || 150), dir = args.dir || path.join(root, 'scripts/i18n/work');
  fs.mkdirSync(dir, { recursive: true });
  const todo = missing(lang);
  let n = 0;
  for (let i = 0; i < todo.length; i += size) {
    const f = path.join(dir, `${lang}-${String(++n).padStart(2, '0')}.json`);
    fs.writeFileSync(f, JSON.stringify(Object.fromEntries(todo.slice(i, i + size).map((s) => [s.key, s.text])), null, 1));
  }
  console.log(`${lang}: ${todo.length} missing → ${n} file(s) in ${dir}`);
} else if (cmd === 'merge') {
  const lang = args.lang; if (!LANGS[lang]) throw new Error('unknown --lang');
  const res = JSON.parse(fs.readFileSync(args.file, 'utf8'));
  const pack = loadPack(lang);
  let ok = 0; const bad = [];
  for (const [k, v] of Object.entries(res)) {
    const s = byKey.get(k);
    if (!s) continue;
    if (validTranslation(s.text, v, lang)) { pack.strings[k] = String(v).trim(); ok++; } else bad.push(k);
  }
  pack.model = 'claude-opus-5-5 (manual)';
  writePack(lang, pack, byKey);
  console.log(`${lang}: +${ok} merged, ${bad.length} rejected → ${Object.keys(pack.strings).length}/${strings.length}${bad.length ? '\nrejected: ' + bad.join(',') : ''}`);
} else {
  console.log('usage: status | export --lang=xx | merge --lang=xx --file=f.json');
}
