#!/usr/bin/env node
// ============================================================================
// Soil Health Card (Government of India) — district soil test results
// ----------------------------------------------------------------------------
// Reads the public nutrient dashboard of soilhealth.dac.gov.in (the same data
// the portal's "Nutrient Dashboard" page shows) for every district, and saves
// the share of samples that tested Low / Medium / High (N, P, K, OC) or
// Deficient / Sufficient (S, Zn, Fe, Mn, Cu, B), with the sample count and
// the cycle (financial year), into scripts/soil/shc-district.json.
//
// Runs monthly from GitHub Actions. It is slow on purpose (one request at a
// time, ~1.3 s apart) so it never loads the government server. If too many
// requests fail, the old file is kept untouched.
//
//   node scripts/soil/fetch_shc.mjs                 all states
//   node scripts/soil/fetch_shc.mjs --state="UTTAR PRADESH"   one state, merged
// ============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'shc-district.json');
const URL_GQL = 'https://shc-dr.krishitantra.com/graphql';
const GAP_MS = 1300;
const MIN_SAMPLES = 300;
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
const ONLY = arg('state').toUpperCase();

const Q = {
  states: 'query GetState($getStateId: String, $code: String) { getState(id: $getStateId, code: $code) }',
  districts: 'query GetdistrictAndSubdistrictBystate($getdistrictAndSubdistrictBystateId: String, $name: String, $state: ID, $subdistrict: Boolean, $code: String, $aspirationaldistrict: Boolean) { getdistrictAndSubdistrictBystate(id: $getdistrictAndSubdistrictBystateId, name: $name, state: $state, subdistrict: $subdistrict, code: $code, aspirationaldistrict: $aspirationaldistrict) }',
  dash: 'query GetNutrientDashboardForPortal($state: ID, $district: ID, $block: ID, $village: ID, $cycle: String, $count: Boolean,$scheme: String) { getNutrientDashboardForPortal(state: $state, district: $district, block: $block, village: $village, cycle: $cycle, count: $count,scheme: $scheme) }',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0, fails = 0;

async function gql(name, query, variables) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await sleep(calls++ ? GAP_MS * attempt : 0);
    try {
      const res = await fetch(URL_GQL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://soilhealth.dac.gov.in', Referer: 'https://soilhealth.dac.gov.in/', 'User-Agent': 'Mozilla/5.0 (compatible; mridak-data-job)' },
        body: JSON.stringify({ operationName: name, variables, query }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 200));
      return j.data;
    } catch (e) {
      if (attempt === 3) { fails++; console.warn(`  ! ${name} ${JSON.stringify(variables).slice(0, 120)}: ${e.message}`); return null; }
    }
  }
}

// Financial-year cycles, newest first: Dec 2026 → 2026-27, 2025-26, 2024-25
function cycles(now = new Date()) {
  const y = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  return [0, 1, 2].map((k) => `${y - k}-${String((y - k + 1) % 100).padStart(2, '0')}`);
}

