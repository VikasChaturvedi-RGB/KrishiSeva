// ============================================================================
// GET /api/news  — agriculture news for the app, sorted into 5 groups:
//   icar · sau (state agricultural universities) · cau (central agricultural
//   universities / central universities) · kvk · company
// Sources: publishers' own RSS feeds (headline + the publisher's summary + link
// back to the original article). Every matched story is kept in Firestore
// (admin-only collection newsItems) for 45 days, so each group builds a backlog
// even when a feed only holds the last few days.
// Refreshes at most every REFRESH_MS; Vercel's CDN also caches the response.
// Env: FIREBASE_SERVICE_ACCOUNT (same as api/auth.js).
// ============================================================================
import crypto from 'node:crypto';
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const FEEDS = [
  { url: 'https://krishijagran.com/feeds/rss', source: 'Krishi Jagran', lang: 'en' },
  { url: 'https://hindi.krishijagran.com/feeds/rss', source: 'कृषि जागरण', lang: 'hi' },
  { url: 'https://www.thehindubusinessline.com/economy/agri-business/feeder/default.rss', source: 'BusinessLine', lang: 'en' },
  { url: 'https://economictimes.indiatimes.com/news/economy/agriculture/rssfeeds/1202099874.cms', source: 'Economic Times', lang: 'en' },
  { url: 'https://www.thehindu.com/sci-tech/agriculture/feeder/default.rss', source: 'The Hindu', lang: 'en' },
  { url: 'https://agrospectrumindia.com/feed', source: 'AgroSpectrum', lang: 'en' },
  { url: 'https://www.agriculturepost.com/feed/', source: 'Agriculture Post', lang: 'en' },
  { url: 'https://www.krishakjagat.org/feed/', source: 'कृषक जगत', lang: 'hi' },
  { url: 'https://agrinews.in/feed', source: 'Agri News', lang: 'en' }
];
// Android apps built before 19 Dec 2026 cannot be made to update, but they show this list and
// turn headlines about schemes into alerts. Newer apps and the website hide it ("app-update").
const OLD_APP_NOTICE = {
  id: 'app-update-2026-12', cat: 'company', lang: 'hi', source: 'मृदक (Mridak)', ts: Date.parse('2026-12-18T12:00:00+05:30'),
  title: 'ज़रूरी: मृदक ऐप अपडेट करें — फ़ोन पर मौसम अलर्ट और योजना की जानकारी पाने के लिए',
  summary: 'आपका ऐप पुराना है। यहाँ दबाकर नया ऐप डाउनलोड करें और "अपडेट" दबाएं। अगर फ़ोन नया ऐप लगाने से मना करे, तो पुराना ऐप हटाकर लगाएं; तब अपना खेत दोबारा भरना होगा।',
  url: 'https://github.com/VikasChaturvedi-RGB/KrishiSeva/releases/latest/download/krishi-sahayak-mlkit-release.apk'
};
const KEEP_DAYS = 45;
const REFRESH_MS = 2 * 3600 * 1000;
const MAX_RETURN = 240;

