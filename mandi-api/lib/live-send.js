// ============================================================================
// Live alerts — look for something new and push it (used by api/live.js and api/warnings.js)
// Nothing is ever sent twice: Firestore liveAlerts/state remembers what went out.
// ============================================================================
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { readWarnings } from './warnings-feed.js';
import { planWarnings, planOutbreaks, isNight } from './live-core.js';
import { weekOf } from './outbreak-core.js';

export function ready() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return false;
  if (!getApps().length) { const sa = JSON.parse(raw); initializeApp({ credential: cert(sa), projectId: sa.project_id }); }
  return true;
}

// by = who asked, for the log. Looks at most every 3 minutes, however many ask.
export async function runLive(by, now = Date.now()) {
  if (!ready()) return { skipped: 'NOT_CONFIGURED' };
  if (isNight(now)) return { skipped: 'night' }; // warnings still in force go out at 6
  const db = getFirestore(), ref = db.collection('liveAlerts').doc('state');
  const { warnings, failed } = await readWarnings(now, 15000);
  // Claim first, then send: two runs at the same moment never send the same thing twice
  const messages = await db.runTransaction(async (tx) => {
    const doc = (await tx.get(ref)).data() || {};
    if (now - (doc.checkedAt || 0) < 3 * 60000) return null;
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
  if (!messages) return { skipped: 'just checked' };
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
  console.log(`live check by ${by}: ${messages.length} messages, ${lost.length} failed`);
  return { messages: messages.length, failed: lost.length, unread: failed };
}
