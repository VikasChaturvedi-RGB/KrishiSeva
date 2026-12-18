// ============================================================================
// GET /api/warnings — official weather warnings by district: in force, or ended
// in the last 12 hours (clients check `to`).
// Source: NDMA SACHET (IMD + state disaster authorities). The same answer goes to
// everyone; the phone picks its own district, so no farmer's place reaches us.
// Cached at the edge for 15 minutes. No keys, no database.
// ============================================================================
import { parseFeed, parseCap } from '../lib/warnings-core.js';

const BASE = 'https://sachet.ndma.gov.in/cap_public_website/';
const LOOK_BACK_MS = 3 * 86400000; // a warning older than this has ended
const caps = new Map();            // `${id}|${at}` → parsed file, kept while this instance lives

async function get(url, ms) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; crop-alerts)' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS'); return res.status(204).end(); }
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET_ONLY' });
  if (Object.keys(req.query || {}).length) { // one cacheable URL
    res.setHeader('Cache-Control', 'public, s-maxage=86400');
    res.setHeader('Location', '/api/warnings');
    return res.status(308).end();
  }
  try {
    const now = Date.now();
    const feed = parseFeed(await get(BASE + 'rss/rss_india.xml', 10000));
    if (!feed.length) throw new Error('empty feed');
    const queue = feed.filter((f) => now - f.at < LOOK_BACK_MS);
    const keys = new Set(queue.map((f) => f.id + '|' + f.at));
    for (const k of caps.keys()) if (!keys.has(k)) caps.delete(k);
    const todo = queue.filter((f) => !caps.has(f.id + '|' + f.at));
    const total = todo.length;
    let failed = 0;
    const stopAt = now + 22000;
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (todo.length && Date.now() < stopAt) {
        const f = todo.shift();
        try { caps.set(f.id + '|' + f.at, parseCap(await get(`${BASE}FetchXMLFile?identifier=${f.id}`, 6000), f.id)); } catch { failed++; }
      }
    }));
    failed += todo.length;
    if (total && failed === total && !caps.size) throw new Error('no warning file could be read');
    const warnings = [...caps.values()].filter((w) => w && Date.parse(w.to) > now - 12 * 3600000); // recently ended ones let the app say so
    // A partial answer is kept only briefly, so the missing files are tried again soon
    res.setHeader('Cache-Control', failed ? 'public, max-age=60, s-maxage=120' : 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
    return res.status(200).json({ source: 'NDMA SACHET', generatedAt: new Date(now).toISOString(), partial: failed > 0, warnings });
  } catch (e) {
    console.error('warnings', e.message);
    res.setHeader('Cache-Control', 'public, s-maxage=60'); // do not hammer a feed that is down
    return res.status(502).json({ error: 'FEED_UNAVAILABLE' });
  }
}
