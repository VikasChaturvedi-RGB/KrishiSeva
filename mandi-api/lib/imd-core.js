// ============================================================================
// IMD district warnings for the next days — parsing rules (used by lib/warnings-feed.js)
// Source: the map data inside mausam.imd.gov.in/responsive/districtWiseWarning.php.
// No network here: pure functions.
// ============================================================================
import IMD from './imd-districts.js';
import { kindsOf } from './warnings-core.js';

const DAY = 86400000;

// The map says only "Fog", not how dense; every other label reads like a SACHET event
const kindOfLabel = (s) => (/^fog$/i.test(s) ? ['fog'] : kindsOf(s));

// One day's page → [{ d: [district, state], kinds, level, from }] with .states = the states on it,
// or an error when it is not the map. IMD fills the map state by state: on the evening of
// 19 Dec 2026 it held 4 states only, so a part of the country is a good answer too.
export function parseDay(html) {
  const out = [], states = new Set();
  let known = 0, listed = 0;
  for (const m of html.matchAll(/\{\s*"title":\s*"(?:[^"\\]|\\.)*",\s*"id":[^{}]*\}/g)) {
    let a;
    try { a = JSON.parse(m[0]); } catch { continue; }
    listed++;
    const place = IMD[a.id];
    if (!place || place[0] !== a.title) continue;
    known++;
    states.add(place[2]);
    const day = /Date:\s*(\d{4}-\d\d-\d\d)/.exec(a.balloonText || '');
    const labels = [...String(a.balloonText || '').matchAll(/<p>([^<]+)<\/p>/g)].map((x) => x[1].trim()).filter((x) => !/^Updated on/i.test(x));
    const kinds = [...new Set(labels.flatMap(kindOfLabel))];
    if (day) out.day = Date.parse(day[1] + 'T08:30:00+05:30');
    if (!day || !kinds.length) continue;
    const color = String(a.color || '').toUpperCase();
    out.push({ d: [place[1], place[2]], kinds, level: color === '#FF0000' ? 3 : color === '#FFA500' ? 2 : 1, from: Date.parse(day[1] + 'T08:30:00+05:30') });
  }
  if (known < 20 || known < listed * 0.9) throw new Error(`IMD page changed: ${known} of ${listed} districts known`);
  return Object.assign(out, { states });
}

// The newest map of every state. A state that is not on the page now keeps its last map for up
// to 18 hours (its warnings also end by themselves). store = Map(state → { at, rows })
export function keepStates(store, days, now) {
  const on = new Set(days.flatMap((x) => [...x.states]));
  for (const s of on) {
    const here = days.filter((x) => x.states.has(s)), read = new Set(here.map((x) => x.day));
    // A day whose page did not open keeps its last rows, for the same 18 hours
    const old = ((store.get(s) || {}).rows || []).filter((x) => !read.has(x.from) && now - x.at < 18 * 3600000 && x.from + DAY > now);
    store.set(s, { at: now, rows: here.flatMap((x) => x.filter((r) => r.d[1] === s).map((r) => ({ ...r, at: now }))).concat(old) });
  }
  for (const [s, v] of store) if (now - v.at > 18 * 3600000) store.delete(s);
  return [...store.values()].flatMap((v) => v.rows);
}

// Days → warnings in the same shape as parseCap. Days in a row become one warning.
// watch: the app shows it on the Alerts screen; it is not pushed. For yellow storm or rain (half
// the country on many monsoon days) and for fog, which may be thin here: on 18 Dec 2026 the map had
// all of Andhra under fog, the national bulletin none. Dense fog is pushed when SACHET warns of it.
export function joinDays(days) {
  const runs = new Map(), open = new Map();
  for (const x of days.flat().sort((a, b) => a.from - b.from)) {
    for (const kind of x.kinds) {
      // The colour is for the district, not for each danger: when fog may be the reason, do not overstate the rest
      const high = x.level === 3 || (x.level === 2 && !x.kinds.includes('fog'));
      const key = [x.d.join('|'), kind, high].join('|');
      const was = open.get(key);
      if (was && was.to === x.from) { was.to += DAY; continue; }
      const run = { d: x.d, kind, high, from: x.from, to: x.from + DAY };
      open.set(key, run);
      runs.set(key + '|' + x.from, run);
    }
  }
  const groups = new Map();
  for (const r of runs.values()) {
    const key = [r.kind, r.high, r.from, r.to].join('|');
    if (!groups.has(key)) {
      const iso = (ms) => new Date(ms).toISOString();
      groups.set(key, { id: `imd-${r.kind}-${r.high ? 'h' : 'm'}-${iso(r.from).slice(0, 10)}-${(r.to - r.from) / DAY}`, src: 'imd', kinds: [r.kind], sev: r.high ? 'high' : 'medium', from: iso(r.from), to: iso(r.to), d: [],
        ...(r.kind === 'fog' || (!r.high && /^(storm|rain)$/.test(r.kind)) ? { watch: true } : {}) });
    }
    const g = groups.get(key);
    if (!g.d.some((p) => p[0] === r.d[0] && p[1] === r.d[1])) g.d.push(r.d);
  }
  return [...groups.values()].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}
