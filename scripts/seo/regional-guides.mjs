// Builds /crops/<lang> and /crops/<lang>/<slug> (called by build_crop_pages.mjs)
import { GUIDES, latin, safeText } from './crop-lang.mjs';

const SITE = 'https://mridak.com';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (t, v) => t.replace(/\{(\w)\}/g, (m, k) => v[k]);
const shortName = (s) => String(s || '').replace(/\s*[(/].*$/, '').trim();

/** Which regional languages have a guide for this crop: [lang, url] */
export const regionalLinks = (code, slug) => Object.keys(GUIDES).filter((l) => GUIDES[l].crops.includes(code)).map((l) => [l, `/crops/${l}/${slug}`]);

/** crops: [{code, hi, icon, slug, a}], packs: {lang: (hindiText) => translation}. Returns {files: Map(url → html), skipped: []} */
export function buildRegional(crops, packs, { CSS, head, reviewed }) {
  const by = Object.fromEntries(crops.map((c) => [c.code, c])), files = new Map(), skipped = [];
  for (const [l, g] of Object.entries(GUIDES)) {
    const w = g.w, say = packs[l], date = reviewed.split('-').reverse().join('-');
    const name = (c) => shortName(say(c.hi) || say(c.a.cropNameHi));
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
    const crumbs = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });
    const grid = (xs) => `<div class="grid">${xs.map((c) => `<a href="/crops/${l}/${c.slug}">${c.icon || '🌱'} ${esc(name(c))}<small>${esc(c.en)}</small></a>`).join('')}</div>`;
    const share = (text, url) => `<a href="https://wa.me/?text=${encodeURIComponent(text + '\n' + SITE + url)}" rel="nofollow">${esc(w.share)}</a>`;

    for (const c of list) {
      const a = c.a, ag = a.agronomy || {}, C = name(c), url = `/crops/${l}/${c.slug}`, en = shortName(c.en), v = { C, E: en, S: w.S };
      // A text that is missing or not an exact match in its numbers is left out, never guessed
      const tr = (hi) => {
        if (!hi) return '';
        const x = say(hi), bad = safeText(hi, x);
        if (bad) { skipped.push(`${l} ${c.code}: ${bad}: ${hi.slice(0, 60)}`); return ''; }
        return latin(x).trim();
      };
      const seed = (() => {
        let s = a.seedRatePerAcre || ''; for (const [x, y] of g.seed) s = s.split(x).join(y);
        if (/[A-Za-z]{2,}/.test(s.replace(/\b(kg|cm|HDPS)\b/g, ''))) { skipped.push(`${l} ${c.code}: seed: ${s}`); return ''; }
        return s.replace(/~/g, '');
      })();
      const own = g.sowing[c.code], sow = own ? own[0] : tr(a.sowingWindowHi), src = own && own[1];
      const days = (d) => { const m = /^([\d.–-]+)( months)?$/.exec(d || ''); return m ? `${m[1]} ${m[2] ? w.months : w.days}` : ''; };
      const qtl = (y) => { const m = /^([\d.–-]+)(?: \((dry|green|fresh)\))?$/.exec(y || ''); return m ? `${m[1]} ${w.qtl}${m[2] ? ` (${g.out[m[2]]})` : ''}` : ''; };
      const vars = (a.varieties || []).filter((x) => (x.states || []).some((s) => g.states.includes(s) || s === 'All India'));
      const npk = (ag.npkKgPerAcre || '').replace(/\s*\(.*$/, ''), npkOk = /^[\d.–-]+ : [\d.–-]+ : [\d.–-]+$/.test(npk) ? npk : '';
      const fact = (k, x) => (x ? `<div class="fact"><b>${esc(k)}</b><span>${esc(x)}</span></div>` : '');
      const fert = tr(ag.fertiliserPlanHi), micro = tr(ag.mineralsHi), water = tr(ag.waterHi), rot = g.noRotation.includes(c.code) ? '' : tr(a.rotationAdviceHi);
      const sick = (type) => (ag.keyDiseases || []).filter((d) => (d.type === 'pest') === type).map((d) => [tr(d.nameHi), tr(d.remedyHi)]).filter((d) => d[0] && d[1]);
      const block = (title, rows) => (rows.length ? `<h2>${esc(C)}: ${esc(title)}</h2><div class="card"><ul class="d">${rows.map((d) => `<li><b>${esc(d[0])}</b>: ${esc(d[1])}</li>`).join('')}</ul></div>` : '');
      const dis = sick(false), pests = sick(true), wc = ag.weedControl || {};
      const herbs = (wc.herbicides || []).map((h) => [h.product, h.dose, h.timeHi, h.targetHi].map(tr)).filter((h) => h.every(Boolean));
      const weeds = [wc.criticalHi && [w.crit, tr(wc.criticalHi)], wc.cultureHi && [w.cult, tr(wc.cultureHi)]].filter((x) => x && x[1]).map(([k, x]) => `<p><b>${esc(k)}:</b> ${esc(x)}</p>`).join('');
      const note = tr(wc.noteHi);
      const faq = [sow && [fill(w.q1, v), `${sow}. ${w.ask}`], fert && [fill(w.q2, v), `${fert} ${w.soil}`], water && [fill(w.q3, v), water]].filter(Boolean);
      const links = [['hi', '/crops/' + c.slug], ...regionalLinks(c.code, c.slug), ['x-default', '/crops/' + c.slug]];
      const others = list.filter((o) => o !== c);
      files.set(url, shell({
        url, links, title: fill(w.title, v), desc: fill(w.desc, v),
        graph: [{ '@type': 'Article', headline: fill(w.h, v), inLanguage: l + '-IN', about: { '@type': 'Thing', name: en, alternateName: C }, dateModified: reviewed, author: { '@type': 'Organization', name: 'Mridak', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'Mridak', logo: { '@type': 'ImageObject', url: SITE + '/icons/icon-512.png' } }, mainEntityOfPage: SITE + url, image: SITE + '/icons/icon-512.png' },
          crumbs([[g.brand, g.home], [w.all, '/crops/' + l], [C, url]]),
          { '@type': 'FAQPage', mainEntity: faq.map(([q, x]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: x } })) }],
        body: `<nav class="crumbs"><a href="${g.home}">${g.brand}</a> › <a href="/crops/${l}">${esc(w.all)}</a> › ${esc(C)}</nav>
<h1>${c.icon || '🌱'} ${esc(fill(w.h, v))}</h1><p class="lead">${esc(fill(w.lead, v))} <b>${esc(w.S)}</b></p>
<div class="card"><p><b>${esc(w.sow)}:</b> ${esc(sow)}</p><p><small>${esc(w.ask)}${src ? ` ${esc(w.src)}: <a href="${esc(src[1])}" rel="nofollow">${esc(src[0])}</a>` : ''}</small></p></div>
<div class="facts">${fact(w.seed, seed)}${fact(w.ph, a.phRange)}</div>
<div class="cta">${share(`${fill(w.h, v)}`, url)}<a class="alt" href="${g.home}#scan">${esc(w.scan)}</a><a class="alt" href="${g.home}#mandi">${esc(w.price)}</a></div>
${vars.length ? `<h2>${esc(fill(w.vars, v))}</h2><div class="card">${vars.map((x) => { const meta = [x.releasedBy, days(x.durationDays) && `${w.dur}: ${days(x.durationDays)}`, qtl(x.yieldQtlPerAcre) && `${w.yield}: ${qtl(x.yieldQtlPerAcre)}`].filter(Boolean).join(' • '), n = tr(x.noteHi); return `<div class="v"><h3>${esc(x.name)}</h3><p class="ask">🏪 ${esc(w.shop)}: <b>${esc(x.name.split('(')[0].trim())}</b></p><p>${esc(meta)}</p>${n ? `<p>${esc(n)}</p>` : ''}</div>`; }).join('')}</div>` : ''}
${fert ? `<h2>${esc(C)}: ${esc(w.fert)}</h2><div class="card">${npkOk ? `<p><b>${esc(w.npk)}:</b> ${esc(npkOk)}</p>` : ''}<p>${esc(fert)}</p>${micro ? `<p><b>${esc(w.micro)}:</b> ${esc(micro)}</p>` : ''}<p><small>${esc(w.soil)}</small></p></div>` : ''}
${water ? `<h2>${esc(C)}: ${esc(w.water)}</h2><div class="card"><p>${esc(water)}</p></div>` : ''}
${block(w.dis, dis)}${block(w.pest, pests)}
${weeds || herbs.length || note ? `<h2>${esc(C)}: ${esc(w.weed)}</h2><div class="card">${weeds}${herbs.length ? `<h3>${esc(w.herb)}</h3><ul class="d">${herbs.map((h) => `<li><b>${esc(h[0])}</b>: ${esc(h[1])}<br><small>${esc(w.when)}: ${esc(h[2])} • ${esc(w.on)}: ${esc(h[3])}</small></li>`).join('')}</ul>` : ''}${note ? `<p>${esc(note)}</p>` : ''}</div>` : ''}
<p class="warn">${esc(w.safe)}</p>
${rot ? `<h2>${esc(w.rot)}</h2><div class="card"><p>${esc(rot)}</p></div>` : ''}
${faq.map(([q, x]) => `<details><summary>${esc(q)}</summary><p>${esc(x)}</p></details>`).join('')}
<h2>${esc(w.others)}</h2>${grid(others)}
<div class="cta"><a href="${g.home}">🌱 ${esc(w.app)}</a></div><p><a href="/crops/${c.slug}" hreflang="hi" lang="hi">${esc(c.hi)} की खेती (हिन्दी)</a></p>`
      }));
    }
    const url = '/crops/' + l;
    files.set(url, shell({ url, title: w.iTitle, desc: w.iDesc, links: [['hi', '/crops'], ...Object.keys(GUIDES).map((x) => [x, '/crops/' + x]), ['x-default', '/crops']],
      graph: [{ '@type': 'CollectionPage', name: w.iH, inLanguage: l + '-IN', url: SITE + url, dateModified: reviewed }, crumbs([[g.brand, g.home], [w.all, url]])],
      body: `<nav class="crumbs"><a href="${g.home}">${g.brand}</a> › ${esc(w.all)}</nav><h1>🌾 ${esc(w.iH)}</h1><p class="lead">${esc(w.iDesc)}</p>${grid(list)}<div class="cta">${share(w.iH, url)}<a class="alt" href="${g.home}#mandi">${esc(w.price)}</a></div>` }));
  }
  return { files, skipped };
}
