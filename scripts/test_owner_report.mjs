// node scripts/test_owner_report.mjs — access rule and counting of the owner's user report
import assert from 'node:assert/strict';
import { isOwner, buildReport, NO_STATE } from '../mandi-api/lib/report-core.js';

const now = Date.parse('2026-12-19T12:00:00Z'), D = 86400000;
const good = { email: 'Owner@Example.com', email_verified: true, auth_time: now / 1000 - 60, firebase: { sign_in_provider: 'google.com' } };
const own = (t, e = 'owner@example.com') => isOwner(t, e, now);
assert.equal(own(good), true);
assert.equal(own({ ...good, firebase: { sign_in_provider: 'custom' } }), false, 'MPIN / passkey session');
assert.equal(own({ ...good, firebase: { sign_in_provider: 'password' } }), false);
assert.equal(own({ ...good, email_verified: false }), false, 'unverified email');
assert.equal(own({ ...good, email: 'other@example.com' }), false);
assert.equal(own({ ...good, auth_time: now / 1000 - 13 * 3600 }), false, 'old sign-in');
assert.equal(own({ ...good, email: '' }, ''), false, 'owner not configured');
assert.equal(own(null), false);

const u = (uid, created, active, x = {}) => ({ uid, email: '', hasIdentity: false, createdAt: now - created * D, lastActive: now - active * D, ...x });
const r = buildReport({
  now, ownerEmail: 'owner@example.com',
  users: [u('a', 300, 2), u('b', 300, 40), u('c', 300, 200), u('d', 10, 10), u('e', 100, 100),
    u('own', 5, 1, { email: 'owner@example.com', hasIdentity: true }), u('t', 5, 1, { email: 'mpin.test1@mridak.com', hasIdentity: true }), u('anon', 5, 1)],
  profiles: new Map([['a', { state: 'Bihar' }], ['b', { state: 'Bihar ' }], ['c', { state: 'Punjab' }], ['e', { state: 'Punjab', updatedAt: now - 20 * D }]]),
  mpinUids: new Set(['d'])
});
assert.deepEqual(r.total, { registered: 5, active7: 1, active30: 3, inactive30: 2, active6m: 4, inactive6m: 1 });
assert.deepEqual(r.excluded, { owner: 1, test: 1, guest: 1 });
assert.deepEqual(r.states.map((s) => [s.state, s.registered, s.active30, s.inactive30, s.active6m, s.inactive6m]),
  [['Bihar', 2, 1, 1, 2, 0], ['Punjab', 2, 1, 1, 1, 1], [NO_STATE, 1, 1, 0, 1, 0]]);
for (const list of [r.states, r.months]) for (const k of Object.keys(r.total)) assert.equal(list.reduce((n, x) => n + x[k], 0), r.total[k], k);
assert.ok(!/@|"uid"/.test(JSON.stringify(r)), 'no identities in the output');
console.log('✅ owner report: access rule and counts');
