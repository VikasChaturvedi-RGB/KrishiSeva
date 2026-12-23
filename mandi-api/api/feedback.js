// ============================================================================
// POST /api/feedback — farmers' feedback, questions and feature requests
// ----------------------------------------------------------------------------
// Body: { type, message, rating?, contact?, lang?, screen?, state?, district?,
//         crop?, appVersion? }  (+ optional "Authorization: Bearer <Firebase ID
//         token>" to attach the farmer's uid)
// Stored in Firestore `feedback` — an admin-only collection (firestore.rules
// denies every client read/write), so only the project owner sees it, in the
// Firebase console → Firestore → feedback.
// Anti-spam: allowed origins only, 6 messages per device-IP per hour, size limits.
// Env: FIREBASE_SERVICE_ACCOUNT, AUTH_SECRET (both already set for api/auth.js).
// ============================================================================
import crypto from 'node:crypto';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const ALLOWED_ORIGINS = [
  'https://mridak.com', 'https://www.mridak.com', 'https://kris-seva.web.app', 'https://kris-seva.firebaseapp.com',
  'https://appassets.androidplatform.net', 'http://localhost:4173', 'http://localhost:5000'
];
const TYPES = ['feedback', 'question', 'feature', 'problem', 'privacy', 'helpful']; // privacy = DPDP grievance or data request // helpful = 👍/👎 under an advice
const PER_HOUR = 6, VOTES_PER_HOUR = 20;

let ready = null;
function admin() {
  if (ready) return ready;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const sa = JSON.parse(raw);
  if (!getApps().length) initializeApp({ credential: cert(sa), projectId: sa.project_id });
  ready = { auth: getAuth(), db: getFirestore() };
  return ready;
}

const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);

export function validate(body) {
  const b = body && typeof body === 'object' ? body : {};
  const type = TYPES.includes(b.type) ? b.type : null;
  const message = clip(b.message, 2000);
  if (!type) return { error: 'BAD_TYPE' };
  if (message.length < 5) return { error: 'TOO_SHORT' };
  const rating = Number(b.rating);
  return {
    doc: {
      type, message,
      rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null,
      contact: clip(b.contact, 120) || null,
      lang: clip(b.lang, 8) || 'hi',
      screen: clip(b.screen, 40) || null,
      state: clip(b.state, 60) || null,
      district: clip(b.district, 60) || null,
      crop: clip(b.crop, 30) || null,
      appVersion: clip(b.appVersion, 40) || null
    }
  };
}

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST_ONLY' });
  if (!ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: 'ORIGIN' });

  const a = admin();
  const secret = process.env.AUTH_SECRET || '';
  if (!a || secret.length < 32) return res.status(503).json({ error: 'NOT_CONFIGURED' });

  const v = validate(req.body);
  if (v.error) return res.status(400).json({ error: v.error });

  try {
    // Rate limit per IP (stored as a keyed hash, never the IP itself)
    const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const ipKey = crypto.createHmac('sha256', secret).update('fb-ip:' + ip).digest('hex').slice(0, 32);
    const hour = Math.floor(Date.now() / 3600000);
    const vote = v.doc.type === 'helpful', limit = vote ? VOTES_PER_HOUR : PER_HOUR; // votes never use up the farmer's messages
    const rateRef = a.db.collection('feedbackRate').doc(`${ipKey}_${vote ? 'v_' : ''}${hour}`);
    const count = await a.db.runTransaction(async (t) => {
      const n = ((await t.get(rateRef)).data() || {}).n || 0;
      if (n < limit) t.set(rateRef, { n: n + 1, expiresAt: (hour + 2) * 3600000 });
      return n;
    });
    if (count >= limit) return res.status(429).json({ error: 'TOO_MANY' });

    // Optional: who sent it (signed-in farmers)
    let uid = null;
    const h = req.headers.authorization || '';
    if (h.startsWith('Bearer ')) {
      try { uid = (await a.auth.verifyIdToken(h.slice(7))).uid; } catch { uid = null; }
    }

    const ref = await a.db.collection('feedback').add({ ...v.doc, uid, status: 'new', createdAt: FieldValue.serverTimestamp() });
    return res.status(200).json({ ok: true, id: ref.id });
  } catch (e) {
    console.error('feedback', e);
    return res.status(500).json({ error: 'SERVER_ERROR' });
  }
}