// Order matters: the first group that matches wins (central before state universities)
const GROUPS = [
  { id: 'icar', re: /\bICAR\b|Indian Council of Agricultural Research|\bIARI\b|Pusa Institute|भारतीय कृषि अनुसंधान|आईसीएआर|आईएआरआई|पूसा संस्थान/i },
  { id: 'kvk', re: /Krishi Vigyan Kendra|\bKVKs?\b|कृषि विज्ञान केंद्र|कृषि विज्ञान केन्द्र|केवीके/i },
  { id: 'cau', re: /Central Agricultural University|Rani Lakshmi Bai|\bRLBCAU\b|Rajendra Prasad Central Agricultural|\bRPCAU\b|Banaras Hindu University|\bBHU\b|Visva[- ]Bharati|Aligarh Muslim University|Central University|केंद्रीय कृषि विश्वविद्यालय|केन्द्रीय कृषि विश्वविद्यालय|काशी हिंदू विश्वविद्यालय|बीएचयू|केंद्रीय विश्वविद्यालय/i },
  { id: 'sau', re: /Agricultural University|Agriculture University|Agri(?:cultural)? Varsity|Krishi Vi(?:sh|dy)a?vidyalaya|Horticultur(?:e|al) University|Veterinary .{0,20}University|\b(?:PAU|TNAU|GBPUAT|CCSHAU|HAU|UAS|MPKV|PDKV|VNMKV|DBSKKV|JNKVV|RVSKVV|IGKV|OUAT|BCKV|UBKV|KAU|AAU|BAU|SKUAST|CSKHPKV|ANDUAT|ANGRAU|PJTSAU|SKRAU|MPUAT|SKNAU|NAU|JAU|SDAU|TANUVAS|UHS|YSPUHF|CSAUAT|SVPUAT|BUAT|DRPCAU)\b|Kisan Mela|कृषि विश्वविद्यालय|कृषि विवि|किसान मेला|पंजाब कृषि|गोविंद बल्लभ पंत|चौधरी चरण सिंह हरियाणा/i },
  { id: 'company', re: /\b(?:IFFCO|KRIBHCO|NFL|National Fertilizers|Coromandel|Chambal Fertili[sz]ers|RCF|Rashtriya Chemicals|GSFC|Deepak Fertili[sz]ers|Paradeep Phosphates|Zuari|UPL|Bayer|Syngenta|Corteva|BASF|FMC|Dhanuka|PI Industries|Rallis|Sumitomo Chemical|Godrej Agrovet|Insecticides India|Crystal Crop|Best Agrolife|Mahindra|Swaraj|Escorts|Kubota|Sonalika|TAFE|John Deere|New Holland|VST Tillers|Jain Irrigation|Netafim|Nuziveedu|Mahyco|Advanta|Rasi Seeds|Kaveri Seeds|ITC|DeHaat|Ninjacart|AgroStar|BigHaat|Gramophone|Arya\.?ag|Cropin|Fasal|Amul|Nestl[eé])\b|इफको|कृभको|महिंद्रा|सोनालिका|एस्कॉर्ट्स|कोरोमंडल|धानुका|स्वराज/ }
];
// Krishi Jagran files company press releases under /industry-news/
const COMPANY_URL = /\/industry-news\//;

let db = null;
function firestore() {
  if (db) return db;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const sa = JSON.parse(raw);
  if (!getApps().length) initializeApp({ credential: cert(sa), projectId: sa.project_id });
  db = getFirestore();
  return db;
}

