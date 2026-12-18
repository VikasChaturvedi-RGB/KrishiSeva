// ============================================================================
// /api/live — live alerts on the phone
//  GET   look for new official warnings and outbreaks and push them to the districts they
//        concern. Called day and night every 15 minutes by Vercel Schedules (vercel.json), by
//        api/warnings.js whenever the app is in use, and by .github/workflows/live-alerts.yml. Safe for anyone
//        to call: the answer is cached, and nothing is ever sent twice (liveAlerts/state).
//  POST  { token, topic, old } — a browser joins its district's channel (a web page cannot do
//        that itself; the Android app can). The token is passed to Google and not stored here.
// Env: FIREBASE_SERVICE_ACCOUNT (same as api/auth.js).
// ============================================================================
import { getMessaging } from 'firebase-admin/messaging';
import { ready, runLive } from '../lib/live-send.js';
import { isTopic } from '../lib/live-core.js';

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
    const r = await runLive('schedule', now);
    if (r.messages && r.failed === r.messages) { res.setHeader('Cache-Control', 'public, s-maxage=60'); return res.status(502).json({ error: 'PUSH_FAILED', ...r }); }
    return res.status(200).json({ at: new Date(now).toISOString(), ...r });
  } catch (e) {
    console.error('live', e.code || '', e.message);
    res.setHeader('Cache-Control', req.method === 'POST' ? 'no-store' : 'public, s-maxage=60');
    return res.status(502).json({ error: 'UNAVAILABLE' });
  }
}
