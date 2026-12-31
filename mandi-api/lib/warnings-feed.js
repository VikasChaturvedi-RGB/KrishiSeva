// ============================================================================
// Reads the official warnings (used by api/warnings.js and lib/live-send.js) from
//   1. NDMA SACHET: what IMD and the state disaster authorities send out, hour by hour
//   2. IMD's own district map for today and the next 4 days: SACHET does not carry all of it
// Either one is enough for an answer.
// ============================================================================
import { parseFeed, parseCap } from './warnings-core.js';
import { parseImdFeed, joinDays, keepStates } from './imd-core.js';
import { loadMap, saveMap } from './imd-store.js';

const BASE = 'https://sachet.ndma.gov.in/cap_public_website/';
const LOOK_BACK_MS = 3 * 86400000; // a warning older than this has ended
const caps = new Map();            // `${id}|${at}` → parsed file, kept while this instance lives

async function get(url, ms) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; crop-alerts)' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

// IMD changes its map a few times a day: ask at most every 30 minutes, and after a failure every 10.
// Since Dec 2026 the old page (districtWiseWarning.php?day=Day_n) fails; IMD's own map page reads
// all districts and five days in one answer from its map server.
const IMD_FEED = 'https://reactjs.imd.gov.in/geoserver/ows?service=WFS&version=1.1.0&request=GetFeature&typename=imd:district_warnings_india&outputFormat=application/json'
  + '&propertyName=Obj_id,District,Date,Day_1,Day_2,Day_3,Day_4,Day_5,Day1_Color,Day2_Color,Day3_Color,Day4_Color,Day5_Color';
let imd = { at: 0, ok: false, warnings: [] }, imdBusy = null;
const imdStates = new Map();
let imdLoaded = null; // the last good map, saved outside: a new server instance starts without memory
// IMD's site now and then answers with a broken page: ask once more before giving up
async function readDays() {
  const once = async () => parseImdFeed(JSON.parse(await get(IMD_FEED, 8000)));
  try { return await once(); } catch { await new Promise((ok) => setTimeout(ok, 1500)); return once(); }
}
function readImd(now) {
  if (now - imd.at < (imd.ok ? 30 : 10) * 60000) return Promise.resolve(imd);
  imdLoaded = imdLoaded || loadMap().then((m) => { for (const [s, v] of m) if (!imdStates.has(s)) imdStates.set(s, v); });
  imdBusy = imdBusy || Promise.all([readDays().then((d) => ({ d }), (e) => ({ d: [], e })), imdLoaded]).then(async ([r]) => {
    const days = r.d, bad = r.e;
    if (bad) console.error('imd feed not read:', bad.message);
    // Nothing read: the last map stays, its warnings end by themselves
    imd = { at: now, ok: !bad, warnings: joinDays([keepStates(imdStates, days, now)]), read: days.length, states: imdStates.size };
    if (days.length) await saveMap([...imdStates]);
    return imd;
  }).finally(() => { imdBusy = null; });
  // IMD slow or down must not hold up the answer: after 9 seconds go on with the last map
  const last = imdLoaded.then(() => new Promise((ok) => setTimeout(ok, 9000))).then(() => ({ warnings: joinDays([keepStates(imdStates, [], now)]), read: 0, states: imdStates.size }));
  return Promise.race([imdBusy, last]);
}

// → { warnings, failed, sources }: every warning of the last 3 days that could be read, ended ones too
export async function readWarnings(now, budgetMs) {
  const [a, b] = await Promise.allSettled([readSachet(now, budgetMs), readImd(now)]);
  const map = b.status === 'fulfilled' ? b.value : { warnings: [], read: 0 };
  if (a.status === 'rejected') {
    console.error('sachet', a.reason && a.reason.message);
    if (!map.states) throw a.reason;
  }
  const own = a.status === 'fulfilled' ? a.value : { warnings: [], failed: 1 };
  return { warnings: own.warnings.concat(map.warnings), failed: own.failed, sources: { sachet: a.status === 'fulfilled', imdDays: map.read || 0, imdStates: map.states || 0 } };
}

async function readSachet(now, budgetMs) {
  const feed = parseFeed(await get(BASE + 'rss/rss_india.xml', 10000));
  if (!feed.length) throw new Error('empty feed');
  const queue = feed.filter((f) => now - f.at < LOOK_BACK_MS);
  const keys = new Set(queue.map((f) => f.id + '|' + f.at));
  for (const k of caps.keys()) if (!keys.has(k)) caps.delete(k);
  const todo = queue.filter((f) => !caps.has(f.id + '|' + f.at));
  const total = todo.length;
  let failed = 0;
  const stopAt = now + budgetMs;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (todo.length && Date.now() < stopAt) {
      const f = todo.shift();
      try { caps.set(f.id + '|' + f.at, parseCap(await get(`${BASE}FetchXMLFile?identifier=${f.id}`, 6000), f.id)); } catch { failed++; }
    }
  }));
  failed += todo.length;
  if (total && failed === total && !caps.size) throw new Error('no warning file could be read');
  return { warnings: [...caps.values()].filter(Boolean), failed };
}
