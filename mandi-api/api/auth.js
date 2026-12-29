// ============================================================================
// POST /api/auth?a=<action>   — Mridak sign-in helper (Vercel, Mumbai)
// ----------------------------------------------------------------------------
// The app is on Firebase's free Spark plan, which has no server code. This one
// function does the parts that need a server, then hands the app a Firebase
// custom token (signInWithCustomToken), so every method ends in the same
// Firebase user:
//   status                      → which methods are configured
//   email-send / email-verify   → 6-digit code by email (Brevo or Resend)
//   mpin-has / mpin-set         → set or check the farmer's 4-digit MPIN (needs Firebase ID token)
//   mpin-signup                 → new account from mobile + MPIN, email optional (no code)
//   mpin-login                  → mobile number or email + MPIN (5 wrong tries → 15 min lock)
//   reset-send / reset-verify   → forgotten MPIN: 6-digit code to the account's own email, then a new MPIN
//   mail-add-send / mail-add-verify → add an email to an account made with a mobile number only (needs Firebase ID token)
//   passkey-reg-options / passkey-reg-verify     → add a passkey (needs Firebase ID token)
//   passkey-login-options / passkey-login-verify → sign in with a passkey
//   backup-sync                 → store and return the farmer's expenses, scans, soil card (needs Firebase ID token)
//   account-delete              → erase the account and everything stored for it (needs Firebase ID token)
//   privacy-get / privacy-set   → DPDP consent record (version, time, 18+), its withdrawal log, and the farmer's nominee (needs Firebase ID token)
//   fpo                         → FPO area of मेरी खेती, body.op says what (lib/fpo-core.js holds the rules; needs Firebase ID token)
//   account-data                → DPDP right of access: everything stored for this account, in one file (needs Firebase ID token)
//
// Env: FIREBASE_SERVICE_ACCOUNT (JSON key), AUTH_SECRET (random, ≥32 chars),
//      BREVO_API_KEY or RESEND_API_KEY, EMAIL_FROM ("Mridak <otp@mridak.com>").
// Data lives in admin-only Firestore collections (client rules deny them):
//   authMpin/{uid}, authIds/{hmac(id)}, authPasskeys/{credentialId}, authEmailOtps/{hmac(email)}, farmBackup/{uid}, privacy/{uid},
//   fpo/{id}, fpoCodes/{code}, fpoLinks/{uid}, fpoLedger/{id}_{mid}
// ============================================================================
import crypto from 'node:crypto';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse
} from '@simplewebauthn/server';
import { mergeBackup } from '../lib/backup-core.js';
import { run as fpoRun, forgetPerson, personData, FpoError } from '../lib/fpo-core.js';

const ALLOWED_ORIGINS = [
  'https://mridak.com', 'https://www.mridak.com', 'https://kris-seva.web.app', 'https://kris-seva.firebaseapp.com',
  'https://appassets.androidplatform.net', 'http://localhost:4173', 'http://localhost:5000'
];
const MPIN_MAX_FAILS = 5;
const MPIN_LOCK_MS = 15 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_TRIES = 5;
const OTP_RESEND_MS = 30 * 1000;
const OTP_PER_HOUR = 5;
const BACKUP_PER_HOUR = 40; // per farmer
const FPO_PER_HOUR = { read: 240, write: 200, code: 20 }; // per person; "code" = trying invite codes, joining, creating

// ---------- setup ----------
let adminReady = null;
function admin() {
  if (adminReady) return adminReady;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const sa = JSON.parse(raw);
  if (!getApps().length) initializeApp({ credential: cert(sa), projectId: sa.project_id });
  adminReady = { auth: getAuth(), db: getFirestore() };
  return adminReady;
}
const secret = () => process.env.AUTH_SECRET || '';
const emailConfigured = () => !!((process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) && process.env.EMAIL_FROM);
const hmac = (s) => crypto.createHmac('sha256', secret()).update(String(s)).digest('hex');

