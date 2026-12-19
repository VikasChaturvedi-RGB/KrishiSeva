// ============================================================================
// GET /api/report — the owner's private user report (page: web_simulator/owner-report.html)
// Totals only: registered / active / not active, by state and by sign-up month.
// No names, numbers or emails ever leave this function.
// Access: Firebase ID token from a Google sign-in (last 12 h) whose verified email equals
// OWNER_EMAIL. Anyone else, farmers included, gets 401/403. See lib/report-core.js.
// Env: FIREBASE_SERVICE_ACCOUNT, OWNER_EMAIL.
// ============================================================================
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { isOwner, buildReport } from '../lib/report-core.js';

const ALLOWED_ORIGINS = ['https://kris-seva.firebaseapp.com', 'https://kris-seva.web.app'];
const CACHE_MS = 5 * 60 * 1000; // each report reads every profile; spare the free daily quota
let cached = null;

const ms = (s) => (s ? Date.parse(s) || 0 : 0);

async function collect(ownerEmail) {
  const auth = getAuth(), db = getFirestore();
  const users = [];
  let page;
  do {
    const r = await auth.listUsers(1000, page);
    for (const u of r.users) {
      users.push({
        uid: u.uid, email: u.email, hasIdentity: !!(u.email || u.phoneNumber || u.providerData.length),
        createdAt: ms(u.metadata.creationTime),
        lastActive: Math.max(ms(u.metadata.lastSignInTime), ms(u.metadata.lastRefreshTime))
      });
    }
    page = r.pageToken;
  } while (page);
  const [farmers, mpins] = await Promise.all([
    db.collection('farmers').select('state').get(),
    db.collection('authMpin').select().get()
  ]);
  const profiles = new Map(farmers.docs.map((d) => [d.id, { state: d.get('state'), updatedAt: d.updateTime.toMillis() }]));
  return buildReport({ users, profiles, mpinUids: new Set(mpins.docs.map((d) => d.id)), ownerEmail, now: Date.now() });
}

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'Origin');
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET_ONLY' });

  const h = String(req.headers.authorization || '');
  if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'SIGN_IN' });
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT, ownerEmail = process.env.OWNER_EMAIL;
  if (!raw || !ownerEmail) return res.status(503).json({ error: 'NOT_CONFIGURED' });
  const sa = JSON.parse(raw);
  if (!getApps().length) initializeApp({ credential: cert(sa), projectId: sa.project_id });

  let token;
  try { token = await getAuth().verifyIdToken(h.slice(7), true); } catch { return res.status(401).json({ error: 'SIGN_IN' }); }
  if (!isOwner(token, ownerEmail, Date.now())) return res.status(403).json({ error: 'NOT_ALLOWED' });

  try {
    if (!cached || Date.now() - cached.at > CACHE_MS) cached = { at: Date.now(), data: await collect(ownerEmail) };
    return res.status(200).json(cached.data);
  } catch (e) {
    console.error('report', e);
    return res.status(500).json({ error: 'SERVER_ERROR' });
  }
}
