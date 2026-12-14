// ============================================================================
// Outbreak radar — shared rules (used by api/diagnose.js and api/outbreaks.js)
// ----------------------------------------------------------------------------
// Every confident photo diagnosis of a DISEASE or PEST adds one count to a
// district-level cluster: state + district + crop + problem, per week.
// Stored: district name, crop code, problem code/English name, counts, severity
// counts and keyed hashes of the network + a random install number (so one
// phone can't pose as many farmers, nor one shared network hide many). Never stored: photo, name, phone, uid, IP, GPS.
// Firestore: outbreakAgg/{stateSlug}_{week} → { state, week, c: { key: cluster } }
// ============================================================================
import crypto from 'node:crypto';

export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
];
export const slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 48);
const BY_SLUG = Object.fromEntries(STATES.map((s) => [slug(s), s]));
export const canonicalState = (s) => BY_SLUG[slug(s)] || null;

export const MIN_CONFIDENCE = 0.55;
export const MIN_FARMERS_SHOWN = 2;   // one farmer's report alone is never published
export const MIN_FARMERS_ALERT = 3;
export const MAX_CLUSTERS_PER_DOC = 400;
export const MAX_REPORTERS = 60;
export const MAX_PER_NETWORK = 3;      // phones counted behind one IP (mobile networks share IPs)
const DAY = 86400000;
export const weekOf = (ms) => Math.floor((ms / DAY + 3) / 7); // weeks start Monday (UTC)

const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001F<>]/g, '').trim().slice(0, n);

// Which diagnoses count, and under which cluster key. null = not counted.
export function reportFrom(body, result) {
  const b = body && typeof body === 'object' ? body : {};
  const r = result || {};
  if (!r.isPlant || r.photoUsable === false || r.cropMatches === 'NO') return null;
  if (r.category !== 'DISEASE' && r.category !== 'PEST') return null;
  if (!(Number(r.confidence) >= MIN_CONFIDENCE)) return null;
  const state = canonicalState(b.state);
  const district = clip(b.district, 60);
  const crop = /^[A-Z][A-Z0-9_]{1,29}$/.test(String(b.crop || '')) ? b.crop : null;
  if (!state || !district || !slug(district) || !crop) return null;
  const known = r.kbCode && !['OTHER', 'UNCERTAIN', 'HEALTHY'].includes(r.kbCode) && !/_DEF$/.test(r.kbCode);
  const problem = known ? r.kbCode : 'X-' + slug(r.nameEn).slice(0, 36);
  if (problem === 'X-') return null;
  return {
    state, stateSlug: slug(state), district, districtSlug: slug(district), crop, problem,
    nameEn: clip(r.nameEn, 80), category: r.category,
    severity: ['MILD', 'MODERATE', 'SEVERE'].includes(r.severity) ? r.severity : null
  };
}

// "<network>.<phone>": the same phone keeps the same key in every week document, so a
// report on Sunday and one on Monday are one farmer. Old app versions send no install number.
const hash = (secret, text, n) => crypto.createHmac('sha256', secret).update(text).digest('hex').slice(0, n);
export const reporterKey = (secret, ip, device) => `${hash(secret, 'ob-net:' + ip, 8)}.${/^[a-f0-9]{16}$/.test(String(device || '')) ? hash(secret, 'ob-dev:' + device, 10) : '0'}`;
// Distinct phones, at most MAX_PER_NETWORK per network. A phone seen on two networks counts once.
export function countFarmers(keys) {
  const phones = new Set(), perNet = {};
  for (const k of keys) {
    const [net, dev] = String(k).split('.');
    const id = dev && dev !== '0' ? 'd' + dev : 'n' + net;
    if (phones.has(id) || (perNet[net] || 0) >= MAX_PER_NETWORK) continue;
    phones.add(id); perNet[net] = (perNet[net] || 0) + 1;
  }
  return phones.size;
}

// Pure merge of one report into a week document (returns the new doc)
export function addReport(doc, rep, reporter, now) {
  const d = doc && doc.c ? doc : { state: rep.state, week: weekOf(now), c: {} };
  const key = `${rep.districtSlug}~${rep.crop}~${rep.problem}`;
  let cl = d.c[key];
  if (!cl) {
    if (Object.keys(d.c).length >= MAX_CLUSTERS_PER_DOC) return d;
    cl = d.c[key] = { district: rep.district, crop: rep.crop, problem: rep.problem, nameEn: rep.nameEn, category: rep.category, n: 0, sev: { MILD: 0, MODERATE: 0, SEVERE: 0 }, r: [], first: now, last: now };
  }
  cl.n += 1;
  if (rep.severity) cl.sev[rep.severity] = (cl.sev[rep.severity] || 0) + 1;
  if (!cl.r.includes(reporter) && cl.r.length < MAX_REPORTERS) cl.r.push(reporter);
  if (!cl.nameEn && rep.nameEn) cl.nameEn = rep.nameEn;
  cl.last = now;
  d.updatedAt = now;
  return d;
}

// Merge week docs → public clusters (no reporter hashes leave the server)
export function publicClusters(docs, now) {
  const merged = {};
  for (const doc of docs) {
    for (const [key, cl] of Object.entries((doc && doc.c) || {})) {
      if (now - cl.last > 14 * DAY) continue;
      const m = merged[key] || (merged[key] = { district: cl.district, crop: cl.crop, problem: cl.problem, nameEn: cl.nameEn, category: cl.category, reports: 0, r: new Set(), severe: 0, moderate: 0, lastSeen: 0, firstSeen: Infinity });
      m.reports += cl.n;
      (cl.r || []).forEach((x) => m.r.add(x));
      m.severe += (cl.sev && cl.sev.SEVERE) || 0;
      m.moderate += (cl.sev && cl.sev.MODERATE) || 0;
      m.lastSeen = Math.max(m.lastSeen, cl.last);
      m.firstSeen = Math.min(m.firstSeen, cl.first || cl.last);
      if (!m.nameEn && cl.nameEn) m.nameEn = cl.nameEn;
    }
  }
  return Object.values(merged)
    .map(({ r, ...m }) => ({ ...m, farmers: countFarmers(r) }))
    .map((m) => ({ ...m, level: m.farmers >= MIN_FARMERS_ALERT ? 'ALERT' : 'WATCH', lastSeen: new Date(m.lastSeen).toISOString(), firstSeen: new Date(m.firstSeen).toISOString() }))
    .filter((m) => m.farmers >= MIN_FARMERS_SHOWN)
    .sort((a, b) => b.farmers - a.farmers || b.severe - a.severe || (a.lastSeen < b.lastSeen ? 1 : -1))
    .slice(0, 60);
}