const pct = (part, all) => (all ? Math.round((part / all) * 100) : null);
// Compact: N/P/K/OC → [low, medium, high] %; S/micros → deficient %; pH → [acidic, neutral, alkaline] %; EC → saline %
function compact(r) {
  if (!r || !r.n) return null;
  const tot = (o) => Object.values(o || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const samples = tot(r.n);
  const lmh = (o) => { const t = tot(o); return t ? [pct(o.Low || 0, t), pct(o.Medium || 0, t), pct(o.High || 0, t)] : null; };
  const def = (o) => { const t = tot(o); return t ? pct(o.Deficient || 0, t) : null; };
  const out = { samples, n: lmh(r.n), p: lmh(r.p), k: lmh(r.k), oc: lmh(r.OC) };
  for (const [k, key] of [['s', 'S'], ['zn', 'Zn'], ['fe', 'Fe'], ['mn', 'Mn'], ['cu', 'Cu'], ['b', 'B']]) out[k] = def(r[key]);
  if (r.pH) { const t = tot(r.pH); out.ph = t ? [pct(r.pH.Acidic || 0, t), pct(r.pH.Neutral || 0, t), pct(r.pH.Alkaline || 0, t)] : null; }
  if (r.EC) { const t = tot(r.EC); out.ec = t ? pct(r.EC.Saline || 0, t) : null; }
  return out;
}

async function dash(state, district, cycle) {
  const d = await gql('GetNutrientDashboardForPortal', Q.dash, { state, district, cycle, count: true });
  const rows = d && d.getNutrientDashboardForPortal;
  if (!Array.isArray(rows) || !rows.length) return null;
  // Sum every scheme row of the cycle
  const sum = {};
  for (const row of rows) for (const [nut, o] of Object.entries(row.results || {})) {
    sum[nut] = sum[nut] || {};
    for (const [k, v] of Object.entries(o || {})) sum[nut][k] = (sum[nut][k] || 0) + (Number(v) || 0);
  }
  const c = compact(sum);
  return c && c.samples ? { cycle, ...c, updated: (rows[0].updatedAt || '').slice(0, 10) } : null;
}

async function main() {
  const CY = cycles();
  const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { states: {} };
  const sd = await gql('GetState', Q.states, {});
  const states = (sd && sd.getState) || [];
  if (!states.length) { console.error('Could not read the state list; keeping the old file.'); process.exit(ONLY ? 1 : 0); }
  const out = { source: 'Soil Health Card portal, Government of India (soilhealth.dac.gov.in) — Nutrient Dashboard', fetchedAt: new Date().toISOString().slice(0, 10), cycles: CY, states: ONLY ? { ...old.states } : {} };
  let districtsDone = 0, districtsTried = 0;
  for (const st of states.sort((a, b) => a.name.localeCompare(b.name))) {
    if (ONLY && st.name.toUpperCase() !== ONLY) continue;
    const dd = await gql('GetdistrictAndSubdistrictBystate', Q.districts, { state: st._id });
    const list = ((dd && dd.getdistrictAndSubdistrictBystate) || []).filter((x) => x && x._id && x.name);
    const rec = { code: st.code, districts: {} };
    console.log(`${st.name}: ${list.length} districts`);
    for (const d of list) {
      districtsTried++;
      // Prefer the last complete year (the running year is still partial), then the running year, then the one before
      const byCy = {};
      for (const cy of [CY[1], CY[0]]) byCy[cy] = await dash(st._id, d._id, cy);
      if (!(byCy[CY[1]] && byCy[CY[1]].samples >= MIN_SAMPLES)) byCy[CY[2]] = await dash(st._id, d._id, CY[2]);
      const got = [CY[1], CY[0], CY[2]].map((c) => byCy[c]).filter(Boolean);
      const main = got.find((g) => g.samples >= MIN_SAMPLES) || got.slice().sort((a, b) => b.samples - a.samples)[0];
      if (!main) continue;
      const other = got.filter((g) => g !== main && g.samples >= 100).sort((a, b) => (a.cycle < b.cycle ? 1 : -1))[0];
      rec.districts[d.name.trim().toUpperCase()] = { code: d.code, ...main, other: other ? { cycle: other.cycle, samples: other.samples, n: other.n, p: other.p, k: other.k } : null };
      districtsDone++;
    }
    if (Object.keys(rec.districts).length) out.states[st.name.trim().toUpperCase()] = rec;
    else if (old.states && old.states[st.name.trim().toUpperCase()]) out.states[st.name.trim().toUpperCase()] = old.states[st.name.trim().toUpperCase()];
  }
  console.log(`districts with data: ${districtsDone}/${districtsTried}; requests ${calls}, failed ${fails}`);
  if (!ONLY && (districtsTried < 500 || fails > calls * 0.2)) { console.error('Too few districts or too many failures; keeping the old file.'); process.exit(0); }
  writeFileSync(OUT, JSON.stringify(out) + '\n');
  console.log('wrote', OUT);
}
main().catch((e) => { console.error(e); process.exit(1); });
