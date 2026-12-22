// Builds /crops/<lang> and /crops/<lang>/<slug> (called by build_crop_pages.mjs)
import { GUIDES, latin, safeText } from './crop-lang.mjs';
import { inWords } from './crop-units.mjs';
import { midName, planUnit, seedText, sowingRows } from './english-guide.mjs';

const SITE = 'https://mridak.com';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (t, v) => t.replace(/\{(\w)\}/g, (m, k) => v[k]);
const shortName = (s) => String(s || '').replace(/\s*[(/].*$/, '').trim();

/** Which regional languages have a guide for this crop: [lang, url] */
export const regionalLinks = (code, slug) => Object.keys(GUIDES).filter((l) => GUIDES[l].crops.includes(code)).map((l) => [l, `/crops/${l}/${slug}`]);

// Advice that only holds for north India (wheat after rice, named northern varieties) is not shown
const NORTH = /गेहूँ|गेहूं|सरसों|उ\.प्र|पंजाब|बिहार|PR |Pusa 44/;
const shortOrFull = (list, full) => { const n = {}; list.forEach((c) => { const s = shortName(full(c)); n[s] = (n[s] || 0) + 1; }); return (c) => { const s = shortName(full(c)); return n[s] > 1 ? full(c) : s; }; };
/** Crop name in this language, with the bracket only when two crops share the short name */
export const cropNames = (crops, say) => shortOrFull(crops, (c) => String(say(c.hi) || say(c.a.cropNameHi) || '').trim());

/** crops: [{code, hi, icon, slug, a}], packs: {lang: (hindiText) => translation}. Returns {files: Map(url → html), skipped: []} */
export function buildRegional(crops, packs, { CSS, head, reviewed, figures, stateHi, machines }) {
  const by = Object.fromEntries(crops.map((c) => [c.code, c])), files = new Map(), skipped = [];
  for (const [l, g] of Object.entries(GUIDES)) {
    const w = g.w, say = packs[l], date = reviewed.split('-').reverse().join('-');
    const name = cropNames(crops, say);
    const list = g.crops.map((k) => by[k]).filter((c) => c && name(c));
    const shell = ({ url, title, desc, body, graph, links = [] }) => `<!DOCTYPE html>
<html lang="${l}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${url}"><meta name="robots" content="index, follow, max-image-preview:large">
${links.map(([x, u]) => `<link rel="alternate" hreflang="${x}" href="${SITE}${u}">`).join('')}
<meta property="og:type" content="article"><meta property="og:url" content="${SITE}${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/icons/icon-512.png"><meta property="og:site_name" content="Mridak"><meta property="og:locale" content="${l}_IN">
<meta name="twitter:card" content="summary"><meta name="theme-color" content="#14532d"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
${head}
<style>${CSS.trim()}h1,h2,h3,summary,.fact span,.cta a{overflow-wrap:anywhere}</style><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script></head>
<body><header class="top"><a href="${g.home}">🌱 ${g.brand}</a><a class="app" href="${g.home}">${esc(w.open)}</a></header><main>
${body}
</main><footer><p>${esc(w.foot)} ${esc(w.checked)}: ${date}. KVK / <b>1800-180-1551</b>.</p><p><a href="${g.home}">${g.brand}</a> • <a href="/crops/${l}">${esc(w.all)}</a> • <a href="/privacy">${esc(w.privacy)}</a></p></footer></body></html>
`;
    // Google shows about 60 characters: long names get a shorter title
    const titleOf = (v) => { const t = fill(w.title, v); return !g.q ? t : v.U && t.length <= 75 ? t : `${v.C}: best fertilizer, varieties, diseases | ${g.brand}`; };
    const crumbs = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });
    const grid = (xs) => `<div class="grid">${xs.map((c) => `<a href="/crops/${l}/${c.slug}">${c.icon || '🌱'} ${esc(name(c))}${l !== 'en' ? `<small>${esc(c.en)}</small>` : /\(/.test(say(c.hi)) ? `<small>${esc(say(c.hi).replace(/^.*?\((.*)\)$/, '$1'))}</small>` : ''}</a>`).join('')}</div>`;
    const share = (text, url) => `<a href="https://wa.me/?text=${encodeURIComponent(text + '\n' + SITE + url)}" rel="nofollow">${esc(w.share)}</a>`;

    for (const c of list) {
      const a = c.a, ag = a.agronomy || {}, C = name(c), url = `/crops/${l}/${c.slug}`, en = shortName(c.en), v = { C, E: l === 'en' ? say(c.hi) : en, S: w.S, c: l === 'en' ? midName(C) : C };
      const inL = (hi) => { const x = inWords(l, hi); if (hi && !x) skipped.push(`${l} ${c.code}: figure: ${hi}`); return x; };
      // A text that is missing or not an exact match in its numbers is left out, never guessed
      const tr = (hi) => {
        if (!hi) return '';
        const x = say(hi), bad = safeText(hi, x);
        if (bad) { skipped.push(`${l} ${c.code}: ${bad}: ${hi.slice(0, 60)}`); return ''; }
        // Hindi "25-25 kg" (at each of two times) would read like a range in English
        return latin(l === 'en' ? x.replace(/\b(\d+)-\1 kg/g, '$1 kg each time') : x).trim();
      };
      const seed = l === 'en' ? seedText(a.seedRatePerAcre) : inL(figures.seed(a.seedRatePerAcre));
      const rows = g.india ? sowingRows(c.code, a, GUIDES) : [];
      const own = g.sowing[c.code], sow = rows.length ? rows.map((r) => `${r.place}: ${r.text}`).join('. ') : own ? own[0] : g.dates.includes(c.code) ? tr(a.sowingWindowHi) : '', src = own && own[1];
      // No date we can stand behind: the page does not promise one (it is the first item of each list)
      const say1 = (t) => (g.q ? fill(t, v).replace(/ per (?=[,.:])/, '') : sow ? fill(t, v) : fill(t, v).replace(/: [^,:]+, /, ': '));
      const card = (x, withStates) => { const meta = [x.releasedBy, inL(figures.days(x.durationDays)) && `${w.dur}: ${inL(figures.days(x.durationDays))}`, inL(figures.yield(x.yieldQtlPerAcre)) && `${w.yield}: ${inL(figures.yield(x.yieldQtlPerAcre))}`].filter(Boolean).join(' • '), n = tr(x.noteHi), st = withStates ? (x.states || []).map((s) => say(stateHi(s))).filter(Boolean).join(', ') : ''; return `<div class="v"><h3>${esc(x.name)}</h3><p class="ask">🏪 ${esc(w.shop)}: <b>${esc(x.name.split('(')[0].trim())}</b></p><p>${esc(meta)}</p>${n ? `<p>${esc(n)}</p>` : ''}${st ? `<p><b>${esc(w.forStates)}:</b> ${esc(st)}</p>` : ''}</div>`; };
      const vars = g.india ? a.varieties || [] : (a.varieties || []).filter((x) => (x.states || []).some((s) => g.states.includes(s) || s === 'All India')), far = vars.length ? [] : a.varieties || [];
      const npk = inL(ag.npkKgPerAcre), perAcre = /^[\d.–-]+ : /.test(ag.npkKgPerAcre || '');
      const fact = (k, x) => (x ? `<div class="fact"><b>${esc(k)}</b><span>${esc(x)}</span></div>` : '');
      const fert = tr(ag.fertiliserPlanHi), micro = tr(ag.mineralsHi), water = tr(ag.waterHi), north = NORTH.test(a.rotationAdviceHi || ''), rot = g.noRotation.includes(c.code) || (north && !g.india) ? '' : tr(a.rotationAdviceHi);
      v.U = g.india ? planUnit(fert, ag.npkKgPerAcre) : '';
      // English: the heading is the question itself. Elsewhere: "crop: subject"
      const H = (key) => (g.q ? fill(g.q[key === 'fert' && !v.U ? 'fert0' : key !== 'seed' ? key : /plants|grafts|seedlings|vines|air-layers/.test(seed) ? 'plants' : /\b(?:kg|g)\b/.test(seed) ? 'seed' : 'stock'], v) : `${C}: ${w[key]}`);
      const sick = (type) => (ag.keyDiseases || []).filter((d) => (d.type === 'pest') === type).map((d) => [tr(d.nameHi), tr(d.remedyHi)]).filter((d) => d[0] && d[1]);
      const block = (key, rows) => (rows.length ? `<h2>${esc(H(key))}</h2><div class="card"><ul class="d">${rows.map((d) => `<li><b>${esc(d[0])}</b>: ${esc(d[1])}</li>`).join('')}</ul></div>` : '');
      const dis = sick(false), pests = sick(true), wc = ag.weedControl || {};
      const herbs = (wc.herbicides || []).map((h) => [h.product, h.dose, h.timeHi, h.targetHi].map(tr)).filter((h) => h.every(Boolean));
      const weeds = [wc.criticalHi && [w.crit, tr(wc.criticalHi)], wc.cultureHi && [w.cult, tr(wc.cultureHi)]].filter((x) => x && x[1]).map(([k, x]) => `<p><b>${esc(k)}:</b> ${esc(x)}</p>`).join('');
      const note = tr(wc.noteHi);
      const lines = (xs) => xs.map((d) => `${d[0]}: ${d[1]}`).join(' ');
      // The words of each section as one answer; the section itself is on the page under the same question
      const faq = g.q ? [sow && ['sow', `${sow}. ${w.ask}`], seed && ['seed', `${seed}.`], vars.length && ['vars', vars.map((x) => `${x.name}${(x.states || []).length ? ` (${x.states.join(', ')})` : ''}`).join('; ') + '.'], fert && ['fert', `${fill(g.q.short, v)} ${fert} ${w.soil}`], water && ['water', water], dis.length && ['dis', `${lines(dis)} ${g.q.safe}`], pests.length && ['pest', `${lines(pests)} ${g.q.safe}`]].filter(Boolean).map(([k, x]) => [H(k), x]) : [sow && [fill(w.q1, v), `${sow}. ${w.ask}`], fert && [fill(w.q2, v), `${fert} ${w.soil}`], water && [fill(w.q3, v), water]].filter(Boolean);
      const links = [['hi', '/crops/' + c.slug], ...regionalLinks(c.code, c.slug), ['x-default', '/crops/' + c.slug]];
      const others = [...list.filter((o) => o !== c && o.group === c.group), ...list.filter((o) => o !== c && g.main.includes(o.code) && o.group !== c.group)].slice(0, 9);
      const feed = fert ? `<h2>${esc(H('fert'))}</h2><div class="card">${g.q ? `<p>${esc(fill(g.q.short, v))}</p><p><b>${esc(fert)}</b></p>` : ''}${npk ? `<p><b>${esc(perAcre ? w.npk : 'N : P : K')}:</b> ${esc(npk)}</p>` : ''}${g.q ? '' : `<p>${esc(fert)}</p>`}${micro ? `<p><b>${esc(w.micro)}:</b> ${esc(micro)}</p>` : ''}<p><small>${esc(w.soil)}</small></p></div>` : '';
      files.set(url, shell({
        url, links, title: titleOf(v), desc: say1(w.desc),
        graph: [{ '@type': 'Article', headline: say1(w.h), inLanguage: l + '-IN', about: { '@type': 'Thing', name: en, alternateName: C }, dateModified: reviewed, author: { '@type': 'Organization', name: 'Mridak', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'Mridak', logo: { '@type': 'ImageObject', url: SITE + '/icons/icon-512.png' } }, mainEntityOfPage: SITE + url, image: SITE + '/icons/icon-512.png' },
          crumbs([[g.brand, g.home], [w.all, '/crops/' + l], [C, url]]),
          { '@type': 'FAQPage', mainEntity: faq.map(([q, x]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: x } })) }],
        body: `<nav class="crumbs"><a href="${g.home}">${g.brand}</a> › <a href="/crops/${l}">${esc(w.all)}</a> › ${esc(C)}</nav>
<h1>${c.icon || '🌱'} ${esc(say1(w.h))}</h1><p class="lead">${esc(say1(w.lead))}${g.india ? '' : ` <b>${esc(w.S)}</b>`}</p>
${g.q ? `${feed}<h2>${esc(H('sow'))}</h2><div class="card">${rows.length ? `<p>${esc(g.q.place)}</p><ul class="d">${rows.map((r) => `<li><b>${esc(r.place)}</b>: ${esc(r.text)}${r.src ? ` <small>(${esc(w.src)}: <a href="${esc(r.src[1])}" rel="nofollow">${esc(r.src[0])}</a>)</small>` : ''}</li>`).join('')}</ul>` : ''}<p>${esc(w.ask)}</p></div>${seed ? `<h2>${esc(H('seed'))}</h2><div class="card"><p>${esc(seed)}</p></div>` : ''}` : `<div class="card"><p><b>${esc(w.sow)}:</b> ${esc(sow || w.ask)}</p>${sow ? `<p><small>${esc(w.ask)}${src ? ` ${esc(w.src)}: <a href="${esc(src[1])}" rel="nofollow">${esc(src[0])}</a>` : ''}</small></p>` : ''}</div>`}
<div class="facts">${g.q ? '' : fact(w.seed, seed)}${fact(w.ph, a.phRange)}</div>
<div class="cta">${share(say1(w.h), url)}<a class="alt" href="${g.home}#scan">${esc(w.scan)}</a><a class="alt" href="${g.home}#mandi">${esc(w.price)}</a></div>
${vars.length ? `<h2>${esc(g.q ? H('vars') : fill(w.vars, v))}</h2>${g.q ? `<p>${esc(w.vars2Note)}</p>` : ''}<div class="card">${vars.map((x) => card(x, g.india)).join('')}</div>` : ''}${far.length ? `<h2>${esc(fill(w.vars2, v))}</h2><p class="warn">${esc(w.vars2Note)}</p><div class="card">${far.map((x) => card(x, true)).join('')}</div>` : ''}
${g.q ? '' : feed}
${water ? `<h2>${esc(H('water'))}</h2><div class="card"><p>${esc(water)}</p></div>` : ''}
${block('dis', dis)}${block('pest', pests)}
${weeds || herbs.length || note ? `<h2>${esc(H('weed'))}</h2><div class="card">${weeds}${herbs.length ? `<h3>${esc(w.herb)}</h3><ul class="d">${herbs.map((h) => `<li><b>${esc(h[0])}</b>: ${esc(h[1])}<br><small>${esc(w.when)}: ${esc(h[2])} • ${esc(w.on)}: ${esc(h[3])}</small></li>`).join('')}</ul>` : ''}${note ? `<p>${esc(note)}</p>` : ''}</div>` : ''}
<p class="warn">${esc(w.safe)}</p>
${rot ? `<h2>${esc(g.q ? H('rot') : w.rot)}</h2><div class="card"><p>${g.q && north ? `<b>${esc(g.q.north)}</b> ` : ''}${esc(rot)}</p></div>` : ''}
${g.q ? '' : faq.map(([q, x]) => `<details><summary>${esc(q)}</summary><p>${esc(x)}</p></details>`).join('')}
${machines(c, l)}<h2>${esc(w.others)}</h2>${grid(others)}
<div class="cta"><a href="${g.home}">🌱 ${esc(w.app)}</a></div><p><a href="/crops/${c.slug}" hreflang="hi" lang="hi">${esc(c.hi)} की खेती (हिन्दी)</a></p>`
      }));
    }
    const url = '/crops/' + l;
    files.set(url, shell({ url, title: w.iTitle, desc: fill(w.iDesc, { N: list.length }), links: [['hi', '/crops'], ...Object.keys(GUIDES).map((x) => [x, '/crops/' + x]), ['x-default', '/crops']],
      graph: [{ '@type': 'CollectionPage', name: fill(w.iH, { N: list.length }), inLanguage: l + '-IN', url: SITE + url, dateModified: reviewed }, crumbs([[g.brand, g.home], [w.all, url]])],
      body: `<nav class="crumbs"><a href="${g.home}">${g.brand}</a> › ${esc(w.all)}</nav><h1>🌾 ${esc(fill(w.iH, { N: list.length }))}</h1><p class="lead">${esc(fill(w.iDesc, { N: list.length }))}</p>${machines(null, l)}<h2>${esc(w.main)}</h2>${grid(list.filter((c) => g.main.includes(c.code)))}${Object.keys(g.groups).map((k) => `<h2>${esc(g.groups[k])}</h2>${grid(list.filter((c) => c.group === k))}`).join('')}<div class="cta">${share(fill(w.iH, { N: list.length }), url)}<a class="alt" href="${g.home}#mandi">${esc(w.price)}</a></div>` }));
  }
  return { files, skipped };
}
