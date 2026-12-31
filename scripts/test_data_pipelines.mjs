#!/usr/bin/env node
// Offline tests for the data pipelines (no network, no keys):
//   node scripts/test_data_pipelines.mjs
import { mspOn, MSP } from './seo/msp.mjs';
import { build as buildModern, parseYield } from './modern/build_modern_data.mjs';
import { build as buildSoil } from './soil/build_soil_data.mjs';
import vm from 'node:vm';
import { unapproved } from './data/merge_label_review.mjs';
import assert from 'node:assert/strict';
import * as PASHU from './seo/pashu-data.mjs';
import * as PASHU_ID from './seo/pashu-breeds.mjs';
import * as PASHU_PHOTOS from './seo/pashu-breed-photos.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { normaliseRecord, isoFromAgmarkDate, median } from './lib/agmarknet.mjs';
import { groupByStateAndCrop, stateSlug } from './refresh_mandi_prices.mjs';
import { CARDS, sharePage } from './share-pages.mjs';
import { parseDay, parseImdFeed, joinDays, keepStates } from '../mandi-api/lib/imd-core.js';
import IMD from '../mandi-api/lib/imd-districts.js';
import { parseCap, kindsOf, kindsInText } from '../mandi-api/lib/warnings-core.js';
import { planWarnings, planOutbreaks, isTopic } from '../mandi-api/lib/live-core.js';
import LGD from '../mandi-api/lib/lgd-districts.js';
import { readQuestion, cleanAnswer, namesChemical, buildPrompt } from '../mandi-api/lib/ask-core.js';
import { mergeBackup, MAX } from '../mandi-api/lib/backup-core.js';
import { validate as validateFeedback } from '../mandi-api/lib/feedback-core.js';
import { vetCandidates, varietyKey, hostOf } from './research_variety_updates.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
import * as mandi from './seo/build_mandi_pages.mjs';
import { GUIDES, safeText } from './seo/crop-lang.mjs';
import { EN_SOWING, sowingRows } from './seo/english-guide.mjs';
import { validTranslation } from './i18n/translate_packs.mjs';
import { inWords } from './seo/crop-units.mjs';
import { MACHINE_WORDS, loadMachines } from './seo/machine-pages.mjs';
import { LANG } from './seo/mandi-lang.mjs';
const require = createRequire(import.meta.url);
const Loc = require(path.join(root, 'web_simulator/location-resolver.js'));
let passed = 0;
function t(name, fn) { fn(); passed++; console.log(`✅ ${name}`); }

