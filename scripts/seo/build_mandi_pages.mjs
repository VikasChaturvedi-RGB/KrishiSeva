#!/usr/bin/env node
// ============================================================================
// Public mandi-price pages for search engines (SEO / AEO)
//   <out>/mandi/index.html                 every state and crop
//   <out>/mandi/<state>/index.html         all crops of one state
//   <out>/mandi/<crop>.html                one crop, every state
//   <out>/mandi/<state>/<crop>.html        one crop in one state, market by market
//   <out>/mandi/history.json               daily state medians, read back by the next run
//   <out>/sitemap-mandi.xml
// Run by the deploy job AFTER "npm run build" (the prices change daily, so these pages
// are never in git). Prices: our own Agmarknet API (mandi-api), one call per state.
// A state that does not answer keeps its last prices, shown with their own date.
// Nothing is estimated: a price without a market report is not shown.
//   node scripts/seo/build_mandi_pages.mjs [--out=web_app] [--from=<dir of saved json>] [--pause=2000]
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://mridak.com';
const API = 'https://mandi-api-black.vercel.app/api/mandi?state=';
const KEEP_DAYS = 14;      // days of history kept
const FRESH_DAYS = 7;      // older prices stay readable but leave the sitemap
const DROP_DAYS = 60;      // after this a page says so and is not offered to search engines
const MIN_MARKETS = 3;     // a crop needs this many markets in a state for a page of its own

// Agmarknet spelling → [address, Hindi, English]
export const STATES = {
  'Andhra Pradesh': ['andhra-pradesh', 'आंध्र प्रदेश'], Assam: ['assam', 'असम'], Bihar: ['bihar', 'बिहार'], Chandigarh: ['chandigarh', 'चंडीगढ़'],
  Chattisgarh: ['chhattisgarh', 'छत्तीसगढ़', 'Chhattisgarh'], Goa: ['goa', 'गोवा'], Gujarat: ['gujarat', 'गुजरात'], Haryana: ['haryana', 'हरियाणा'],
  'Himachal Pradesh': ['himachal-pradesh', 'हिमाचल प्रदेश'], 'Jammu and Kashmir': ['jammu-and-kashmir', 'जम्मू-कश्मीर'], Jharkhand: ['jharkhand', 'झारखंड'],
  Karnataka: ['karnataka', 'कर्नाटक'], Kerala: ['kerala', 'केरल'], 'Madhya Pradesh': ['madhya-pradesh', 'मध्य प्रदेश'], Maharashtra: ['maharashtra', 'महाराष्ट्र'],
  Manipur: ['manipur', 'मणिपुर'], Meghalaya: ['meghalaya', 'मेघालय'], Mizoram: ['mizoram', 'मिज़ोरम'], Nagaland: ['nagaland', 'नागालैंड'],
  'NCT of Delhi': ['delhi', 'दिल्ली', 'Delhi'], Odisha: ['odisha', 'ओडिशा'], Puducherry: ['puducherry', 'पुडुचेरी'], Punjab: ['punjab', 'पंजाब'],
  Rajasthan: ['rajasthan', 'राजस्थान'], Sikkim: ['sikkim', 'सिक्किम'], 'Tamil Nadu': ['tamil-nadu', 'तमिलनाडु'], Telangana: ['telangana', 'तेलंगाना'],
  Tripura: ['tripura', 'त्रिपुरा'], 'Uttar Pradesh': ['uttar-pradesh', 'उत्तर प्रदेश'], Uttarakhand: ['uttarakhand', 'उत्तराखंड'], 'West Bengal': ['west-bengal', 'पश्चिम बंगाल']
};
const MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const rs = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const daysOld = (iso, today) => Math.round((Date.parse(today) - Date.parse(iso)) / 864e5);
const mid = (xs) => { const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2); };
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

