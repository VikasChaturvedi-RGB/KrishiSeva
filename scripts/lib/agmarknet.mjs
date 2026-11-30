// ============================================================================
// Agmarknet daily mandi prices via data.gov.in (free API key from data.gov.in)
// Resource: "Current daily price of various commodities from various markets (Mandi)"
// Record fields: state, district, market, commodity, variety, grade, arrival_date
//                (DD/MM/YYYY), min_price, max_price, modal_price (₹/quintal)
// Shared by scripts/refresh_mandi_prices.mjs (daily) and
// scripts/refresh_crop_variety_almanac.mjs (monthly market signal).
// ============================================================================

export const MANDI_RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070';

// App crop code → Agmarknet commodity name(s) as published (exact match)
export const AGMARK_COMMODITY = {
  SOYBEAN: ['Soyabean'],
  WHEAT: ['Wheat'],
  PADDY: ['Paddy(Dhan)(Common)', 'Paddy(Dhan)(Basmati)'],
  COTTON: ['Cotton'],
  CHICKPEA: ['Bengal Gram(Gram)(Whole)'],
  MUSTARD: ['Mustard'],
  MAIZE: ['Maize'],
  PIGEONPEA: ['Arhar (Tur/Red Gram)(Whole)'],
  GROUNDNUT: ['Groundnut'],
  SUGARCANE: ['Sugarcane'],
  POTATO: ['Potato'],
  ONION: ['Onion'],
  PEARL_MILLET: ['Bajra(Pearl Millet/Cumbu)'],
  FINGER_MILLET: ['Ragi (Finger Millet)'],
  GREENGRAM: ['Green Gram (Moong)(Whole)'],
  TOMATO: ['Tomato'],
  CHILLI: ['Dry Chillies', 'Green Chilli'],
  BANANA: ['Banana']
};

export function median(xs) {
  const a = xs.slice().sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
}

// "29/11/2026" → "2026-11-29" (returns '' when malformed)
export function isoFromAgmarkDate(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '').trim());
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}

export function titleCase(s) {
  return String(s || '').trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export function normaliseRecord(r) {
  const modal = Number(r.modal_price);
  const min = Number(r.min_price);
  const max = Number(r.max_price);
  if (!Number.isFinite(modal) || modal <= 0) return null;
  return {
    state: String(r.state || '').trim(),
    district: titleCase(r.district),
    market: titleCase(r.market),
    commodity: String(r.commodity || '').trim(),
    variety: String(r.variety || '').trim(),
    arrivalDate: isoFromAgmarkDate(r.arrival_date),
    minInrPerQtl: Number.isFinite(min) && min > 0 ? min : modal,
    maxInrPerQtl: Number.isFinite(max) && max > 0 ? max : modal,
    modalInrPerQtl: modal
  };
}

async function fetchJson(url, ms = 30000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'krishi-sahayak-data-refresh', Accept: 'application/json' } });
    if (!res.ok) {
      const body = (await res.text().catch(() => '')).replace(/api-key=[^&\s"]+/g, 'api-key=***').slice(0, 160);
      throw new Error(`HTTP ${res.status}${body ? ` — ${body}` : ''}`);
    }
    return await res.json();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`timeout after ${ms / 1000}s`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// One tiny request to check the key and reachability before the full download.
// Returns { ok, reason } — reason never contains the key.
export async function probeApi(apiKey) {
  const url = `https://api.data.gov.in/resource/${MANDI_RESOURCE}?api-key=${encodeURIComponent(apiKey)}&format=json&limit=1`;
  try {
    const d = await fetchJson(url, 45000);
    if (d && (d.status === 'error' || d.error)) return { ok: false, reason: `API error: ${String(d.message || d.error).slice(0, 160)}` };
    const n = Array.isArray(d && d.records) ? d.records.length : -1;
    if (n < 0) return { ok: false, reason: `unexpected response: ${JSON.stringify(d).slice(0, 160)}` };
    return { ok: true, reason: `ok (total records today: ${d.total ?? 'n/a'})` };
  } catch (e) {
    return { ok: false, reason: e.message };
  }
}

// All of today's records for one commodity, following offset pagination.
export async function fetchCommodityRecords(apiKey, commodity, { pageSize = 1000, maxPages = 10, fetchImpl } = {}) {
  const get = fetchImpl || fetchJson;
  const out = [];
  for (let page = 0; page < maxPages; page++) {
    const url = `https://api.data.gov.in/resource/${MANDI_RESOURCE}?api-key=${encodeURIComponent(apiKey)}` +
      `&format=json&limit=${pageSize}&offset=${page * pageSize}&filters[commodity]=${encodeURIComponent(commodity)}`;
    let data = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { data = await get(url); break; } catch (e) {
        if (attempt === 2) throw e;
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
    const recs = Array.isArray(data && data.records) ? data.records : [];
    out.push(...recs);
    if (recs.length < pageSize) break;
  }
  return out;
}
