// Owner's user report: who may open it, and the counting. Pure functions (no network),
// tested by scripts/test_owner_report.mjs.
const DAY = 86400000;
export const WINDOWS = { d7: 7 * DAY, d30: 30 * DAY, m6: 183 * DAY };
const MAX_LOGIN_AGE_S = 12 * 3600;
const TEST_EMAIL = /^mpin\.test\d*@mridak\.com$/;
export const NO_STATE = 'State not given';

// Only a fresh Google sign-in with the owner's verified address. An MPIN, passkey or password
// session is refused even on the owner's own account: a 4-digit MPIN must never open this, and
// MPIN sign-up accepts any email address without checking it.
export function isOwner(token, ownerEmail, nowMs) {
  const want = String(ownerEmail || '').trim().toLowerCase();
  if (!want || !token) return false;
  return token.email_verified === true
    && String(token.email || '').toLowerCase() === want
    && !!token.firebase && token.firebase.sign_in_provider === 'google.com'
    && nowMs / 1000 - Number(token.auth_time || 0) < MAX_LOGIN_AGE_S;
}

const empty = () => ({ registered: 0, active7: 0, active30: 0, inactive30: 0, active6m: 0, inactive6m: 0 });
function add(row, age) {
  row.registered++;
  if (age < WINDOWS.d7) row.active7++;
  if (age < WINDOWS.d30) row.active30++; else row.inactive30++;
  if (age < WINDOWS.m6) row.active6m++; else row.inactive6m++;
}
const istMonth = (ms) => new Date(ms + 19800000).toISOString().slice(0, 7);

// users: [{ uid, email, hasIdentity, createdAt, lastActive }] (ms)
// profiles: Map uid → { state, updatedAt }; mpinUids: Set of uids that have set an MPIN
export function buildReport({ users, profiles, mpinUids, ownerEmail, now }) {
  const owner = String(ownerEmail || '').trim().toLowerCase();
  const total = empty(), states = new Map(), months = new Map();
  const excluded = { owner: 0, test: 0, guest: 0 };
  for (const u of users) {
    const email = String(u.email || '').toLowerCase();
    if (owner && email === owner) { excluded.owner++; continue; }
    if (TEST_EMAIL.test(email)) { excluded.test++; continue; }
    const p = profiles.get(u.uid);
    if (!u.hasIdentity && !p && !mpinUids.has(u.uid)) { excluded.guest++; continue; }
    const last = Math.max(u.createdAt || 0, u.lastActive || 0, (p && p.updatedAt) || 0);
    const age = now - last;
    const state = String((p && p.state) || '').trim() || NO_STATE;
    const month = istMonth(u.createdAt || now);
    if (!states.has(state)) states.set(state, empty());
    if (!months.has(month)) months.set(month, empty());
    add(total, age); add(states.get(state), age); add(months.get(month), age);
  }
  const rows = (m, key) => [...m].map(([k, v]) => ({ [key]: k, ...v }));
  return {
    generatedAt: new Date(now).toISOString(), total, excluded,
    states: rows(states, 'state').sort((a, b) => (a.state === NO_STATE) - (b.state === NO_STATE) || b.registered - a.registered || a.state.localeCompare(b.state)),
    months: rows(months, 'month').sort((a, b) => b.month.localeCompare(a.month))
  };
}