// --- pincode → state (offline table)
t('pincode prefixes map to the right state', () => {
  const cases = { 221005: 'Uttar Pradesh', 800001: 'Bihar', 834001: 'Jharkhand', 248001: 'Uttarakhand', 492001: 'Chhattisgarh', 403001: 'Goa', 600001: 'Tamil Nadu', 110001: 'Delhi', 452001: 'Madhya Pradesh',
    244001: 'Uttar Pradesh', 244713: 'Uttarakhand', 246701: 'Uttar Pradesh', 246001: 'Uttarakhand', 247001: 'Uttar Pradesh', 247667: 'Uttarakhand', 262001: 'Uttar Pradesh', 262501: 'Uttarakhand', 821101: 'Bihar', 822101: 'Jharkhand', 605602: 'Tamil Nadu', 605001: 'Puducherry', 160017: 'Chandigarh', 160055: 'Punjab' };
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

// --- pesticide advice must match the official label list (CIB&RC, 30.09.2026)
t('every chemical remedy is on that crop\'s label, or says it is not', () => {
  const almanac = JSON.parse(fs.readFileSync(path.join(root, 'backend/src/data/crop-variety-almanac.json'), 'utf8'));
  const bad = [];
  for (const [code, c] of Object.entries(almanac.crops)) for (const d of c.agronomy.keyDiseases || []) { const u = unapproved(code, d.remedyHi); if (u.length) bad.push(`${code}/${d.nameHi}: ${u}`); }
  assert.deepEqual(bad, []);
  const herb = { 'पेंडीमेथालिन 30 EC': ['WHEAT', 'COTTON', 'SOYBEAN', 'PIGEONPEA'], 'पेंडीमेथालिन 38.7 CS': ['CHILLI', 'ONION', 'GROUNDNUT', 'CHICKPEA', 'MUSTARD', 'CUMIN'], 'एट्राज़िन 50 WP': ['MAIZE', 'SUGARCANE'], 'इमेज़ेथापायर 10 SL': ['SOYBEAN', 'GROUNDNUT', 'BLACKGRAM', 'GREENGRAM'], 'क्विज़ालोफ़ॉप-एथिल 5 EC': ['SOYBEAN', 'COTTON', 'GROUNDNUT', 'BLACKGRAM', 'ONION'], 'मेट्रिब्यूज़िन 70 WP': ['POTATO', 'TOMATO'], 'ऑक्सीफ्लोरफेन 23.5 EC': ['ONION', 'MENTHA'] };
  for (const [code, c] of Object.entries(almanac.crops)) for (const h of c.agronomy.weedControl.herbicides || []) if (herb[h.product]) assert.ok(herb[h.product].includes(code), `${h.product} is not on the label for ${code}`);
});

// --- per-tree / per-plant fertilizer must never be shown as "kg per acre"
t('N:P:K texts are per acre, or Hindi text that says per tree/plant', () => {
  const almanac = JSON.parse(fs.readFileSync(path.join(root, 'backend/src/data/crop-variety-almanac.json'), 'utf8'));
  const perAcre = /^\s*[\d.]+(\s*[–-]\s*[\d.]+)?\s*:\s*[\d.]+/;
  const bad = [];
  for (const [code, c] of Object.entries(almanac.crops)) {
    const v = (c.agronomy || {}).npkKgPerAcre; if (!v) continue;
    if (/[A-Za-z]{4,}/.test(v.replace(/NPKMg/g, ''))) bad.push(`${code}: English "${v}"`);
    if (!perAcre.test(v) && !/प्रति|ड्रिप|छिड़काव|मिश्रण/.test(v)) bad.push(`${code}: unit unclear "${v}"`);
  }
  assert.deepEqual(bad, []);
  const page = fs.readFileSync(path.join(root, 'web_app/crops/mango.html'), 'utf8');
  assert.ok(!/प्रति पेड़[^<]*kg प्रति एकड़/.test(page), 'mango page calls a per-tree dose kg per acre');
});

// --- Crop alerts: official warnings and the rules that make them personal
const Rules = require(path.join(root, 'web_simulator/alerts-rules.js'));
const NOW = Date.parse('2026-12-18T10:00:00+05:30');
// Open-Meteo-shaped answer: 2 past days + 6 days, calm winter weather unless changed
function forecast(change = {}) {
  const days = Array.from({ length: 8 }, (_, i) => new Date(Date.parse('2026-12-16') + i * 86400000).toISOString().slice(0, 10));
  const fill = (v) => days.map(() => v);
  const daily = { time: days, temperature_2m_max: fill(24), temperature_2m_min: fill(11), precipitation_sum: fill(0), wind_gusts_10m_max: fill(15), weather_code: fill(1) };
  for (const [k, o] of Object.entries(change.daily || {})) for (const [i, v] of Object.entries(o)) daily[k][i] = v;
  const hours = days.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`));
  return { elevation: change.elevation || 120, daily, hourly: { time: hours, relative_humidity_2m: hours.map(() => change.rh || 60), temperature_2m: hours.map(() => change.t || 15), visibility: hours.map((h) => (change.fog && h.startsWith(change.fog) && h.slice(11, 13) < '08' ? 150 : 9000)) } };
}
const up = (crops, district = 'Lakhimpur Kheri') => ({ crops, district, stateEn: 'Uttar Pradesh' });

t('alerts name the farmer\'s own crops, each with its own effect', () => {
  const a = Rules.build(up(['POTATO', 'MUSTARD', 'WHEAT']), forecast({ daily: { temperature_2m_min: { 4: 1 } } }), null, NOW);
  assert.deepEqual(a.map((x) => x.crops), [['POTATO'], ['MUSTARD']]); // wheat stands this cold
  assert.equal(a[0].date, '2026-12-20');
  assert.equal(a[0].sev, 'high');
  assert.notEqual(a[0].effectHi, a[1].effectHi);
  for (const x of a) for (const k of ['titleHi', 'causeHi', 'effectHi', 'lossHi', 'actHi']) assert.ok(x[k], k);
  assert.equal(Rules.build(up(['WHEAT']), forecast({ daily: { temperature_2m_min: { 4: 1 } } }), null, NOW).length, 0);
  assert.equal(Rules.build(up(['POTATO']), forecast({ daily: { temperature_2m_min: { 0: 1 } } }), null, NOW).length, 0); // the day before yesterday
});

t('late blight needs a week of wet, cool hours; it replaces the fog card', () => {
  const b = Rules.build(up(['POTATO', 'WHEAT']), forecast({ rh: 92, fog: '2026-12-19' }), null, NOW);
  assert.deepEqual(b.map((x) => [x.kind, x.crops.join()]), [['blight', 'POTATO'], ['fog', 'WHEAT']]);
  assert.equal(Rules.build(up(['POTATO']), forecast({ rh: 92, t: 5 }), null, NOW).length, 0); // too cold
});

t('crops that are not standing get no alert; rain on a ripe crop does', () => {
  const may = Date.parse('2027-05-10T10:00:00+05:30');
  const shift = (f, d) => { f.daily.time = f.daily.time.map((_, i) => new Date(Date.parse(d) + i * 86400000).toISOString().slice(0, 10)); f.hourly = null; return f; };
  const hot = Rules.build(up(['WHEAT', 'OKRA']), shift(forecast({ daily: { temperature_2m_max: { 3: 43 } } }), '2027-05-08'), null, may);
  assert.deepEqual(hot.map((x) => x.crops.join()), ['OKRA']);
  const apr = Rules.build(up(['WHEAT']), shift(forecast({ daily: { precipitation_sum: { 3: 22 } } }), '2027-04-08'), null, Date.parse('2027-04-10T10:00:00+05:30'));
  assert.deepEqual(apr.map((x) => x.kind), ['harvest']);
});

const CAP = (event, area, codes = []) => `<cap:alert><cap:status>Actual</cap:status><cap:msgType>Alert</cap:msgType><cap:info><cap:language>en-IN</cap:language><cap:event>${event}</cap:event><cap:severity>Severe</cap:severity><cap:effective>2026-12-18T06:00:00+05:30</cap:effective><cap:expires>2026-12-19T10:00:00+05:30</cap:expires><cap:area><cap:areaDesc>${area}</cap:areaDesc>${codes.map((c) => `<cap:geocode><cap:valueName>LGD District Code</cap:valueName>\n<cap:value>${c}</cap:value></cap:geocode>`).join('')}</cap:area></cap:info></cap:alert>`;
t('official warnings reach only farmers of that district', () => {
  const w = [parseCap(CAP('Very Dense Fog', '2 districts of Uttar Pradesh', [133, 180]), '1')];
  assert.deepEqual(w[0].d, [['Budaun', 'Uttar Pradesh'], ['Shahjahanpur', 'Uttar Pradesh']]);
  const hit = Rules.build(up(['WHEAT'], 'Badaun'), null, w, NOW); // other spelling, same place
  assert.equal(hit.length, 1);
  assert.equal(hit[0].official, true);
  assert.equal(Rules.build(up(['WHEAT'], 'Varanasi'), null, w, NOW).length, 0);
  assert.equal(Rules.build({ crops: ['WHEAT'], district: 'Budaun', stateEn: 'Bihar' }, null, w, NOW).length, 0);
  assert.equal(Rules.build(up(['WHEAT'], 'Badaun'), null, w, NOW + 2 * 86400000).length, 0); // ended
  assert.deepEqual(parseCap(CAP('Frost', 'Haridwar,Udham Singh Nagar districts of Uttarakhand'), '2').d.map((x) => x[0]), ['Haridwar', 'Udham Singh Nagar']);
  for (const e of ['Avalanche', 'Pre Fire Alert', 'Light Rain', 'Shallow to Moderate Fog', 'Moderate Rain']) assert.deepEqual(kindsOf(e), [], e);
  assert.deepEqual(kindsOf('Cold Day condition with Dense Fog'), ['coldday', 'fog']);
  assert.deepEqual(kindsOf('Thunderstorms with Hail'), ['hail']);
});

t('the status box knows warnings that miss the crops, and ones that just ended', () => {
  const w = [parseCap(CAP('Very Dense Fog', '2 districts of Uttar Pradesh', [133, 180]), '1')];
  const farm = up(['SUGARCANE'], 'Budaun');
  assert.equal(Rules.build(farm, null, w, NOW).length, 0);
  assert.deepEqual(Rules.official(farm, w, NOW).live.map((x) => x.kind), ['fog']);
  const later = Date.parse(w[0].to) + 3600000;
  assert.deepEqual([Rules.official(farm, w, later).live.length, Rules.official(farm, w, later).ended.length], [0, 1]);
  assert.equal(Rules.official(farm, w, later + 12 * 3600000).ended.length, 0);
  assert.equal(Rules.official(up(['WHEAT'], 'Varanasi'), w, NOW).live.length, 0);
  assert.deepEqual(Rules.outlook(forecast(), NOW), { min: 11, max: 24 });
});

t('two districts of one state are never taken for each other', () => {
  const seen = {};
  for (const [name, state] of Object.values(LGD)) { const k = state + '|' + Rules.placeKey(name); assert.ok(!seen[k] || seen[k] === name, `${seen[k]} = ${name}`); seen[k] = name; }
});

t('every listed district place belongs to a real district, found under its other names too', () => {
  const places = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/data/district-places.json'), 'utf8'));
  const real = new Set(Object.values(LGD).map((x) => x.join('|')));
  for (const [st, ds] of Object.entries(places)) for (const [d, [lat, lon]] of Object.entries(ds)) {
    assert.ok(real.has(`${d}|${st}`), d);
    assert.ok(lat > 6 && lat < 37 && lon > 68 && lon < 98, d);
  }
  const pairs = [['North 24 Parganas', '24 Paraganas North'], ['East Champaran District', 'Purbi Champaran'], ['Kheri', 'Lakhimpur Kheri'], ['Purba Medinipur', 'Medinipur East'], ['South Delhi', 'South'], ['Pakke-Kessang district', 'Pakke Kessang'], ['Lahaul & Spiti', 'Lahul and Spiti'], ['Gautam Budh Nagar', 'Gautam Buddha Nagar']];
  for (const [a, b] of pairs) assert.equal(Rules.placeKey(a), Rules.placeKey(b), a);
});

t('the phone tells each danger once, not every day', () => {
  const f = forecast({ daily: { temperature_2m_min: { 2: 3, 3: 3, 4: 3 } } });
  const ctx = { on: true, ...up(['POTATO']), names: { POTATO: 'आलू' }, tr: {}, locale: 'hi-IN', told: {} };
  const one = Rules.background(ctx, f, null, NOW);
  assert.equal(one.notes.length, 1);
  assert.equal(one.notes[0].title, 'आलू: पाला गिरने का खतरा (संभावना, 18 दिसंबर)');
  assert.equal(one.notes[0].body.split('\n').length, 6); // why, shared days, effect, loss, what to do, source
  assert.match(one.notes[0].body, /सबसे ज़्यादा संभावना: 18 दिसंबर, 19 दिसंबर, 20 दिसंबर/);
  assert.equal(Rules.background({ ...ctx, told: one.told }, f, null, NOW + 86400000).notes.length, 0);
  const worse = forecast({ daily: { temperature_2m_min: { 3: 0 } } });
  assert.equal(Rules.background({ ...ctx, told: one.told }, worse, null, NOW + 86400000).notes.length, 1);
  assert.equal(Rules.background(ctx, f, null, Date.parse('2026-12-18T23:00:00+05:30')).notes.length, 1); // at night too
  assert.equal(Rules.background({ ...ctx, on: false }, f, null, NOW).notes.length, 0);
});

// --- live alerts (push)
const HR = 3600000;
const warn = (kinds, d, sev = 'medium', to = NOW + 10 * HR) => ({ id: 'x', kinds, sev, from: new Date(NOW - HR).toISOString(), to: new Date(to).toISOString(), d });
const AZ = [['Azamgarh', 'Uttar Pradesh']];

t('every official district name gives a channel Google accepts, and the phone finds the same one', () => {
  const bad = Object.values(LGD).filter((p) => !isTopic(Rules.topic(p[0], p[1])));
  assert.deepEqual(bad, []);
  assert.equal(Rules.topic('Faizabad', 'Uttar Pradesh'), Rules.topic('Ayodhya', 'Uttar Pradesh'));
  assert.notEqual(Rules.topic('Bilaspur', 'Chhattisgarh'), Rules.topic('Bilaspur', 'Himachal Pradesh'));
  assert.equal(Rules.topic('', 'Bihar'), '');
  assert.equal(fs.readFileSync(path.join(root, 'mandi-api/lib/alerts-rules.cjs'), 'utf8'), fs.readFileSync(path.join(root, 'web_simulator/alerts-rules.js'), 'utf8'));
});

// IMD's map page, with every district on it. set = { IMD number: [colour, ...labels] }
const imdPage = (date, set = {}, rename = {}) => Object.entries(IMD).map(([id, p]) => {
  const [color, ...labels] = set[id] || ['#7CFC00'];
  const text = labels.length ? labels.map((l) => `<img src=img\\/warning_images\\/14.png><p>${l}<\\/p><\\/img>`).join('') : 'No warning';
  return `{ "title": "${rename[id] || p[0]}", "id": "${id}", "color": "${color}", "balloonText": "${p[0]}<BR>Date: ${date} :<\\/br>${text}<p><\\/p><p>Updated on:2026-12-18<\\/p>" }`;
}).join(',\n');
const Y = '#FFFF00', O = '#FFA500';

t('IMD\'s district map becomes warnings for the right district and days', () => {
  const days = [parseDay(imdPage('2026-12-18', { 152: [Y, 'Fog'], 561: [O, 'Cold Wave'] })), parseDay(imdPage('2026-12-19', { 152: [Y, 'Fog'] })), parseDay(imdPage('2026-12-21', { 152: [Y, 'Fog'] }))];
  const w = joinDays(days), fog = w.filter((x) => x.kinds[0] === 'fog');
  assert.deepEqual(fog.map((x) => [x.from, x.to]), [['2026-12-18T03:00:00.000Z', '2026-12-20T03:00:00.000Z'], ['2026-12-21T03:00:00.000Z', '2026-12-22T03:00:00.000Z']]);
  assert.deepEqual(fog[0].d, [['Koraput', 'Odisha']]);
  const cold = w.find((x) => x.kinds[0] === 'coldwave');
  assert.deepEqual([cold.sev, cold.d], ['high', [['Hamirpur', 'Himachal Pradesh']]]); // not the one in Uttar Pradesh
  assert.equal(Rules.build({ crops: ['POTATO'], district: 'Koraput', stateEn: 'Odisha' }, null, w, NOW)[0].official, true);
  assert.equal(Rules.build({ crops: ['POTATO'], district: 'Kandhamal', stateEn: 'Odisha' }, null, w, NOW).length, 0);
  assert.equal(parseDay(imdPage('2026-12-18', { 152: [Y, 'Fog'] }, { 152: 'SOMEWHERE ELSE' })).length, 0); // the number now means another district
  assert.throws(() => parseDay('<html>maintenance</html>'), /changed/);
});

// IMD's map server (since Dec 2026): every district in one answer, five days each
const imdFeed = (date, set, extra = {}) => ({ type: 'FeatureCollection', features: Object.entries(IMD).map(([id, p]) => {
  const x = set[id] || {};
  const props = { Obj_id: Number(id), ID: 9000 + Number(id), District: extra[id] || p[0], Date: (x.date || date) };
  for (let n = 1; n <= 5; n++) { props['Day_' + n] = (x.days || [])[n - 1] || '1'; props['Day' + n + '_Color'] = (x.colors || [])[n - 1] || 4; }
  return { type: 'Feature', properties: props };
}).concat([{ type: 'Feature', properties: { District: '', Day_1: '' } }]) });

t('IMD\'s new map server becomes the same warnings, dated by each district\'s own date', () => {
  const days = parseImdFeed(imdFeed('2026-12-18', { 152: { days: ['15', '15', '1', '15'], colors: [3, 3, 4, 3] }, 561: { days: ['12,13'], colors: [2] }, 300: { date: '2026-12-15', days: ['12'], colors: [1] } }));
  const w = joinDays(days), fog = w.filter((x) => x.kinds[0] === 'fog');
  assert.deepEqual(fog.map((x) => [x.from, x.to]), [['2026-12-18T03:00:00.000Z', '2026-12-20T03:00:00.000Z'], ['2026-12-21T03:00:00.000Z', '2026-12-22T03:00:00.000Z']]);
  assert.deepEqual(fog[0].d, [['Koraput', 'Odisha']]);
  assert.ok(fog.every((x) => x.watch), 'fog from the map is shown, not pushed');
  const cold = w.filter((x) => x.kinds[0] === 'coldwave' || x.kinds[0] === 'coldday');
  assert.deepEqual(cold.filter((x) => x.d.some((p) => p[0] === 'Hamirpur')).map((x) => [x.kinds[0], x.sev]).sort(), [['coldday', 'high'], ['coldwave', 'high']]); // orange cold wave + cold day
  const stale = w.find((x) => x.d.some((p) => p.join('|') === IMD[300].slice(1).join('|')));
  assert.equal(stale.from, '2026-12-15T03:00:00.000Z', 'a district IMD has not updated keeps its own (old) date');
  assert.equal(days.find((x) => x.day === Date.parse('2026-12-18T08:30:00+05:30')).states.has('Odisha'), true, 'a state with no warning that day is still marked as read');
  assert.equal(joinDays(parseImdFeed(imdFeed('2026-12-18', { 152: { days: ['15'], colors: [3] } }, { 152: 'SOMEWHERE ELSE' }))).length, 0); // the number now means another district
  assert.throws(() => parseImdFeed({ features: [] }), /changed/);
  assert.throws(() => parseImdFeed({ error: 'x' }), /changed/);
});

t('a yellow storm or rain, and fog, from IMD is shown but not pushed; orange is pushed', () => {
  const storm = (c, ...l) => joinDays([parseDay(imdPage('2026-12-18', { 152: [c, ...l] }))]);
  const yellow = storm(Y, 'Thunderstorm & Lightning, Squall etc');
  assert.equal(yellow[0].watch, true);
  assert.equal(planWarnings(yellow, {}, NOW).messages.length, 0);
  assert.ok(Rules.build({ crops: ['BANANA'], district: 'Koraput', stateEn: 'Odisha' }, null, yellow, NOW).length);
  assert.equal(planWarnings(storm(O, 'Heavy Rain'), {}, NOW).messages.length, 1);
  assert.equal(planWarnings(storm(O, 'Fog'), {}, NOW).messages.length, 0); // the map does not say how dense
  assert.equal(planWarnings(storm(Y, 'Hailstorm'), {}, NOW).messages.length, 1);
  assert.equal(storm(O, 'Fog', 'Cold Day').find((x) => x.kinds[0] === 'coldday').sev, 'medium'); // the colour may be for the fog
});

t('a source that is down never clears an official warning; an answer without it, its end or 18 hours do', () => {
  const HOUR = 3600000, farm = { crops: ['POTATO'], district: 'Koraput', stateEn: 'Odisha' }, d = [['Koraput', 'Odisha']];
  const w = (id, src) => ({ id, src, kinds: ['frost'], sev: 'medium', from: '2026-12-18T03:00:00.000Z', to: '2026-12-20T03:00:00.000Z', d });
  const ok = { sachet: true, imdDays: 5, imdStates: 30 }, ans = (warnings, o = {}) => ({ warnings, sources: { ...ok, ...o }, partial: !!o.partial });
  const first = Rules.keepOfficial(farm, [], ans([w('imd-frost', 'imd'), w('77', 'state')]), NOW), ids = (r) => (r.warnings || []).map((x) => x.id).sort();
  const next = (answer, h = 1) => Rules.keepOfficial(farm, first.saved, answer, NOW + h * HOUR);
  assert.equal(first.complete, true);
  assert.deepEqual(ids(next(null)), ['77', 'imd-frost']);
  assert.deepEqual(ids(next(ans([], { imdDays: 0, imdStates: 0 }))), ['imd-frost']); // the answer of 21 Dec 2026
  assert.deepEqual(ids(next(ans([], { partial: true }))), ['77']);
  assert.deepEqual(ids(next(ans([]))), []); // withdrawn
  assert.deepEqual(ids(next(null, 19)), []);
  assert.equal(next(null, 19).warnings, null);
  assert.deepEqual(ids(Rules.keepOfficial(farm, [{ w: w('77', 'state'), at: NOW + 47 * HOUR }], null, NOW + 48 * HOUR)), []); // ended
  assert.equal(next(null).complete, false);
  assert.equal(Rules.build(farm, null, next(null).warnings, NOW + HOUR)[0].official, true);
});

t('IMD: a day whose page did not open keeps its last rows, a read day replaces them', () => {
  const HOUR = 3600000, store = new Map(), page = (day, set) => parseDay(imdPage(day, set));
  keepStates(store, [page('2026-12-18', { 152: [Y, 'Frost'] }), page('2026-12-19', { 152: [Y, 'Frost'] })], NOW);
  const back = new Map(JSON.parse(JSON.stringify([...store]))); // as saved for the next server instance
  assert.equal(keepStates(back, [], NOW + HOUR).length, 2);
  assert.deepEqual(keepStates(back, [page('2026-12-18', {})], NOW + HOUR).map((x) => x.from), [Date.parse('2026-12-19T08:30:00+05:30')]);
  assert.equal(keepStates(back, [page('2026-12-18', {})], NOW + 19 * HOUR).length, 0);
});

t('a storm filed as "Moderate Rain" is found in its headline', () => {
  assert.deepEqual(kindsInText('Moderate Thunderstorm with moderate rainfall 5-15 mm/hour and gusty wind speed reaching 50 kmph'), ['storm']);
  assert.deepEqual(kindsInText('Light Thunderstorm with gusty wind 30 - 40 kmph'), []);
  assert.deepEqual(kindsInText('Light to Moderate Rain is likely to occur at isolated places over Tenkasi in next 3 hours.'), []);
  const cap = CAP('Moderate Rain', 'Alappuzha,Kottayam districts of Kerala').replace('<cap:severity>', '<cap:headline>Moderate Thunderstorm with gusty wind speed less than 50 KMPH</cap:headline><cap:severity>');
  assert.deepEqual(parseCap(cap, '3').kinds, ['storm']);
});

t('a new warning is pushed once, only to its districts; worse or fresh ones go out again', () => {
  const one = planWarnings([warn(['fog'], [...AZ, ['Mau', 'Uttar Pradesh']])], {}, NOW);
  assert.deepEqual(one.messages.map((m) => m.topic).sort(), [Rules.topic('Azamgarh', 'Uttar Pradesh'), Rules.topic('Mau', 'Uttar Pradesh')].sort());
  assert.equal(planWarnings([warn(['fog'], AZ)], one.sent, NOW + HR).messages.length, 0);
  assert.equal(planWarnings([warn(['fog'], AZ, 'high')], one.sent, NOW + HR).messages.length, 0); // fog grade is for roads
  const frost = planWarnings([warn(['frost'], AZ)], one.sent, NOW);
  assert.equal(frost.messages.length, 1);
  assert.equal(planWarnings([warn(['frost'], AZ, 'high')], frost.sent, NOW + HR).messages.length, 1);
  const hail = planWarnings([warn(['hail'], AZ)], {}, NOW);
  assert.equal(planWarnings([warn(['hail'], AZ, 'medium', NOW + 30 * HR)], hail.sent, NOW + 24 * HR).messages.length, 1);
  assert.equal(planWarnings([warn(['fog'], AZ, 'high', NOW - 1)], {}, NOW).messages.length, 0); // ended
});

t('a full load of warnings stays inside the size Google allows', () => {
  const all = ['frost', 'coldday', 'coldwave', 'fog', 'hail', 'storm', 'rain', 'heat'].map((k) => ({ ...warn([k], [['Dadra and Nagar Haveli', 'Dadra and Nagar Haveli and Daman and Diu']], 'high'), id: '1234567890123456789012' }));
  const m = planWarnings(all, {}, NOW).messages[0];
  assert.ok(Buffer.byteLength(JSON.stringify(m.data)) < 2048, String(Buffer.byteLength(JSON.stringify(m.data))));
});

t('the phone turns a live warning into its own crop message, once, and stays quiet otherwise', () => {
  const msg = planWarnings([warn(['fog'], AZ)], {}, NOW).messages[0].data;
  const ctx = { on: true, outbreak: true, ...up(['WHEAT'], 'Azamgarh'), names: { WHEAT: 'गेहूं' }, tr: {}, locale: 'hi-IN', told: {} };
  const r = Rules.live(ctx, msg, NOW);
  assert.equal(r.notes.length, 1);
  assert.match(r.notes[0].title, /^गेहूं: /);
  assert.equal(Rules.live({ ...ctx, told: r.told }, msg, NOW + HR).notes.length, 0);
  const cane = { ...ctx, crops: ['SUGARCANE'] };
  assert.equal(Rules.live(cane, msg, NOW).notes.length, 0);
  assert.deepEqual(Rules.live(cane, msg, NOW, true).notes.map((n) => n.silent), [true]); // a browser must show something
  assert.equal(Rules.live({ ...ctx, district: 'Varanasi' }, msg, NOW, true).notes.length, 0);
  assert.equal(Rules.live({ ...ctx, on: false }, msg, NOW).notes.length, 0);
});

t('alerts work day and night: urgent ones ring, the rest arrive without sound', () => {
  const at = (h) => Date.parse(`2026-12-18T${h}:30:00+05:30`), ctx = { on: true, outbreak: true, ...up(['POTATO', 'WHEAT'], 'Azamgarh'), names: {}, tr: {}, told: {} };
  const push = (kind, now, from = now - HR) => Rules.live(ctx, { t: 'wx', w: JSON.stringify([{ ...warn([kind], AZ, 'medium', from + 20 * HR), from: new Date(from).toISOString() }]) }, now).notes;
  for (const h of ['21', '23', '02', '05']) {
    for (const k of ['storm', 'hail', 'rain', 'frost']) { const n = push(k, at(h)); assert.ok(n.length, k + h); assert.ok(n.every((x) => !x.silent), k + h); }
    for (const k of ['fog']) { const n = push(k, at(h)); assert.ok(n.length, k + h); assert.ok(n.every((x) => x.silent), k + h); }
  }
  assert.ok(push('storm', at('23'), at('23') + 40 * HR).every((x) => x.silent)); // the day after tomorrow can wait
  assert.ok(push('fog', at('10')).every((x) => !x.silent));
  const w = [{ ...warn(['storm'], AZ, 'high', at('23') + 5 * HR), from: new Date(at('23')).toISOString() }];
  assert.equal(Rules.background(ctx, null, w, at('23')).notes.some((n) => !n.silent), true); // the phone's own check too
});

t('an outbreak is pushed at 3 farmers on 2 networks, to that crop only', () => {
  const docs = (r) => [{ state: 'Uttar Pradesh', c: { k: { district: 'Azamgarh', crop: 'POTATO', problem: 'X-late-blight', nameEn: 'Late blight', category: 'DISEASE', n: r.length, sev: {}, r, first: NOW, last: NOW } } }];
  assert.equal(planOutbreaks(docs(['a.1', 'a.2', 'a.3']), {}, NOW).messages.length, 0); // one network
  assert.equal(planOutbreaks(docs(['a.1', 'b.2']), {}, NOW).messages.length, 0);
  const p = planOutbreaks(docs(['a.1', 'a.2', 'b.3']), {}, NOW);
  assert.equal(p.messages.length, 1);
  assert.equal(planOutbreaks(docs(['a.1', 'a.2', 'b.3', 'c.4']), p.sent, NOW + HR).messages.length, 0);
  const ctx = { on: true, outbreak: true, ...up(['POTATO'], 'Azamgarh'), names: { POTATO: 'आलू' }, tr: {}, told: {} };
  const r = Rules.live(ctx, p.messages[0].data, NOW);
  assert.match(r.notes[0].title, /^आलू: .*रोग फैल रहा है/);
  assert.equal(Rules.live({ ...ctx, told: r.told }, p.messages[0].data, NOW).notes.length, 0);
  assert.equal(Rules.live({ ...ctx, crops: ['WHEAT'] }, p.messages[0].data, NOW).notes.length, 0);
  assert.equal(Rules.live({ ...ctx, outbreak: false }, p.messages[0].data, NOW).notes.length, 0);
});

t('every app language has its own link preview, with the same numbers as the Hindi one', () => {
  const html = fs.readFileSync(path.join(root, 'web_simulator/index.html'), 'utf8');
  const langs = [...fs.readFileSync(path.join(root, 'web_simulator/locales22.js'), 'utf8').matchAll(/"code": "([a-z]{2,3})"/g)].map((m) => m[1]).filter((c) => c !== 'hi');
  assert.deepEqual(Object.keys(CARDS).sort(), [...new Set(langs)].sort());
  const nums = (s) => (s.match(/\d+/g) || []).sort().join();
  const hi = /og:description" content="([^"]*)/.exec(html)[1], hiT = /og:title" content="([^"]*)/.exec(html)[1];
  const hosting = fs.readFileSync(path.join(root, 'firebase.json'), 'utf8');
  for (const [l, [, title, text]] of Object.entries(CARDS)) {
    assert.equal(nums(text), nums(hi), l); assert.equal(nums(title), nums(hiT), l);
    const page = sharePage(html, l);
    assert.ok(page.includes(`og:title" content="${title}"`) && page.includes(`og:url" content="https://mridak.com/${l}"`) && page.includes(`canonical" href="https://mridak.com/${l}"`), l);
    assert.ok(new RegExp(`privacy\\|.*\\b${l}\\b`).test(hosting), l); // never served stale
  }
});

