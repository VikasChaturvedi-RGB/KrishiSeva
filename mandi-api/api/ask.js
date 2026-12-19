// ============================================================================
// POST /api/ask — ई-मित्र: a written answer to a farmer's question (Gemini, text only)
// Body: { q, lang, state, district, crop, acres, facts } — facts = the app's own crop guide
// for that crop, so the answer stays with ICAR/SAU figures. The app answers common questions
// itself and only comes here for the rest. Questions are not stored.
// Safety: no pesticide or medicine names or doses (prompt + lib/ask-core.js filter).
// Env: GEMINI_API_KEY, FIREBASE_SERVICE_ACCOUNT, AUTH_SECRET.
// ============================================================================
import crypto from 'node:crypto';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readQuestion, buildPrompt, cleanAnswer, SCHEMA } from '../lib/ask-core.js';

const ALLOWED_ORIGINS = [
  'https://mridak.com', 'https://www.mridak.com', 'https://kris-seva.web.app', 'https://kris-seva.firebaseapp.com',
  'https://appassets.androidplatform.net', 'http://localhost:4173', 'http://localhost:5000'
];
const PER_HOUR_IP = 20;   // one mobile IP can be shared by many farmers
const PER_DAY_ALL = 700;  // keeps the quota for photo checks

function firestore() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const sa = JSON.parse(raw);
  if (!getApps().length) initializeApp({ credential: cert(sa), projectId: sa.project_id });
  return getFirestore();
}

async function allow(db, secret, ip) {
  const hour = Math.floor(Date.now() / 3600000), day = new Date().toISOString().slice(0, 10);
  const key = crypto.createHmac('sha256', secret).update('ask-ip:' + ip).digest('hex').slice(0, 32);
  const a = db.collection('diagnoseRate').doc(`ask_${key}_${hour}`), b = db.collection('diagnoseRate').doc(`ask_all_${day}`);
  return db.runTransaction(async (t) => {
    const [x, y] = await Promise.all([t.get(a), t.get(b)]);
    const n = (x.data() || {}).n || 0, m = (y.data() || {}).n || 0;
    if (n >= PER_HOUR_IP || m >= PER_DAY_ALL) return false;
    t.set(a, { n: n + 1, at: Date.now() }); t.set(b, { n: m + 1, at: Date.now() });
    return true;
  });
}

async function askGemini(prompt, key) {
  const deadline = Date.now() + 24000;
  let last = 'NONE';
  // The light model first: quick, and it leaves the larger model's quota to the photo check
  for (const model of ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash-lite']) {
    const left = deadline - Date.now();
    if (left < 4000) break;
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(Math.min(left, 12000)),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 2048, responseMimeType: 'application/json', responseSchema: SCHEMA } })
      });
      if (!r.ok) { last = `HTTP_${r.status}`; continue; }
      const d = await r.json();
      return JSON.parse((d.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join(''));
    } catch (e) { last = e.name || 'ERR'; }
  }
  throw Object.assign(new Error(last), { code: last === 'HTTP_429' ? 'AI_QUOTA' : 'AI_BUSY' });
}

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST_ONLY' });
  if (!ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: 'ORIGIN' });
  const key = process.env.GEMINI_API_KEY, secret = process.env.AUTH_SECRET || '';
  if (!key || secret.length < 32) return res.status(503).json({ error: 'AI_NOT_CONFIGURED' });
  const x = readQuestion(req.body && typeof req.body === 'object' ? req.body : {});
  if (!x) return res.status(400).json({ error: 'BAD_QUESTION' });
  try {
    const db = firestore();
    if (!db) return res.status(503).json({ error: 'AI_NOT_CONFIGURED' });
    const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    if (!(await allow(db, secret, ip))) return res.status(429).json({ error: 'TOO_MANY' });
    const today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
    const out = cleanAnswer(await askGemini(buildPrompt(x, today), key));
    if (!out) return res.status(200).json({ ok: false, error: 'NO_ANSWER' });
    return res.status(200).json({ ok: true, answer: out.answer, sure: out.sure });
  } catch (e) {
    console.error('ask', e.code || e.message);
    return res.status(e.code ? 502 : 500).json({ error: e.code || 'SERVER_ERROR' });
  }
}
