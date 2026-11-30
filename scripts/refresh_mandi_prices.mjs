#!/usr/bin/env node
// ============================================================================
// DAILY MANDI PRICE REFRESH  (run by .github/workflows/daily-mandi-prices.yml)
//
//   DATA_GOV_IN_API_KEY=... node scripts/refresh_mandi_prices.mjs [--dry-run] [--fixture=path.json]
//
// Pulls today's Agmarknet modal/min/max prices (₹/quintal) for every crop the
// app supports from data.gov.in and writes one small file per state:
//   backend/src/data/mandi/index.json
//   backend/src/data/mandi/<state-slug>.json
// `npm run build` copies them into the PWA (data/mandi/*.json + .js wrappers for
// the Android file:// WebView). The app shows these with their arrival date — it
// never labels them "live" beyond the date they were reported.
//
// Safety: a commodity that fails to download keeps yesterday's entry; if nothing
// at all downloads, no file is touched (the app keeps showing the last good day).
// --fixture lets tests run the whole pipeline on saved API records, offline.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AGMARK_COMMODITY, fetchCommodityRecords, normaliseRecord, median, probeApi } from './lib/agmarknet.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(root, 'backend/src/data/mandi');
const MAX_MARKETS_PER_CROP = 25;

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v === undefined ? true : v];
}));
const DRY_RUN = Boolean(args['dry-run']);

export function stateSlug(state) {
  return String(state || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

// records (normalised) → { [state]: { [cropCode]: entry } }
export function groupByStateAndCrop(recordsByCrop) {
  const out = {};
  for (const [cropCode, recs] of Object.entries(recordsByCrop)) {
    const byState = {};
    for (const r of recs) {
      if (!r || !r.state) continue;
      (byState[r.state] = byState[r.state] || []).push(r);
    }
    for (const [state, list] of Object.entries(byState)) {
      // newest arrival first, then highest modal; one row per market+variety
      list.sort((a, b) => (b.arrivalDate || '').localeCompare(a.arrivalDate || '') || b.modalInrPerQtl - a.modalInrPerQtl);
      const seen = new Set();
      const markets = [];
      for (const r of list) {
        const key = `${r.market}|${r.variety}`;
        if (seen.has(key)) continue;
        seen.add(key);
        markets.push({
          market: r.market, district: r.district, variety: r.variety, arrivalDate: r.arrivalDate,
          minInrPerQtl: r.minInrPerQtl, maxInrPerQtl: r.maxInrPerQtl, modalInrPerQtl: r.modalInrPerQtl
        });
        if (markets.length >= MAX_MARKETS_PER_CROP) break;
      }
      const latest = list.reduce((d, r) => (r.arrivalDate > d ? r.arrivalDate : d), '');
      (out[state] = out[state] || {})[cropCode] = {
        medianModalInrPerQtl: median(list.map((r) => r.modalInrPerQtl)),
        marketsReporting: new Set(list.map((r) => r.market)).size,
        latestArrivalDate: latest,
        markets
      };
    }
  }
  return out;
}

async function main() {
  const apiKey = process.env.DATA_GOV_IN_API_KEY;
  let recordsByCrop = {};
  const failed = [];
  var errors = [];

  if (args.fixture) {
    const fx = readJson(path.resolve(String(args.fixture)));
    if (!fx) throw new Error(`Cannot read fixture ${args.fixture}`);
    for (const [cropCode, names] of Object.entries(AGMARK_COMMODITY)) {
      recordsByCrop[cropCode] = (fx.records || []).filter((r) => names.includes(String(r.commodity).trim())).map(normaliseRecord).filter(Boolean);
    }
  } else {
    if (!apiKey) {
      console.error('❌ DATA_GOV_IN_API_KEY is not set. Get a free key at https://data.gov.in (My Account → API key) and add it as a GitHub Actions secret.');
      process.exit(1);
    }
    // Fail fast with a clear, public reason (GitHub annotation) — never the key itself
    const probe = await probeApi(apiKey);
    console.log(`data.gov.in probe: ${probe.reason}`);
    if (!probe.ok) {
      console.log(`::error title=data.gov.in API check failed::${probe.reason}`);
      process.exit(1);
    }
    for (const [cropCode, names] of Object.entries(AGMARK_COMMODITY)) {
      const recs = [];
      let ok = false;
      for (const name of names) {
        try {
          recs.push(...(await fetchCommodityRecords(apiKey, name)));
          ok = true;
        } catch (e) {
          console.warn(`⚠️  ${cropCode} / ${name}: ${e.message}`);
          errors.push(`${cropCode}: ${e.message}`);
        }
      }
      if (!ok) { failed.push(cropCode); continue; }
      recordsByCrop[cropCode] = recs.map(normaliseRecord).filter(Boolean);
    }
  }

  const fresh = groupByStateAndCrop(recordsByCrop);
  const total = Object.values(recordsByCrop).reduce((n, l) => n + l.length, 0);
  if (total === 0) {
    console.error(`❌ No mandi records downloaded (failed: ${failed.join(', ') || 'none'}) — keeping the last good files.`);
    if (typeof errors !== 'undefined' && errors.length) console.log(`::error title=No mandi records::${errors.slice(0, 3).join(' | ').slice(0, 400)}`);
    else console.log('::warning title=No mandi records::data.gov.in returned 0 records for all crops today');
    process.exit(failed.length ? 1 : 0);
  }

  const fetchedAt = new Date().toISOString();
  const prevIndex = readJson(path.join(OUT_DIR, 'index.json')) || { states: {} };
  const states = new Set([...Object.keys(fresh), ...Object.keys(prevIndex.states || {})]);
  const index = { meta: { fetchedAt, source: 'Agmarknet via data.gov.in — Current daily price of various commodities from various markets (Mandi)', unit: 'INR per quintal', failedCrops: failed }, states: {} };
  const files = {};
  let latestOverall = '';

  for (const state of states) {
    const slug = stateSlug(state);
    const prev = readJson(path.join(OUT_DIR, `${slug}.json`));
    const crops = Object.assign({}, prev && prev.crops ? prev.crops : {});
    // Today's data replaces a crop; crops that failed to download keep yesterday's entry.
    for (const [crop, entry] of Object.entries(fresh[state] || {})) crops[crop] = entry;
    if (!Object.keys(crops).length) continue;
    const asOf = Object.values(crops).reduce((d, c) => (c.latestArrivalDate > d ? c.latestArrivalDate : d), '');
    if (asOf > latestOverall) latestOverall = asOf;
    files[slug] = { meta: { state, asOf, fetchedAt, source: index.meta.source, unit: index.meta.unit }, crops };
    index.states[state] = {
      slug, asOf,
      crops: Object.keys(crops).length,
      markets: new Set(Object.values(crops).flatMap((c) => c.markets.map((m) => m.market))).size
    };
  }
  index.meta.asOf = latestOverall;

  console.log(`Mandi prices: ${total} records, ${Object.keys(index.states).length} states, latest arrival ${latestOverall}` +
    (failed.length ? `, failed: ${failed.join(', ')}` : ''));
  if (DRY_RUN) { console.log('Dry run — nothing written.'); return; }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [slug, data] of Object.entries(files)) fs.writeFileSync(path.join(OUT_DIR, `${slug}.json`), JSON.stringify(data) + '\n');
  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(index, null, 2) + '\n');
  console.log(`✓ Wrote backend/src/data/mandi/ (${Object.keys(files).length} state files)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