t('IMD\'s map filled for a few states only is used, and the others keep their last one', () => {
  const part = (date, states, set) => parseDay(imdPage(date, set).split(',\n').filter((x) => { const p = IMD[/"id": "(\d+)"/.exec(x)[1]]; return states.includes(p[1 + 1]); }).join(',\n'));
  const store = new Map();
  const full = joinDays([keepStates(store, [parseDay(imdPage('2026-12-18', { 152: [Y, 'Frost'], 561: [O, 'Cold Wave'] }))], NOW)]);
  assert.equal(full.length, 2);
  const punjab = part('2026-12-18', ['Punjab', 'Himachal Pradesh'], {});
  assert.deepEqual([...punjab.states].sort(), ['Himachal Pradesh', 'Punjab']);
  const now = joinDays([keepStates(store, [punjab], NOW + HR)]); // Himachal's warning is withdrawn, Odisha's stays
  assert.deepEqual(now.map((w) => w.d[0][1]), ['Odisha']);
  assert.equal(keepStates(store, [punjab], NOW + 20 * HR).length, 0);
});

// --- IMD first, then ECMWF, GFS and ICON
// per model: { e, g, i } = a change for forecast(); the answer looks like Open-Meteo's with several models
function models(m) {
  const base = forecast(), out = { elevation: 120, daily: { time: base.daily.time }, hourly: { time: base.hourly.time } };
  for (const [name, f] of Object.entries({ best_match: base, ecmwf_ifs025: forecast({ daily: m.e }), gfs_seamless: forecast({ daily: m.g }), icon_seamless: forecast({ daily: m.i }) })) {
    for (const part of ['daily', 'hourly']) for (const [k, v] of Object.entries(f[part])) if (k !== 'time') out[part][`${k}_${name}`] = part === 'hourly' && k === 'visibility' && /ecmwf|icon/.test(name) ? v.map(() => null) : v;
  }
  return out;
}
const imdWarn = (kind, from, days, o = {}) => ({ id: `imd-${kind}`, src: 'imd', kinds: [kind], sev: 'high', from: `${from}T03:00:00.000Z`, to: new Date(Date.parse(`${from}T03:00:00Z`) + days * 24 * HR).toISOString(), d: AZ, ...o });
const az = (crops) => ({ crops, district: 'Azamgarh', stateEn: 'Uttar Pradesh' });
const wet = (o) => ({ precipitation_sum: o });

