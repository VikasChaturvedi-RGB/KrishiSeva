// FPO area of "मेरी खेती": who may see and change what. Tested by scripts/test_fpo.mjs.
//   fpo/{id}               the organisation with its members, schemes and notices (one read per dashboard)
//   fpoCodes/{code}        invite code → organisation
//   fpoLinks/{uid}         organisations a person belongs to
//   fpoLedger/{id}_{mid}   dealings between the organisation and one member
// Rules that must not be loosened:
//   • a farmer joins only with their own consent, and only what they ticked is stored
//   • expenses, sale money and the spray diary are never accepted, whatever the phone sends
//   • members never see each other; they get totals only from MIN_GROUP members up
//   • a dealing is never erased: it is cancelled, and both sides still see it
//   • an FPO is never deleted while money between it and a member is unsettled
// tx = { get(coll, id), set(coll, id, data), del(coll, id) }: a Firestore transaction, so all reads come first.
export const MAX = { members: 300, schemes: 40, news: 60, deals: 300, links: 4, owned: 2, crops: 10, bytes: 950000 };
export const MIN_GROUP = 5;
const FID = ['none', 'applied', 'have', 'problem'];
const SCHEME_STATE = ['want', 'applied', 'got', 'stuck'];
const DEAL = { bought: 1, received: 1, paid: -1, input: -1 }; // + the FPO owes the farmer, − the farmer owes the FPO
const NEWS = ['notice', 'meeting', 'input', 'buy'];
const KG = { q: 100, kg: 1, t: 1000 };

export class FpoError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
const fail = (status, code) => { throw new FpoError(status, code); };
const text = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000B-\u001F<>]/g, ' ').trim().slice(0, n);
const line = (v, n) => text(v, n * 2).replace(/\s+/g, ' ').slice(0, n);
const need = (v, n, min, code) => { const s = line(v, n); if (s.length < min) fail(400, code); return s; };
const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(v)) ? String(v) : '');
const amount = (v, max) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n <= max ? Math.round(n * 100) / 100 : 0; };
const crop = (v) => (/^[A-Z][A-Z0-9_]{1,39}$/.test(String(v || '')) ? String(v) : '');
const mobile = (v) => { const m = String(v || '').replace(/\D/g, '').replace(/^(91|0)(?=[6-9]\d{9}$)/, ''); return /^[6-9]\d{9}$/.test(m) ? m : ''; };
const web = (v) => { if (!v) return ''; try { const u = new URL(String(v).trim()); return u.protocol === 'https:' && !u.username && u.href.length <= 300 ? u.href : fail(400, 'BAD_URL'); } catch (e) { return fail(400, 'BAD_URL'); } };
const list = (v) => (Array.isArray(v) ? v : []);
const round = (n) => Math.round(n * 100) / 100;
export const cleanCode = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

// ---------- what a farmer shares ----------
const cleanShare = (s) => ({ mobile: !!(s && s.mobile), farm: !!(s && s.farm), harvest: !!(s && s.harvest), fid: !!(s && s.fid) });
// Only what was ticked is kept; un-ticking wipes what was stored before
function applyShare(m, body, now) {
  const share = cleanShare(body.share), x = body.snap && typeof body.snap === 'object' ? body.snap : {};
  const out = { ...m, share, snapAt: now };
  delete out.mobile; delete out.farm; delete out.harvest; delete out.plan; delete out.fid;
  if (share.mobile) { out.mobile = mobile(x.mobile); if (!out.mobile) fail(400, 'BAD_MOBILE'); }
  if (share.farm) out.farm = { acres: amount(x.acres, 10000), crops: [...new Set(list(x.crops).map(crop).filter(Boolean))].slice(0, MAX.crops) };
  if (share.harvest) {
    out.harvest = list(x.harvest).slice(0, MAX.crops).map((h) => ({ crop: crop(h && h.crop), got: amount(h && h.got, 100000), left: amount(h && h.left, 100000) })).filter((h) => h.crop && h.got);
    out.plan = list(x.plan).slice(0, MAX.crops).map((p) => ({ crop: crop(p && p.crop), q: amount(p && p.q, 100000), when: day(p && p.when) })).filter((p) => p.crop && p.q && p.when);
  }
  if (share.fid) out.fid = FID.includes(x.fid) ? x.fid : '';
  return out;
}

