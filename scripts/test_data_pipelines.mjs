#!/usr/bin/env node
// Offline tests for the data pipelines (no network, no keys):
//   node scripts/test_data_pipelines.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { normaliseRecord, isoFromAgmarkDate, median } from './lib/agmarknet.mjs';
import { groupByStateAndCrop, stateSlug } from './refresh_mandi_prices.mjs';
import { vetCandidates, varietyKey, hostOf } from './research_variety_updates.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const Loc = require(path.join(root, 'web_simulator/location-resolver.js'));
let passed = 0;
function t(name, fn) { fn(); passed++; console.log(`✅ ${name}`); }

// --- pincode → state (offline table)
t('pincode prefixes map to the right state', () => {
  const cases = { 221005: 'Uttar Pradesh', 800001: 'Bihar', 834001: 'Jharkhand', 248001: 'Uttarakhand', 492001: 'Chhattisgarh', 403001: 'Goa', 600001: 'Tamil Nadu', 110001: 'Delhi', 452001: 'Madhya Pradesh' };
  for (const [pin, st] of Object.entries(cases)) assert.equal(Loc.stateFromPincode(pin), st, pin);
  assert.equal(Loc.isValidPincode('012345'), false);
  assert.equal(Loc.isValidPincode('12345'), false);
});

// --- Agmarknet parsing
t('Agmarknet records normalise and bad prices are dropped', () => {
  assert.equal(isoFromAgmarkDate('9/1/2026'), '2026-01-09');
  assert.equal(normaliseRecord({ modal_price: '0' }), null);
  assert.equal(normaliseRecord({ modal_price: 'NR' }), null);
  const r = normaliseRecord({ state: 'Bihar', district: 'PATNA', market: 'patna', commodity: 'Maize', arrival_date: '29/11/2026', min_price: 'NR', max_price: '2100', modal_price: '2050' });
  assert.equal(r.district, 'Patna');
  assert.equal(r.minInrPerQtl, 2050);
  assert.equal(median([3, 1, 2, 10]), 3);
});

t('mandi grouping keeps newest row per market and sorts by date', () => {
  const recs = [
    { state: 'Uttar Pradesh', district: 'Varanasi', market: 'A', variety: 'x', arrivalDate: '2026-11-28', minInrPerQtl: 1, maxInrPerQtl: 1, modalInrPerQtl: 2400 },
    { state: 'Uttar Pradesh', district: 'Varanasi', market: 'A', variety: 'x', arrivalDate: '2026-11-29', minInrPerQtl: 1, maxInrPerQtl: 1, modalInrPerQtl: 2480 },
    { state: 'Uttar Pradesh', district: 'Agra', market: 'B', variety: 'x', arrivalDate: '2026-11-29', minInrPerQtl: 1, maxInrPerQtl: 1, modalInrPerQtl: 2500 }
  ];
  const g = groupByStateAndCrop({ WHEAT: recs })['Uttar Pradesh'].WHEAT;
  assert.equal(g.markets.length, 2);
  assert.equal(g.markets.find((m) => m.market === 'A').modalInrPerQtl, 2480);
  assert.equal(g.latestArrivalDate, '2026-11-29');
  assert.equal(stateSlug('Andaman & Nicobar Islands'), 'andaman-and-nicobar-islands');
});

// --- research guardrails
t('variety research keeps only grounded, official, public-sector, new varieties', () => {
  const almanac = JSON.parse(fs.readFileSync(path.join(root, 'backend/src/data/crop-variety-almanac.json'), 'utf8'));
  const crop = almanac.crops.WHEAT;
  const base = { releasedBy: 'ICAR-IIWBR', releaseYear: 2025, durationDays: '140', yieldQtlPerAcre: '25', traits: ['HIGH_YIELD'], states: ['Punjab'], noteHi: 'पंजाब हेतु।', sourceUrl: 'https://iiwbr.icar.gov.in/x' };
  const res = vetCandidates('WHEAT', crop, { varieties: [
    { ...base, name: 'NEW 1' },
    { ...base, name: crop.varieties[0].name },
    { ...base, name: 'NEW 2', sourceUrl: 'https://example.com/x' },
    { ...base, name: 'NEW 3', sourceUrl: 'https://seednet.gov.in/x' },
    { ...base, name: 'Syngenta 99' },
    { ...base, name: 'NEW 4', noteHi: 'English only' }
  ] }, ['iiwbr.icar.gov.in'], ['Punjab'], ['HIGH_YIELD'], '2026-12-01');
  assert.deepEqual(res.accepted.map((a) => a.variety.name), ['NEW 1']);
  assert.equal(res.accepted[0].variety.verification, 'AI_GROUNDED_PENDING_AGRONOMIST_REVIEW');
  assert.equal(res.rejected.length, 5);
  assert.equal(varietyKey('DBW 303 (Karan Vaishnavi)'), varietyKey('DBW-303'));
  assert.equal(hostOf('https://www.icar.org.in/a'), 'icar.org.in');
});

console.log(`\n🎉 ${passed} data-pipeline tests passed`);