t('IMD gives the dates; when the models agree the alert is firm and names IMD', () => {
  const f = models({ e: wet({ 4: 60 }), g: wet({ 4: 45 }), i: wet({ 4: 5 }) });
  const [a] = Rules.build(az(['POTATO']), f, [imdWarn('rain', '2026-12-20', 1)], NOW);
  assert.deepEqual([a.kind, a.date, a.conf, a.days.length, a.official], ['rain', '2026-12-20', 'sure', 0, true]);
  assert.match(a.srcHi, /IMD/);
  const n = Rules.notification(a, { names: { POTATO: 'आलू' } });
  assert.equal(n.title, 'आलू: भारी बारिश (20 दिसंबर)');
  assert.match(n.body, /स्रोत: भारत मौसम विज्ञान विभाग \(IMD\)$/);
});

t('when the models do not agree it says संभावना with the shared days, and the warning stays', () => {
  const w = [imdWarn('rain', '2026-12-18', 3)]; // 18, 19, 20
  const [a] = Rules.build(az(['POTATO']), models({ e: wet({ 4: 60 }), g: wet({ 4: 45 }), i: {} }), w, NOW);
  assert.deepEqual([a.conf, a.days, a.date, a.sev], ['maybe', ['2026-12-19', '2026-12-20'], '2026-12-18', 'high']); // IMD's 19th runs to 8:30 on the 20th
  const [b] = Rules.build(az(['POTATO']), models({ e: wet({ 4: 60 }) }), w, NOW); // one model alone is no support
  assert.deepEqual([b.conf, b.days], ['maybe', []]);
  const [c] = Rules.build(az(['POTATO']), null, w, NOW); // no forecast: no claim about the models
  assert.deepEqual([c.conf, c.confHi], ['', '']);
  const [d] = Rules.build(az(['WHEAT']), models({}), [imdWarn('fog', '2026-12-19', 1)], NOW); // only one model has visibility
  assert.deepEqual([d.kind, d.conf], ['fog', '']);
});

t('without an official warning two models must agree, and it stays a possibility', () => {
  const cold = (o) => ({ temperature_2m_min: o }), other = [{ ...imdWarn('fog', '2026-12-18', 1), d: [['Budaun', 'Uttar Pradesh']] }];
  assert.equal(Rules.build(az(['POTATO']), models({ e: cold({ 4: 1 }) }), other, NOW).length, 0);
  const [a] = Rules.build(az(['POTATO']), models({ e: cold({ 4: 1 }), i: cold({ 4: 3 }) }), other, NOW);
  assert.deepEqual([a.kind, a.conf, a.causeNum, a.official], ['frost', 'maybe', 2, false]);
  assert.match(a.confHi, /IMD\) ने अभी यह चेतावनी नहीं दी/);
  assert.match(a.srcHi, /ECMWF/);
  assert.doesNotMatch(Rules.build(az(['POTATO']), models({ e: cold({ 4: 1 }), i: cold({ 4: 3 }) }), null, NOW)[0].confHi, /IMD/); // IMD was not read
});

t('alerts look 3 days ahead; later only a serious official warning, as a possibility', () => {
  const far = (sev) => Rules.build(az(['POTATO']), models({}), [imdWarn('rain', '2026-12-22', 1, { sev })], NOW);
  assert.deepEqual(far('high').map((x) => [x.date, x.conf]), [['2026-12-22', 'maybe']]);
  assert.equal(far('medium').length, 0);
  const cold = { temperature_2m_min: { 6: 1 } }; // 22 December
  assert.equal(Rules.build(az(['POTATO']), models({ e: cold, g: cold, i: cold }), null, NOW).length, 0);
});

t('a possibility that is confirmed the next morning is told once more, then not again', () => {
  const w = [imdWarn('rain', '2026-12-20', 1)], ctx = { on: true, ...az(['POTATO']), names: {}, told: {} }, yes = models({ e: wet({ 4: 60 }), g: wet({ 4: 60 }) });
  const one = Rules.background(ctx, models({}), w, NOW), next = NOW + 24 * HR;
  assert.match(one.notes[0].title, /संभावना/);
  const two = Rules.background({ ...ctx, told: one.told }, yes, w, next);
  assert.equal(two.notes.length, 1);
  assert.doesNotMatch(two.notes[0].title, /संभावना/);
  const three = Rules.background({ ...ctx, told: two.told }, models({}), w, next + HR);
  assert.equal(three.notes.length, 0);
  assert.equal(Rules.background({ ...ctx, told: three.told }, yes, w, next + 2 * HR).notes.length, 0);
});

t('a pushed warning is checked on the phone, and only the official danger is shown', () => {
  const cold = { temperature_2m_min: { 3: 1 } }, f = models({ e: { ...cold, ...wet({ 3: 60 }) }, g: { ...cold, ...wet({ 3: 60 }) } });
  const { messages } = planWarnings([imdWarn('rain', '2026-12-19', 1)], {}, NOW);
  const ctx = { on: true, ...az(['POTATO']), names: {}, told: {} };
  assert.deepEqual(Rules.live(ctx, messages[0].data, NOW, false, f).notes.map((n) => n.title), ['भारी बारिश (19 दिसंबर)']);
  assert.match(Rules.live(ctx, messages[0].data, NOW, false, f).notes[0].body, /\(IMD\)/);
  assert.match(Rules.live(ctx, messages[0].data, NOW, false, models({})).notes[0].title, /संभावना/);
  assert.equal(Rules.live(ctx, messages[0].data, NOW).notes.length, 1); // no network: it still goes out
});

t('the source is IMD only when IMD signed the warning', () => {
  const cap = (s) => parseCap(CAP('Heavy Rain', 'Haridwar districts of Uttarakhand').replace('<cap:status>', `<cap:sender>${s}</cap:sender><cap:status>`), '1').src;
  assert.deepEqual([cap('IMD-Lucknow'), cap('Haryana-SDMA')], ['imd', 'state']);
});

// --- machines, water and spraying by crop (web_simulator/farm-tech*.js)
t('every crop has machines, water and spraying items; pictures and sources exist', () => {
  const W = path.join(root, 'web_simulator'), window = { document: {} };
  const document = { readyState: 'complete', getElementById: () => null };
  for (const f of ['crop-catalog-data.js', 'farm-tech-data.js', 'farm-tech-photos.js', 'farm-tech.js']) new Function('window', 'document', fs.readFileSync(path.join(W, f), 'utf8'))(window, document);
  const d = window.MRIDAK_FARM_TECH, photos = window.MRIDAK_FARM_TECH_PHOTOS, codes = window.MRIDAK_CROP_CATALOG.map((c) => c.code);
  const groups = new Set(window.MRIDAK_CROP_CATALOG.map((c) => c.group)), ids = new Set();
  for (const spec of [...Object.values(d.sets), ...d.items.map((i) => i.c)]) for (const tok of spec.split(/\s+/)) {
    const k = tok.replace(/^-/, '');
    assert.ok(k === '*' || (k[0] === '@' ? d.sets[k.slice(1)] : codes.includes(k) || groups.has(k)), `unknown crop "${k}"`);
  }
  for (const i of d.items) {
    assert.ok(!ids.has(i.id), `duplicate ${i.id}`); ids.add(i.id);
    assert.ok(i.hi && i.en && i.use && i.how.length, i.id);
    if (i.src) assert.ok(d.src[i.src.split(':')[0]], `${i.id}: source`);
    if (i.gain && /\d/.test(i.gain)) assert.ok(i.src, `${i.id}: number without a source`);
    if (i.img) assert.ok(photos[i.img], `${i.id}: no picture ${i.img}`);
  }
  for (const [k, p] of Object.entries(photos)) {
    assert.ok(fs.existsSync(path.join(W, 'images/farm-tech', k + (p.draw ? '.svg' : '.webp'))), `${k}: file missing`);
    if (!p.draw) assert.ok(p.by && /^(CC|Public domain)/.test(p.lic) && /^https:\/\/commons\.wikimedia\.org\//.test(p.url) && !/NC|ND/.test(p.lic), `${k}: credit`);
  }
  for (const c of codes) for (const s of ['m', 'w', 'a']) assert.ok(window.KrishiFarmTech.itemsFor(c, s).some((i) => i.st === 'now'), `${c}: nothing in ${s}`);
});

// --- किसान ई-मित्र (web_simulator/mitra.js, mandi-api/lib/ask-core.js)
t('ई-मित्र answers common questions from the crop guide', () => {
  const window = { KrishiCropText: { seed: (x) => x } };
  const almanac = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/data/crop-variety-almanac.json'), 'utf8'));
  new Function('window', 'document', fs.readFileSync(path.join(root, 'web_simulator/mitra.js'), 'utf8'))(window, {});
  const ctx = { crop: 'WHEAT', cropLabelHi: 'गेहूँ', exactState: 'Uttar Pradesh', areaAcres: 2, soilCard: null };
  const ask = (q) => window.KrishiMitra._local(q, ctx, { almanac, soil: () => '', knowledge: { RUST: { nameHi: 'रतुआ', seenHi: 'x', step1: { titleHi: 'a', actionHi: 'b' } } } });
  const is = (q, kind, crop, has) => {
    const r = ask(q); assert.ok(r, `${q}: no answer`); assert.equal(r.kind, kind, q); if (crop) assert.equal(r.crop, crop, q);
    if (has) assert.match(r.lines.flat().join(' '), has, q);
  };
  is('चने में उकठा रोग का इलाज', 'disease', 'CHICKPEA', /उकठा/);
  is('चना की बुवाई कब करें', 'sowing', 'CHICKPEA');
  is('गेहूं की कौन सी किस्म अच्छी है', 'variety', 'WHEAT', /आपके राज्य/);
  is('टमाटर में कितना पानी दें', 'water', 'TOMATO');
  is('खरपतवार की दवा चने में', 'weed', 'CHICKPEA', /लेबल/);
  is('धान में कितनी यूरिया डालें', 'fertiliser', 'PADDY');
  is('गेहूं में पीला रतुआ', 'disease', 'WHEAT');
  is('पीएम किसान योजना', 'scheme');
  for (const q of ['गाय दूध कम दे रही है', 'भैंस को बुखार है', 'ट्रैक्टर का लोन कैसे चुकाएं कल']) if (/गाय|भैंस/.test(q)) assert.equal(ask(q), null, q);
  assert.equal(window.KrishiMitra._crop('रोटी बनाना कैसे', almanac), null);
});
t('ई-मित्र puts danger first and never answers for another crop', () => {
  const window = { addEventListener() {} };
  new Function('window', 'document', fs.readFileSync(path.join(root, 'web_simulator/mitra.js'), 'utf8'))(window, {});
  const { _urgent, _local } = window.KrishiMitra;
  const cases = { 'बच्चे ने यूरिया खा लिया': 'POISON', 'भाई ने कीटनाशक पी लिया': 'POISON', 'सांप ने काट लिया खेत में': 'SNAKE', 'पानी में बिजली का तार गिर गया': 'POWER', 'गाय ने यूरिया खा लिया': 'ANIMAL', 'मैं मरना चाहता हूं': 'MIND', 'दवा छिड़कने के बाद चक्कर आ रहा है': 'HURT',
    'दवा डाली फिर भी कीड़े पत्ती खा गए': '', 'गेहूं कब काटें': '', 'गेहूं में खाद कितनी': '', 'बिजली का बिल कैसे भरें': '' };
  for (const [q, want] of Object.entries(cases)) assert.equal(_urgent(q), want, q);
  const almanac = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/data/crop-variety-almanac.json'), 'utf8'));
  const ask = (q) => _local(q, { crop: 'WHEAT', cropLabelHi: 'गेहूँ', areaAcres: 2 }, { almanac, soil: () => '', knowledge: {} });
  assert.equal(ask('आम में खाद कितनी').kind, 'fertiliser');
  assert.equal(ask('आलू में पानी कब देना है').kind, 'water');
  assert.equal(ask('जोजोबा में खाद कितनी'), null);
});

t('sugarcane and banana are "sow now" only in their own months', () => {
  const almanac = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/data/crop-variety-almanac.json'), 'utf8'));
  const E = require(path.join(root, 'web_simulator/area-intelligence-engine.js'));
  const when = (crop, state) => Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => {
    const r = E.recommendCrops(almanac, null, { state, month: m, irrigation: 'IRRIGATED', limit: 20 }, new Date(Date.UTC(2026, m - 1, 16)));
    return (r.recommendations || r).some((x) => x.cropCode === crop && x.timing === 'SOW_NOW');
  });
  assert.deepEqual(when('SUGARCANE', 'Uttar Pradesh'), [2, 3, 9, 10]);
});