// ---------------------------------------------------------------- data
// store: { <state>: { <CROP>: { date, median, markets: [[market, district, variety, min, modal, max, date]], days: [[date, median]] } } }
export function merge(store, state, feed, today) {
  const mine = (store[state] = store[state] || {});
  for (const [code, c] of Object.entries((feed && feed.crops) || {})) {
    const rows = (c.markets || []).filter((m) => m.modalInrPerQtl > 0 && /^\d{4}-\d\d-\d\d$/.test(m.arrivalDate) && m.arrivalDate <= today);
    if (!rows.length || !(c.medianModalInrPerQtl > 0)) continue;
    const date = rows.reduce((a, m) => (m.arrivalDate > a ? m.arrivalDate : a), '');
    const old = mine[code];
    if (old && old.date > date) continue;
    const days = ((old && old.days) || []).filter(([d]) => d !== date && daysOld(d, today) <= KEEP_DAYS);
    days.push([date, c.medianModalInrPerQtl]);
    mine[code] = {
      date, median: c.medianModalInrPerQtl, count: Math.max(c.marketsReporting || 0, new Set(rows.map((m) => m.market)).size),
      markets: rows.sort((a, b) => b.modalInrPerQtl - a.modalInrPerQtl).map((m) => [m.market.replace(/\s*\bapmc\b\.?/ig, '').trim() || m.market, m.district, m.variety, m.minInrPerQtl, m.modalInrPerQtl, m.maxInrPerQtl, m.arrivalDate]),
      days: days.sort((a, b) => (a[0] < b[0] ? -1 : 1))
    };
    // A page that existed once keeps existing, even on a day with fewer markets
    mine[code].page = !!(old && old.page) || new Set(rows.map((m) => m.market)).size >= MIN_MARKETS;
  }
  return store;
}

