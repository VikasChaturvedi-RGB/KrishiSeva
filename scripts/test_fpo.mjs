// node scripts/test_fpo.mjs — who may see and change what in the FPO area
import assert from 'node:assert/strict';
import { run, forgetPerson, personData, MIN_GROUP } from '../mandi-api/lib/fpo-core.js';

const db = new Map(); let n = 0, wrote = false;
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
// Like Firestore: nothing is saved when the operation fails, and a read after a write is an error
async function txn(fn) {
  const out = new Map(); wrote = false;
  const r = await fn({
    get: async (c, id) => { assert.ok(!wrote, `read of ${c} after a write`); return clone(db.get(c + '/' + id)); },
    set: (c, id, d) => { wrote = true; assert.ok(!JSON.stringify(d, (k, v) => (v === undefined ? '__undef' : v)).includes('__undef'), 'undefined value'); out.set(c + '/' + id, clone(d)); },
    del: (c, id) => { wrote = true; out.set(c + '/' + id, null); }
  });
  out.forEach((v, k) => (v === null ? db.delete(k) : db.set(k, v)));
  return clone(r);
}
const NOW = Date.parse('2026-12-28T06:00:00Z');
const go = (uid, op, x = {}) => txn((t) => run(t, uid, { op, ...x }, { now: NOW + ++n, rid: () => 'id' + String(++n).padStart(10, '0'), code: () => 'CODE' + ++n }));
const no = (p, code) => assert.rejects(p, (e) => { assert.equal(e.code, code); return true; });
const orgIn = { name: 'नर्मदा किसान उत्पादक कंपनी', state: 'Madhya Pradesh', district: 'Sehore', contactName: 'राम', contactMobile: '9876543210', agree: true };
const all = { mobile: true, farm: true, harvest: true, fid: true };
const snap = { mobile: '9123456789', acres: 4, crops: ['WHEAT', 'SOYBEAN', 'bad<'], harvest: [{ crop: 'SOYBEAN', got: 20, left: 5, income: 99999 }], plan: [{ crop: 'WHEAT', q: 60, when: '2027-04-10' }], fid: 'problem', expenses: [{ amountInr: 777 }], sprayDiary: ['secret'] };
const person = { name: 'सीता', village: 'बुधनी', agree: true };

// create, preview, join
await no(go('own', 'create', { ...orgIn, agree: false }), 'CONSENT');
await no(go('own', 'create', { ...orgIn, contactMobile: '123' }), 'BAD_MOBILE');
await no(go('own', 'create', { ...orgIn, pin: '12345' }), 'BAD_PIN');
let v = await go('own', 'create', { ...orgIn, pin: '466001', po: 'Sehore<b>', block: 'Sehore' });
assert.equal(v.org.pin, '466001'); assert.equal(v.org.block, 'Sehore'); assert.ok(!v.org.po.includes('<'), 'post office text is cleaned');
await go('own', 'org', { id: v.org.id, ...orgIn });
assert.equal((await go('own', 'get', { id: v.org.id })).org.pin, '466001', 'an older app that sends no PIN keeps the saved one');
v = await go('own', 'get', { id: v.org.id });
const id = v.org.id, code = v.org.code, ownerMid = v.me.mid;
assert.equal(v.role, 'owner');
let p = await go('sita', 'preview', { code: code.toLowerCase() });
assert.ok(!JSON.stringify(p).includes('9876543210'), 'preview does not hand out the mobile number');
await no(go('sita', 'preview', { code: 'NOPE' }), 'NO_SUCH_CODE');
await no(go('sita', 'join', { code, ...person, agree: false, share: all, snap }), 'CONSENT');
v = await go('sita', 'join', { code, ...person, share: all, snap });
assert.equal(v.role, 'pending'); const sita = v.me.mid;
await no(go('sita', 'join', { code, ...person, share: all, snap }), 'ALREADY_IN');
const raw = JSON.stringify([...db.values()]);
for (const bad of ['99999', '777', 'secret', 'bad<']) assert.ok(!raw.includes(bad), bad + ' must never be stored');

// before approval
await no(go('sita', 'deals', { id, mid: sita }), 'NOT_ALLOWED');
v = await go('own', 'get', { id });
assert.deepEqual(Object.keys(v.members[1]).sort(), ['at', 'mid', 'mobile', 'name', 'role', 'status', 'village']);
assert.equal(v.totals.acres, 0, 'pending members are not counted');
assert.ok(!JSON.stringify(v).includes('"uid"'));

