// ============================================================================
// GET /api/outbreaks?state=<State name> — disease & pest clusters reported by
// farmers' photo diagnoses in the last 14 days (see lib/outbreak-core.js).
// Only clusters seen by 2+ different phones are returned; 3+ = ALERT.
// Cached at the edge for 15 minutes → ~2 Firestore reads per state per 15 min.
// Env: FIREBASE_SERVICE_ACCOUNT
// ============================================================================
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { canonicalState, slug, weekOf, publicClusters } from '../lib/outbreak-core.js';

function firestore() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const sa = JSON.parse(raw);
  if (!getApps().length) initializeApp({ credential: cert(sa), projectId: sa.project_id });
  return getFirestore();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS'); return res.status(204).end(); }
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET_ONLY' });

  const q = req.query || {};
  const state = canonicalState(q.state);
  if (!state) { res.setHeader('Cache-Control', 'public, s-maxage=86400'); return res.status(400).json({ error: 'BAD_STATE' }); }
  // One cacheable URL per state: anything else (cache-busters, other spellings) is redirected
  if (Object.keys(q).length !== 1 || q.state !== state) {
    res.setHeader('Cache-Control', 'public, s-maxage=86400');
    res.setHeader('Location', `/api/outbreaks?state=${encodeURIComponent(state)}`);
    return res.status(308).end();
  }

  const db = firestore();
  if (!db) return res.status(503).json({ error: 'NOT_CONFIGURED' });
  try {
    const now = Date.now(), w = weekOf(now), s = slug(state);
    const snaps = await db.getAll(...[w, w - 1, w - 2].map((k) => db.collection('outbreakAgg').doc(`${s}_${k}`)));
    const clusters = publicClusters(snaps.map((x) => (x.exists ? x.data() : null)), now);
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600');
    return res.status(200).json({ state, windowDays: 14, generatedAt: new Date(now).toISOString(), clusters });
  } catch (e) {
    console.error('outbreaks', e.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: 'SERVER_ERROR' });
  }
}