// ---------- dealings ----------
function dealTotals(rows) {
  const t = { n: rows.length, bal: 0, bought: 0, q: 0, wrong: 0 };
  rows.forEach((d) => {
    if (d.off) return;
    t.bal += DEAL[d.kind] * d.amount;
    if (d.kind === 'bought') { t.bought += d.amount; if (KG[d.unit]) t.q += d.qty * KG[d.unit] / 100; }
    if (d.mark === 'wrong') t.wrong++;
  });
  return { n: t.n, bal: round(t.bal), bought: round(t.bought), q: round(t.q), wrong: t.wrong };
}
const ledgerId = (id, mid) => `${id}_${mid}`;
// Members (also those who left) with money still to settle: the FPO and its books cannot be deleted then
const unsettled = (org) => org.members.filter((m) => m.led && Math.abs(m.led.bal) >= 0.01).length;

// ---------- views ----------
const isStaff = (m) => !!m && m.status === 'active' && (m.role === 'owner' || m.role === 'staff');
const farmers = (org) => org.members.filter((m) => m.status === 'active' && (m.role === 'member' || (m.share && m.share.farm)));
export function totals(org) {
  const f = farmers(org), crops = {}, fid = { none: 0, applied: 0, have: 0, problem: 0, unknown: 0 };
  const c = (k) => crops[k] || (crops[k] = { crop: k, farmers: 0, got: 0, left: 0, plan: 0, next: '' });
  let acres = 0;
  f.forEach((m) => {
    const seen = new Set(((m.farm && m.farm.crops) || []));
    acres += (m.farm && m.farm.acres) || 0;
    (m.harvest || []).forEach((h) => { c(h.crop).got += h.got; c(h.crop).left += h.left; seen.add(h.crop); });
    (m.plan || []).forEach((p) => { const x = c(p.crop); x.plan += p.q; if (!x.next || p.when < x.next) x.next = p.when; seen.add(p.crop); });
    seen.forEach((k) => { c(k).farmers++; });
    fid[m.fid || 'unknown']++;
  });
  const out = { farmers: f.length, acres: round(acres), fid, crops: Object.values(crops).map((x) => ({ ...x, got: round(x.got), left: round(x.left), plan: round(x.plan) })).sort((a, b) => b.farmers - a.farmers || b.plan - a.plan), owe: 0, due: 0, bought: 0, boughtQ: 0, wrong: 0 };
  org.members.forEach((m) => {
    const l = m.led; if (!l) return;
    if (l.bal > 0) out.owe += l.bal; else out.due -= l.bal;
    out.bought += l.bought; out.boughtQ += l.q; out.wrong += l.wrong;
  });
  ['owe', 'due', 'bought', 'boughtQ'].forEach((k) => { out[k] = round(out[k]); });
  return out;
}
const publicOrg = (o) => ({ id: o.id, name: o.name, state: o.state, district: o.district, pin: o.pin || '', po: o.po || '', block: o.block || '', reg: o.reg || '', contact: o.contact });
// Office PIN code (6 digits, first digit 1–9) with the post office and block/taluka India Post gives for it
const pinOf = (v) => (/^[1-9]\d{5}$/.test(String(v || '').trim()) ? String(v).trim() : '');
const placeOf = (b) => { const pin = pinOf(b.pin); if (b.pin && !pin) fail(400, 'BAD_PIN'); return { pin, po: pin ? line(b.po, 60) : '', block: pin ? line(b.block, 60) : '' }; };
const noUid = ({ uid, ...m }) => m;
function view(org, me, deals) {
  const mine = noUid(me);
  if (me.status !== 'active') return { role: 'pending', org: publicOrg(org), me: mine };
  const active = org.members.filter((m) => m.status === 'active');
  const team = active.filter((m) => m.role !== 'member').map((m) => ({ name: m.name, role: m.role }));
  if (isStaff(me)) {
    return {
      role: me.role, org: { ...publicOrg(org), code: org.code }, me: mine, team, totals: totals(org), schemes: org.schemes, news: org.news, deals,
      // Before approval the FPO sees only what it needs to recognise the person
      members: org.members.map((m) => (m.status === 'pending' ? { mid: m.mid, name: m.name, village: m.village, mobile: m.mobile || '', status: m.status, role: m.role, at: m.at } : noUid(m)))
    };
  }
  const t = totals(org), big = t.farmers >= MIN_GROUP;
  return {
    role: 'member', org: publicOrg(org), me: mine, team, schemes: org.schemes, news: org.news, deals,
    totals: { farmers: t.farmers, ...(big ? { acres: t.acres, bought: t.bought, boughtQ: t.boughtQ, crops: t.crops.filter((c) => c.farmers >= MIN_GROUP).map((c) => ({ crop: c.crop, farmers: c.farmers })) } : {}) }
  };
}

