// ============================================================================
// Official weather warnings — parsing rules (used by api/warnings.js)
// Source: NDMA SACHET, the public CAP feed where IMD and the state disaster
// authorities publish their warnings. No network here: pure functions.
// ============================================================================
import LGD from './lgd-districts.js';

// CAP event text → the alert kinds the app can explain. Anything else (avalanche,
// forest fire, light rain, shallow fog…) is dropped: it does not hurt a crop.
export function kindsOf(event) {
  const e = String(event || '').toLowerCase();
  if (/shallow|avalanche|fire|light rain|light to moderate/.test(e) && !/hail|dense|thunder|lightning/.test(e)) return [];
  const k = [];
  if (/frost/.test(e)) k.push('frost');
  if (/cold day/.test(e)) k.push('coldday');
  if (/cold wave/.test(e)) k.push('coldwave');
  if (/dense fog/.test(e)) k.push('fog');
  if (/hail/.test(e)) k.push('hail');
  else if (/thunder|squall|lightning|gust|strong.*wind|cyclon|storm/.test(e)) k.push('storm');
  if (/(heavy|extreme)[a-z ]*rain|flood|cyclon/.test(e)) k.push('rain');
  if (/heat ?wave|hot day|warm night/.test(e)) k.push('heat');
  return k;
}

// A state sometimes files a storm under "Moderate Rain" and names the wind only in the headline.
// Hail always counts; wind from 50 km/h, the same limit the app uses for its own forecast.
export function kindsInText(headline) {
  const h = String(headline || '').toLowerCase();
  if (/hail/.test(h)) return ['hail'];
  const speeds = [...h.matchAll(/(\d{2,3})\s*(?:km\s*\/\s*h|kmph|kmh|km per hour|kilomet)/g)].map((m) => Number(m[1]));
  return speeds.some((v) => v >= 50) ? ['storm'] : [];
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const text = (s) => String(s || '').replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ENT[e]).trim();
const tag = (x, name) => { const m = new RegExp(`<(?:cap:)?${name}>([\\s\\S]*?)</`).exec(x); return m ? text(m[1]) : ''; };

// The RSS list → [{ id, at }]
export function parseFeed(html) {
  const out = [];
  const re = /identifier=(\d{6,24})"[\s\S]*?class="comments">([^<]+)</g;
  let m;
  while ((m = re.exec(html))) out.push({ id: m[1], at: Date.parse(m[2]) || 0 });
  // plain RSS, in case the portal stops sending its HTML view
  if (!out.length) for (const it of html.match(/<item>[\s\S]*?<\/item>/g) || []) {
    const id = /identifier=(\d{6,24})/.exec(it);
    if (id) out.push({ id: id[1], at: Date.parse(tag(it, 'pubDate')) || 0 });
  }
  return out;
}

function districtsOf(info) {
  const codes = [...info.matchAll(/LGD District Code<\/(?:cap:)?valueName>\s*<(?:cap:)?value>(\d+)</g)].map((m) => LGD[m[1]]).filter(Boolean);
  if (codes.length) return codes;
  // "Haridwar,Udham Singh Nagar districts of Uttarakhand"
  const m = /^(.+?) districts? of ([A-Za-z ]+)$/.exec(tag(info, 'areaDesc'));
  return m && !/\d/.test(m[1]) ? m[1].split(/,| and /).map((d) => [d.trim(), m[2].trim()]).filter((d) => d[0]) : [];
}

// One CAP file → null, or { id, kinds, sev, from, to, d: [[district, state]…] }
export function parseCap(xml, id) {
  if (tag(xml, 'status') !== 'Actual' || /Cancel/i.test(tag(xml, 'msgType'))) return null;
  const infos = xml.match(/<(?:cap:)?info>[\s\S]*?<\/(?:cap:)?info>/g) || [];
  const info = infos.find((i) => /^en/i.test(tag(i, 'language'))) || infos[0];
  if (!info) return null;
  let kinds = kindsOf(tag(info, 'event'));
  if (!kinds.length && !/avalanche|fire/i.test(tag(info, 'event'))) kinds = kindsInText(tag(info, 'headline'));
  const from = Date.parse(tag(info, 'effective')), to = Date.parse(tag(info, 'expires'));
  const seen = new Set();
  const d = districtsOf(info).filter((x) => !seen.has(x.join()) && seen.add(x.join()));
  if (!kinds.length || !d.length || !from || !to) return null;
  const high = /extreme|severe/i.test(tag(info, 'severity'));
  // who signed it: the app names IMD as the source only when it is IMD
  const src = /\bIMD\b|meteorolog/i.test(tag(xml, 'sender') + ' ' + tag(info, 'senderName')) ? 'imd' : 'state';
  return { id, src, kinds, sev: high ? 'high' : 'medium', from: new Date(from).toISOString(), to: new Date(to).toISOString(), d };
}