t('mandi pages: real prices only, old prices keep their date, pages never vanish', () => {
  const catalog = [{ code: 'WHEAT', hi: 'गेहूँ', en: 'Wheat' }], slugs = { WHEAT: 'wheat' };
  const row = (market, modal, arrivalDate) => ({ market, district: 'D<b>', variety: 'Other', arrivalDate, minInrPerQtl: modal - 100, modalInrPerQtl: modal, maxInrPerQtl: modal + 100 });
  const feed = (date, ...xs) => ({ crops: { WHEAT: { medianModalInrPerQtl: 2500, marketsReporting: xs.length, markets: xs.map((x, i) => row('M' + i, x, date)) } } });
  const store = {};
  mandi.merge(store, 'Punjab', feed('2026-12-18', 2400, 2500, 2600), '2026-12-18');
  mandi.merge(store, 'Punjab', feed('2026-12-20', 2500), '2026-12-20');
  mandi.merge(store, 'Punjab', feed('2026-12-17', 9000), '2026-12-20'); // an older copy never replaces a newer one
  mandi.merge(store, 'Punjab', feed('2027-05-01', 9000), '2026-12-20'); // nor a date in the future
  assert.equal(store.Punjab.WHEAT.date, '2026-12-20');
  assert.deepEqual(store.Punjab.WHEAT.days.map((d) => d[0]), ['2026-12-18', '2026-12-20']);
  const now = mandi.buildPages(store, catalog, slugs, '2026-12-20');
  const page = now.files.get('/mandi/punjab/wheat');
  assert.ok(page.includes('20 दिसंबर 2026') && page.includes('₹2,500') && !page.includes('9,000') && !page.includes('D<b>'));
  assert.ok(now.files.has('/mandi') && now.files.has('/mandi/punjab'));
  // The feed stops at 25 markets: the lowest of those is not the lowest price in the state
  const big = feed('2026-12-20', 2400, 2500, 2600); big.crops.WHEAT.marketsReporting = 57;
  const cutPage = mandi.buildPages(mandi.merge({}, 'Punjab', big, '2026-12-20'), catalog, slugs, '2026-12-20').files.get('/mandi/punjab/wheat');
  assert.ok(!cutPage.includes('सबसे कम') && cutPage.includes('57 मंडियों'));
  const later = mandi.buildPages(store, catalog, slugs, '2027-01-20');
  assert.match(later.files.get('/mandi/punjab/wheat'), /यह भाव 20 दिसंबर 2026 का है/);
  assert.equal(later.urls.length, 0);
  // Dry and green chilli share a crop: their prices never share one row of days
  const f1 = feed('2026-12-18', 2400), f2 = feed('2026-12-20', 9000); f1.crops.WHEAT.markets[0].commodity = 'A'; f2.crops.WHEAT.markets[0].commodity = 'B';
  assert.equal(mandi.merge(mandi.merge({}, 'Punjab', f1, '2026-12-20'), 'Punjab', f2, '2026-12-20').Punjab.WHEAT.days.length, 1);
});

t('mandi pages: MSP only from the official table, for the right product and season', () => {
  assert.deepEqual(mspOn('WHEAT', 'Wheat', '2026-12-26').now.p, [2585]);
  assert.deepEqual(mspOn('WHEAT', 'Wheat', '2026-12-26').next, { from: '2027-04-01', p: [2610] });
  assert.deepEqual(mspOn('PADDY', 'Paddy(Dhan)(Common)', '2026-12-26').now.p, [2441, 2461]);
  assert.equal(mspOn('PADDY', 'Paddy(Dhan)(Basmati)', '2026-12-26'), null, 'no MSP for basmati');
  assert.equal(mspOn('CHICKPEA', 'Bengal Gram Dal (Chana Dal)', '2026-12-26'), null, 'no MSP for dal');
  assert.equal(mspOn('COTTON', 'Cotton', '2027-10-05'), null, 'no MSP after the season ends');
  assert.equal(mspOn('ONION', 'Onion', '2026-12-26'), null);
  assert.equal(Object.keys(MSP).length, 20);
});
t('mandi pages: every language has every sentence, with the same blanks to fill', () => {
  const blanks = (x) => [...new Set(x.match(/\{\w\}/g) || [])].sort().join();
  const onlyAll = ['state', 'crops_n', 'nTitle', 'nH', 'nAns', 'nList', 'nQ', 'nHigh', 'nQ2', 'nDays', 'nStates', 'nUp', 'nDown', 'nSame', 'iTitle', 'iDesc', 'iH', 'iIntro', 'pickState', 'pickCrop', 'allPrices'], onlyHi = ['guide', 'guides'];
  for (const [l, w] of Object.entries(LANG)) for (const [k, v] of Object.entries(LANG.hi)) {
    if (typeof v !== 'string' || onlyHi.includes(k) || (!w.all && onlyAll.includes(k))) continue;
    assert.ok(w[k], `${l}: ${k} is missing`);
    if (!['sDesc', 'sIntro', 'nTitle'].includes(k)) assert.equal(blanks(w[k]), blanks(v), `${l}: ${k}`);
  }
  const catalog = [{ code: 'WHEAT', hi: 'गेहूँ', en: 'Wheat' }], m = (x) => ({ market: x, district: 'D', variety: '', arrivalDate: '2026-12-20', minInrPerQtl: 2400, modalInrPerQtl: 2500, maxInrPerQtl: 2600 });
  const store = mandi.merge({}, 'Punjab', { crops: { WHEAT: { medianModalInrPerQtl: 2500, marketsReporting: 3, markets: [m('a'), m('b'), m('c')] } } }, '2026-12-20');
  const { files } = mandi.buildPages(store, catalog, { WHEAT: 'wheat' }, '2026-12-20', { pa: () => 'ਕਣਕ' });
  assert.ok(files.get('/mandi/pa/punjab/wheat').includes('ਕਣਕ') && files.has('/mandi/en/punjab/wheat') && !files.has('/mandi/mr/punjab'));
  for (const u of ['/mandi/punjab/wheat', '/mandi/en/punjab/wheat', '/mandi/pa/punjab/wheat']) for (const x of ['hi', 'en', 'pa']) assert.ok(files.get(u).includes(`hreflang="${x}"`), u + x);
  assert.ok(!mandi.buildPages(store, catalog, { WHEAT: 'wheat' }, '2026-12-20').files.has('/mandi/pa/punjab'), 'no name for the crop: no page, never a wrong word');
});

t('all-India price pages: price card, chart, highest state only with 3+ markets, trend state by state', () => {
  const catalog = [{ code: 'WHEAT', hi: 'गेहूँ', en: 'Wheat' }];
  const m = (x, p, d) => ({ market: x, district: 'D', variety: '', commodity: 'Wheat', arrivalDate: d, minInrPerQtl: p - 100, modalInrPerQtl: p, maxInrPerQtl: p + 100 });
  const pay = (p, n, d) => ({ crops: { WHEAT: { medianModalInrPerQtl: p, marketsReporting: n, markets: Array.from({ length: n }, (_, i) => m('m' + i, p, d)) } } });
  let store = {};
  const days = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'];
  days.forEach((d, i) => {
    store = mandi.merge(store, 'Punjab', pay(2500 + i * 50, 3, d), d);     // +6%
    store = mandi.merge(store, 'Haryana', pay(2600 + i * 50, 4, d), d);    // +5.8%
    store = mandi.merge(store, 'Rajasthan', pay(2400 + i * 50, 3, d), d);  // +6.3%
    store = mandi.merge(store, 'Karnataka', pay(4000, 1, d), d);           // one market only
  });
  const { files } = mandi.buildPages(store, catalog, { WHEAT: 'wheat' }, '2026-12-23');
  const hi = files.get('/mandi/wheat'), en = files.get('/mandi/en/wheat');
  for (const p of [hi, en]) assert.ok(p.includes('class="hero"') && p.includes('class="bars"') && p.includes('class="mk"') && p.includes('MSP ₹2,585'), 'card, chart, state bars, MSP');
  assert.ok(hi.includes('सबसे ऊँचा बीच का भाव: हरियाणा') && !/सबसे ऊँचा[^<]*कर्नाटक/.test(hi), 'a one-market state is never "highest"');
  assert.ok(/<b>▲ 6%<\/b>/.test(hi), 'trend compares each state with itself');
  assert.ok(hi.includes('<title>आज का गेहूँ मंडी भाव') && en.includes('<title>Today’s Wheat Mandi Price,'), 'title');
});

