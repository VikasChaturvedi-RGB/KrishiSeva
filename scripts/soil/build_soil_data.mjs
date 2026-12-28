// ============================================================================
// Builds web_simulator/data/soil-gap.json for the खाद की कमी calculator:
//   • Soil Health Card portal district results  (scripts/soil/shc-district.json, monthly job)
//   • ICAR-IISS 2026 district doses + fertilizer use 2023-24 (scripts/soil/iiss-gfr-2026.json)
// joined on the app's own state / district names (data/district-centres.json).
// Districts are matched by name (spelling-tolerant) and, failing that, by the
// nearest district centre within 35 km — for renamed or split districts.
// ============================================================================
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));

// Official short / old names → the name the app (India Post) uses
const ALIAS = { 'Y.S.R.': 'Kadapa', 'YSR': 'Kadapa', 'SPSR NELLORE': 'Nellore', 'TUTICORIN': 'Thoothukudi', 'PONDICHERRY': 'Puducherry',
  'S.A.S NAGAR': 'S.a.s Nagar', 'CHARKI DADRI': 'Charkhi Dadri', 'RAMANAGARA': 'Ramanagar', 'CHHATRAPATI SAMBHAJINAGAR': 'Aurangabad', 'GAURELLA PENDRA MARWAHI': 'Gaurela-pendra-marwahi' };
export function norm(s) {
  s = String(s || '').toLowerCase().replace(/\b(district|dist\.?|zila|zilla)\b/g, '').replace(/&/g, 'and');
  for (const [a, b] of [['aa', 'a'], ['ee', 'i'], ['oo', 'u'], ['w', 'v'], ['sh', 's'], ['kh', 'k'], ['th', 't'], ['dh', 'd'], ['bh', 'b'], ['ph', 'p'], ['gh', 'g'], ['ch', 'c'], ['y', 'i'], ['z', 'j']]) s = s.split(a).join(b);
  return s.replace(/[^a-z]/g, '');
}
const km = (a, b) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const title = (s) => String(s).toLowerCase().replace(/(^|[\s(-])([a-z])/g, (m, p, c) => p + c.toUpperCase()).trim();

export function build() {
  const centres = read(join(ROOT, 'web_simulator', 'data', 'district-centres.json'));
  const gfr = read(join(HERE, 'iiss-gfr-2026.json'));
  const shcPath = join(HERE, 'shc-district.json');
  const shc = existsSync(shcPath) ? read(shcPath) : { states: {} };
  const canonState = {};
  for (const s of Object.keys(centres)) canonState[norm(s)] = s;
  const stOf = (s) => canonState[norm(s)] || canonState[norm(String(s).replace(/^the\s+/i, ''))] || null;

  const out = {};
  const unmatched = [];
  // Find the record for a district name within a state; create it keyed by the app's name
  function slot(state, name) {
    const st = stOf(state);
    if (!st) { unmatched.push(`${state} (state)`); return null; }
    const cs = centres[st] || {};
    name = ALIAS[String(name).trim().toUpperCase()] || String(name).replace(/\s*\(.*?\)\s*/g, ' ').trim();
    const n = norm(name);
    const nk = (k) => norm(String(k).replace(/\(.*?\)/g, ''));
    let key = Object.keys(cs).find((k) => norm(k) === n) || Object.keys(cs).find((k) => nk(k) === n);
    if (!key) key = Object.keys(cs).find((k) => n.length > 4 && (norm(k).startsWith(n) || n.startsWith(norm(k))) && Math.abs(norm(k).length - n.length) <= 3);
    const st0 = (out[st] = out[st] || {});
    if (!key) {
      // Already added by the other source under the same spelling?
      const ex = Object.keys(st0).find((k) => norm(k) === n);
      key = ex || title(name);
      if (!ex) unmatched.push(`${st} / ${name}`);
    }
    return (st0[key] = st0[key] || {});
  }
  for (const [state, list] of Object.entries(gfr.states)) {
    for (const d of list) {
      const r = slot(state, d.district); if (!r) continue;
      r.g = Object.fromEntries(Object.entries(d.gfr).filter(([, v]) => v && v.every((x) => x != null)));
      if (d.use) r.u = [d.use.n, d.use.p, d.use.k];
    }
  }
  let shcN = 0;
  for (const [state, rec] of Object.entries(shc.states || {})) {
    for (const [name, d] of Object.entries(rec.districts || {})) {
      const r = slot(state, name); if (!r) continue;
      const { code, updated, ...rest } = d;
      r.s = rest; shcN++;
    }
  }
  // Centres for the app's nearest-district fallback
  for (const [st, ds] of Object.entries(out)) for (const [k, r] of Object.entries(ds)) { const c = (centres[st] || {})[k]; if (c) r.c = c; }
  return {
    meta: {
      shc: { source: shc.source || 'Soil Health Card portal, Government of India', url: 'https://soilhealth.dac.gov.in/', fetchedAt: shc.fetchedAt || null, cycles: shc.cycles || [], districts: shcN },
      iiss: { source: 'ICAR-IISS Bhopal (2026), District-wise general fertilizer recommendations for major crops in India', url: gfr.url, unit: 'kg/ha', useYear: '2023-24' },
      prices: { source: 'PIB, Ministry of Chemicals and Fertilizers (July 2026)', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2290436', urea45: 266.5, dap50: 1350 },
      fym: { source: 'ICAR-IISS 2026, section 6 (FYM 0.5:0.2:0.5 %; first-season availability N ~33%, P and K ~55%)', perTonne: [1.65, 1.1, 2.75] }
    },
    st: out,
    // Earlier blanket state doses (kg/ha) — the base the soil-card ±25% rule is applied to
    ear: Object.fromEntries(Object.entries(gfr.earlier || {}).map(([k, v]) => [stOf(k) || k, v])),
    unmatched
  };
}

if (process.argv[1] && process.argv[1].endsWith('build_soil_data.mjs')) {
  const d = build();
  const n = Object.values(d.st).reduce((a, s) => a + Object.keys(s).length, 0);
  console.log('districts', n, 'shc', d.meta.shc.districts, 'unmatched', d.unmatched.length);
  console.log(d.unmatched.slice(0, 60).join(' | '));
}
