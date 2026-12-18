// ============================================================================
// Reads the official warnings from NDMA SACHET (used by api/warnings.js and api/live.js)
// ============================================================================
import { parseFeed, parseCap } from './warnings-core.js';

const BASE = 'https://sachet.ndma.gov.in/cap_public_website/';
const LOOK_BACK_MS = 3 * 86400000; // a warning older than this has ended
const caps = new Map();            // `${id}|${at}` → parsed file, kept while this instance lives

async function get(url, ms) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; crop-alerts)' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

// → { warnings, failed }: every warning of the last 3 days that could be read, ended ones too
export async function readWarnings(now, budgetMs) {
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
