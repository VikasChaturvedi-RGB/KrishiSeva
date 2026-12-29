#!/usr/bin/env node
// ============================================================================
// Public mandi-price pages for search engines (SEO / AEO)
//   <out>/mandi/index.html                 every state and crop
//   <out>/mandi/<state>/index.html         all crops of one state
//   <out>/mandi/<crop>.html                one crop, every state
//   <out>/mandi/<state>/<crop>.html        one crop in one state, market by market
//   <out>/mandi/<language>/…              the same in English (all states) and in each state's own language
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
import { LANG } from './mandi-lang.mjs';
import { GUIDES } from './crop-lang.mjs';
import { mspOn, MSP, MSP_SOURCE } from './msp.mjs';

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
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = {};
const dayIn = (l) => (iso) => (fmt[l] = fmt[l] || new Intl.DateTimeFormat(l + '-IN-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })).format(new Date(iso + 'T00:00:00Z')).replace(/(\p{L}\p{M}*),/u, '$1');
const sfmt = {};
const shortIn = (l) => (iso) => (sfmt[l] = sfmt[l] || new Intl.DateTimeFormat(l + '-IN-u-nu-latn', { day: 'numeric', month: 'short', timeZone: 'UTC' })).format(new Date(iso + 'T00:00:00Z'));
// Sold by count or bunch in some markets: a price per kg would mislead
const NO_KG = new Set(['COCONUT', 'ROSE']);
const fill = (t, v) => t.replace(/\{(\w)\}/g, (_, k) => v[k]);
const rs = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const daysOld = (iso, today) => Math.round((Date.parse(today) - Date.parse(iso)) / 864e5);
const mid = (xs) => { const a = [...xs].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2); };
const clean = (t) => String(t || '').replace(/\s*[(/].*$/, '').trim();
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
    // One crop can hold two products (dry and green chilli): never put their prices in one row of days
    const com = (rows[0].commodity || '').trim();
    const days = ((old && (!old.com || old.com === com) && old.days) || []).filter(([d]) => d !== date && daysOld(d, today) <= KEEP_DAYS);
    days.push([date, c.medianModalInrPerQtl]);
    mine[code] = {
      date, com, median: c.medianModalInrPerQtl, count: Math.max(c.marketsReporting || 0, new Set(rows.map((m) => m.market)).size),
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
.t{overflow-x:auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px}table{width:100%;border-collapse:collapse;font-size:15px}th,td{padding:9px 10px;text-align:left;border-top:1px solid #e2e8f0}tr:first-child th{border-top:0}th{color:#475569;font-size:13px}td.n,th.n{text-align:right}td.n{white-space:nowrap}td small{display:block;color:#64748b;white-space:normal;overflow-wrap:anywhere}td:first-child{overflow-wrap:anywhere}@media(max-width:420px){th,td{padding:9px 6px}table{font-size:14px}th{font-size:12px}}
.cta{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.cta a{flex:1 1 200px;text-align:center;text-decoration:none;font-weight:700;padding:12px;border-radius:12px;background:#14532d;color:#fff}.cta a.alt{background:#fff;color:#14532d;border:2px solid #14532d}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.g a{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:10px;text-decoration:none;color:#0f172a;font-weight:600}.g small{display:block;color:#64748b;font-weight:400}
details{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:10px 14px;margin:8px 0}summary{font-weight:700;color:#0f172a;cursor:pointer}.hero{background:#f0fdf4;border:1px solid #bbf7d0;border-radius:16px;padding:14px;color:#14532d}.hero .big{font-size:34px;line-height:1.1}.hero .kg{display:inline-block;margin-top:4px;background:#fff;border:1px solid #bbf7d0;border-radius:99px;padding:2px 10px;font-weight:700}.hero .src{display:block;margin-top:10px;color:#475569}
.chips{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:8px;margin-top:12px}.chip{background:#fff;border-radius:12px;padding:8px 10px;border:1px solid #e2e8f0;border-top:4px solid #94a3b8}.chip b{display:block;font-size:15px;color:#0f172a}.chip small{color:#475569;font-size:12px}.chip.up{border-top-color:#16a34a}.chip.up b{color:#15803d}.chip.dn{border-top-color:#dc2626}.chip.dn b{color:#b91c1c}
.bars{display:flex;align-items:flex-end;gap:6px;height:170px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 10px 8px}.bars div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;min-width:0}.bars i{display:block;width:100%;max-width:38px;background:linear-gradient(#22c55e,#15803d);border-radius:6px 6px 2px 2px}.bars div:last-child i{background:linear-gradient(#f59e0b,#b45309)}.bars span{font-size:10px;color:#334155;white-space:nowrap}.bars small{font-size:10px;color:#64748b;white-space:nowrap;margin-top:4px}
.mk a.go{text-decoration:none;color:#0f172a}.mk a.go:active b,.mk a.go:hover b{color:#166534}.mk{background:#fff;border:1px solid #e2e8f0;border-radius:12px}.mk div{display:grid;grid-template-columns:minmax(0,44%) minmax(0,1fr) 96px;gap:8px;align-items:center;padding:9px 10px;border-top:1px solid #e2e8f0}.mk>div:first-child{border-top:0}.mk details{border:0;border-top:1px solid #e2e8f0;border-radius:0;margin:0;padding:0}.mk summary{padding:10px;text-align:center;color:#166534}.mk p{margin:0;min-width:0;overflow-wrap:anywhere;line-height:1.3}.mk small{display:block;color:#64748b;font-size:12px}.mk .n{text-align:right}.bar{display:block;height:10px;background:#f1f5f9;border-radius:99px;overflow:hidden}.bar i{display:block;height:100%;background:#22c55e;border-radius:99px}
.tr{background:#fff;border:1px solid #e2e8f0;border-left:4px solid #16a34a;border-radius:12px;padding:10px 12px;margin:12px 0}footer{max-width:760px;margin:24px auto 0;padding:16px;font-size:13px;color:#475569;border-top:1px solid #e2e8f0}`;
const GTM = `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:(function(){try{return localStorage.getItem('mridak_analytics_consent_v1')==='yes'?'granted':'denied'}catch(e){return 'denied'}})()});dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});</script>
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-MBCCK936"></script>`;

function html({ l, url, title, desc, crumbs, body, faq = [], date, versions }) {
  const t = LANG[l], list = [[t.brand, t.home], ...crumbs];
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', name: title, url: SITE + url, inLanguage: l + '-IN', dateModified: date, publisher: { '@type': 'Organization', name: 'Mridak (मृदक)', url: SITE + '/' } },
    { '@type': 'BreadcrumbList', itemListElement: list.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) },
    ...(faq.length ? [{ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] : [])] };
  const alt = versions.length > 1 ? versions.map(([x, u]) => `<link rel="alternate" hreflang="${x}" href="${SITE + u}">`).join('') : '';
  const other = versions.filter(([x]) => x !== l);
  return `<!DOCTYPE html>
<html lang="${l}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE + url}">${alt}<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:url" content="${SITE + url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/icons/icon-512.png"><meta property="og:site_name" content="मृदक (Mridak)"><meta property="og:locale" content="${t.locale}"><meta name="twitter:card" content="summary">
<meta name="theme-color" content="#14532d"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
${GTM}
<style>${CSS}</style><script type="application/ld+json">${json(ld)}</script></head>
<body><header><a href="${t.home}">🌱 ${l === 'hi' ? 'मृदक (Mridak)' : esc(t.brand)}</a><a class="app" href="${t.home}#mandi">${esc(t.app)}</a></header><main>
<nav>${list.map(([n, u], i) => (i < list.length - 1 ? `<a href="${u}">${esc(n)}</a> › ` : esc(n))).join('')}</nav>
${body}
${faq.length ? `<h2>${esc(t.faq)}</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}` : ''}
${other.length ? `<p>${esc(t.read)}: ${other.map(([x, u]) => `<a href="${u}" hreflang="${x}" lang="${x}">${LANG[x].name}</a>`).join(' • ')}</p>` : ''}
</main><footer><p>${esc(t.foot)}</p>
<p><a href="${t.home}">Mridak</a>${t.allPrices ? ` • <a href="${base(l)}">${esc(t.allPrices)}</a>` : ''}${t.guides ? ` • <a href="/crops">${esc(t.guides)}</a>` : ''} • <a href="/download">Android</a> • <a href="/privacy">${esc(t.privacy)}</a></p></footer></body></html>
`;
}
const base = (l) => (l === 'hi' ? '/mandi' : '/mandi/' + l);

// names: { <language>: (Hindi crop name) => name in that language }
export function buildPages(store, catalog, cropSlugs, today, names = {}) {
  const files = new Map(), urls = [], cat = Object.fromEntries(catalog.map((c) => [c.code, c]));
  const cropName = (l, code) => (LANG[l].crops && LANG[l].crops[code]) || clean(l === 'hi' ? cat[code].hi : l === 'en' ? cat[code].en : names[l] && names[l](cat[code].hi));
  const add = (url, date, content) => { files.set(url, content); if (daysOld(date, today) <= FRESH_DAYS) urls.push([url, date]); };

  // What each language can show: its states, and in them the crops it has a name for
  const sets = {};
  for (const [l, t] of Object.entries(LANG)) {
    const states = [], byCrop = {};
    for (const [state, [slug, hi, en]] of Object.entries(STATES)) {
      const name = t.all ? (l === 'hi' ? hi : en || state) : t.states[state];
      if (!name) continue;
      const rows = Object.entries(store[state] || {}).filter(([code, c]) => cat[code] && cropSlugs[code] && cropName(l, code) && daysOld(c.date, today) <= DROP_DAYS)
        .sort((a, b) => b[1].count - a[1].count || (a[0] < b[0] ? -1 : 1));
      if (!rows.length) continue;
      states.push({ slug, name, en: en || state, rows, date: rows.reduce((a, [, c]) => (c.date > a ? c.date : a), '') });
      for (const [code, c] of rows) (byCrop[code] = byCrop[code] || []).push({ slug, name, c });
    }
    sets[l] = { states, byCrop, national: new Set(t.all ? Object.keys(byCrop).filter((code) => byCrop[code].reduce((n, x) => n + x.c.count, 0) >= MIN_MARKETS) : []) };
  }
  const langs = Object.keys(LANG);
  const versions = (tail, has) => langs.filter((l) => has(sets[l])).map((l) => [l, base(l) + tail]);

  for (const l of langs) {
    const t = LANG[l], { states, byCrop, national } = sets[l], day = dayIn(l), root0 = base(l);
    const short = shortIn(l);
    const nm = (code) => ({ name: cropName(l, code), en: clean(cat[code].en), icon: cat[code].icon || '🌱', slug: cropSlugs[code] });
    const top0 = t.all ? [[t.mandi, root0]] : [];
    const share = (text, url) => `<div class="cta"><a href="https://wa.me/?text=${encodeURIComponent(text + '\n' + SITE + url)}" rel="nofollow">${esc(t.share)}</a><a class="alt" href="${t.home}#mandi">${esc(t.see)}</a></div>`;
    const staleNote = (date) => (daysOld(date, today) > 3 ? `<p class="old">${esc(fill(t.old, { D: day(date) }))}</p>` : '');

    for (const s of states) {
      const url = `${root0}/${s.slug}`, N = s.rows.length, D = day(s.date), v = { S: s.name, E: s.en, N, D, L: s.rows.slice(0, 3).map(([code, c]) => `${nm(code).name} ${rs(c.median)}`).join(', ') };
      const cell = (code, c) => { const to = c.page ? `${url}/${nm(code).slug}` : national.has(code) ? `${root0}/${nm(code).slug}` : t.guides ? `/crops/${nm(code).slug}` : ''; return `${to ? `<a href="${to}">` : '<b>'}${nm(code).icon} ${esc(nm(code).name)}${to ? '</a>' : '</b>'}`; };
      const near = states.filter((o) => o !== s);
      add(url, s.date, html({ l, url, title: fill(t.sTitle, v), desc: fill(t.sDesc, v), date: s.date, crumbs: [...top0, [t.all ? s.name : fill(t.sH, v).split(',')[0], url]], versions: versions('/' + s.slug, (x) => x.states.some((o) => o.slug === s.slug)),
        body: `<h1>${esc(fill(t.sH, v))}</h1><p>${esc(fill(t.sIntro, v))}</p>${staleNote(s.date)}
${share(`${fill(t.sH, v)}: ${v.L} (${t.unit})`, url)}
<div class="t"><table><tr><th>${esc(t.crop)}</th><th class="n">${esc(t.mid)}</th><th class="n">${esc(t.top)}</th></tr>${s.rows.map(([code, c]) => `<tr><td>${cell(code, c)}<small>${esc(fill(t.markets, { N: c.count }))} • ${day(c.date)}</small></td><td class="n">${rs(c.median)}</td><td class="n">${rs(c.markets[0][4])}<small>${esc(c.markets[0][0])}</small></td></tr>`).join('')}</table></div>
${near.length ? `<h2>${esc(t.otherStates)}</h2><div class="g">${near.map((o) => `<a href="${root0}/${o.slug}">${esc(o.name)}<small>${esc(o.en)}</small></a>`).join('')}</div>` : ''}` }));

      for (const [code, c] of s.rows) {
        if (!c.page) continue;
        const n = nm(code), tail = `/${s.slug}/${n.slug}`, u = root0 + tail, best = c.markets[0], low = c.markets[c.markets.length - 1];
        // The feed lists at most 25 markets, highest first: then the lowest price is not known
        const part = new Set(c.markets.map((m) => m[0])).size < c.count;
        const w = { S: s.name, C: n.name, E: c.com, N: c.count, D: day(c.date), P: rs(c.median) };
        const high = fill(t.high, { M: best[0], T: best[1], H: rs(best[4]) });
        const answer = [fill(t.ans, w), high, part || low[4] === best[4] ? '' : fill(t.low, { M: low[0], H: rs(low[4]) })].filter(Boolean).join(' ');
        const prev = c.days.length > 1 ? c.days[c.days.length - 2] : null;
        const others = byCrop[code].filter((x) => x.slug !== s.slug && x.c.page).slice(0, 12);
        // Trend over the days we keep: first day against today, and the range between
        const first = c.days.length > 2 && daysOld(c.days[0][0], c.date) >= 2 ? c.days[0] : null;
        const change = first ? c.median - first[1] : 0, pct = first ? Math.round((Math.abs(change) / first[1]) * 100) : 0;
        const trend = first ? fill(pct < 3 ? t.tSame : change > 0 ? t.tUp : t.tDown, { D: day(first[0]), P: rs(first[1]), H: `${rs(Math.abs(change))} (${pct}%)` }) : '';
        const meds = c.days.map(([, m]) => m), range = first ? fill(t.tRange, { N: c.days.length, L: rs(Math.min(...meds)), H: rs(Math.max(...meds)) }) : '';
        // Today against the government MSP (official PIB figures, scripts/seo/msp.mjs)
        const ms = mspOn(code, c.com, c.date), mp = ms && ms.now.p;
        const mspTxt = ms ? (mp.length > 1 ? fill(t.mspEq.split(/(?<=\{P\}[।.])/)[0], { Y: ms.now.label, P: mp.map(rs).join(' – ') })
          : fill(Math.abs(c.median - mp[0]) / mp[0] < 0.02 ? t.mspEq : c.median > mp[0] ? t.mspUp : t.mspDown, { Y: ms.now.label, P: rs(mp[0]), H: `${rs(Math.abs(c.median - mp[0]))} (${Math.round((Math.abs(c.median - mp[0]) / mp[0]) * 100)}%)` }))
          + (ms.next ? ' ' + fill(t.mspNext, { D: day(ms.next.from), P: ms.next.p.map(rs).join(' – ') }) : '') : '';
        // This state against the middle of all states with fresh prices (Hindi pages list every state)
        const allSt = (sets.hi.byCrop[code] || []).filter((x) => x.c.com === c.com && Math.abs(daysOld(x.c.date, c.date)) <= 3);
        const nat = allSt.length >= 3 ? mid(allSt.map((x) => x.c.median)) : 0, nd = c.median - nat, np = nat ? Math.round((Math.abs(nd) / nat) * 100) : 0;
        const natTxt = nat ? fill(np < 3 ? t.natEq : nd > 0 ? t.natUp : t.natDown, { S: s.name, P: rs(nat), N: allSt.length, H: `${rs(Math.abs(nd))} (${np}%)` }) : '';
        const gap = !part && low !== best && best[4] > low[4] ? fill(t.gap, { H: rs(best[4] - low[4]), N: Math.round(((best[4] - low[4]) / low[4]) * 100) }) : '';
        // What the page shows: numbers and pictures; the sentences go into the questions below
        const kg = NO_KG.has(code) ? '' : `<span class="kg">₹${(c.median / 100).toLocaleString('en-IN', { maximumFractionDigits: 1 })} ${esc(t.perKg)}</span>`;
        const chip = (dir, top, sub) => `<span class="chip ${dir}"><b>${top}</b><small>${sub}</small></span>`;
        const arrow = (d, p) => (p < 3 ? '≈' : d > 0 ? '▲' : '▼'), cls = (d, p) => (p < 3 ? 'eq' : d > 0 ? 'up' : 'dn');
        const chips = [
          first ? chip(cls(change, pct), `${arrow(change, pct)} ${pct}%`, `${short(first[0])} → ${short(c.date)}`) : '',
          ms ? (mp.length > 1 ? chip('eq', `MSP ${mp.map(rs).join('–')}`, ms.now.label)
            : chip(cls(c.median - mp[0], Math.abs(c.median - mp[0]) / mp[0] < 0.02 ? 0 : 9), `MSP ${rs(mp[0])}`, `${arrow(c.median - mp[0], Math.abs(c.median - mp[0]) / mp[0] < 0.02 ? 0 : 9)} ${rs(Math.abs(c.median - mp[0]))} • ${ms.now.label}`)) : '',
          nat ? chip(cls(nd, np), `${esc(t.kIndia)} ${rs(nat)}`, `${arrow(nd, np)} ${rs(Math.abs(nd))} (${np}%)`) : ''].filter(Boolean).join('');
        // Bars run from a little under the lowest price, so differences between markets show
        const top = Math.max(...c.markets.map((m) => m[4])), floor = Math.min(...c.markets.map((m) => m[4])) * 0.8;
        const row = (m) => `<div><p><b>${esc(m[0])}</b><small>${esc(m[1])}${m[2] && m[2] !== 'Other' && m[2] !== c.com ? ' • ' + esc(m[2]) : ''}${m[6] !== c.date ? ' • ' + short(m[6]) : ''}</small></p><span class="bar"><i style="width:${top > floor ? Math.max(6, Math.round(((m[4] - floor) / (top - floor)) * 100)) : 60}%"></i></span><p class="n"><b>${rs(m[4])}</b><small>${m[3] !== m[5] ? `${rs(m[3])}–${rs(m[5])}` : ''}</small></p></div>`;
        const lo = Math.min(...meds) * 0.85, hiD = Math.max(...meds);
        const chart = c.days.length > 2 ? `<div class="bars" aria-hidden="true">${c.days.map(([d, v]) => `<div><span>${Math.round(v).toLocaleString('en-IN')}</span><i style="height:${hiD > lo ? Math.round(15 + (85 * (v - lo)) / (hiD - lo)) : 60}%"></i><small>${short(d)}</small></div>`).join('')}</div>` : '';
        const guide = t.guide ? `<a href="/crops/${n.slug}">${esc(fill(t.guide, w))}</a>` : GUIDES[l] && GUIDES[l].crops.includes(code) ? `<a href="/crops/${l}/${n.slug}">${esc(fill(GUIDES[l].w.more, w))}</a>` : '';
        add(u, c.date, html({ l, url: u, title: `${c.date === today ? t.todayW : t.latestW} ${fill(t.cTitle, w)}`, date: c.date, crumbs: [...top0, [s.name, url], [n.name, u]], desc: answer.slice(0, 158), versions: versions(tail, (x) => x.states.some((o) => o.slug === s.slug && o.rows.some(([k]) => k === code))),
          faq: [[fill(t.q1, w), `${answer}${prev ? ' ' + fill(t.prev, { D: day(prev[0]), P: rs(prev[1]) }) : ''}${natTxt ? ' ' + natTxt : ''}`],
            ...(trend ? [[fill(t.q3, w), `${trend} ${range}`]] : []),
            ...(ms ? [[fill(t.q4, w), `${mspTxt} ${t.mspNote}`]] : []),
            [fill(t.q2, w), `${day(best[6])}: ${high}${gap ? ' ' + gap : ''} ${t.freight}`]],
          body: `<h1>${n.icon} ${esc(fill(t.cH, w))}</h1>
<div class="hero"><div><b class="big">${rs(c.median)}</b> <span>${esc(t.unit)}</span></div>${kg}${chips ? `<div class="chips">${chips}</div>` : ''}<small class="src">${esc(fill(t.markets, { N: c.count }))} • ${day(c.date)}${c.com ? ' • ' + esc(c.com) : ''}</small></div>${staleNote(c.date)}
${chart ? `<h2>${esc(t.days)}</h2>${chart}` : ''}
<h2>${esc(fill(part ? t.listCut : t.list, w))}</h2><div class="mk">${c.markets.slice(0, 10).map(row).join('')}${c.markets.length > 10 ? `<details><summary>+${c.markets.length - 10}</summary>${c.markets.slice(10).map(row).join('')}</details>` : ''}</div>
${share(`${fill(t.cH, w)}: ${rs(c.median)} ${t.unit}. ${high}`, u)}
${others.length ? `<h2>${esc(fill(t.others, w))}</h2><div class="g">${others.map((x) => `<a href="${root0}/${x.slug}/${n.slug}">${esc(x.name)}<small>${rs(x.c.median)} • ${short(x.c.date)}</small></a>`).join('')}</div>` : ''}
<p><a href="${url}">${esc(fill(t.back, w))}</a>${guide ? ' • ' + guide : ''}</p>` }));
      }
    }

    for (const code of national) {
      const n = nm(code), tail = '/' + n.slug, u = root0 + tail, list = byCrop[code].slice().sort((a, b) => b.c.count - a.c.count);
      const date = list.reduce((a, x) => (x.c.date > a ? x.c.date : a), '');
      // One product only (dry and green chilli are one crop code): the product of the biggest state
      const com = list[0].c.com, same = list.filter((x) => x.c.com === com), recent = same.filter((x) => daysOld(x.c.date, date) <= 3);
      const P0 = mid(recent.map((x) => x.c.median));
      // "Highest state" only among states with several markets: one market is not a state's price
      const solid = recent.filter((x) => x.c.count >= MIN_MARKETS), hi = solid.length > 1 ? solid.reduce((a, x) => (x.c.median > a.c.median ? x : a)) : null;
      const w = { C: n.name, E: n.en, D: day(date), N: recent.length, P: rs(P0) };
      const answer = recent.length > 1 ? [fill(t.nAns, w), hi ? fill(t.nHigh, { S: hi.name, H: rs(hi.c.median), M: hi.c.count }) : ''].filter(Boolean).join(' ')
        : fill(t.ans, { ...w, S: recent[0].name, N: recent[0].c.count, P: rs(recent[0].c.median) });
      // All-India day by day: middle of the states that reported that day (at least 3)
      const byDay = {};
      for (const x of same) for (const [d, v] of x.c.days || []) (byDay[d] = byDay[d] || []).push(v);
      // A day counts only when most states reported it: a half-reported day (often today) swings the middle
      const most = Math.max(0, ...Object.values(byDay).map((v) => v.length));
      const series = Object.keys(byDay).sort().filter((d) => byDay[d].length >= Math.max(3, Math.ceil(most / 2)) && daysOld(d, date) <= KEEP_DAYS).map((d) => [d, mid(byDay[d])]);
      const last = series[series.length - 1], first = series.length > 2 && daysOld(series[0][0], last[0]) >= 2 ? series[0] : null;
      // The trend compares each state with itself (first day against its latest day), then takes the middle
      const moves = same.filter((x) => (x.c.days || []).length >= 3).map((x) => (x.c.days[x.c.days.length - 1][1] - x.c.days[0][1]) / x.c.days[0][1]);
      const mv = first && moves.length >= 3 ? ((a) => (a.length % 2 ? a[a.length >> 1] : (a[(a.length >> 1) - 1] + a[a.length >> 1]) / 2))(moves.slice().sort((p, q) => p - q)) : null, change = mv || 0, pct = mv === null ? 0 : Math.round(Math.abs(mv) * 100);
      const meds = series.map(([, v]) => v);
      const trend = mv !== null ? `${fill(pct < 3 ? t.nSame : change > 0 ? t.nUp : t.nDown, { D: day(first[0]), N: moves.length, H: pct })} ${fill(t.tRange, { N: series.length, L: rs(Math.min(...meds)), H: rs(Math.max(...meds)) })}` : '';
      const ms = recent.length > 1 ? mspOn(code, com, date) : null, mp = ms && ms.now.p, md = mp ? P0 - mp[0] : 0, mq = mp ? Math.abs(md) / mp[0] : 0;
      const mspTxt = ms ? (mp.length > 1 ? fill(t.mspEq.split(/(?<=\{P\}[।.])/)[0], { Y: ms.now.label, P: mp.map(rs).join(' – ') })
        : fill(mq < 0.02 ? t.mspEq : md > 0 ? t.mspUp : t.mspDown, { Y: ms.now.label, P: rs(mp[0]), H: `${rs(Math.abs(md))} (${Math.round(mq * 100)}%)` }))
        + (ms.next ? ' ' + fill(t.mspNext, { D: day(ms.next.from), P: ms.next.p.map(rs).join(' – ') }) : '') : '';
      const kg = NO_KG.has(code) ? '' : `<span class="kg">₹${(P0 / 100).toLocaleString('en-IN', { maximumFractionDigits: 1 })} ${esc(t.perKg)}</span>`;
      const chip = (dir, top, sub) => `<span class="chip ${dir}"><b>${top}</b><small>${sub}</small></span>`;
      const arrow = (d, p) => (p < 3 ? '≈' : d > 0 ? '▲' : '▼'), cls = (d, p) => (p < 3 ? 'eq' : d > 0 ? 'up' : 'dn');
      const nMk = recent.reduce((a, x) => a + x.c.count, 0);
      const chips = [
        mv !== null ? chip(cls(change, pct), `${arrow(change, pct)} ${pct}%`, `${short(first[0])} → ${short(last[0])}`) : '',
        ms ? (mp.length > 1 ? chip('eq', `MSP ${mp.map(rs).join('–')}`, ms.now.label)
          : chip(cls(md, mq < 0.02 ? 0 : 9), `MSP ${rs(mp[0])}`, `${arrow(md, mq < 0.02 ? 0 : 9)} ${rs(Math.abs(md))} • ${ms.now.label}`)) : '',
        recent.length > 1 ? chip('eq', `📍 ${esc(fill(t.nStates, { N: recent.length }))}`, esc(fill(t.markets, { N: nMk }))) : ''].filter(Boolean).join('');
      const lo = meds.length ? Math.min(...meds) * 0.85 : 0, hiD = meds.length ? Math.max(...meds) : 0;
      const chart = first ? `<div class="bars" aria-hidden="true">${series.map(([d, v]) => `<div><span>${Math.round(v).toLocaleString('en-IN')}</span><i style="height:${hiD > lo ? Math.round(15 + (85 * (v - lo)) / (hiD - lo)) : 60}%"></i><small>${short(d)}</small></div>`).join('')}</div>` : '';
      // States as price bars, highest first: states with 3+ markets, then the ones with fewer, then other products of the crop
      const byPrice = (a, b) => b.c.median - a.c.median, rowsSt = [...same.filter((x) => x.c.count >= MIN_MARKETS).sort(byPrice), ...same.filter((x) => x.c.count < MIN_MARKETS).sort(byPrice), ...list.filter((x) => x.c.com !== com)];
      const top = Math.max(...rowsSt.map((x) => x.c.median)), floor = Math.min(...rowsSt.map((x) => x.c.median)) * 0.8;
      const row = (x) => `<div><p><a class="go" href="${root0}/${x.slug}${x.c.page ? tail : ''}"><b>${esc(x.name)}</b> ›</a><small>${x.c.com && x.c.com !== com ? esc(x.c.com) + ' • ' : ''}${esc(fill(t.markets, { N: x.c.count }))} • ${short(x.c.date)}</small></p><span class="bar"><i style="width:${top > floor ? Math.max(6, Math.round(((x.c.median - floor) / (top - floor)) * 100)) : 60}%"></i></span><p class="n"><b>${rs(x.c.median)}</b><small>▲ ${rs(x.c.markets[0][4])}</small></p></div>`;
      const guide = t.guide ? `<a href="/crops/${n.slug}">${esc(fill(t.guide, w))}</a>` : GUIDES[l] && GUIDES[l].crops.includes(code) ? `<a href="/crops/${l}/${n.slug}">${esc(fill(GUIDES[l].w.more, w))}</a>` : '';
      add(u, date, html({ l, url: u, date, title: `${date === today ? t.todayW : t.latestW} ${fill(t.nTitle, w)}`, crumbs: [...top0, [n.name, u]], desc: answer.slice(0, 158), versions: versions(tail, (x) => x.national.has(code)),
        faq: [[fill(t.nQ, w), answer],
          ...(trend ? [[fill(t.q3, w), trend]] : []),
          ...(ms ? [[fill(t.q4, w), `${mspTxt} ${t.mspNote}`]] : []),
          ...(hi ? [[fill(t.nQ2, w), `${fill(t.nHigh, { S: hi.name, H: rs(hi.c.median), M: hi.c.count })} ${t.freight}`]] : [])],
        body: `<h1>${n.icon} ${esc(fill(t.nH, w))}</h1>
<div class="hero"><div><b class="big">${rs(recent.length > 1 ? P0 : recent[0].c.median)}</b> <span>${esc(t.unit)}</span></div>${kg}${chips ? `<div class="chips">${chips}</div>` : ''}<small class="src">${esc(t.kIndia)} • ${day(date)}${com ? ' • ' + esc(com) : ''}</small></div>${staleNote(date)}
${chart ? `<h2>${esc(t.nDays)}</h2>${chart}` : ''}
<h2>${esc(fill(t.nList, w))}</h2><div class="mk">${rowsSt.slice(0, 12).map(row).join('')}${rowsSt.length > 12 ? `<details><summary>+${rowsSt.length - 12}</summary>${rowsSt.slice(12).map(row).join('')}</details>` : ''}</div>
${share(answer, u)}
${guide ? `<p>${guide}</p>` : ''}` }));
    }

    if (t.all && states.length) {
      const date = states.reduce((a, s) => (s.date > a ? s.date : a), ''), w = { D: day(date), N: states.length };
      const total = (code) => byCrop[code].reduce((n, x) => n + x.c.count, 0);
      // The Hindi index also leads to every state page in that state's own language
      const own = l === 'hi' ? langs.filter((x) => !LANG[x].all).flatMap((x) => sets[x].states.map((s) => `<a href="${base(x)}/${s.slug}" hreflang="${x}" lang="${x}">${esc(s.name)}<small>${LANG[x].name}</small></a>`)) : [];
      add(root0, date, html({ l, url: root0, date, title: fill(t.iTitle, w), desc: fill(t.iDesc, w), crumbs: top0, versions: versions('', (x) => x.national.size > 0),
        body: `<h1>${esc(fill(t.iH, w))}</h1><p>${esc(fill(t.iIntro, w))}</p>${share(fill(t.iH, w), root0)}
<h2>${esc(t.pickState)}</h2><div class="g">${states.map((s) => `<a href="${root0}/${s.slug}">${esc(s.name)}<small>${esc(fill(t.crops_n, { N: s.rows.length }))}</small></a>`).join('')}</div>
${own.length ? `<h2>${esc(t.read)}</h2><div class="g">${own.join('')}</div>` : ''}
<h2>${esc(t.pickCrop)}</h2><div class="g">${[...national].sort((a, b) => total(b) - total(a)).map((code) => `<a href="${root0}/${nm(code).slug}">${nm(code).icon} ${esc(nm(code).name)}${l === 'en' ? '' : `<small>${esc(nm(code).en)}</small>`}</a>`).join('')}</div>` }));
    }
  }
  return { files, urls, crops: [...sets.hi.national].map((c) => cropSlugs[c]) };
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
  const keys = new Map(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-strings.json'), 'utf8')).strings.map((s) => [s.text, s.key]));
  const names = Object.fromEntries(Object.keys(LANG).filter((l) => !LANG[l].all).map((l) => { const pack = JSON.parse(fs.readFileSync(path.join(root, `web_simulator/i18n/${l}.json`), 'utf8')).strings; return [l, (hi) => pack[keys.get(hi)]]; }));
  const { files, urls, crops } = buildPages(store, catalog, slugs, today, names);
  if (!files.size) throw new Error('no prices at all');
  fs.rmSync(path.join(out, 'mandi'), { recursive: true, force: true });
  // A page with pages below it is written as <address>/index.html
  const parents = new Set([...files.keys()].map((u) => path.posix.dirname(u)));
  for (const [u, t] of files) { const p = path.join(out, u + (parents.has(u) ? '/index.html' : '.html')); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); }
  fs.writeFileSync(path.join(out, 'mandi/history.json'), JSON.stringify(store));
  // The app reads the same MSP table (regexes as text)
  fs.writeFileSync(path.join(out, 'mandi/msp.json'), JSON.stringify({ source: MSP_SOURCE, crops: Object.fromEntries(Object.entries(MSP).map(([k, v]) => [k, { com: v.com.source, seasons: v.seasons }])) }));
  fs.writeFileSync(path.join(out, 'sitemap-mandi.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${SITE}${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  // Crop guides point at their own price page when there is one
  const has = new Set(crops); let linked = 0;
  for (const f of fs.readdirSync(path.join(out, 'crops')).filter((x) => x.endsWith('.html'))) { // folders hold the regional guides
    const p = path.join(out, 'crops', f), slug = f.replace(/\.html$/, ''), t = fs.readFileSync(p, 'utf8');
    const to = slug === 'index' ? '/mandi' : has.has(slug) ? '/mandi/' + slug : '';
    if (to && t.includes('href="/#mandi"')) { fs.writeFileSync(p, t.replace('href="/#mandi"', `href="${to}"`)); linked++; }
  }
  console.log(`✓ mandi/ (${files.size} pages, ${ok}/${Object.keys(STATES).length} states answered, ${urls.length} in sitemap-mandi.xml, ${linked} crop guides linked)`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
