// ============================================================================
// /api/live — live alerts on the phone
//  GET   look for new official warnings and outbreaks and push them to the districts they
//        concern. Called every 10 minutes by .github/workflows/live-alerts.yml and by
//        api/warnings.js whenever the app is in use. Safe for anyone
//        to call: the answer is cached, and nothing is ever sent twice (liveAlerts/state).
//  POST  { token, topic, old } — a browser joins its district's channel (a web page cannot do
//        that itself; the Android app can). The token is passed to Google and not stored here.
// Env: FIREBASE_SERVICE_ACCOUNT (same as api/auth.js).
// ============================================================================
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { readWarnings } from '../lib/warnings-feed.js';
import { planWarnings, planOutbreaks, isTopic, isNight } from '../lib/live-core.js';
import { weekOf } from '../lib/outbreak-core.js';

function ready() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return false;
  if (!getApps().length) { const sa = JSON.parse(raw); initializeApp({ credential: cert(sa), projectId: sa.project_id }); }
  return true;
}

async function join(req, res) {
  const { token, topic, old } = req.body && typeof req.body === 'object' ? req.body : {};
  if (typeof token !== 'string' || !/^[\w:-]{80,400}$/.test(token) || (topic && !isTopic(topic)) || (old && !isTopic(old)) || !(topic || old)) return res.status(400).json({ error: 'BAD_REQUEST' });
  const m = getMessaging();
  if (old && old !== topic) await m.unsubscribeFromTopic(token, old);
  if (topic) {
    const r = await m.subscribeToTopic(token, topic);
    if (r.failureCount) return res.status(400).json({ error: 'TOKEN_REFUSED' });
  }
  return res.status(200).json({ ok: true, topic: topic || '' });
}

async function send(now) {
  const db = getFirestore(), ref = db.collection('liveAlerts').doc('state');
  const { warnings, failed } = await readWarnings(now, 15000);
  // Claim first, then send: two runs at the same moment never send the same thing twice
  const messages = await db.runTransaction(async (tx) => {
    const doc = (await tx.get(ref)).data() || {};
    let plan = planWarnings(warnings, JSON.parse(doc.sent || '{}'), now), out = plan.messages, obAt = doc.obAt || 0;
    if (now - obAt > 3600000) {
      const w = weekOf(now);
      const weeks = await tx.get(db.collection('outbreakAgg').where('week', 'in', [w, w - 1, w - 2]));
      plan = planOutbreaks(weeks.docs.map((d) => d.data()), plan.sent, now);
      out = out.concat(plan.messages); obAt = now;
    }
    tx.set(ref, { sent: JSON.stringify(plan.sent), obAt, checkedAt: now });
    return out;
  });
  const lost = [];
  for (let i = 0; i < messages.length; i += 400) {
    const part = messages.slice(i, i + 400);
    const r = await getMessaging().sendEach(part.map((m) => ({
      topic: m.topic, data: m.data,
      android: { priority: 'high', ttl: m.ttl },
      webpush: { headers: { TTL: String(Math.round(m.ttl / 1000)), Urgency: 'high' } }
    })));
    r.responses.forEach((x, k) => { if (!x.success) { lost.push(...part[k].keys); console.error('live send', x.error && x.error.code); } });
  }
  if (lost.length) { // not sent: free the claim so the next run tries again
    await db.runTransaction(async (tx) => {
      const sent = JSON.parse(((await tx.get(ref)).data() || {}).sent || '{}');
      lost.forEach((k) => { delete sent[k]; });
      tx.update(ref, { sent: JSON.stringify(sent) });
    });
  }
  return { messages: messages.length, failed: lost.length, unread: failed };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }
  try {
    if (req.method === 'POST') { res.setHeader('Cache-Control', 'no-store'); return ready() ? await join(req, res) : res.status(503).json({ error: 'NOT_CONFIGURED' }); }
    if (req.method !== 'GET') return res.status(405).json({ error: 'GET_OR_POST' });
    if (Object.keys(req.query || {}).length) { // one cacheable URL
      res.setHeader('Cache-Control', 'public, s-maxage=86400');
      res.setHeader('Location', '/api/live');
      return res.status(308).end();
    }
    if (!ready()) return res.status(503).json({ error: 'NOT_CONFIGURED' });
    const now = Date.now();
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=240');
    if (isNight(now)) return res.status(200).json({ at: new Date(now).toISOString(), night: true }); // still valid ones go out at 6
    const r = await send(now);
    if (r.messages && r.failed === r.messages) { res.setHeader('Cache-Control', 'public, s-maxage=60'); return res.status(502).json({ error: 'PUSH_FAILED', ...r }); }
    return res.status(200).json({ at: new Date(now).toISOString(), ...r });
  } catch (e) {
    console.error('live', e.code || '', e.message);
    res.setHeader('Cache-Control', req.method === 'POST' ? 'no-store' : 'public, s-maxage=60');
    return res.status(502).json({ error: 'UNAVAILABLE' });
  }
}