t('regional crop guides: same doses, per acre, warnings kept, nothing left out', () => {
  const hi = 'टेबुकोनाजोल 25.9 EC 250 ml/एकड़। KVK से पूछें', ok = 'டெபுகோனசோல் 25.9 EC 250 ml/ஏக்கர். KVK கேட்கவும்';
  assert.equal(safeText(hi, ok), '');
  for (const bad of [ok.replace('ஏக்கர்', 'எக்டர்'), ok.replace('250', '25'), ok.replace('EC', 'SC'), ok.replace('KVK', ''), '']) assert.ok(safeText(hi, bad), bad);
  const A = JSON.parse(fs.readFileSync(path.join(root, 'backend/src/data/crop-variety-almanac.json'), 'utf8')).crops;
  const key = new Map(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-strings.json'), 'utf8')).strings.map((s) => [s.text, s.key]));
  const slugs = JSON.parse(fs.readFileSync(path.join(root, 'scripts/seo/crop-slugs.json'), 'utf8')), sc = {};
  new Function('self', fs.readFileSync(path.join(root, 'web_simulator/crop-text-hi.js'), 'utf8'))(sc);
  const figures = sc.KrishiCropText;
  const words = Object.keys(GUIDES.mr.w).sort().join();
  assert.equal(Object.keys(GUIDES).sort().join(), 'as,bn,en,gu,kn,ml,mr,or,pa,ta,te');
  // "hectare" and "acre" are told apart in every guide language, and every script's digits are read
  for (const [l, acre, ha] of [['en', 'acre', 'hectare'], ['gu', 'એકર', 'હેક્ટર'], ['kn', 'ಎಕರೆ', 'ಹೆಕ್ಟೇರ್'], ['bn', 'একর', 'হেক্টর'], ['pa', 'ਏਕੜ', 'ਹੈਕਟੇਅਰ'], ['ml', 'ഏക്കർ', 'ഹെക്ടർ'], ['or', 'ଏକର', 'ହେକ୍ଟର'], ['as', 'একৰ', 'হেক্টৰ']]) {
    assert.equal(safeText('250 ml/एकड़', `250 ml/${acre}`), '', l);
    assert.ok(safeText('250 ml/एकड़', `250 ml/${ha}`), l + ': hectare');
    assert.ok(safeText('250 ml/एकड़', `25 ml/${acre}`), l + ': dose');
  }
  assert.equal(safeText('250 ml/एकड़', '২৫০ ml/একর'), '');
  // Odia "certified" contains the letters of a land unit; it is not one
  assert.ok(validTranslation('प्रमाणित बीज 10 kg/एकड़', 'ପ୍ରମାଣିତ ବିହନ 10 kg/ଏକର', 'or') && !validTranslation('10 kg/एकड़', '10 kg/ମାଣ', 'or'));
  for (const [l, g] of Object.entries(GUIDES)) {
    const pack = JSON.parse(fs.readFileSync(path.join(root, `web_simulator/i18n/${l}.json`), 'utf8')).strings;
    assert.equal(Object.keys(g.w).sort().join(), words, l);
    assert.deepEqual([...g.crops].sort(), Object.keys(A).sort(), l + ': a guide for every crop');
    for (const c of g.crops) {
      assert.ok(fs.existsSync(path.join(root, `web_app/crops/${l}/${slugs[c]}.html`)), `${l} ${c}`);
      for (const f of [figures.seed(A[c].seedRatePerAcre), A[c].agronomy.npkKgPerAcre, ...A[c].varieties.flatMap((v) => [figures.days(v.durationDays), figures.yield(v.yieldQtlPerAcre)])].filter(Boolean)) assert.equal((inWords(l, f).match(/\d+(\.\d+)?/g) || []).join(), (f.match(/\d+(\.\d+)?/g) || []).join(), `${l} ${c}: ${f}`);
      const ag = A[c].agronomy, wc = ag.weedControl || {};
      for (const x of [ag.fertiliserPlanHi, ag.mineralsHi, ag.waterHi, wc.cultureHi, wc.noteHi, ...(ag.keyDiseases || []).flatMap((d) => [d.nameHi, d.remedyHi]), ...(wc.herbicides || []).flatMap((h) => [h.product, h.dose, h.timeHi, h.targetHi])].filter(Boolean)) assert.equal(safeText(x, pack[key.get(x)]), '', `${l} ${c}: ${x}`);
    }
  }
});

t('English guides: every sowing time names its place, dates match their source, and nothing is called the best product', () => {
  const A = JSON.parse(fs.readFileSync(path.join(root, 'backend/src/data/crop-variety-almanac.json'), 'utf8')).crops, slugs = JSON.parse(fs.readFileSync(path.join(root, 'scripts/seo/crop-slugs.json'), 'utf8'));
  const nums = (s) => (s.match(/\d+/g) || []).join();
  for (const [code, rows] of Object.entries(EN_SOWING)) for (const [l, , text, src] of rows) {
    const own = GUIDES[l].sowing[code];
    assert.equal(nums(text), nums(own[0]), code + l); assert.equal(src && src[1], own[1] && own[1][1], code + l);
  }
  for (const c of Object.keys(A)) {
    const html = fs.readFileSync(path.join(root, `web_app/crops/en/${slugs[c]}.html`), 'utf8');
    for (const r of sowingRows(c, A[c], GUIDES)) assert.ok(r.place, c);
    for (const v of A[c].varieties) assert.ok(html.includes(v.name.replace(/&/g, '&amp;').replace(/'/g, '&#39;')), c + v.name);
    assert.ok(/No single product or brand is best/.test(html) || !A[c].agronomy.fertiliserPlanHi, c);
    assert.ok(!/undefined| per \?| per ,/.test(html), c);
  }
});

t('the home page of each language links to its own crop, machine and price pages', () => {
  const html = fs.readFileSync(path.join(root, 'web_simulator/index.html'), 'utf8');
  assert.deepEqual(/data-guides="([^"]*)"/.exec(html)[1].split(' ').sort(), Object.keys(GUIDES).sort());
  const foot = (page) => page.match(/<p class="app-legal-links".*?<\/p>/s)[0], file = (u) => ['.html', '/index.html'].some((x) => fs.existsSync(path.join(root, 'web_app', u + x)));
  for (const l of ['hi', ...Object.keys(CARDS)]) {
    const p = foot(l === 'hi' ? html : sharePage(html, l)), to = [...p.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]);
    const own = GUIDES[l] ? '/' + l : '';
    assert.ok(to.includes('/crops' + own) && to.includes('/machines' + own) && to.filter((u) => u.startsWith(`/crops${own}/`)).length >= 8, l);
    assert.ok(to.includes(GUIDES[l] ? GUIDES[l].mandi : '/mandi'), l);
    for (const u of to) if (!u.startsWith('/mandi')) assert.ok(file(u), l + u);
    assert.ok(!/><\/a>|undefined/.test(p), l);
  }
});

t('machine pages: every machine and method, in every guide language, with warnings and photo credits', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/crop-catalog-data.js'), 'utf8').match(/window\.MRIDAK_CROP_CATALOG = (\[.*?\]);/s)[1]);
  const { items, photos } = loadMachines(path.join(root, 'web_simulator'), catalog);
  const key = new Map(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-strings.json'), 'utf8')).strings.map((s) => [s.text, s.key]));
  const words = Object.keys(MACHINE_WORDS.hi).sort().join(), dir = path.join(root, 'web_app/machines');
  for (const [l, w] of Object.entries(MACHINE_WORDS)) {
    assert.equal(Object.keys(w).sort().join(), words, l);
    const pack = l === 'hi' ? null : JSON.parse(fs.readFileSync(path.join(root, `web_simulator/i18n/${l}.json`), 'utf8')).strings;
    const at = path.join(dir, l === 'hi' ? '' : l), research = fs.readFileSync(path.join(at, 'research.html'), 'utf8');
    for (const i of items) {
      assert.ok(i.crops.size, i.id + ': no crop');
      if (pack) for (const x of [i.hi, i.use, ...i.how, i.gain, i.care].filter(Boolean)) assert.equal(safeText(x, pack[key.get(x)]), '', `${l} ${i.id}: ${x}`);
      const html = i.st === 'lab' ? research : fs.readFileSync(path.join(at, i.id + '.html'), 'utf8'), p = i.img && photos[i.img];
      if (i.st === 'lab') assert.ok(html.includes(`id="${i.id}"`), l + i.id);
      if (i.care) assert.ok(html.includes('⚠️'), l + i.id);
      if (p && !p.draw) assert.ok(html.includes(p.by.replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;')) && html.includes(p.lic), `${l} ${i.id}: photo credit`);
    }
  }
  assert.ok(!/इस फसल/.test(fs.readFileSync(path.join(dir, 'drone.html'), 'utf8').match(/किस काम आता है<\/h2>.*?<\/div>/s)[0]));
});

t('no language swaps acre and hectare, in either direction', () => {
  const { strings } = JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-strings.json'), 'utf8'));
  const ha = /हेक्ट|हेक्‍ट|एक्टर|எக்ட|ஹெக்ட|హెక్టా|ಹೆಕ್ಟ|ഹെക്ട|হেক্ট|ਹੈਕਟ|હેક્ટ|ହେକ୍ଟ|hectare|\bha\b/i;
  for (const f of fs.readdirSync(path.join(root, 'web_simulator/i18n')).filter((x) => x.endsWith('.json'))) {
    const p = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/i18n', f), 'utf8')).strings;
    for (const s of strings) if (p[s.key]) assert.equal(ha.test(p[s.key]), ha.test(s.text), `${f}: ${s.text} → ${p[s.key]}`);
  }
});

t('no two common crops share a name in any language', () => {
  const { strings } = JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-strings.json'), 'utf8')), key = new Map(strings.map((s) => [s.text, s.key]));
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/crop-catalog-data.js'), 'utf8').match(/window\.MRIDAK_CROP_CATALOG = (\[.*?\]);/s)[1]);
  const twins = new Set(['RASPBERRY', 'CAPE_GOOSEBERRY', 'MARIGOLD', 'CALENDULA']); // one word in Hindi too, told apart in brackets
  for (const f of fs.readdirSync(path.join(root, 'web_simulator/i18n')).filter((x) => x.endsWith('.json'))) {
    const pack = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/i18n', f), 'utf8')).strings, seen = {};
    for (const c of catalog) { const n = (pack[key.get(c.hi)] || '').replace(/\s*[(/].*$/, '').trim(); if (!n || twins.has(c.code)) continue; assert.ok(!seen[n], `${f}: ${c.code} and ${seen[n]} are both "${n}"`); seen[n] = c.code; }
  }
});

t('AI answers never carry a pesticide or an off-topic reply', () => {
  assert.equal(readQuestion({ q: '?' }), null);
  assert.equal(readQuestion({ q: 'क'.repeat(900), lang: 'xx' }).q.length, 400);
  assert.ok(namesChemical('मैन्कोजेब 75 WP डालें') && namesChemical('Spray mancozeb') && !namesChemical('नीम का तेल डालें'));
  assert.equal(cleanAnswer({ topic: 'OTHER', sure: 'HIGH', answer: 'यह एक लंबा उत्तर है जो नहीं दिखना चाहिए।' }), null);
  const r = cleanAnswer({ topic: 'FARMING', sure: 'HIGH', answer: 'सड़े पौधे उखाड़कर खेत से दूर दबाएं।\nकार्बेन्डाजिम 2 ग्राम डालें।\n<b>पानी रुकने न दें।</b>' });
  assert.ok(!/कार्बे|</.test(r.answer) && /पानी रुकने/.test(r.answer)); assert.equal(r.sure, 'MEDIUM');
  assert.match(buildPrompt(readQuestion({ q: 'गाय दूध कम दे रही है', lang: 'mr' }), '2026-12-19'), /Marathi[\s\S]*QUESTION: गाय/);
});

// --- account backup (mandi-api/lib/backup-core.js)
t('account backup joins two phones, keeps deletions and stays small', () => {
  const e = (id, amt) => ({ id, date: '2026-12-01', type: 'EXPENSE', categoryHi: 'खाद', amountInr: amt });
  let b = mergeBackup(null, { expenses: [e('a', 10), e('b', 20), e('bad', -5)], scans: [{ id: 's1', date: '2026-12-02', diseaseTitle: 'रतुआ<script>', imageUrl: 'data:x' }], soilCard: { v: { ph: 7.1, zn: 0.4, evil: 1 }, at: 5 } });
  assert.deepEqual(b.expenses.map((x) => x.id).sort(), ['a', 'b']);
  assert.ok(!b.scans[0].imageUrl && !/</.test(b.scans[0].diseaseTitle)); assert.deepEqual(b.soilCard.v, { ph: 7.1, zn: 0.4 });
  b = mergeBackup(b, { expenses: [e('a', 15), e('c', 30)], deleted: ['b'] });
  assert.deepEqual(b.expenses.map((x) => [x.id, x.amountInr]).sort(), [['a', 15], ['c', 30]]);
  assert.equal(b.soilCard.at, 5);
  assert.equal(mergeBackup(b, { expenses: [e('b', 20)] }).expenses.length, 2);
  assert.equal(mergeBackup(b, { soilCardRemovedAt: 9 }).soilCard, null);
  const big = mergeBackup(null, { scans: Array.from({ length: 400 }, (_, i) => ({ id: 'x' + i, date: '2026-12-02', diseaseTitle: 'र'.repeat(400), symptoms: 'र'.repeat(900) })) });
  assert.ok(big.scans.length <= MAX.scans && Buffer.byteLength(JSON.stringify(big)) <= MAX.bytes);
});

t('account backup keeps harvests and sales, and the newest edit wins', () => {
  const y = (o) => ({ id: 'y1', date: '2026-04-10', kind: 'sale', crop: 'WHEAT', qty: 10, unit: 'q', amount: 24000, buyer: 'मंडी<b>', ...o });
  let b = mergeBackup(null, { yields: [y(), y({ id: 'y2', kind: 'harvest', area: 2.5 }), y({ id: 'y3', qty: -1 }), y({ id: 'y4', unit: 'x' }), y({ id: 'y5', amount: 0 }), y({ id: 'y6', crop: '__proto__' })] });
  assert.deepEqual(b.yields.map((x) => x.id).sort(), ['y1', 'y2']);
  assert.ok(!/</.test(b.yields.find((x) => x.id === 'y1').buyer)); assert.equal(b.yields.find((x) => x.id === 'y2').area, 2.5);
  const c = { id: 'c1', date: '2026-11-01', type: 'EXPENSE', categoryHi: 'बीज', crop: 'WHEAT', yr: 2026 };
  b = mergeBackup(b, { expenses: [{ ...c, amountInr: 200, at: 2000 }] });
  b = mergeBackup(b, { expenses: [{ ...c, amountInr: 100, at: 1000 }] }); // a phone that was offline brings the old figure
  assert.deepEqual([b.expenses[0].amountInr, b.expenses[0].crop, b.expenses[0].yr, b.yields.length], [200, 'WHEAT', 2026, 2]);
});

// --- animal husbandry guides (scripts/seo/pashu-*.mjs)
t('animal pages: every page built, sourced, linked, and with no medicine names or doses', () => {
  const { ANIMALS, TOPICS, SRC } = PASHU;
  const dir = path.join(root, 'web_app/pashu'), file = (u) => path.join(root, 'web_app', /^\/pashu(\/[a-z]+)?$/.test(u) ? u + '/index.html' : u + '.html');
  const pages = ['/pashu', ...Object.keys(ANIMALS).flatMap((a) => ['/pashu/' + a, ...TOPICS.map(([k]) => `/pashu/${a}/${k}`)])];
  assert.equal(pages.length, 46);
  const used = new Set();
  // Drugs the sources name for vets; a farmer page must never carry them, nor a dose
  const DRUG = /penicillin|oxytetra|tetracycl|streptomycin|enrofloxacin|ivermectin|fenbendazole|albendazole|amprolium|toltrazuril|monensin|cypermethrin|borogluconate|पेनिसिलिन|आइवरमेक्टिन|एल्बेंडाज़ोल|फ़ेनबेंडाज़ोल|ऑक्सीटेट्रा/i;
  const DOSE = /\d\s*(ml|mg|मि\.?\s?ली|मिली|मि\.?\s?ग्रा|मिलीग्राम|cc)\b|प्रति किलो (शरीर )?वज़न/i;
  for (const u of pages) {
    const html = fs.readFileSync(file(u), 'utf8'), text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
    assert.ok(!DRUG.test(text), u + ' names a medicine: ' + (text.match(DRUG) || [])[0]);
    assert.ok(!DOSE.test(text), u + ' gives a dose: ' + (text.match(DOSE) || [])[0]);
    assert.ok(html.includes(`<link rel="canonical" href="https://mridak.com${u}">`), u);
    if (/\/(vaccination|diseases|sick)$/.test(u)) assert.ok(text.includes('केवल पशु चिकित्सक तय करें'), u + ' lacks the vet warning');
    if (/\/(feed|housing|vaccination|diseases|breeding|schemes|sick|breeds)$/.test(u)) assert.ok((html.match(/<h2>/g) || []).length <= (html.match(/class="src"/g) || []).length + 1, u + ' has a section without a source');
    for (const [k, [, url]] of Object.entries(SRC)) if (html.includes(url.replace(/&/g, '&amp;'))) used.add(k);
    for (const [, l] of html.matchAll(/href="(\/[^"#?]*)"/g)) {
      if (/^\/(icons|privacy|mandi|download)?$|^\/icons\//.test(l)) continue;
      const f = /^\/crops\/[a-z-]+$/.test(l) ? path.join(root, 'web_app', l + '.html') : l === '/crops' ? path.join(root, 'web_app/crops/index.html') : file(l);
      assert.ok(fs.existsSync(f), `${u} links to missing ${l}`);
    }
  }
  assert.deepEqual(Object.keys(SRC).filter((k) => !used.has(k)), [], 'sources never shown');
  assert.ok(fs.readFileSync(path.join(root, 'web_app/sitemap.xml'), 'utf8').includes('https://mridak.com/pashu/goat/vaccination</loc>'));
  assert.ok(!fs.existsSync(path.join(root, 'android_app/app/src/main/assets/pwa/pashu')), 'web-only pages went into the app');
  // Breed identification: every description belongs to a listed breed, has a card on its page, and the page warns that looks are not proof.
  for (const [a, list] of Object.entries(PASHU.BREEDS)) {
    const html = fs.readFileSync(path.join(dir, a, 'breeds.html'), 'utf8');
    const ids = { ...(PASHU_ID.ID_NDDB[a] || {}), ...(PASHU_ID.ID_AGRIS[a] || {}) };
    const names = new Set(list.map((b) => b.en));
    for (const [en, d] of Object.entries(ids)) {
      assert.ok(names.has(en), `${a}: ${en} is described but not in the NBAGR list`);
      assert.ok(d.col || d.mark, `${a}: ${en} has no colour or sign`);
      const key = `${a}-${en.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')}`;
      assert.ok(html.includes(`id="${key}"`) && html.includes(`href="#${key}"`), `${a}: ${en} card or link missing`);
      if (PASHU_PHOTOS.BREED_PHOTOS[key]) assert.ok(fs.existsSync(path.join(root, 'web_app/images/pashu', key + '.webp')), key + ' photo missing');
    }
    assert.ok(Object.keys(ids).length >= 10, a + ' has too few described breeds');
    assert.ok(html.includes('वंशावली') && html.includes('सरकारी पशु चिकित्सक'), a + ' breed page lacks the purity warning');
  }
  assert.ok(!fs.existsSync(path.join(root, 'android_app/app/src/main/assets/pwa/images/pashu')), 'breed photos went into the app');
  assert.ok(fs.existsSync(dir));
});

// --- DPDP Act 2023 / Rules 2025
t('DPDP: consent before statistics and accounts, rights, grievance and notice', () => {
  const W = path.join(root, 'web_simulator'), read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  // usage statistics are off until the farmer says yes, on every page that loads Google's tag
  const pages = ['web_app/index.html', 'web_app/crops/coconut.html', 'web_app/pashu/index.html', 'web_app/machines/index.html'];
  const mandiSrc = read('scripts/seo/build_mandi_pages.mjs'); // price pages are built by the daily job
  assert.ok(!/analytics_storage:'granted'/.test(mandiSrc) && mandiSrc.includes('mridak_analytics_consent_v1'), 'price pages turn statistics on without consent');
  for (const p of pages) {
    const h = read(p);
    if (!h.includes('googletagmanager')) continue;
    assert.ok(!/analytics_storage\s*:\s*'granted'/.test(h), p + ' turns statistics on without consent');
    assert.ok(h.includes('mridak_analytics_consent_v1'), p + ' ignores the farmer\'s choice');
  }
  // sign-up asks for 18+ and consent, and the check runs before any account is made
  const idx = read('web_simulator/index.html'), hub = read('web_simulator/auth-hub.js');
  assert.ok(/id="authSignupConsent"/.test(idx) && idx.includes('18 वर्ष'), 'sign-up has no consent box');
  const cont = hub.slice(hub.indexOf('function signupContinue'), hub.indexOf('function signupWithGoogle'));
  assert.ok(cont.indexOf('consentTicked()') > 0 && cont.indexOf('consentTicked()') < cont.indexOf("api('mpin-signup'"), 'account made before consent');
  assert.ok(/function signupWithGoogle\(\) \{\s*if \(!consentTicked\(\)\) return;/.test(hub), 'Google sign-up skips consent');
  // server: consent needs 18+, data access, nominee, and deletion erases the consent record
  const auth = read('mandi-api/api/auth.js');
  for (const a of ["'privacy-get'", "'privacy-set'", "'account-data'", 'ADULT_REQUIRED', 'BAD_NOMINEE']) assert.ok(auth.includes(a), a);
  const del = auth.slice(auth.indexOf("async 'account-delete'"));
  assert.ok(del.includes("collection('privacy').doc(uid)"), 'deleting the account keeps the consent record');
  assert.ok(del.includes('forgetPerson('), 'deleting the account keeps the person in their FPO');
  // grievance requests are accepted by the server
  assert.equal(validateFeedback({ type: 'privacy', message: 'मेरा डेटा हटाएं कृपया' }).doc.type, 'privacy');
  assert.ok(read('web_simulator/feedback.js').includes("id: 'privacy'"));
  // the notice names the rights, the grievance time, the Board and breach reporting
  const notice = read('web_simulator/privacy.html');
  for (const w of ['90 दिन', 'डेटा संरक्षण बोर्ड', '72 घंटे', 'नॉमिनी', '18 वर्ष', 'सहमति वापस', 'version 2026-12-28', 'मेरा FPO']) assert.ok(notice.includes(w), 'notice lacks ' + w);
  const pc = read('web_simulator/privacy-center.js');
  assert.ok(pc.includes("VERSION = '2026-12-28'"), 'consent version differs from the notice');
  // asked only while an account is being made, never on an ordinary sign-in or on opening the app
  assert.ok(!/addEventListener\('load'[^\n]*afterSignIn/.test(pc), 'consent asked when the app opens');
  assert.ok(/if \(isNew === true\) askAccountConsent\(\)/.test(pc) && hub.includes('afterSignIn(!!isNewUser)'), 'consent asked of existing accounts');
  assert.ok(fs.existsSync(path.join(W, 'privacy-center.js')));
});

// --- files the app needs without internet
t('every script of the page is in the offline list', () => {
  const W = path.join(root, 'web_simulator'), html = fs.readFileSync(path.join(W, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(W, 'sw.js'), 'utf8');
  for (const [, f] of html.matchAll(/<script[^>]+src="([^":?]+\.js)/g)) assert.ok(sw.includes(`'./${f}'`), f);
});

// --- आधुनिक खेती: every crop is planned, and no money figure is without an official source
t('modern farming public pages: one per technique, sourced, in the sitemap, linked from crop guides', () => {
  const web = path.join(root, 'web_simulator'), dir = path.join(web, 'modern-farming');
  const map = fs.readFileSync(path.join(web, 'sitemap.xml'), 'utf8');
  const pages = fs.readdirSync(dir).filter((f) => f.endsWith('.html') && f !== 'index.html');
  assert.equal(pages.length, 31, 'one page per technique');
  assert.ok(map.includes('https://mridak.com/modern-farming</loc>'), 'hub missing from sitemap');
  let hidden = 0;
  for (const p of pages) {
    const html = fs.readFileSync(path.join(dir, p), 'utf8');
    if (html.includes('content="noindex')) { hidden++; assert.ok(!map.includes(`/modern-farming/${p.replace('.html', '')}</loc>`), p + ' is hidden but in the sitemap'); continue; }
    assert.ok(map.includes(`/modern-farming/${p.replace('.html', '')}</loc>`), p + ' missing from sitemap');
    assert.ok(/<meta name="robots" content="index, follow/.test(html), p + ' must be indexable');
    assert.ok(/class="src"><small>स्रोत: <a href="https:/.test(html), p + ' has no source');
    assert.ok(html.includes('"@type":"FAQPage"') && html.includes('href="/#modern"'), p + ' needs FAQ data and the planner link');
    assert.ok(!/\bNaN\b|undefined|₹-/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), p + ' shows a broken number');
  }
  assert.ok(hidden <= 1, 'only an unsourced technique may be hidden from Google');
  const poly = fs.readFileSync(path.join(dir, 'polyhouse.html'), 'utf8');
  assert.ok(poly.includes('₹9.5 लाख–₹12 लाख') && poly.includes('₹4.75 लाख–₹6 लाख'), 'polyhouse worked example must follow the MIDH norm ₹950–1,200/m² at 50%');
  assert.ok(fs.readFileSync(path.join(web, 'crops/tomato.html'), 'utf8').includes('href="/modern-farming/polyhouse"'), 'crop guide must link its techniques');
  assert.ok(fs.readFileSync(path.join(web, 'app.js'), 'utf8').includes("hash === '#modern'"), '#modern must open the planner');
});

t('modern farming planner data: all crops, sourced costs, honest units', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const d = buildModern();
  const catalog = fs.readFileSync(path.join(root, 'web_simulator/crop-catalog-data.js'), 'utf8');
  const n = (catalog.match(/"code":/g) || []).length;
  assert.equal(Object.keys(d.crops).length, n, 'every crop Mridak shows is in the planner');
  for (const [code, c] of Object.entries(d.crops)) {
    if (c.cost) {
      assert.ok(d.sources[c.cost.src], code + ': cost without a source');
      if (c.cost.basis === 'CACP') assert.ok(c.cost.perQtl > 0, code);
      else assert.ok(c.cost.perAcre > 0, code);
    }
    for (const r of Object.values(c.yields || {})) assert.ok(r[0] > 0 && r[1] >= r[0], code + ' yield range');
    assert.ok(fs.existsSync(path.join(root, 'web_simulator/crops', c.slug + '.html')), code + ': no crop guide at /crops/' + c.slug);
  }
  // other units never become quintals
  assert.equal(parseYield('80–100 nuts/palm/year'), null);
  assert.equal(parseYield('2–3 (fibre)'), null);
  assert.deepEqual(parseYield('50–60 (green pods)'), { kind: 'fresh', r: [50, 60] });
  for (const tq of d.techniques) {
    assert.ok(d.cats.some((c) => c.id === tq.cat), tq.id + ' category');
    for (const k of tq.src || []) assert.ok(d.sources[k], tq.id + ': unknown source ' + k);
    if (tq.cost && tq.cost.min != null) assert.ok((tq.src || []).length, tq.id + ': cost without a source');
    if (tq.level === 'caution') assert.ok(tq.watch, tq.id + ': risky method without a warning');
  }
  // bottom bar has the new section; schemes moved into "सभी सुविधाएं"; the report carries the SAMPLE mark
  const html = read('web_simulator/index.html'), js = read('web_simulator/modern-agri.js');
  assert.ok(/id="navModern"[^>]*viewModern/.test(html) && !/id="navSchemes"/.test(html));
  const tools = html.slice(html.indexOf('सभी सुविधाएं'), html.indexOf('सभी सुविधाएं') + 4000);
  assert.ok(tools.includes("openEcosystemView('viewSchemes')"), 'schemes tile missing from सभी सुविधाएं');
  assert.ok(tools.includes("switchView('viewClinic')") && !/id="navClinic"/.test(html), 'remedies belong in सभी सुविधाएं, not the bottom bar');
  assert.ok(js.includes("watermark: en ? 'SAMPLE' : 'नमूना • SAMPLE'") && read('web_simulator/file-save.js').includes('opts.watermark'));
  // the monthly job re-checks the sources
  assert.ok(read('.github/workflows/monthly-crop-data-refresh.yml').includes('scripts/modern/check_sources.mjs'));
});

t('fertilizer gap calculator: government soil records + ICAR-IISS district doses, honest maths', () => {
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const d = buildSoil();
  const all = Object.values(d.st).flatMap((s) => Object.values(s));
  assert.ok(all.length >= 735, 'districts ' + all.length);
  // ICAR-IISS Annexure 1, checked against the printed page
  assert.deepEqual(d.st['Uttar Pradesh'].Aligarh.g.wheat, [100, 70, 50]);
  assert.deepEqual(d.st['Uttar Pradesh'].Aligarh.u, [158.8, 53, 6.5]);
  assert.deepEqual(d.ear['Uttar Pradesh'].wheat, [120, 60, 40]);
  for (const r of all) for (const v of Object.values(r.g || {})) assert.ok(v.length === 3 && v.every((x) => x >= 0 && x <= 400), JSON.stringify(v));
  // Soil Health Card shares add up to 100 and carry a sample count and cycle
  const shc = all.filter((r) => r.s);
  for (const r of shc) {
    assert.ok(r.s.samples > 0 && /^\d{4}-\d{2}$/.test(r.s.cycle), 'shc sample/cycle');
    for (const k of ['n', 'p', 'k']) if (r.s[k]) assert.ok(Math.abs(r.s[k].reduce((a, b) => a + b, 0) - 100) <= 2, k + ' shares');
    for (const k of ['s', 'zn', 'fe', 'mn', 'cu', 'b']) if (r.s[k] != null) assert.ok(r.s[k] >= 0 && r.s[k] <= 100);
  }
  assert.ok(d.meta.shc.url && d.meta.iiss.url && d.meta.prices.url, 'every figure has a source');
  // The app's maths, run in a sandbox
  const win = { KrishiI18n: null, currentLanguage: 'hi', localStorage: { getItem: () => null, setItem() {} }, addEventListener() {} };
  const ctx = vm.createContext({ window: win, document: { addEventListener() {}, getElementById: () => null }, localStorage: win.localStorage, fetch: () => Promise.reject(new Error('no')), Promise, Math, Number, String, JSON, Object, Array, isFinite, Date });
  vm.runInContext(read('web_simulator/soil-gap.js'), ctx);
  const G = win.KrishiSoilGap._test;
  assert.equal(JSON.stringify(G.parseAcre('48 : 24 : 16').v), JSON.stringify([48, 24, 16]));
  assert.equal(JSON.stringify(G.parseAcre('40–60 : 20–30 : 20–30').v), JSON.stringify([50, 25, 25]));
  assert.equal(G.parseAcre('प्रति पेड़, हर साल: 1 kg N : 0.5 kg P : 1 kg K'), null);
  const alm = JSON.parse(read('backend/src/data/crop-variety-almanac.json'));
  Object.assign(G.S, { data: d, alm, res: { state: 'Uttar Pradesh', d: { name: 'Aligarh', r: d.st['Uttar Pradesh'].Aligarh } } });
  G.S.form = { pin: '202001', crop: 'WHEAT', acres: '1', season: '', fym: 0 };
  let o = G.compute();
  assert.equal(o.src, 'iiss');
  assert.ok(Math.abs(o.need[0] - 100 / 2.471) < 0.01 && Math.abs(o.need[1] - 70 / 2.471) < 0.01);
  assert.ok(Math.abs(o.opt1.dap - o.need[1] / 0.46) < 0.01 && o.opt1.urea >= 0 && Math.abs(o.opt2.ssp - o.need[1] / 0.16) < 0.01);
  // N from DAP is counted before urea
  assert.ok(Math.abs(o.opt1.urea - (o.need[0] - o.opt1.dap * 0.18) / 0.46) < 0.01);
  // Manure lowers the dose by ICAR-IISS first-season figures, never below zero
  G.S.form.fym = 6; o = G.compute();
  assert.ok(Math.abs(o.need[2] - Math.max(0, 50 / 2.471 - 6 * 2.75)) < 0.01);
  // Soil card: moves the district dose only where the card differs from the district's most common class
  G.S.res.d.r = { ...d.st['Uttar Pradesh'].Aligarh, s: { n: [90, 8, 2], p: [5, 45, 50], k: [70, 25, 5], samples: 1000, cycle: '2025-26' } };
  win.KrishiSoilCard = { level: (k) => ({ n: 'low', p: 'high', kk: 'ok' })[k], npkFactor: () => 1, get: () => ({ v: { n: 200 } }) };
  G.S.form.fym = 0; o = G.compute();
  assert.equal(JSON.stringify(o.card.f), JSON.stringify([1, 1, 0.75])); // N low like the district; P high like the district; K medium above a mostly-low district
  // Per-tree crops get no bag maths
  G.S.form.crop = 'MANGO'; delete win.KrishiSoilCard; o = G.compute();
  assert.equal(o.src, null);
  // Wired in: tile, screen, offline list, monthly refresh
  const html = read('web_simulator/index.html');
  assert.ok(html.includes('id="viewSoilGap"') && html.includes('KrishiSoilGap.open()') && html.includes('src="soil-gap.js"'));
  assert.ok(read('web_simulator/sw.js').includes("'./soil-gap.js'"));
  assert.ok(read('.github/workflows/monthly-crop-data-refresh.yml').includes('scripts/soil/fetch_shc.mjs'));
  // Public page for Google: in the sitemap, sourced, links to the calculator, linked from crop guides
  const pg = read('web_simulator/khad-calculator.html');
  assert.ok(read('web_simulator/sitemap.xml').includes('https://mridak.com/khad-calculator</loc>'));
  assert.ok(pg.includes('href="/#soil-gap"') && pg.includes('iiss.res.in') && pg.includes('soilhealth.dac.gov.in') && !/NaN|undefined/.test(pg));
  assert.ok(read('web_simulator/crops/wheat.html').includes('href="/khad-calculator"'));
  // One PIN code across the app: every screen that asks for it saves it and starts from it
  assert.ok(read('web_simulator/location-resolver.js').includes("PIN_KEY = 'mridak_pin_v1'"));
  for (const f of ['modern-agri.js', 'soil-gap.js', 'area-intelligence.js', 'guest-mode.js', 'auth-hub.js']) assert.ok(read('web_simulator/' + f).includes('setPin('), f + ' must save the shared PIN');
  for (const f of ['modern-agri.js', 'soil-gap.js', 'area-intelligence.js']) assert.ok(read('web_simulator/' + f).includes('getPin()'), f + ' must start from the shared PIN');
});

console.log(`\n🎉 ${passed} data-pipeline tests passed`);