// outsiders get nothing
for (const op of ['get', 'org', 'member', 'scheme-save', 'deal-save', 'deals', 'delete']) assert.deepEqual(await go('stranger', op, { id, mid: sita, confirm: 'DELETE' }), { gone: true });

// approval, totals
v = await go('own', 'member', { id, mid: sita, what: 'approve' });
assert.deepEqual([v.totals.farmers, v.totals.acres, v.totals.fid.problem], [1, 4, 1]);
assert.deepEqual(v.totals.crops.find((c) => c.crop === 'WHEAT'), { crop: 'WHEAT', farmers: 1, got: 0, left: 0, plan: 60, next: '2027-04-10' });

// a member cannot act as a manager
for (const [op, x] of [['org', orgIn], ['member', { mid: ownerMid, what: 'remove' }], ['member', { mid: sita, what: 'staff' }], ['scheme-save', { title: 'abcd' }], ['scheme-del', { itemId: 'x' }], ['news-save', { title: 'abcd' }], ['deal-save', { mid: sita, kind: 'paid', amount: 5, date: '2026-12-01' }], ['deals', { mid: ownerMid }], ['delete', { confirm: 'DELETE' }]]) await no(go('sita', op, { id, ...x }), 'NOT_ALLOWED');

// schemes: add, change, delete, and where each member stands
await no(go('own', 'scheme-save', { id, title: 'ड्रिप अनुदान', url: 'javascript:alert(1)' }), 'BAD_URL');
await no(go('own', 'scheme-save', { id, title: 'ड्रिप अनुदान', url: 'http://x.in' }), 'BAD_URL');
v = await go('own', 'scheme-save', { id, title: 'ड्रिप अनुदान', benefit: '55% तक', last: '2027-01-31', url: 'https://example.gov.in/a' });
const sid = v.schemes[0].id;
v = await go('sita', 'scheme-state', { id, itemId: sid, state: 'applied' });
assert.equal(v.me.sch[sid].by, 'me');
await no(go('sita', 'scheme-state', { id, itemId: sid, state: 'got', mid: ownerMid }), 'NOT_ALLOWED');
v = await go('own', 'scheme-state', { id, itemId: sid, state: 'got', mid: sita });
assert.deepEqual([v.members[1].sch[sid].s, v.members[1].sch[sid].by], ['got', 'fpo']);
v = await go('own', 'scheme-save', { id, itemId: sid, title: 'ड्रिप सिंचाई अनुदान' });
assert.deepEqual([v.schemes.length, v.schemes[0].title, v.schemes[0].id], [1, 'ड्रिप सिंचाई अनुदान', sid]);
v = await go('own', 'scheme-del', { id, itemId: sid });
assert.equal(v.schemes.length, 0); assert.deepEqual(v.members[1].sch, {});

// notices
v = await go('own', 'news-save', { id, title: 'बैठक रविवार', kind: 'meeting', on: '2027-01-03' });
assert.equal((await go('sita', 'get', { id })).news[0].kind, 'meeting');
await go('own', 'news-del', { id, itemId: v.news[0].id });

// dealings: both see them, only the farmer marks them, nothing is erased
const deal = (x) => go('own', 'deal-save', { id, mid: sita, date: '2026-12-20', ...x });
await no(deal({ kind: 'paid', amount: 5, date: '2027-01-20' }), 'BAD_DATE');
await no(deal({ kind: 'bought', amount: 5 }), 'BAD_CROP');
v = await deal({ kind: 'bought', crop: 'SOYBEAN', qty: 500, unit: 'kg', amount: 25000 });
const d1 = v.ledger.deals[0].id;
await deal({ kind: 'paid', amount: 10000 }); v = await deal({ kind: 'input', amount: 3000, note: 'बीज' });
assert.deepEqual([v.totals.owe, v.totals.due, v.totals.boughtQ], [12000, 0, 5]);
assert.equal((await go('sita', 'get', { id })).deals.length, 3);
await no(go('own', 'deal-mark', { id, mid: sita, itemId: d1, mark: 'ok' }), 'NOT_ALLOWED');
v = await go('sita', 'deal-mark', { id, mid: sita, itemId: d1, mark: 'wrong', note: 'भाव कम लिखा' });
assert.equal(v.me.led.wrong, 1);
v = await deal({ itemId: d1, kind: 'bought', crop: 'SOYBEAN', qty: 5, amount: 26000 });
assert.deepEqual([v.totals.wrong, v.totals.owe, v.ledger.deals.find((d) => d.id === d1).was], [0, 13000, 25000]);
v = await go('own', 'deal-cancel', { id, mid: sita, itemId: d1 });
assert.deepEqual([v.ledger.deals.length, v.totals.owe, v.totals.due], [3, 0, 13000]);
await no(deal({ itemId: d1, kind: 'paid', amount: 1 }), 'CANCELLED');