// ---------- tiny RSS parser (no dependencies) ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—' };
function decode(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
      if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
      return ENT[e.toLowerCase()] ?? m;
    });
}
const stripTags = (s) => decode(decode(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
function tag(block, name) {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block);
  return m ? m[1] : '';
}
function parseRss(xml) {
  const out = [];
  const re = /<item[\s>][\s\S]*?<\/item>/gi;
  let m;
  while ((m = re.exec(xml))) {
    const b = m[0];
    out.push({ title: stripTags(tag(b, 'title')), link: stripTags(tag(b, 'link')), desc: stripTags(tag(b, 'description')), date: stripTags(tag(b, 'pubDate')) });
  }
  return out;
}

// Publisher summary, cut at a sentence end near 260 characters
function summarise(desc, title) {
  let s = String(desc || '').replace(/^\s*[A-Za-z][A-Za-z ]{2,40}:\s+(?=[ऀ-ॿ])/, '').trim(); // drop "Weather Update:" style English prefixes on Hindi text
  if (!s || s.toLowerCase() === String(title).toLowerCase()) return '';
  if (s.length <= 280) return s;
  const cut = s.slice(0, 280);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('। '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return (end > 120 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '')) + (end > 120 ? '' : '…');
}

function classify(item) {
  const text = `${item.title} ${item.desc}`;
  for (const g of GROUPS) if (g.re.test(text)) return g.id;
  if (COMPANY_URL.test(item.link)) return 'company';
  return null;
}

async function fetchFeed(f) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(f.url, { signal: ctrl.signal, headers: { 'User-Agent': 'MridakNewsBot/1.0 (+https://mridak.com)', Accept: 'application/rss+xml, application/xml, text/xml' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return parseRss(await r.text()).map((it) => ({ ...it, source: f.source, lang: /[\u0900-\u097F]/.test(it.title) ? 'hi' : 'en' }));
  } catch (e) {
    console.error('feed', f.source, e.message);
    return [];
  } finally { clearTimeout(t); }
}

async function refresh(store) {
  const all = (await Promise.all(FEEDS.map(fetchFeed))).flat();
  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  const batch = store.batch();
  let n = 0;
  const seen = new Set();
  for (const it of all) {
    if (!it.title || !/^https?:\/\//.test(it.link)) continue;
    const cat = classify(it);
    if (!cat) continue;
    const ts = Date.parse(it.date) || Date.now();
    if (ts < cutoff) continue;
    const key = it.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (seen.has(key)) continue;
    seen.add(key);
    const id = crypto.createHash('sha1').update(it.link).digest('hex').slice(0, 20);
    batch.set(store.collection('newsItems').doc(id), {
      cat, title: it.title.slice(0, 300), summary: summarise(it.desc, it.title), source: it.source, url: it.link, lang: it.lang, ts
    }, { merge: true });
    if (++n >= 400) break;
  }
  // Drop old stories
  const old = await store.collection('newsItems').where('ts', '<', cutoff).limit(100).get();
  old.forEach((d) => batch.delete(d.ref));
  batch.set(store.collection('newsMeta').doc('state'), { fetchedAt: Date.now(), feedItems: all.length, matched: n });
  await batch.commit();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).json({ error: 'GET_ONLY' });
  // One cached URL: any other query (cache-busting bots) is redirected to /api/news, so it is
  // answered from the CDN instead of reading ~240 Firestore documents each time.
  const keyOk = process.env.AUTH_SECRET && req.headers['x-refresh-key'] === process.env.AUTH_SECRET;
  if (Object.keys(req.query).length && !keyOk) {
    res.setHeader('Cache-Control', 'public, s-maxage=86400');
    res.setHeader('Location', '/api/news');
    return res.status(308).end();
  }
  const store = firestore();
  if (!store) return res.status(503).json({ error: 'NOT_CONFIGURED' });
  try {
    const meta = (await store.collection('newsMeta').doc('state').get()).data() || {};
    // Re-fetch only when stale. "?refresh=1" is ignored unless it carries the server's own secret,
    // so bots cannot make us re-download every publisher feed.
    const forced = req.query.refresh === '1' && process.env.AUTH_SECRET && req.headers['x-refresh-key'] === process.env.AUTH_SECRET;
    if (!meta.fetchedAt || Date.now() - meta.fetchedAt > REFRESH_MS || forced) {
      await refresh(store);
    }
    const cutoff = Date.now() - KEEP_DAYS * 86400000;
    const snap = await store.collection('newsItems').where('ts', '>=', cutoff).orderBy('ts', 'desc').limit(MAX_RETURN).get();
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const counts = items.reduce((c, i) => ((c[i.cat] = (c[i.cat] || 0) + 1), c), {});
    res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=21600');
    return res.status(200).json({ updatedAt: new Date().toISOString(), counts, items: [OLD_APP_NOTICE, ...items] });
  } catch (e) {
    console.error('news', e);
    res.setHeader('Cache-Control', 'public, s-maxage=120');
    return res.status(502).json({ error: 'NEWS_FAILED' });
  }
}

export { parseRss, classify, summarise };
