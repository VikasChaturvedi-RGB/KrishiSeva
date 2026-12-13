#!/usr/bin/env node
// Merge weed control + missing pest entries (scripts/data/crop-protection.mjs)
// into backend/src/data/crop-variety-almanac.json. Safe to re-run: weedControl is
// replaced, and an extra pest is added only if no pest with that name exists.
// Usage: node scripts/data/merge_crop_protection.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEED, EXTRA_PESTS } from './crop-protection.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const file = path.join(root, 'backend/src/data/crop-variety-almanac.json');
const almanac = JSON.parse(fs.readFileSync(file, 'utf8'));
const codes = Object.keys(almanac.crops);
const missing = codes.filter((c) => !WEED[c]);
const unknown = [...Object.keys(WEED), ...Object.keys(EXTRA_PESTS)].filter((c) => !almanac.crops[c]);
if (missing.length || unknown.length) {
  console.error('weed data missing for:', missing.join(', ') || '-', '| unknown codes:', [...new Set(unknown)].join(', ') || '-');
  process.exit(1);
}
let pests = 0;
for (const code of codes) {
  const ag = (almanac.crops[code].agronomy = almanac.crops[code].agronomy || {});
  ag.weedControl = WEED[code];
  const list = (ag.keyDiseases = ag.keyDiseases || []);
  for (const p of EXTRA_PESTS[code] || []) {
    if (!list.some((d) => d.nameHi === p.nameHi)) { list.push(p); pests++; }
  }
}
fs.writeFileSync(file, JSON.stringify(almanac, null, 2) + '\n');
const noPest = codes.filter((c) => !(almanac.crops[c].agronomy.keyDiseases || []).some((d) => d.type === 'pest'));
const withHerb = codes.filter((c) => almanac.crops[c].agronomy.weedControl.herbicides.length).length;
console.log(`✓ weedControl for ${codes.length} crops (${withHerb} with herbicides) • +${pests} pest entries • crops still without a pest: ${noPest.length ? noPest.join(', ') : 'none'}`);