// Per-IP limits stop bots hammering login / sign-up. The IP is stored only as a keyed hash.
const IP_LIMITS = { all: 60, 'mpin-signup': 5, 'email-send': 5, 'reset-send': 20, 'mail-add-send': 10 }; // per hour
const clientIp = (req) => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
async function ipLimit(a, req, action) {
  const hour = Math.floor(Date.now() / 3600000);
  const ipKey = hmac('auth-ip:' + clientIp(req)).slice(0, 32);
  const buckets = [['all', IP_LIMITS.all]];
  if (IP_LIMITS[action]) buckets.push([action, IP_LIMITS[action]]);
  for (const [name, max] of buckets) {
    const ref = a.db.collection('authRate').doc(`${ipKey}_${name}_${hour}`);
    const n = await a.db.runTransaction(async (t) => {
      const cur = ((await t.get(ref)).data() || {}).n || 0;
      if (cur < max) t.set(ref, { n: cur + 1, expiresAt: (hour + 2) * 3600000 });
      return cur;
    });
    if (n >= max) fail(429, 'TOO_MANY_REQUESTS');
  }
}

class HttpError extends Error { constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra; } }
const fail = (status, code, extra) => { throw new HttpError(status, code, extra); };

// Short-lived signed tokens carry WebAuthn challenges, so nothing has to be stored between calls
function sign(obj) {
  const body = Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${body}.${hmac('tok:' + body)}`;
}
function unsign(tok) {
  const [body, mac] = String(tok || '').split('.');
  if (!body || !mac) fail(400, 'BAD_TOKEN');
  const want = hmac('tok:' + body);
  if (mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) fail(400, 'BAD_TOKEN');
  const obj = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (!obj.exp || obj.exp < Date.now()) fail(400, 'EXPIRED');
  return obj;
}

// ---------- identifiers ----------
const normEmail = (e) => String(e || '').trim().toLowerCase();
const isEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e);
const normMobile = (m) => String(m || '').replace(/\D/g, '').replace(/^(91|0)(?=[6-9]\d{9}$)/, '');
const isMobile = (m) => /^[6-9]\d{9}$/.test(m);
function idKey(input) {
  const s = String(input || '').trim();
  if (s.includes('@')) { const e = normEmail(s); if (!isEmail(e)) fail(400, 'BAD_ID'); return 'e:' + hmac('email:' + e); }
  const m = normMobile(s); if (!isMobile(m)) fail(400, 'BAD_ID'); return 'm:' + hmac('mobile:' + m);
}

// ---------- FPO ----------
const fpoTx = (a, t) => ({
  get: async (c, id) => (await t.get(a.db.collection(c).doc(id))).data(),
  set: (c, id, d) => t.set(a.db.collection(c).doc(id), d),
  del: (c, id) => t.delete(a.db.collection(c).doc(id))
});
// Reads are counted in memory only: a stored counter would cost more than the read itself
const fpoReads = new Map();
async function fpoLimit(a, uid, op) {
  const hour = Math.floor(Date.now() / 3600000);
  if (['list', 'get', 'deals'].includes(op)) {
    const k = `${uid}_${hour}`, n = (fpoReads.get(k) || 0) + 1;
    if (fpoReads.size > 5000) fpoReads.clear();
    fpoReads.set(k, n);
    if (n > FPO_PER_HOUR.read) fail(429, 'TOO_MANY_REQUESTS');
    return;
  }
  const kind = ['preview', 'join', 'create'].includes(op) ? 'code' : 'write', ref = a.db.collection('authRate').doc(`fpo_${kind}_${uid}_${hour}`);
  await a.db.runTransaction(async (t) => {
    const n = ((await t.get(ref)).data() || {}).n || 0;
    if (n >= FPO_PER_HOUR[kind]) fail(429, 'TOO_MANY_REQUESTS');
    t.set(ref, { n: n + 1, expiresAt: (hour + 2) * 3600000 });
  });
}
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0, 1: codes are read out on the phone

async function requireUser(req, a, strict = false) { // strict: also refuses tokens of a deleted or revoked account
  const h = req.headers.authorization || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!tok) fail(401, 'NO_ID_TOKEN');
  try { return await a.auth.verifyIdToken(tok, strict); } catch { fail(401, 'BAD_ID_TOKEN'); }
}

const scryptHash = (pin, salt) => new Promise((res, rej) =>
  crypto.scrypt(String(pin), Buffer.from(salt, 'hex'), 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))));

async function customToken(a, uid, method) {
  return a.auth.createCustomToken(uid, { signInMethod: method });
}

const WEAK = ['1234', '4321', '0123', '9876'];
const weakMpin = (m) => !/^\d{4}$/.test(m) || /^(\d)\1{3}$/.test(m) || WEAK.includes(m);

// Save the MPIN hash and point each identifier (mobile, email) at this uid
async function storeMpin(a, uid, mpin, keys) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scryptHash(mpin, salt)).toString('hex');
  const mpinRef = a.db.collection('authMpin').doc(uid);
  await a.db.runTransaction(async (t) => {
    const refs = keys.map((k) => a.db.collection('authIds').doc(k));
    const snaps = await Promise.all(refs.map((r) => t.get(r)));
    const old = (await t.get(mpinRef)).data() || {};
    snaps.forEach((s, i) => {
      if (s.exists && s.data().uid !== uid) fail(409, keys[i].startsWith('m:') ? 'MOBILE_TAKEN' : 'EMAIL_TAKEN');
    });
    (old.ids || []).filter((k) => !keys.includes(k)).forEach((k) => t.delete(a.db.collection('authIds').doc(k)));
    refs.forEach((r) => t.set(r, { uid }));
    t.set(mpinRef, { salt, hash, fails: 0, lockedUntil: 0, ids: keys, updatedAt: Date.now(), ...(old.mail ? { mail: old.mail } : {}) });
  });
}

// ---------- email ----------
async function sendEmail(to, code) {
  const from = process.env.EMAIL_FROM;
  const subject = `${code} — आपका मृदक (Mridak) कोड`;
  const text = `आपका मृदक कोड: ${code}\nYour Mridak code: ${code}\n\nयह कोड 10 मिनट तक मान्य है। इसे किसी से साझा न करें।\nValid for 10 minutes. Do not share it with anyone.`;
  const html = `<div style="font-family:sans-serif;font-size:16px;color:#1f2937"><p>आपका <b>मृदक (Mridak)</b> कोड / Your code:</p>` +
    `<p style="font-size:32px;font-weight:700;letter-spacing:8px;color:#166534">${code}</p>` +
    `<p>यह कोड 10 मिनट तक मान्य है। इसे किसी से साझा न करें।<br>Valid for 10 minutes. Never share it.</p></div>`;
  let r;
  if (process.env.BREVO_API_KEY) {
    const m = /^(.*)<(.+)>$/.exec(from) || [null, 'Mridak', from];
    r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sender: { name: m[1].trim() || 'Mridak', email: m[2].trim() }, to: [{ email: to }], subject, textContent: text, htmlContent: html })
    });
  } else {
    r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text, html })
    });
  }
  if (!r.ok) {
    console.error('email provider', r.status, (await r.text().catch(() => '')).slice(0, 200));
    fail(502, 'EMAIL_SEND_FAILED');
  }
}

// ---------- emailed 6-digit codes ----------
// slot says what the code is for, so a login code can never be used to change an MPIN
async function issueCode(a, slot, email) {
  const ref = a.db.collection('authEmailOtps').doc(hmac(slot));
  const now = Date.now();
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await a.db.runTransaction(async (t) => {
    const d = (await t.get(ref)).data() || {};
    if (d.sentAt && now - d.sentAt < OTP_RESEND_MS) fail(429, 'WAIT', { retryAfter: Math.ceil((OTP_RESEND_MS - (now - d.sentAt)) / 1000) });
    const inWindow = d.windowStart && now - d.windowStart < 3600 * 1000;
    const count = inWindow ? (d.windowCount || 0) : 0;
    if (count >= OTP_PER_HOUR) fail(429, 'TOO_MANY', { retryAfter: Math.ceil((3600 * 1000 - (now - d.windowStart)) / 1000) });
    t.set(ref, {
      codeHash: hmac(`otp:${slot}:${email}:${code}`), exp: now + OTP_TTL_MS, tries: 0, sentAt: now,
      windowStart: inWindow ? d.windowStart : now, windowCount: count + 1
    });
  });
  await sendEmail(email, code);
}
async function checkCode(a, slot, email, code) {
  const ref = a.db.collection('authEmailOtps').doc(hmac(slot));
  const ok = await a.db.runTransaction(async (t) => {
    const d = (await t.get(ref)).data();
    if (!d || !d.codeHash || d.exp < Date.now()) fail(400, 'CODE_EXPIRED');
    if (d.tries >= OTP_MAX_TRIES) fail(429, 'CODE_LOCKED');
    const good = crypto.timingSafeEqual(Buffer.from(d.codeHash), Buffer.from(hmac(`otp:${slot}:${email}:${code}`)));
    if (good) t.update(ref, { codeHash: FieldValue.delete(), exp: 0 });
    else t.update(ref, { tries: (d.tries || 0) + 1 });
    return { good, left: OTP_MAX_TRIES - (d.tries || 0) - 1 };
  });
  if (!ok.good) fail(400, 'WRONG_CODE', { left: ok.left });
}
const maskEmail = (e) => { const [n, d] = e.split('@'); return `${n.slice(0, 2)}•••@${d}`; };
// The account behind a mobile number or email, and the email its codes go to
async function accountFor(a, id) {
  const idSnap = await a.db.collection('authIds').doc(idKey(id)).get();
  if (!idSnap.exists) fail(404, 'NO_RESET_EMAIL');
  const uid = idSnap.data().uid, ref = a.db.collection('authMpin').doc(uid), d = (await ref.get()).data();
  const email = normEmail((d && d.mail) || (await a.auth.getUser(uid).catch(() => ({}))).email);
  if (!d || !d.hash || !isEmail(email)) fail(404, 'NO_RESET_EMAIL'); // same answer for an unknown number
  return { uid, ref, email };
}

// ---------- WebAuthn origin / RP ----------
function rpFor(req) {
  const origin = req.headers.origin || '';
  if (!ALLOWED_ORIGINS.includes(origin) || origin.includes('appassets')) fail(400, 'PASSKEY_ORIGIN');
  return { origin, rpID: new URL(origin).hostname };
}

// ---------- actions ----------
const actions = {
  async status() {
    const ok = !!admin() && secret().length >= 32;
    return { ok, mpin: ok, passkeys: ok, emailOtp: ok && emailConfigured() };
  },

  async 'email-send'(req, a) {
    if (!emailConfigured()) fail(503, 'EMAIL_NOT_CONFIGURED');
    const email = normEmail(req.body.email);
    if (!isEmail(email)) fail(400, 'BAD_EMAIL');
    await issueCode(a, 'email:' + email, email);
    return { sent: true, ttlSeconds: OTP_TTL_MS / 1000 };
  },

  async 'email-verify'(req, a) {
    const email = normEmail(req.body.email);
    const code = String(req.body.code || '').replace(/\D/g, '');
    if (!isEmail(email) || code.length !== 6) fail(400, 'BAD_CODE');
    await checkCode(a, 'email:' + email, email, code);
    let user, isNew = false;
    try { user = await a.auth.getUserByEmail(email); } catch {
      user = await a.auth.createUser({ email, emailVerified: true }); isNew = true;
    }
    if (!user.emailVerified) await a.auth.updateUser(user.uid, { emailVerified: true });
    return { customToken: await customToken(a, user.uid, 'EMAIL_OTP'), isNew };
  },

  async 'mpin-has'(req, a) {
    const u = await requireUser(req, a);
    const d = (await a.db.collection('authMpin').doc(u.uid).get()).data();
    return { set: !!(d && d.hash) };
  },

  async 'mpin-set'(req, a) {
    const u = await requireUser(req, a);
    const mpin = String(req.body.mpin || '');
    if (weakMpin(mpin)) fail(400, 'WEAK_MPIN');
    const mobile = normMobile(req.body.mobile);
    const had = (await a.db.collection('authMpin').doc(u.uid).get()).data() || {};
    const email = normEmail(had.mail || req.body.email || u.email || '');
    if (!isMobile(mobile)) fail(400, 'BAD_MOBILE');
    const keys = [idKey(mobile)];
    if (email && isEmail(email)) keys.push(idKey(email));
    await storeMpin(a, u.uid, mpin, keys);
    return { set: true };
  },

  // Sign up without any code: mobile + MPIN (+ optional email) → new Firebase user (email not verified)
  async 'mpin-signup'(req, a) {
    const mobile = normMobile(req.body.mobile);
    const email = normEmail(req.body.email);
    const mpin = String(req.body.mpin || '');
    if (!isMobile(mobile)) fail(400, 'BAD_MOBILE');
    if (email && !isEmail(email)) fail(400, 'BAD_EMAIL');
    if (weakMpin(mpin)) fail(400, 'WEAK_MPIN');
    const keys = [idKey(mobile)];
    if (email) keys.push(idKey(email));
    const taken = await Promise.all(keys.map((k) => a.db.collection('authIds').doc(k).get()));
    if (taken[0].exists) fail(409, 'MOBILE_TAKEN');
    if (taken[1] && taken[1].exists) fail(409, 'EMAIL_TAKEN');
    if (email) {
      try { await a.auth.getUserByEmail(email); fail(409, 'EMAIL_HAS_ACCOUNT'); } catch (e) { if (e instanceof HttpError) throw e; }
    }
    const user = await a.auth.createUser(email ? { email, emailVerified: false } : {});
    try {
      await storeMpin(a, user.uid, mpin, keys);
    } catch (e) {
      await a.auth.deleteUser(user.uid).catch(() => {});
      throw e;
    }
    return { customToken: await customToken(a, user.uid, 'MPIN'), isNew: true };
  },

  async 'mpin-login'(req, a) {
    const key = idKey(req.body.id);
    const mpin = String(req.body.mpin || '');
    if (!/^\d{4}$/.test(mpin)) fail(400, 'BAD_MPIN');
    const idSnap = await a.db.collection('authIds').doc(key).get();
    if (!idSnap.exists) fail(401, 'MPIN_WRONG', { left: null });
    const uid = idSnap.data().uid;
    const ref = a.db.collection('authMpin').doc(uid);
    // The try is counted before the MPIN is checked, in one step, so that many tries sent together cannot pass the limit
    const d = await a.db.runTransaction(async (t) => {
      const cur = (await t.get(ref)).data();
      if (!cur || !cur.hash) fail(401, 'MPIN_WRONG', { left: null });
      const now = Date.now();
      if (cur.lockedUntil > now) fail(423, 'MPIN_LOCKED', { retryAfter: Math.ceil((cur.lockedUntil - now) / 1000) });
      const tries = (cur.fails || 0) + 1;
      t.update(ref, tries >= MPIN_MAX_FAILS ? { fails: 0, lockedUntil: now + MPIN_LOCK_MS } : { fails: tries });
      return { ...cur, tries };
    });
    const got = await scryptHash(mpin, d.salt);
    if (!crypto.timingSafeEqual(got, Buffer.from(d.hash, 'hex'))) {
      if (d.tries >= MPIN_MAX_FAILS) fail(423, 'MPIN_LOCKED', { retryAfter: MPIN_LOCK_MS / 1000 });
      fail(401, 'MPIN_WRONG', { left: MPIN_MAX_FAILS - d.tries });
    }
    await ref.update({ fails: 0, lockedUntil: 0 });
    return { customToken: await customToken(a, uid, 'MPIN') };
  },

  async 'reset-send'(req, a) {
    if (!emailConfigured()) fail(503, 'EMAIL_NOT_CONFIGURED');
    const acc = await accountFor(a, req.body.id);
    await issueCode(a, 'reset:' + acc.uid, acc.email);
    return { sent: true, to: maskEmail(acc.email) };
  },

  async 'reset-verify'(req, a) {
    const code = String(req.body.code || '').replace(/\D/g, '');
    const mpin = String(req.body.mpin || '');
    if (weakMpin(mpin)) fail(400, 'WEAK_MPIN'); // before the code is used up
    if (code.length !== 6) fail(400, 'BAD_CODE');
    const acc = await accountFor(a, req.body.id);
    await checkCode(a, 'reset:' + acc.uid, acc.email, code);
    const salt = crypto.randomBytes(16).toString('hex');
    await acc.ref.update({ salt, hash: (await scryptHash(mpin, salt)).toString('hex'), fails: 0, lockedUntil: 0, updatedAt: Date.now() });
    return { customToken: await customToken(a, acc.uid, 'MPIN') };
  },

  async 'mail-add-send'(req, a) {
    const u = await requireUser(req, a, true);
    if (!emailConfigured()) fail(503, 'EMAIL_NOT_CONFIGURED');
    const email = normEmail(req.body.email);
    if (!isEmail(email)) fail(400, 'BAD_EMAIL');
    const own = await a.db.collection('authIds').doc(idKey(email)).get();
    if (own.exists && own.data().uid !== u.uid) fail(409, 'EMAIL_TAKEN');
    await issueCode(a, 'mail:' + u.uid, email);
    return { sent: true };
  },

  // Kept beside the MPIN, not on the Firebase user: changing that would sign the farmer out everywhere
  async 'mail-add-verify'(req, a) {
    const u = await requireUser(req, a, true);
    const email = normEmail(req.body.email), code = String(req.body.code || '').replace(/\D/g, '');
    if (!isEmail(email) || code.length !== 6) fail(400, 'BAD_CODE');
    await checkCode(a, 'mail:' + u.uid, email, code);
    const key = idKey(email), idRef = a.db.collection('authIds').doc(key), ref = a.db.collection('authMpin').doc(u.uid);
    await a.db.runTransaction(async (t) => {
      const own = await t.get(idRef), d = (await t.get(ref)).data();
      if (!d || !d.hash) fail(409, 'NO_MPIN');
      if (own.exists && own.data().uid !== u.uid) fail(409, 'EMAIL_TAKEN');
      const old = (d.ids || []).filter((k) => k.startsWith('e:') && k !== key);
      old.forEach((k) => t.delete(a.db.collection('authIds').doc(k)));
      t.set(idRef, { uid: u.uid });
      t.update(ref, { mail: email, ids: (d.ids || []).filter((k) => !k.startsWith('e:')).concat(key) });
    });
    return { added: true };
  },

  async 'passkey-reg-options'(req, a) {
    const u = await requireUser(req, a);
    const { origin, rpID } = rpFor(req);
    const existing = await a.db.collection('authPasskeys').where('uid', '==', u.uid).get();
    const label = String(req.body.label || u.email || 'Mridak farmer').slice(0, 64);
    const options = await generateRegistrationOptions({
      rpName: 'Mridak', rpID, userID: new TextEncoder().encode(u.uid), userName: label, userDisplayName: label,
      attestationType: 'none',
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
      excludeCredentials: existing.docs.filter((d) => d.data().rpID === rpID).map((d) => ({ id: d.id, transports: d.data().transports || [] }))
    });
    return { options, token: sign({ c: options.challenge, uid: u.uid, origin, rpID, exp: Date.now() + 5 * 60 * 1000 }) };
  },

  async 'passkey-reg-verify'(req, a) {
    const u = await requireUser(req, a);
    const t = unsign(req.body.token);
    if (t.uid !== u.uid) fail(400, 'BAD_TOKEN');
    let v;
    try {
      v = await verifyRegistrationResponse({ response: req.body.response, expectedChallenge: t.c, expectedOrigin: t.origin, expectedRPID: t.rpID });
    } catch (e) { fail(400, 'PASSKEY_INVALID'); }
    if (!v.verified) fail(400, 'PASSKEY_INVALID');
    const c = v.registrationInfo.credential;
    await a.db.collection('authPasskeys').doc(c.id).set({
      uid: u.uid, rpID: t.rpID, publicKey: Buffer.from(c.publicKey).toString('base64url'), counter: c.counter || 0,
      transports: c.transports || req.body.response?.response?.transports || [], createdAt: Date.now(),
      device: String(req.body.device || '').slice(0, 80)
    });
    return { added: true };
  },

  async 'passkey-login-options'(req) {
    const { origin, rpID } = rpFor(req);
    const options = await generateAuthenticationOptions({ rpID, userVerification: 'preferred' });
    return { options, token: sign({ c: options.challenge, origin, rpID, exp: Date.now() + 5 * 60 * 1000 }) };
  },

  async 'passkey-login-verify'(req, a) {
    const t = unsign(req.body.token);
    const resp = req.body.response || {};
    const snap = await a.db.collection('authPasskeys').doc(String(resp.id || '')).get();
    if (!snap.exists || snap.data().rpID !== t.rpID) fail(401, 'PASSKEY_UNKNOWN');
    const pk = snap.data();
    let v;
    try {
      v = await verifyAuthenticationResponse({
        response: resp, expectedChallenge: t.c, expectedOrigin: t.origin, expectedRPID: t.rpID,
        credential: { id: snap.id, publicKey: new Uint8Array(Buffer.from(pk.publicKey, 'base64url')), counter: pk.counter || 0, transports: pk.transports }
      });
    } catch { fail(401, 'PASSKEY_INVALID'); }
    if (!v.verified) fail(401, 'PASSKEY_INVALID');
    await snap.ref.update({ counter: v.authenticationInfo.newCounter, lastUsedAt: Date.now() });
    return { customToken: await customToken(a, pk.uid, 'PASSKEY') };
  },

  async 'backup-sync'(req, a) {
    const u = await requireUser(req, a, true);
    const hour = Math.floor(Date.now() / 3600000);
    const ref = a.db.collection('farmBackup').doc(u.uid), rate = a.db.collection('authRate').doc(`bk_${u.uid}_${hour}`);
    const data = await a.db.runTransaction(async (t) => {
      const [cur, r] = await Promise.all([t.get(ref), t.get(rate)]);
      const n = (r.data() || {}).n || 0;
      if (n >= BACKUP_PER_HOUR) fail(429, 'TOO_MANY_REQUESTS');
      const merged = mergeBackup(cur.data(), req.body.data);
      t.set(rate, { n: n + 1, expiresAt: (hour + 2) * 3600000 });
      t.set(ref, { ...merged, updatedAt: Date.now() });
      return merged;
    });
    return { ok: true, data };
  },

  async fpo(req, a) {
    const u = await requireUser(req, a, true);
    await fpoLimit(a, u.uid, String(req.body.op || ''));
    return a.db.runTransaction((t) => fpoRun(fpoTx(a, t), u.uid, req.body, {
      now: Date.now(), rid: () => crypto.randomBytes(9).toString('hex'),
      code: () => Array.from({ length: 7 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join('')
    }));
  },

  // ---- DPDP Act 2023: consent record, nominee, right of access ----
  async 'privacy-get'(req, a) {
    const u = await requireUser(req, a, true);
    const d = (await a.db.collection('privacy').doc(u.uid).get()).data() || {};
    return { consent: d.consent || null, nominee: d.nominee || null, log: (d.log || []).slice(-10) };
  },

  // body: { consent: { version, adult: true } } and/or { nominee: { name, relation, mobile } | null }
  async 'privacy-set'(req, a) {
    const u = await requireUser(req, a, true);
    const b = req.body, now = Date.now(), patch = {}, entries = [];
    if (b.consent) {
      const version = String(b.consent.version || '').slice(0, 20);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(version)) fail(400, 'BAD_VERSION');
      if (b.consent.adult !== true) fail(400, 'ADULT_REQUIRED');
      patch.consent = { version, adult: true, at: now };
      entries.push({ what: 'consent', version, at: now });
    }
    if (b.nominee === null) { patch.nominee = null; entries.push({ what: 'nominee-removed', at: now }); }
    else if (b.nominee) {
      const name = String(b.nominee.name || '').trim().slice(0, 80), relation = String(b.nominee.relation || '').trim().slice(0, 40);
      const mobile = normMobile(b.nominee.mobile);
      if (name.length < 2 || !relation || !isMobile(mobile)) fail(400, 'BAD_NOMINEE');
      patch.nominee = { name, relation, mobile, at: now };
      entries.push({ what: 'nominee', at: now });
    }
    if (!entries.length) fail(400, 'NOTHING_TO_SAVE');
    const ref = a.db.collection('privacy').doc(u.uid);
    await ref.set({ ...patch, log: FieldValue.arrayUnion(...entries), updatedAt: now }, { merge: true });
    return { ok: true };
  },

  // Everything kept for this account (MPIN and passkeys only as counts: they are one-way codes)
  async 'account-data'(req, a) {
    const u = await requireUser(req, a, true);
    const db = a.db, uid = u.uid;
    const farmerRef = db.collection('farmers').doc(uid);
    const [farmer, backup, privacy, mpin, keys, notes, subs] = await Promise.all([
      farmerRef.get(), db.collection('farmBackup').doc(uid).get(), db.collection('privacy').doc(uid).get(),
      db.collection('authMpin').doc(uid).get(), db.collection('authPasskeys').where('uid', '==', uid).get(),
      db.collection('feedback').where('uid', '==', uid).limit(400).get(), farmerRef.listCollections()
    ]);
    const children = {};
    for (const c of subs) children[c.id] = (await c.limit(1000).get()).docs.map((d) => d.data());
    let authUser = {};
    try { const r = await a.auth.getUser(uid); authUser = { email: r.email || null, emailVerified: !!r.emailVerified, created: r.metadata.creationTime, lastSignIn: r.metadata.lastSignInTime }; } catch (e) { /* none */ }
    return {
      exportedAt: new Date().toISOString(), account: authUser,
      profile: farmer.data() || null, profileRecords: children, farmBackup: backup.data() || null,
      privacy: privacy.data() || null, fpo: await db.runTransaction((t) => personData(fpoTx(a, t), uid)),
      signIn: { mpinSet: mpin.exists, passkeys: keys.size },
      messagesToMridak: notes.docs.map((d) => { const x = d.data(); return { type: x.type, message: x.message, at: x.createdAt && x.createdAt.toDate ? x.createdAt.toDate().toISOString() : null }; })
    };
  },

  // Cannot be undone. The sign-in itself goes last, so a failed run can simply be repeated.
  async 'account-delete'(req, a) {
    const u = await requireUser(req, a, true);
    if (req.body.confirm !== 'DELETE') fail(400, 'NOT_CONFIRMED');
    const uid = u.uid, db = a.db;
    const mpin = (await db.collection('authMpin').doc(uid).get()).data() || {};
    const keys = await db.collection('authPasskeys').where('uid', '==', uid).get();
    await db.runTransaction((t) => forgetPerson(fpoTx(a, t), uid));
    // Messages the farmer sent us stay, but nobody can tell any more who sent them
    const notes = await db.collection('feedback').where('uid', '==', uid).limit(400).get();
    if (!notes.empty) { const nb = db.batch(); notes.docs.forEach((d) => nb.update(d.ref, { uid: null, contact: null })); await nb.commit(); }
    await db.recursiveDelete(db.collection('farmers').doc(uid));
    const batch = db.batch();
    batch.delete(db.collection('farmBackup').doc(uid));
    batch.delete(db.collection('privacy').doc(uid));
    (mpin.ids || []).forEach((k) => batch.delete(db.collection('authIds').doc(k)));
    keys.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(db.collection('authMpin').doc(uid));
    ['reset:', 'mail:'].forEach((k) => batch.delete(db.collection('authEmailOtps').doc(hmac(k + uid))));
    await batch.commit();
    try { await a.auth.deleteUser(uid); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
    return { deleted: true };
  }
};

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();

  const name = String(req.query.a || '');
  const fn = actions[name];
  if (!fn) return res.status(404).json({ error: 'UNKNOWN_ACTION' });
  if (name !== 'status' && req.method !== 'POST') return res.status(405).json({ error: 'POST_ONLY' });
  if (name !== 'status' && origin && !ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: 'ORIGIN' });

  try {
    const a = admin();
    if (name !== 'status' && (!a || secret().length < 32)) fail(503, 'AUTH_NOT_CONFIGURED');
    req.body = req.body && typeof req.body === 'object' ? req.body : {};
    // Backups and the FPO area have their own limit per person: many farmers share one mobile-network IP
    if (!['status', 'backup-sync', 'fpo'].includes(name)) await ipLimit(a, req, name);
    return res.status(200).json(await fn(req, a));
  } catch (e) {
    if (e instanceof FpoError) return res.status(e.status).json({ error: e.code });
    if (e instanceof HttpError) return res.status(e.status).json({ error: e.code, ...(e.extra || {}) });
    console.error(name, e);
    return res.status(500).json({ error: 'SERVER_ERROR' });
  }
}