// ---------- operations ----------
export async function run(tx, uid, body, ctx) {
  const { now, rid, code: newCode } = ctx;
  const b = body && typeof body === 'object' ? body : {}, op = String(b.op || '');
  const today = new Date(now + 5.5 * 3600000).toISOString().slice(0, 10);
  const links = ((await tx.get('fpoLinks', uid)) || {}).list || [];
  const save = (org) => {
    if (Buffer.byteLength(JSON.stringify(org)) > MAX.bytes) fail(409, 'FPO_FULL'); // Firestore limit: 1 MiB per document
    tx.set('fpo', org.id, org);
  };
  const setLinks = (l) => (l.length ? tx.set('fpoLinks', uid, { list: l }) : tx.del('fpoLinks', uid));

  if (op === 'list') return { list: links };

  if (op === 'create') {
    if (b.agree !== true) fail(400, 'CONSENT');
    if (links.length >= MAX.links || links.filter((l) => l.owner).length >= MAX.owned) fail(409, 'TOO_MANY_FPOS');
    const contact = { name: need(b.contactName, 60, 2, 'BAD_NAME'), mobile: mobile(b.contactMobile) || fail(400, 'BAD_MOBILE') };
    const org = {
      id: rid(), code: newCode(), name: need(b.name, 90, 3, 'BAD_FPO_NAME'), state: need(b.state, 40, 2, 'BAD_PLACE'), district: need(b.district, 60, 2, 'BAD_PLACE'), ...placeOf(b), reg: line(b.reg, 40), contact,
      createdAt: now, agreedAt: now, schemes: [], news: [],
      members: [{ mid: rid(), uid, name: contact.name, village: '', role: 'owner', status: 'active', at: now, share: cleanShare(null), sch: {} }]
    };
    if (await tx.get('fpoCodes', org.code)) fail(503, 'TRY_AGAIN');
    save(org); tx.set('fpoCodes', org.code, { id: org.id });
    setLinks([...links, { id: org.id, name: org.name, owner: true }]);
    return view(org, org.members[0], []);
  }

  if (op === 'preview' || op === 'join') {
    const hit = await tx.get('fpoCodes', cleanCode(b.code) || '-'), org = hit && (await tx.get('fpo', hit.id));
    if (!org) fail(404, 'NO_SUCH_CODE');
    if (op === 'preview') return { org: { ...publicOrg(org), contact: { name: org.contact.name } }, joined: org.members.some((m) => m.uid === uid) };
    if (org.members.some((m) => m.uid === uid)) fail(409, 'ALREADY_IN');
    if (b.agree !== true) fail(400, 'CONSENT');
    if (links.length >= MAX.links) fail(409, 'TOO_MANY_FPOS');
    if (org.members.length >= MAX.members) fail(409, 'FPO_FULL');
    const me = applyShare({ mid: rid(), uid, name: need(b.name, 60, 2, 'BAD_NAME'), village: need(b.village, 60, 2, 'BAD_VILLAGE'), role: 'member', status: 'pending', at: now, consentAt: now, consentVersion: day(b.version), sch: {} }, b, now);
    org.members.push(me); save(org);
    setLinks([...links, { id: org.id, name: org.name }]);
    return view(org, me, []);
  }

  // Everything below is about one organisation the caller belongs to
  const id = /^[A-Za-z0-9]{8,40}$/.test(String(b.id || '')) ? String(b.id) : fail(400, 'BAD_ID');
  const org = await tx.get('fpo', id), me = org && org.members.find((m) => m.uid === uid);
  if (!me) { if (links.some((l) => l.id === id)) setLinks(links.filter((l) => l.id !== id)); return { gone: true }; }
  const readDeals = async (m) => list((await tx.get('fpoLedger', ledgerId(id, m.mid)) || {}).list);
  const mineNow = async () => view(org, me, await readDeals(me));
  const staff = () => { if (!isStaff(me)) fail(403, 'NOT_ALLOWED'); };
  const owner = () => { if (me.role !== 'owner') fail(403, 'NOT_ALLOWED'); };
  const target = () => org.members.find((m) => m.mid === String(b.mid || '')) || fail(404, 'NO_MEMBER');
  // Leaving wipes everything shared. If money changed hands, the name and the dealings stay in the FPO's books.
  const drop = (m) => {
    if (m.led && m.led.n) { org.members[org.members.indexOf(m)] = { mid: m.mid, uid: null, name: m.name, village: '', role: 'member', status: 'left', at: m.at, leftAt: now, sch: {}, led: m.led }; }
    else org.members.splice(org.members.indexOf(m), 1);
  };

  if (op === 'get') return mineNow();

  if (op === 'share') {
    const i = org.members.indexOf(me), deals = await readDeals(me);
    const next = applyShare({ ...me, ...(b.name ? { name: need(b.name, 60, 2, 'BAD_NAME') } : {}), ...(b.village ? { village: need(b.village, 60, 2, 'BAD_VILLAGE') } : {}) }, b, now);
    org.members[i] = next; save(org);
    return view(org, next, deals);
  }
  if (op === 'leave') {
    if (me.role === 'owner') fail(409, 'OWNER_CANNOT_LEAVE');
    drop(me); save(org); setLinks(links.filter((l) => l.id !== id));
    return { gone: true };
  }
  if (me.status !== 'active') fail(403, 'NOT_ALLOWED');

  if (op === 'deals') { const m = target(); if (m !== me) staff(); return { mid: m.mid, deals: await readDeals(m) }; }

  if (op === 'member') {
    staff();
    const m = target(), what = String(b.what || '');
    const theirs = m.uid ? ((await tx.get('fpoLinks', m.uid)) || {}).list || [] : [], deals = await readDeals(me);
    if (what === 'approve') { if (m.status !== 'pending') fail(409, 'NOT_PENDING'); m.status = 'active'; m.approvedAt = now; }
    else if (what === 'remove') {
      if (m === me || m.role === 'owner') fail(403, 'NOT_ALLOWED');
      if (m.role === 'staff') owner();
      if (m.status === 'left') {
        if (m.led && m.led.bal) fail(409, 'BALANCE_LEFT'); // unsettled money is not wiped
        org.members.splice(org.members.indexOf(m), 1); tx.del('fpoLedger', ledgerId(id, m.mid));
      } else {
        const rest = theirs.filter((l) => l.id !== id);
        if (rest.length) tx.set('fpoLinks', m.uid, { list: rest }); else tx.del('fpoLinks', m.uid);
        drop(m);
      }
    } else if (what === 'staff' || what === 'unstaff' || what === 'owner') {
      owner();
      if (m === me || m.status !== 'active') fail(403, 'NOT_ALLOWED');
      if (what === 'owner') {
        m.role = 'owner'; me.role = 'staff';
        tx.set('fpoLinks', m.uid, { list: theirs.map((l) => (l.id === id ? { ...l, owner: true } : l)) });
        setLinks(links.map((l) => (l.id === id ? { id: l.id, name: l.name } : l)));
      } else m.role = what === 'staff' ? 'staff' : 'member';
    } else fail(400, 'BAD_OP');
    save(org);
    return view(org, me, deals);
  }

  if (op === 'org') {
    staff();
    const deals = await readDeals(me);
    if (b.newCode === true) {
      const c = newCode(); if (await tx.get('fpoCodes', c)) fail(503, 'TRY_AGAIN');
      tx.del('fpoCodes', org.code); org.code = c; tx.set('fpoCodes', c, { id });
    } else {
      org.name = need(b.name, 90, 3, 'BAD_FPO_NAME'); org.state = need(b.state, 40, 2, 'BAD_PLACE'); org.district = need(b.district, 60, 2, 'BAD_PLACE'); if ('pin' in b) Object.assign(org, placeOf(b)); org.reg = line(b.reg, 40);
      org.contact = { name: need(b.contactName, 60, 2, 'BAD_NAME'), mobile: mobile(b.contactMobile) || fail(400, 'BAD_MOBILE') };
    }
    save(org);
    return view(org, me, deals);
  }

  // Schemes and notices: managers add, change and delete; members read
  if (op === 'scheme-save' || op === 'news-save') {
    staff();
    const S = op === 'scheme-save', key = S ? 'schemes' : 'news', deals = await readDeals(me);
    const old = b.itemId ? org[key].find((x) => x.id === String(b.itemId)) || fail(404, 'NO_ITEM') : null;
    if (!old && org[key].length >= MAX[key]) fail(409, S ? 'TOO_MANY_SCHEMES' : 'TOO_MANY_NEWS');
    const last = day(b.last);
    const item = S
      ? { title: need(b.title, 120, 3, 'BAD_TITLE'), benefit: text(b.benefit, 300), who: text(b.who, 300), docs: line(b.docs, 200), last, url: web(b.url), open: b.open !== false }
      : { title: need(b.title, 120, 3, 'BAD_TITLE'), kind: NEWS.includes(b.kind) ? b.kind : 'notice', body: text(b.body, 500), on: day(b.on) };
    const row = { ...item, id: old ? old.id : rid(), at: old ? old.at : now, by: me.name, ...(old ? { edited: now } : {}) };
    if (old) org[key][org[key].indexOf(old)] = row; else org[key].unshift(row);
    save(org);
    return view(org, me, deals);
  }
  if (op === 'scheme-del' || op === 'news-del') {
    staff();
    const key = op === 'scheme-del' ? 'schemes' : 'news', deals = await readDeals(me), i = org[key].findIndex((x) => x.id === String(b.itemId));
    if (i < 0) fail(404, 'NO_ITEM');
    org[key].splice(i, 1);
    if (key === 'schemes') org.members.forEach((m) => { if (m.sch) delete m.sch[String(b.itemId)]; });
    save(org);
    return view(org, me, deals);
  }
  // A member says where they stand; a manager can update it for them
  if (op === 'scheme-state') {
    const m = b.mid ? target() : me, deals = await readDeals(me);
    if (m !== me) staff();
    if (m.status !== 'active') fail(403, 'NOT_ALLOWED');
    const sid = String(b.itemId || ''); if (!org.schemes.some((s) => s.id === sid)) fail(404, 'NO_ITEM');
    m.sch = m.sch || {};
    if (!b.state) delete m.sch[sid];
    else if (SCHEME_STATE.includes(b.state)) m.sch[sid] = { s: b.state, at: now, by: m === me ? 'me' : 'fpo' };
    else fail(400, 'BAD_STATE');
    save(org);
    return view(org, me, deals);
  }

  if (op === 'deal-save' || op === 'deal-cancel' || op === 'deal-mark') {
    const m = target(), rows = await readDeals(m), mine = m === me ? rows : await readDeals(me);
    const old = b.itemId ? rows.find((d) => d.id === String(b.itemId)) || fail(404, 'NO_ITEM') : null;
    if (old && old.off) fail(409, 'CANCELLED');
    if (op === 'deal-mark') {
      if (m !== me || !old) fail(403, 'NOT_ALLOWED'); // only the farmer can say whether it is right
      if (!['ok', 'wrong'].includes(b.mark)) fail(400, 'BAD_STATE');
      old.mark = b.mark; old.markNote = b.mark === 'wrong' ? line(b.note, 140) : ''; old.markAt = now;
    } else {
      staff();
      if (op === 'deal-cancel') { if (!old) fail(404, 'NO_ITEM'); old.off = now; old.offBy = me.name; }
      else {
        if (!old && m.status !== 'active' && m.status !== 'left') fail(403, 'NOT_ALLOWED');
        if (!old && rows.length >= MAX.deals) fail(409, 'TOO_MANY_DEALS');
        const kind = Object.keys(DEAL).includes(b.kind) ? b.kind : fail(400, 'BAD_KIND'), date = day(b.date);
        if (!date || date > today) fail(400, 'BAD_DATE');
        const amt = amount(b.amount, 10000000) || fail(400, 'BAD_AMOUNT');
        const d = { id: old ? old.id : rid(), date, kind, amount: amt, note: line(b.note, 140), by: me.name, at: old ? old.at : now, ...(old ? { edited: now, was: old.amount } : {}) };
        if (kind === 'bought') { d.crop = crop(b.crop) || fail(400, 'BAD_CROP'); d.qty = amount(b.qty, 100000) || fail(400, 'BAD_QTY'); d.unit = ['q', 'kg', 't', 'nos'].includes(b.unit) ? b.unit : 'q'; }
        if (old) rows[rows.indexOf(old)] = d; else rows.push(d); // a changed entry has to be checked by the farmer again
      }
    }
    rows.sort((p, q) => (p.date === q.date ? q.at - p.at : p.date < q.date ? 1 : -1));
    m.led = dealTotals(rows);
    tx.set('fpoLedger', ledgerId(id, m.mid), { fpo: id, mid: m.mid, list: rows });
    save(org);
    return { ...view(org, me, mine), ledger: { mid: m.mid, deals: rows } };
  }

  if (op === 'delete') {
    owner();
    if (b.confirm !== 'DELETE') fail(400, 'NOT_CONFIRMED');
    if (unsettled(org)) fail(409, 'FPO_UNSETTLED');
    wipe(tx, org); setLinks(links.filter((l) => l.id !== id));
    return { gone: true };
  }
  return fail(400, 'BAD_OP');
}

