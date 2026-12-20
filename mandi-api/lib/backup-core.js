// Account backup: what a signed-in farmer's phone may store, cleaned and size-limited.
// Pure functions, tested by scripts/test_data_pipelines.mjs. No photos, no spray diary
// (the app promises that one stays on the phone).
const text = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000B-\u001F<>]/g, ' ').trim().slice(0, n);
const id = (v) => (/^[A-Za-z0-9_-]{1,64}$/.test(String(v || '')) ? String(v) : null);
const day = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 30) : '');
export const MAX = { expenses: 1000, yields: 600, scans: 100, deleted: 300, bytes: 700000 };

// Optional fields shared by costs, harvests and sales: crop, crop year, last change
function extra(e) {
  const o = {};
  if (/^[A-Z][A-Z0-9_]{1,39}$/.test(String(e.crop || ''))) o.crop = String(e.crop);
  if (Number.isInteger(e.yr) && e.yr >= 2000 && e.yr <= 2100) o.yr = e.yr;
  if (Number(e.at) > 0) o.at = Math.min(Number(e.at), Date.now() + 86400000);
  return o;
}
function harvest(e) {
  if (!e || !id(e.id) || !day(e.date)) return null;
  const qty = Number(e.qty), amount = Number(e.amount), area = Number(e.area), x = extra(e);
  if (!x.crop || !(qty > 0) || qty > 100000 || !['q', 'kg', 't', 'nos'].includes(e.unit)) return null;
  const out = { ...x, id: id(e.id), date: day(e.date), kind: e.kind === 'sale' ? 'sale' : 'harvest', qty, unit: e.unit, note: text(e.note, 140) };
  if (out.kind === 'harvest') return area > 0 && area <= 10000 ? { ...out, area } : out;
  return amount > 0 && amount <= 10000000 ? { ...out, amount, buyer: text(e.buyer, 60) } : null;
}
function expense(e) {
  const amount = Number(e && e.amountInr);
  if (!e || !id(e.id) || !(amount > 0) || amount > 10000000) return null;
  return { ...extra(e), id: id(e.id), date: day(e.date), type: e.type === 'SAVING' ? 'SAVING' : 'EXPENSE', categoryHi: text(e.categoryHi, 100), amountInr: amount, noteHi: text(e.noteHi, 300) };
}
function step(s) { return s && typeof s === 'object' ? { title: text(s.title, 160), action: text(s.action, 700), dose: text(s.dose, 120), tag: '' } : null; }
function scan(s) {
  if (!s || !id(s.id) || !text(s.diseaseTitle, 160)) return null;
  const r = s.report || {};
  const out = {
    id: id(s.id), date: day(s.date), cropSpecies: text(s.cropSpecies, 40), cropName: text(s.cropName, 80), diseaseTitle: text(s.diseaseTitle, 160),
    scientificName: text(s.scientificName, 160), confidence: text(s.confidence, 60), accuracyPct: Number(s.accuracyPct) > 0 && Number(s.accuracyPct) <= 100 ? Number(s.accuracyPct) : null,
    symptoms: text(s.symptoms, 200)
  };
  const steps = [step(r.step1), step(r.step2), step(r.step3)];
  if (steps.every(Boolean)) out.report = { crop: text(r.crop, 80), diseaseTitle: out.diseaseTitle, scientificName: out.scientificName, confidence: out.confidence, step1: steps[0], step2: steps[1], step3: steps[2], saved: true };
  return out;
}
function soil(c) {
  if (!c || typeof c !== 'object' || !c.v || typeof c.v !== 'object') return null;
  const v = {};
  for (const k of ['ph', 'ec', 'oc', 'n', 'p', 'kk', 's', 'zn', 'b', 'fe', 'mn', 'cu']) if (Number.isFinite(c.v[k]) && c.v[k] >= 0 && c.v[k] <= 5000) v[k] = c.v[k];
  return Object.keys(v).length ? { v, date: day(c.date), at: Number(c.at) || 0 } : null;
}

// Union by id, the last change wins (the phone's copy if undated); ids the farmer deleted stay deleted
export function mergeBackup(old, b) {
  const o = old || {}, x = b && typeof b === 'object' ? b : {};
  const gone = [...new Set([...(Array.isArray(x.deleted) ? x.deleted : []).map(id).filter(Boolean), ...(o.deleted || [])])].slice(0, MAX.deleted);
  const union = (mine, stored, clean, max) => {
    const m = new Map();
    (stored || []).forEach((e) => m.set(e.id, e));
    (Array.isArray(mine) ? mine : []).slice(0, max).map(clean).filter(Boolean).forEach((e) => { const s = m.get(e.id); if (!s || (e.at || 0) >= (s.at || 0)) m.set(e.id, e); });
    return [...m.values()].filter((e) => !gone.includes(e.id)).sort((p, q) => String(q.date).localeCompare(String(p.date))).slice(0, max);
  };
  const s = soil(x.soilCard), os = o.soilCard || null;
  const out = {
    v: 1, expenses: union(x.expenses, o.expenses, expense, MAX.expenses), yields: union(x.yields, o.yields, harvest, MAX.yields), scans: union(x.scans, o.scans, scan, MAX.scans), deleted: gone,
    soilCard: s && (!os || s.at >= (os.at || 0)) ? s : x.soilCardRemovedAt > ((os && os.at) || 0) ? null : os
  };
  while (Buffer.byteLength(JSON.stringify(out)) > MAX.bytes && out.scans.length) out.scans.pop(); // Firestore limit: 1 MiB per document
  return out;
}
