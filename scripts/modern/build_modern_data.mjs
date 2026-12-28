#!/usr/bin/env node
// Builds web_simulator/data/modern-agri.json for the "आधुनिक खेती" section:
//  - every crop Mridak shows (163) with season, water, soil, state fit, varieties, yield and its
//    official cost basis (CACP cost of production or MIDH cost norm, never a guess)
//  - the modern techniques list with official costs/subsidies and sources
// Run by `npm run build` (through build_pwa) and by the monthly refresh workflow.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES } from './sources.mjs';
import { CATS, TECHNIQUES } from './techniques.mjs';
import { costFor, labourFor } from './crop-costs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ALMANAC = path.join(ROOT, 'backend/src/data/crop-variety-almanac.json');
const CATALOG = path.join(ROOT, 'web_simulator/crop-catalog-data.js');
const OUT = path.join(ROOT, 'web_simulator/data/modern-agri.json');
const CHECKS = path.join(ROOT, 'scripts/modern/source-checks.json');
const SOILS = path.join(ROOT, 'backend/src/data/soil-zone-atlas.json');

// "8–10" → {kind:'plain', r:[8,10]}; "50–60 (green pods)" → {kind:'fresh', …}; other units (nuts/palm,
// stems, kg oil, fibre, fodder…) → null, because their price is not quoted per quintal of that thing.
const KIND = { '': 'plain', '(flowers)': 'plain', '(loose flowers)': 'plain', '(pods)': 'plain', '(high density)': 'plain',
  '(fresh)': 'fresh', '(green pods)': 'fresh', '(green)': 'fresh', '(green leaves)': 'fresh',
  '(dry)': 'dry', '(dry, per acre)': 'dry', '(dry flowers)': 'dry' };
export function parseYield(txt) {
  const s = String(txt || '').trim();
  const m = s.match(/^~?([\d.]+)\s*(?:[–-]\s*([\d.]+))?\s*(.*)$/);
  if (!m) return null;
  const kind = KIND[(m[3] || '').trim()];
  const lo = Number(m[1]), hi = Number(m[2] || m[1]);
  return kind && lo > 0 && hi >= lo ? { kind, r: [lo, hi] } : null;
}

export function build() {
  const alm = JSON.parse(fs.readFileSync(ALMANAC, 'utf8'));
  const cat = fs.readFileSync(CATALOG, 'utf8');
  const catalog = JSON.parse(cat.match(/MRIDAK_CROP_CATALOG = (\[.*?\]);/s)[1]);
  const groups = JSON.parse(cat.match(/MRIDAK_CROP_GROUPS = (\{.*?\});/s)[1]);

  // state → crop → {score, reasonHi}
  const fit = {};
  for (const [state, ss] of Object.entries(alm.stateSuitability || {})) {
    for (const list of Object.values(ss.seasons || {})) {
      for (const r of list || []) {
        const cur = (fit[state] ||= {})[r.crop];
        if (!cur || r.fitScore > cur[0]) fit[state][r.crop] = [r.fitScore, r.reasonHi || ''];
      }
    }
  }
  const stateInfo = Object.fromEntries(Object.entries(alm.stateSuitability || {}).map(([s, v]) =>
    [s, { soils: v.dominantSoils || [], rain: v.normalRainfallMm || null }]));

  // same address rule as the crop guides (scripts/seo/build_crop_pages.mjs)
  const slugOf = (c) => String(c.en || c.code).split('/')[0].toLowerCase().replace(/\(.*?\)/g, '').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const seen = new Set(), slug = {};
  for (const c of catalog.filter((x) => alm.crops[x.code])) { let s = slugOf(c); if (seen.has(s)) s = s + '-' + c.code.toLowerCase().replace(/_/g, '-'); seen.add(s); slug[c.code] = s; }
  const crops = {};
  for (const c of catalog) {
    const a = alm.crops[c.code];
    if (!a) continue;
    // yield range per kind (plain / fresh / dry); the app picks the kind the market price is quoted for
    const yields = {};
    for (const y of a.varieties.map((v) => parseYield(v.yieldQtlPerAcre)).filter(Boolean)) {
      const cur = yields[y.kind];
      yields[y.kind] = cur ? [Math.min(cur[0], y.r[0]), Math.max(cur[1], y.r[1])] : y.r.slice();
    }
    const yieldQ = yields.plain || yields.fresh || yields.dry || null;
    const yieldText = a.varieties.map((v) => v.yieldQtlPerAcre).find((t) => t && t !== '—') || '';
    const techs = TECHNIQUES.filter((t) => (t.crops || []).includes(c.code) || (t.groups || []).includes(c.group)).map((t) => t.id);
    crops[c.code] = {
      hi: c.hi, en: c.en, icon: c.icon, group: c.group, slug: slug[c.code],
      seasons: a.seasons, water: a.waterNeed, drought: a.droughtBand, soils: a.soilFit, ph: a.phRange,
      sowHi: a.sowingWindowHi, sowEn: a.sowingWindowEn, seedRate: a.seedRatePerAcre,
      labour: labourFor(c.group, c.code),
      cost: costFor(c.code),
      yieldQ, yields, yieldText,
      duration: a.varieties.map((v) => v.durationDays).find(Boolean) || '',
      varieties: a.varieties.slice(0, 8).map((v) => ({ n: v.name, by: v.releasedBy, d: v.durationDays, y: v.yieldQtlPerAcre, st: v.states || [], note: v.noteHi || '' })),
      techs
    };
  }
  const fitOut = {};
  for (const [s, m] of Object.entries(fit)) fitOut[s] = Object.fromEntries(Object.entries(m).filter(([k]) => crops[k]));

  let checks = {};
  try { checks = JSON.parse(fs.readFileSync(CHECKS, 'utf8')); } catch { /* first run */ }
  const sources = Object.fromEntries(Object.entries(SOURCES).map(([k, v]) => [k, { ...v, checked: checks[k] || null }]));

  const soilAtlas = JSON.parse(fs.readFileSync(SOILS, 'utf8')).soilTypes || {};
  const soils = Object.fromEntries(Object.entries(soilAtlas).map(([k, v]) => [k, [String(v.nameHi || k).replace(/\s*\(.*\)$/, ''), String(v.nameEn || k).replace(/\s*\(.*\)$/, '')]]));
  return {
    soils,
    meta: { builtAt: new Date().toISOString().slice(0, 10), almanac: alm.meta && alm.meta.almanacVersion, acresPerHa: 2.471, refresh: 'monthly' },
    groups, cats: CATS, techniques: TECHNIQUES, sources, crops, fit: fitOut, states: stateInfo
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const data = build();
  fs.writeFileSync(OUT, JSON.stringify(data));
  const n = Object.keys(data.crops).length;
  const cost = Object.values(data.crops).filter((c) => c.cost).length;
  console.log(`modern-agri.json: ${n} crops (${cost} with an official cost basis), ${data.techniques.length} techniques, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
}