// ---------------------------------------------------------------- pages
const CSS = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;font:16px/1.6 'Noto Sans Devanagari','Noto Sans',system-ui,sans-serif;color:#334155;background:#f8fafc}a{color:#166534}
header{background:#14532d;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px}header a{color:#fff;text-decoration:none;font-weight:700}header .app{background:#fff;color:#14532d;padding:8px 14px;border-radius:99px;font-size:14px}
main{max-width:760px;margin:0 auto;padding:16px}nav{font-size:14px;color:#475569}h1{font-size:25px;line-height:1.3;color:#0f172a;margin:6px 0 10px}h2{font-size:20px;line-height:1.35;color:#0f172a;margin:28px 0 10px}
.ans{background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:12px 14px;font-size:17px;color:#14532d}.ans b{font-size:22px}.old{background:#fffbeb;border:1px solid #fcd34d;color:#78350f;border-radius:12px;padding:10px 12px}
.t{overflow-x:auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px}table{width:100%;border-collapse:collapse;font-size:15px}th,td{padding:9px 10px;text-align:left;border-top:1px solid #e2e8f0}tr:first-child th{border-top:0}th{color:#475569;font-size:13px}td.n,th.n{text-align:right;white-space:nowrap}td small{display:block;color:#64748b}
.cta{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.cta a{flex:1 1 200px;text-align:center;text-decoration:none;font-weight:700;padding:12px;border-radius:12px;background:#14532d;color:#fff}.cta a.alt{background:#fff;color:#14532d;border:2px solid #14532d}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.g a{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:10px;text-decoration:none;color:#0f172a;font-weight:600}.g small{display:block;color:#64748b;font-weight:400}
details{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:10px 14px;margin:8px 0}summary{font-weight:700;color:#0f172a;cursor:pointer}footer{max-width:760px;margin:24px auto 0;padding:16px;font-size:13px;color:#475569;border-top:1px solid #e2e8f0}`;
const GTM = `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});</script>
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-MBCCK936"></script>`;

function html({ url, title, desc, crumbs, body, faq = [], date, index = true }) {
  const list = [['मृदक', '/'], ...crumbs];
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', name: title, url: SITE + url, inLanguage: 'hi-IN', dateModified: date, publisher: { '@type': 'Organization', name: 'Mridak (मृदक)', url: SITE + '/' } },
    { '@type': 'BreadcrumbList', itemListElement: list.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) },
    ...(faq.length ? [{ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : [])] };
  return `<!DOCTYPE html>
<html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE + url}"><meta name="robots" content="${index ? 'index, follow, max-image-preview:large' : 'noindex, follow'}">
<meta property="og:type" content="website"><meta property="og:url" content="${SITE + url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/icons/icon-512.png"><meta property="og:site_name" content="मृदक (Mridak)"><meta property="og:locale" content="hi_IN"><meta name="twitter:card" content="summary">
<meta name="theme-color" content="#14532d"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
${GTM}
<style>${CSS}</style><script type="application/ld+json">${json(ld)}</script></head>
<body><header><a href="/">🌱 मृदक (Mridak)</a><a class="app" href="/#mandi">ऐप खोलें</a></header><main>
<nav>${list.map(([n, u], i) => (i < list.length - 1 ? `<a href="${u}">${esc(n)}</a> › ` : esc(n))).join('')}</nav>
${body}
${faq.length ? `<h2>अक्सर पूछे जाने वाले सवाल</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}` : ''}
</main><footer><p>स्रोत: Agmarknet (data.gov.in), मंडियों द्वारा भेजे गए भाव, रुपये प्रति क्विंटल (100 kg)। बेचने से पहले अपनी मंडी से भाव पक्का करें। मृदक निःशुल्क है और फसल नहीं खरीदता-बेचता।</p>
<p><a href="/">मृदक ऐप</a> • <a href="/mandi">सभी मंडी भाव</a> • <a href="/crops">फसलों की जानकारी</a> • <a href="/download">Android ऐप</a> • <a href="/privacy">गोपनीयता नीति</a></p></footer></body></html>
`;
}
const share = (text, url) => `<div class="cta"><a href="https://wa.me/?text=${encodeURIComponent(text + '\n' + SITE + url)}" rel="nofollow">WhatsApp पर भेजें</a><a class="alt" href="/#mandi">ऐप में अपनी मंडी देखें</a></div>`;
const staleNote = (date, today) => (daysOld(date, today) > 3 ? `<p class="old">यह भाव ${day(date)} का है। उसके बाद मंडियों से नया भाव नहीं आया।</p>` : '');

export function buildPages(store, catalog, cropSlugs, today) {
  const files = new Map(), urls = [];
  const add = (url, date, content) => { files.set(url === '/mandi' ? 'mandi/index.html' : /^\/mandi\/[^/]+$/.test(url) && STATE_SLUGS.has(url.slice(7)) ? url.slice(1) + '/index.html' : url.slice(1) + '.html', content); if (daysOld(date, today) <= FRESH_DAYS) urls.push([url, date]); };
  const STATE_SLUGS = new Set(Object.values(STATES).map((s) => s[0]));
  const cat = Object.fromEntries(catalog.map((c) => [c.code, c]));
  const nm = (code) => ({ hi: cat[code].hi.replace(/\s*[(/].*$/, ''), en: cat[code].en.replace(/\s*[(/].*$/, ''), icon: cat[code].icon || '🌱', slug: cropSlugs[code] });
  const byCrop = {}, states = [];
  for (const [state, [slug, hi, en]] of Object.entries(STATES)) {
    const rows = Object.entries(store[state] || {}).filter(([code, c]) => cat[code] && cropSlugs[code] && daysOld(c.date, today) <= DROP_DAYS);
    if (!rows.length) continue;
    rows.sort((a, b) => b[1].count - a[1].count || (a[0] < b[0] ? -1 : 1));
    states.push({ state, slug, hi, en: en || state, rows, date: rows.reduce((a, [, c]) => (c.date > a ? c.date : a), '') });
    for (const [code, c] of rows) (byCrop[code] = byCrop[code] || []).push({ slug, hi, en: en || state, c });
  }
  const allDate = states.reduce((a, s) => (s.date > a ? s.date : a), '');
  const cropPages = Object.keys(byCrop).filter((code) => byCrop[code].reduce((n, x) => n + x.c.count, 0) >= MIN_MARKETS);
  const cropSet = new Set(cropPages);

  for (const s of states) {
    const url = `/mandi/${s.slug}`;
    const link = (code, c) => (c.page ? `/mandi/${s.slug}/${nm(code).slug}` : cropSet.has(code) ? `/mandi/${nm(code).slug}` : `/crops/${nm(code).slug}`);
    const top = s.rows.slice(0, 3).map(([code, c]) => `${nm(code).hi} ${rs(c.median)}`).join(', ');
    const title = `${s.hi} मंडी भाव ${day(s.date)}: ${s.rows.length} फसलें | मृदक`;
    add(url, s.date, html({ url, title, date: s.date, crumbs: [['मंडी भाव', '/mandi'], [s.hi, url]],
      desc: `${s.hi} (${s.en}) की मंडियों के ताज़ा भाव, ${day(s.date)}: ${top} प्रति क्विंटल। ${s.rows.length} फसलें, मंडीवार न्यूनतम और अधिकतम भाव।`,
      body: `<h1>${esc(s.hi)} मंडी भाव, ${day(s.date)}</h1><p>${esc(s.hi)} (${esc(s.en)}) की मंडियों से आए ${s.rows.length} फसलों के भाव, रुपये प्रति क्विंटल। फसल पर दबाकर मंडीवार भाव देखें।</p>${staleNote(s.date, today)}
${share(`${s.hi} मंडी भाव, ${day(s.date)}: ${top} प्रति क्विंटल`, url)}
<div class="t"><table><tr><th>फसल</th><th class="n">बीच का भाव</th><th class="n">सबसे ऊँचा भाव</th></tr>${s.rows.map(([code, c]) => `<tr><td><a href="${link(code, c)}">${nm(code).icon} ${esc(nm(code).hi)}</a><small>${c.count} मंडी • ${day(c.date)}</small></td><td class="n">${rs(c.median)}</td><td class="n">${rs(c.markets[0][4])}<small>${esc(c.markets[0][0])}</small></td></tr>`).join('')}</table></div>
<h2>दूसरे राज्यों के मंडी भाव</h2><div class="g">${states.filter((o) => o !== s).map((o) => `<a href="/mandi/${o.slug}">${esc(o.hi)}<small>${esc(o.en)}</small></a>`).join('')}</div>` }));

    for (const [code, c] of s.rows) {
      if (!c.page) continue;
      const n = nm(code), u = `${url}/${n.slug}`, best = c.markets[0], low = c.markets[c.markets.length - 1];
      // The feed lists at most 25 markets, highest first: then the lowest price is not known
      const cut = new Set(c.markets.map((m) => m[0])).size < c.count;
      const title = `${s.hi} ${n.hi} मंडी भाव ${day(c.date)}: ${rs(c.median)}/क्विंटल`;
      const answer = `${day(c.date)} को ${s.hi} की ${c.count} मंडियों में ${n.hi} का बीच का भाव ${rs(c.median)} प्रति क्विंटल रहा। सबसे ऊँचा भाव ${best[0]} मंडी (${best[1]}) में ${rs(best[4])}${cut || low[4] === best[4] ? '' : ` और सबसे कम ${low[0]} में ${rs(low[4])}`} रहा।`;
      const prev = c.days.length > 1 ? c.days[c.days.length - 2] : null;
      const others = byCrop[code].filter((x) => x.slug !== s.slug && x.c.page).slice(0, 12);
      add(u, c.date, html({ url: u, title, date: c.date, crumbs: [['मंडी भाव', '/mandi'], [s.hi, url], [n.hi, u]], desc: `${n.en} mandi bhav ${s.en}: ${answer}`.slice(0, 158),
        faq: [[`${s.hi} में आज ${n.hi} का भाव क्या है?`, answer], [`${s.hi} में ${n.hi} का सबसे अच्छा भाव किस मंडी में है?`, `${day(best[6])} को ${best[0]} मंडी, ${best[1]} में ${rs(best[4])} प्रति क्विंटल। दूर की मंडी जाने से पहले भाड़ा और ख़र्च जोड़ लें।`]],
        body: `<h1>${n.icon} ${esc(s.hi)} में ${esc(n.hi)} का मंडी भाव, ${day(c.date)}</h1>
<p class="ans"><b>${rs(c.median)}</b> प्रति क्विंटल<br>${esc(answer)}${prev ? ` ${day(prev[0])} को बीच का भाव ${rs(prev[1])} था।` : ''}</p>${staleNote(c.date, today)}
${share(`${s.hi} ${n.hi} मंडी भाव, ${day(c.date)}: ${rs(c.median)} प्रति क्विंटल। सबसे ऊँचा ${best[0]}: ${rs(best[4])}`, u)}
<h2>${cut ? `${esc(n.hi)}: सबसे ऊँचे भाव वाली मंडियाँ` : `मंडीवार ${esc(n.hi)} भाव`} (₹ प्रति क्विंटल)</h2><div class="t"><table><tr><th>मंडी</th><th class="n">न्यूनतम</th><th class="n">आम भाव</th><th class="n">अधिकतम</th></tr>${c.markets.map((m) => `<tr><td>${esc(m[0])}<small>${esc(m[1])}${m[2] && m[2] !== 'Other' ? ' • ' + esc(m[2]) : ''} • ${day(m[6])}</small></td><td class="n">${rs(m[3])}</td><td class="n"><b>${rs(m[4])}</b></td><td class="n">${rs(m[5])}</td></tr>`).join('')}</table></div>
${c.days.length > 2 ? `<h2>पिछले दिनों का भाव</h2><div class="t"><table><tr><th>तारीख</th><th class="n">बीच का भाव</th></tr>${[...c.days].reverse().map(([d, v]) => `<tr><td>${day(d)}</td><td class="n">${rs(v)}</td></tr>`).join('')}</table></div>` : ''}
${others.length ? `<h2>दूसरे राज्यों में ${esc(n.hi)} का भाव</h2><div class="g">${others.map((x) => `<a href="/mandi/${x.slug}/${n.slug}">${esc(x.hi)}<small>${rs(x.c.median)} • ${day(x.c.date)}</small></a>`).join('')}</div>` : ''}
<p><a href="${url}">${esc(s.hi)} की सभी फसलों के भाव</a> • <a href="/crops/${n.slug}">${esc(n.hi)} की खेती: किस्में, खाद, रोग</a></p>` }));
    }
  }

  for (const code of cropPages) {
    const n = nm(code), u = `/mandi/${n.slug}`, list = byCrop[code].slice().sort((a, b) => b.c.count - a.c.count);
    const date = list.reduce((a, x) => (x.c.date > a ? x.c.date : a), ''), total = list.reduce((t, x) => t + x.c.count, 0);
    const recent = list.filter((x) => daysOld(x.c.date, date) <= 3);
    const m = mid(recent.map((x) => x.c.median)), hi = recent.reduce((a, x) => (x.c.median > a.c.median ? x : a));
    const answer = recent.length > 1 ? `${day(date)} तक ${recent.length} राज्यों में ${n.hi} का बीच का भाव ${rs(m)} प्रति क्विंटल रहा। राज्यों में सबसे ऊँचा ${hi.hi} में ${rs(hi.c.median)} रहा।` : `${day(hi.c.date)} को ${hi.hi} में ${n.hi} का बीच का भाव ${rs(hi.c.median)} प्रति क्विंटल रहा।`;
    add(u, date, html({ url: u, date, title: `${n.hi} मंडी भाव ${day(date)} (${n.en} Price): राज्यवार | मृदक`, crumbs: [['मंडी भाव', '/mandi'], [n.hi, u]], desc: `${n.en} mandi bhav: ${answer} मंडीवार भाव मुफ़्त देखें।`.slice(0, 158),
      faq: [[`आज ${n.hi} का मंडी भाव क्या है?`, answer]],
      body: `<h1>${n.icon} ${esc(n.hi)} का मंडी भाव, ${day(date)}</h1><p class="ans">${esc(answer)}</p>${staleNote(date, today)}
${share(`${n.hi} मंडी भाव: ${answer}`, u)}
<h2>राज्यवार ${esc(n.hi)} भाव (₹ प्रति क्विंटल)</h2><div class="t"><table><tr><th>राज्य</th><th class="n">बीच का भाव</th><th class="n">सबसे ऊँचा भाव</th></tr>${list.map((x) => `<tr><td><a href="/mandi/${x.slug}${x.c.page ? '/' + n.slug : ''}">${esc(x.hi)}</a><small>${x.c.count} मंडी • ${day(x.c.date)}</small></td><td class="n"><b>${rs(x.c.median)}</b></td><td class="n">${rs(x.c.markets[0][4])}<small>${esc(x.c.markets[0][0])}</small></td></tr>`).join('')}</table></div>
<p><a href="/crops/${n.slug}">${esc(n.hi)} की खेती: किस्में, खाद, रोग</a></p>` }));
  }

  if (states.length) add('/mandi', allDate, html({ url: '/mandi', date: allDate, title: `आज का मंडी भाव ${day(allDate)}: सभी राज्य और फसलें | मृदक`, crumbs: [['मंडी भाव', '/mandi']],
    desc: `आज का मंडी भाव: ${states.length} राज्यों की मंडियों में गेहूँ, धान, सरसों, सोयाबीन, प्याज, आलू समेत ${Object.keys(byCrop).length} फसलों के ताज़ा भाव। मुफ़्त, बिना लॉगिन।`,
    body: `<h1>आज का मंडी भाव, ${day(allDate)}</h1><p>${states.length} राज्यों की मंडियों से आए भाव, रुपये प्रति क्विंटल। अपना राज्य या फसल चुनें।</p>${share(`आज का मंडी भाव, ${day(allDate)}: अपने राज्य और फसल का भाव मुफ़्त देखें`, '/mandi')}
<h2>राज्य चुनें</h2><div class="g">${states.map((s) => `<a href="/mandi/${s.slug}">${esc(s.hi)}<small>${s.rows.length} फसलें</small></a>`).join('')}</div>
<h2>फसल चुनें</h2><div class="g">${cropPages.sort((a, b) => byCrop[b].reduce((t, x) => t + x.c.count, 0) - byCrop[a].reduce((t, x) => t + x.c.count, 0)).map((code) => `<a href="/mandi/${nm(code).slug}">${nm(code).icon} ${esc(nm(code).hi)}<small>${esc(nm(code).en)}</small></a>`).join('')}</div>` }));
  return { files, urls, crops: cropPages.map((c) => cropSlugs[c]) };
}

// ---------------------------------------------------------------- run
async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
  const out = path.resolve(root, args.out || 'web_app'), today = new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
  const get = async (url) => { const r = await fetch(url, { headers: { 'User-Agent': 'mridak-build/1.0' }, signal: AbortSignal.timeout(40000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  // Yesterday's copy from the live site. Only "never published yet" may start empty: on any other
  // failure stop, or every page that is waiting on an old price would vanish from the site.
  let store = {};
  if (!args.from) {
    const read = () => fetch(`${SITE}/mandi/history.json`, { headers: { 'User-Agent': 'mridak-build/1.0' }, signal: AbortSignal.timeout(40000) });
    const r = await read().catch(() => new Promise((go) => setTimeout(go, 10000)).then(read));
    if (r.ok) store = await r.json(); else if (r.status !== 404) throw new Error('history.json: HTTP ' + r.status);
  }
  let ok = 0;
  const late = []; // our API may first answer with an older cached copy while it fetches the new one
  for (const state of Object.keys(STATES)) {
    try {
      const feed = args.from ? JSON.parse(fs.readFileSync(path.join(args.from, state.replace(/ /g, '_') + '.json'), 'utf8')) : await get(API + encodeURIComponent(state));
      merge(store, state, feed, today); ok++;
      if (!args.from && !(Date.now() - Date.parse(feed.meta && feed.meta.fetchedAt) < 5 * 36e5)) late.push(state);
    } catch (e) { console.log(`  ${state}: no new prices (${e.message})`); }
    if (!args.from) await new Promise((r) => setTimeout(r, Number(args.pause) || 2000)); // gentle on our own API
  }
  for (const state of late) {
    try { merge(store, state, await get(API + encodeURIComponent(state)), today); } catch (e) { /* the first answer stays */ }
    await new Promise((r) => setTimeout(r, Number(args.pause) || 2000));
  }
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'web_simulator/crop-catalog-data.js'), 'utf8').match(/window\.MRIDAK_CROP_CATALOG = (\[.*?\]);/s)[1]);
  const slugs = JSON.parse(fs.readFileSync(path.join(root, 'scripts/seo/crop-slugs.json'), 'utf8'));
  const { files, urls, crops } = buildPages(store, catalog, slugs, today);
  if (!files.size) throw new Error('no prices at all');
  fs.rmSync(path.join(out, 'mandi'), { recursive: true, force: true });
  for (const [f, t] of files) { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); }
  fs.writeFileSync(path.join(out, 'mandi/history.json'), JSON.stringify(store));
  fs.writeFileSync(path.join(out, 'sitemap-mandi.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${SITE}${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  // Crop guides point at their own price page when there is one
  const has = new Set(crops); let linked = 0;
  for (const f of fs.readdirSync(path.join(out, 'crops'))) {
    const p = path.join(out, 'crops', f), slug = f.replace(/\.html$/, ''), t = fs.readFileSync(p, 'utf8');
    const to = slug === 'index' ? '/mandi' : has.has(slug) ? '/mandi/' + slug : '';
    if (to && t.includes('href="/#mandi"')) { fs.writeFileSync(p, t.replace('href="/#mandi"', `href="${to}"`)); linked++; }
  }
  console.log(`✓ mandi/ (${files.size} pages, ${ok}/${Object.keys(STATES).length} states answered, ${urls.length} in sitemap-mandi.xml, ${linked} crop guides linked)`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