// un-ticking wipes what was stored
v = await go('sita', 'share', { id, share: { farm: true }, snap });
assert.ok(!('mobile' in v.me) && !('harvest' in v.me) && !('plan' in v.me) && !('fid' in v.me) && v.me.farm.acres === 4);
assert.ok(!JSON.stringify(db.get('fpo/' + id)).includes('9123456789'));

// members see totals only from MIN_GROUP farmers up, and never another member
v = await go('sita', 'get', { id });
assert.ok(!('acres' in v.totals) && !('members' in v) && !('code' in v.org));
const mids = [];
for (let i = 0; i < MIN_GROUP; i++) { mids.push((await go('f' + i, 'join', { code, name: 'गुप्तनाम' + i, village: 'गाँव', agree: true, share: all, snap })).me.mid); await go('own', 'member', { id, mid: mids[i], what: 'approve' }); }
v = await go('sita', 'get', { id });
assert.equal(v.totals.acres, 24); assert.ok(!JSON.stringify(v).includes('गुप्तनाम'));

// managers and ownership
await go('own', 'member', { id, mid: mids[0], what: 'staff' });
await go('f0', 'news-save', { id, title: 'नया भाव' });
await no(go('f0', 'member', { id, mid: mids[1], what: 'staff' }), 'NOT_ALLOWED');
await no(go('f0', 'member', { id, mid: ownerMid, what: 'remove' }), 'NOT_ALLOWED');
await no(go('f0', 'delete', { id, confirm: 'DELETE' }), 'NOT_ALLOWED');
await no(go('own', 'leave', { id }), 'OWNER_CANNOT_LEAVE');

// new invite code: the old one stops working
v = await go('own', 'org', { id, newCode: true });
await no(go('x', 'preview', { code }), 'NO_SUCH_CODE'); await go('x', 'preview', { code: v.org.code });

// leaving: shared details go, dealings stay in the FPO's books
await go('sita', 'leave', { id });
let rec = db.get('fpo/' + id).members.find((m) => m.mid === sita);
assert.deepEqual([rec.status, rec.uid, rec.farm, rec.name], ['left', null, undefined, 'सीता']);
assert.deepEqual(await go('sita', 'get', { id }), { gone: true }); assert.ok(!db.has('fpoLinks/sita'));
await no(go('own', 'member', { id, mid: sita, what: 'remove' }), 'BALANCE_LEFT');
await go('f1', 'leave', { id });
assert.ok(!db.get('fpo/' + id).members.some((m) => m.mid === mids[1]), 'no dealings: nothing stays');

// data download and account deletion
await go('own', 'deal-save', { id, mid: mids[2], kind: 'paid', amount: 50, date: '2026-12-01', note: 'निजी' });
const mine = await txn((t) => personData(t, 'f2'));
assert.equal(mine[0].dealings.length, 1); assert.ok(!JSON.stringify(mine).includes('गुप्तनाम3'));
await txn((t) => forgetPerson(t, 'f2'));
assert.ok(!/गुप्तनाम2|निजी|"f2"/.test(JSON.stringify([...db])));
await txn((t) => forgetPerson(t, 'own'));
v = await go('f0', 'get', { id });
assert.equal(v.role, 'owner'); assert.equal(v.org.contact.name, 'गुप्तनाम0');
// the only manager cannot delete the FPO, or their account, while members' money is unsettled
await no(go('f0', 'delete', { id, confirm: 'DELETE' }), 'FPO_UNSETTLED');
await no(txn((t) => forgetPerson(t, 'f0')), 'FPO_UNSETTLED');
assert.ok(db.has('fpo/' + id) && db.has('fpoLinks/f0'), 'nothing changed when refused');
for (const m of db.get('fpo/' + id).members) if (m.led && m.led.bal) await go('f0', 'deal-save', { id, mid: m.mid, kind: m.led.bal > 0 ? 'paid' : 'received', amount: Math.abs(m.led.bal), date: '2026-12-27', note: 'हिसाब बराबर' });
assert.ok(db.get('fpo/' + id).members.every((m) => !m.led || !m.led.bal), 'all settled');
await txn((t) => forgetPerson(t, 'f0'));
assert.ok(!db.has('fpo/' + id) && ![...db.keys()].some((k) => /^fpo(Ledger|Codes)/.test(k)), 'no manager left: the FPO and its books are gone');
assert.deepEqual(await go('f3', 'get', { id }), { gone: true });

console.log('✓ FPO rules');
