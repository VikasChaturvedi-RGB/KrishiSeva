// ============================================================================
// GET /api/warnings — official weather warnings by district: in force, or ended
// in the last 12 hours (clients check `to`).
// Sources: NDMA SACHET (IMD + state disaster authorities) and IMD's district map. The same answer goes to
// everyone; the phone picks its own district, so no farmer's place reaches us.
// Cached at the edge for 5 minutes. No keys, no database.
// ============================================================================
import { waitUntil } from '@vercel/functions';
import { readWarnings } from '../lib/warnings-feed.js';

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
    const { warnings: all, failed, sources } = await readWarnings(now, 22000);
    const warnings = all.filter((w) => Date.parse(w.to) > now - 12 * 3600000); // recently ended ones let the app say so
    // Someone is using the app: also look for live alerts to push, after this answer has gone out.
    // The 10-minute GitHub schedule does the same, but can start late. Never sends twice.
    waitUntil(import('../lib/live-send.js').then((m) => m.runLive('app use')).catch((e) => console.error('live after warnings', e.code || '', e.message)));
    // A partial answer is kept only briefly, so the missing files are tried again soon
    res.setHeader('Cache-Control', failed || !sources.imdDays ? 'public, max-age=60, s-maxage=120' : 'public, max-age=300, s-maxage=300, stale-while-revalidate=300');
    return res.status(200).json({ source: 'NDMA SACHET + IMD', sources, generatedAt: new Date(now).toISOString(), partial: failed > 0, warnings });
  } catch (e) {
    console.error('warnings', e.message);
    res.setHeader('Cache-Control', 'public, s-maxage=60'); // do not hammer a feed that is down
    return res.status(502).json({ error: 'FEED_UNAVAILABLE' });
  }
}