function wipe(tx, org) {
  org.members.forEach((m) => { if (m.led) tx.del('fpoLedger', ledgerId(org.id, m.mid)); });
  tx.del('fpoCodes', org.code); tx.del('fpo', org.id);
}

// The account is being deleted. The FPO keeps amounts and dates of past dealings, without the person.
// An owner's FPO passes to its first other manager; with none, the FPO is deleted.
export async function forgetPerson(tx, uid) {
  const links = ((await tx.get('fpoLinks', uid)) || {}).list || [], found = [];
  for (const l of links) {
    const org = await tx.get('fpo', l.id), me = org && org.members.find((m) => m.uid === uid);
    if (!me) continue;
    const next = me.role === 'owner' ? org.members.find((m) => m.role === 'staff' && m.status === 'active' && m.uid) : null;
    // The only manager cannot take the members' books away with their account: settle first, or make someone a manager
    if (me.role === 'owner' && !next && unsettled(org)) fail(409, 'FPO_UNSETTLED');
    found.push({ org, me, next, led: await tx.get('fpoLedger', ledgerId(org.id, me.mid)), nextLinks: next ? ((await tx.get('fpoLinks', next.uid)) || {}).list || [] : null });
  }
  for (const { org, me, next, led, nextLinks } of found) {
    if (me.role === 'owner' && !next) { wipe(tx, org); continue; }
    const i = org.members.indexOf(me), old = me.name;
    if (led) {
      tx.set('fpoLedger', ledgerId(org.id, me.mid), { ...led, list: led.list.map((d) => ({ ...d, note: '', markNote: '' })) });
      org.members[i] = { mid: me.mid, uid: null, name: '', village: '', role: 'member', status: 'left', at: me.at, sch: {}, led: me.led };
    } else org.members.splice(i, 1);
    if (me.role !== 'member') [...org.schemes, ...org.news].forEach((x) => { if (x.by === old) x.by = ''; });
    if (next) {
      next.role = 'owner';
      if (org.contact.name === old) org.contact = { name: next.name, mobile: next.mobile || '' };
      tx.set('fpoLinks', next.uid, { list: nextLinks.map((l) => (l.id === org.id ? { ...l, owner: true } : l)) });
    }
    tx.set('fpo', org.id, org);
  }
  if (links.length) tx.del('fpoLinks', uid);
}

// Right of access: the person's own record in each FPO, never other members'
export async function personData(tx, uid) {
  const out = [];
  for (const l of ((await tx.get('fpoLinks', uid)) || {}).list || []) {
    const org = await tx.get('fpo', l.id), me = org && org.members.find((m) => m.uid === uid);
    if (me) out.push({ organisation: publicOrg(org), myRecord: noUid(me), dealings: list((await tx.get('fpoLedger', ledgerId(l.id, me.mid)) || {}).list) });
  }
  return out;
}
