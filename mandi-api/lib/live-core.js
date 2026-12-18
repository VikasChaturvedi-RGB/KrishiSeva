// ============================================================================
// Live alerts — what to send now (used by api/live.js). Pure functions, no network.
// One message per district channel, carrying only public facts: the official warning
// or the outbreak. Which crops it hurts is worked out on the phone.
// ============================================================================
import { createRequire } from 'node:module';
import { publicClusters } from './outbreak-core.js';
const Rules = createRequire(import.meta.url)('./alerts-rules.cjs'); // copied from web_simulator by npm run build

const HOUR = 3600000, DAY = 24 * HOUR;
export const isTopic = (s) => typeof s === 'string' && /^d1_[a-z]{3,40}_[a-z]{1,40}$/.test(s);
export const isNight = (now) => { const h = new Date(now + 19800000).getUTCHours(); return h < 6 || h >= 21; }; // India time
// Same patience as the phone: fog for a week is one message, a new storm the next day is a new one
const waitFor = (kind) => (/^(storm|hail|rain)$/.test(kind) ? 20 * HOUR : 3 * DAY);

// sent = { 'topic|kind': [ms, high?1:0] }. Returns { messages: [{ topic, keys, data, ttl }], sent }
export function planWarnings(warnings, sent, now) {
  const next = {}, byTopic = new Map();
  for (const [k, v] of Object.entries(sent || {})) if (now - v[0] < 15 * DAY) next[k] = v;
  for (const w of warnings) {
    const to = Date.parse(w.to);
    if (!(to > now) || Date.parse(w.from) > now + 2 * DAY) continue;
    for (const pair of w.d) {
      const topic = Rules.topic(pair[0], pair[1]);
      if (!isTopic(topic)) continue;
      if (!byTopic.has(topic)) byTopic.set(topic, { pair, kinds: {} });
      const kinds = byTopic.get(topic).kinds;
      for (const kind of w.kinds) { // the strongest warning of each kind, then the longest
        const old = kinds[kind], high = w.sev === 'high';
        if (!old || (high && old.sev !== 'high') || (high === (old.sev === 'high') && to > Date.parse(old.to))) kinds[kind] = w;
      }
    }
  }
  const messages = [];
  for (const [topic, { pair, kinds }] of byTopic) {
    const due = Object.keys(kinds).filter((kind) => {
      const was = next[`${topic}|${kind}`];
      if (!was || now - was[0] >= waitFor(kind)) return true;
      return kinds[kind].sev === 'high' && !was[1] && kind !== 'fog'; // fog is graded for road travel
    });
    if (!due.length) continue;
    const keys = due.map((kind) => `${topic}|${kind}`);
    due.forEach((kind, i) => { next[keys[i]] = [now, kinds[kind].sev === 'high' ? 1 : 0]; });
    const w = due.map((kind) => ({ kinds: [kind], sev: kinds[kind].sev, from: kinds[kind].from, to: kinds[kind].to, d: [pair] }));
    const ttl = Math.min(DAY, Math.max(...w.map((x) => Date.parse(x.to))) - now);
    messages.push({ topic, keys, data: { t: 'wx', w: JSON.stringify(w) }, ttl });
  }
  return { messages, sent: next };
}

// An outbreak goes out once in 14 days, when 3 farmers on at least 2 networks have seen it.
// docs = outbreakAgg week documents of any states
export function planOutbreaks(docs, sent, now) {
  const next = { ...sent }, messages = [], byState = {};
  for (const d of docs) if (d && d.state) (byState[d.state] = byState[d.state] || []).push(d);
  for (const [state, list] of Object.entries(byState)) {
    for (const c of publicClusters(list, now)) {
      if (c.level !== 'ALERT') continue;
      const nets = new Set();
      for (const doc of list) for (const x of Object.values(doc.c || {})) {
        if (x.district === c.district && x.crop === c.crop && x.problem === c.problem) (x.r || []).forEach((k) => nets.add(String(k).split('.')[0]));
      }
      const topic = Rules.topic(c.district, state), key = `${topic}|${c.crop}|${c.problem}`;
      if (nets.size < 2 || !isTopic(topic) || (next[key] && now - next[key][0] < 14 * DAY)) continue;
      next[key] = [now, 1];
      messages.push({ topic, keys: [key], ttl: DAY, data: { t: 'ob', c: JSON.stringify({ id: `${c.crop}-${c.problem}`, crop: c.crop, name: c.nameEn, category: c.category, farmers: c.farmers }) } });
    }
  }
  return { messages, sent: next };
}
