// पशुपालन pages: mridak.com/pashu, /pashu/<animal>, /pashu/<animal>/<topic> (Hindi).
// Content and sources live in pashu-data.mjs; this file only lays them out.
import { ANIMALS, TOPICS, BREEDS, BREED_SRC, SRC, STATE, FODDER, HEAT } from './pashu-data.mjs';
import { ID_NDDB, ID_AGRIS, AGRIS, ID_CAUTION } from './pashu-breeds.mjs';
import { BREED_PHOTOS } from './pashu-breed-photos.mjs';

const SITE = 'https://mridak.com';
export const PASHU_REVIEWED = '2026-12-22';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ORDER = ['cow', 'buffalo', 'goat', 'sheep', 'poultry'];
const EN = { cow: 'Cow', buffalo: 'Buffalo', goat: 'Goat', sheep: 'Sheep', poultry: 'Backyard poultry' };
const topic = Object.fromEntries(TOPICS.map(([k, hi, icon]) => [k, { hi, icon }]));
const short = (a) => ANIMALS[a].short || ANIMALS[a].hi;
const VET_BOX = '⚠️ यह पन्ना पहचान और बचाव के लिए है, इलाज के लिए नहीं। दवा, इंजेक्शन और उनकी मात्रा केवल पशु चिकित्सक तय करें। इलाज के बाद दूध, मांस या अंडा कितने दिन न बेचें, यह भी उन्हीं से पूछें।';

const sources = (keys) => keys && keys.length ? `<p class="src"><small>स्रोत: ${[...new Set(keys)].map((k) => { const s = SRC[k]; if (!s) throw new Error('unknown source ' + k); return `<a href="${esc(s[1])}" rel="nofollow noopener">${esc(s[0])}</a>`; }).join(' • ')}</small></p>` : '';
function section(s, a) {
  if (s.fodder) return `<h2>🌾 चारे की फसलें उगाएँ</h2><div class="card"><p>इन फसलों की खेती की पूरी जानकारी — किस्में, बुवाई, खाद और सिंचाई:</p><div class="tags">${FODDER.map(([slug, hi]) => `<a href="/crops/${slug}">${esc(hi)}</a>`).join('')}</div></div>`;
  if (s.heat) return section({ ...HEAT, note: s.buffalo ? HEAT.buffalo : undefined }, a);
  return `<h2>${esc(s.h)}</h2><div class="card">${s.p ? `<p>${esc(s.p)}</p>` : ''}${s.table ? `<div class="tw"><table><thead><tr>${s.table[0].map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.table[1].map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}${s.li ? `<ul class="d">${s.li.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${s.note ? `<p>${esc(s.note)}</p>` : ''}${sources(s.src)}</div>${s.warn ? `<p class="warn">⚠️ ${esc(s.warn)}</p>` : ''}`;
}

// How to recognise a breed: one fold-out card per breed that has an official description.
const slugOf = (en) => en.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const idOf = (a, en) => (ID_NDDB[a] && ID_NDDB[a][en]) || (ID_AGRIS[a] && ID_AGRIS[a][en]) || null;
function breedCard(a, b) {
  const d = idOf(a, b.en); const src = d.src || AGRIS; const key = `${a}-${slugOf(b.en)}`; const ph = BREED_PHOTOS[key];
  const milkLabel = /दिन/.test(d.yield || '') ? 'दूध' : 'दूध (एक ब्यांत में औसत)';
  const rows = [['अन्य नाम', d.aka], ['मुख्य काम', d.use], ['रंग', d.col], ['सींग', d.horn], ['ख़ास पहचान', d.mark], ['वज़न (नर / मादा, किलो)', d.wt], [milkLabel, d.yield]].filter(([, v]) => v);
  const img = ph ? `<figure><img src="/images/pashu/${key}.webp" width="480" height="320" loading="lazy" alt="${esc(b.hi)} ${esc(short(a))}"><figcaption><small>फ़ोटो: ${esc(ph.by)}, <a href="${esc(ph.url)}" rel="nofollow noopener">${esc(ph.lic)}</a>, विकिमीडिया कॉमन्स</small></figcaption></figure>` : '';
  return `<details class="br" id="${key}"><summary><b>${esc(b.hi)}</b> <small lang="en">(${esc(b.en)})</small> <small>— ${esc(b.states.map((st) => STATE[st] || st).join(', '))}</small></summary>${img}<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="src"><small>स्रोत: <a href="${esc(src[1])}" rel="nofollow noopener">${esc(src[0])}</a></small></p></details>`;
}

function breedsBody(a) {
  const byState = new Map();
  for (const b of BREEDS[a]) for (const st of b.states) { if (!byState.has(st)) byState.set(st, []); byState.get(st).push(b); }
  const rows = [...byState.entries()].sort((x, y) => (STATE[x[0]] || x[0]).localeCompare(STATE[y[0]] || y[0], 'hi'));
  const extra = a === 'poultry' ? section(ANIMALS.poultry.varieties, a) : '';
  const known = BREEDS[a].filter((b) => idOf(a, b.en));
  const name = (b) => idOf(a, b.en) ? `<a href="#${a}-${slugOf(b.en)}">${esc(b.hi)}</a>` : esc(b.hi);
  const eggNote = a === 'poultry' ? '<p><small>अंडों की संख्या ऊपर की तालिका में है। NBAGR के गाँव-स्तर के रिकॉर्ड में देसी नस्लों के अंडे इससे कम दर्ज हैं (जैसे असील लगभग 33, कड़कनाथ लगभग 80 प्रति वर्ष), क्योंकि यह पालने के तरीके और दाने पर बहुत निर्भर करता है।</small></p>' : '';
  return `${extra}<h2>🔎 नस्ल कैसे पहचानें</h2><p>${known.length} जानी-मानी नस्लों का रंग, सींग, कान और ख़ास निशान। नस्ल के नाम पर दबाएँ।</p>
<p class="warn">⚠️ ${esc(ID_CAUTION)}</p>
${known.map((b) => breedCard(a, b)).join('\n')}${eggNote}
<h2>राज्य के अनुसार ${esc(short(a))} की देसी नस्लें</h2><p>ICAR-राष्ट्रीय पशु आनुवंशिक संसाधन ब्यूरो (NBAGR) में पंजीकृत ${BREEDS[a].length} देसी नस्लें और उनका मूल इलाका। अपने इलाके की नस्ल वहाँ के मौसम और चारे में ज़्यादा अच्छी रहती है। जिन नस्लों के नाम पर लिंक है, उनकी पहचान ऊपर दी है; बाकी नई या कम संख्या वाली नस्लें हैं जिनका विवरण अभी नहीं जोड़ा।</p>
<div class="card"><div class="tw"><table><thead><tr><th>राज्य</th><th>नस्लें</th></tr></thead><tbody>${rows.map(([st, list]) => `<tr><td>${esc(STATE[st] || st)}</td><td>${list.map((b) => `${name(b)} <small lang="en">(${esc(b.en)})</small>`).join(', ')}</td></tr>`).join('')}</tbody></table></div>${sources([BREED_SRC[a]])}</div>
<p><small>अच्छी नस्ल का पशु या वीर्य सरकारी पशु चिकित्सालय, KVK या राज्य के पशुपालन फ़ार्म से लें।</small></p>`;
}

function topicBody(a, t) {
  if (t === 'breeds') return breedsBody(a);
  const list = ANIMALS[a][t];
  if (!list) return '';
  return list.map((s) => section(s, a)).join('\n');
}

function shell({ url, title, desc, h1, crumbs, body, graph }) {
  return `<!DOCTYPE html>
<html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${url}"><meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="article"><meta property="og:url" content="${SITE}${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/icons/icon-512.png"><meta property="og:site_name" content="मृदक (Mridak)"><meta property="og:locale" content="hi_IN">
<meta name="twitter:card" content="summary"><meta name="theme-color" content="#14532d"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
__HEAD__
<style>__CSS__h1,h2,h3,td,.grid a{overflow-wrap:anywhere}.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14.5px}th,td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}th{background:var(--gw);color:var(--ink)}.src{margin:8px 0 0;color:var(--mute)}.tags a{background:var(--gw);color:var(--g2);font-size:14px;font-weight:600;padding:4px 10px;border-radius:99px;text-decoration:none}.topics{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}.topics a{font-size:13.5px;padding:4px 10px;border:1px solid var(--line);border-radius:99px;background:#fff;text-decoration:none;color:var(--ink)}.topics a.on{background:var(--g);color:#fff;border-color:var(--g)}details.br{background:#fff;border:1px solid var(--line);border-radius:12px;margin:8px 0;padding:0 12px}details.br summary{cursor:pointer;padding:11px 0;font-size:16px}details.br[open] summary{border-bottom:1px solid var(--line);margin-bottom:8px}details.br dl{margin:0 0 6px;display:grid;grid-template-columns:minmax(90px,30%) 1fr;gap:4px 10px}details.br dt{color:var(--mute);font-size:14px}details.br dd{margin:0}details.br figure{margin:0 0 8px}details.br img{width:100%;height:auto;border-radius:8px;display:block}details.br figcaption{color:var(--mute)}</style>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [...graph, { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) }] })}</script>
</head>
<body><header class="top"><a href="/">🌱 मृदक (Mridak)</a><a class="app" href="/">ऐप खोलें</a></header><main>
<nav class="crumbs">${crumbs.map(([n, u], i) => (i === crumbs.length - 1 ? esc(n) : `<a href="${u}">${esc(n)}</a>`)).join(' › ')}</nav>
<h1>${h1}</h1>
${body}
</main><footer><p>यह जानकारी ICAR संस्थानों (IVRI, CIRG, DPR, CARI, NBAGR), राष्ट्रीय डेयरी विकास बोर्ड (NDDB), तमिलनाडु कृषि विश्वविद्यालय और भारत सरकार के दस्तावेज़ों से ली गई है; हर खंड के नीचे स्रोत दिया है। दवा और इलाज के लिए पशु चिकित्सक से मिलें। अंतिम समीक्षा: दिसंबर 2026।</p>
<p><a href="/">मृदक ऐप</a> • <a href="/pashu">पशुपालन</a> • <a href="/crops">फसलें</a> • <a href="/mandi">मंडी भाव</a> • <a href="/about">हमारे बारे में</a> • <a href="/privacy">गोपनीयता नीति</a></p></footer>
</body></html>
`;
}

const article = (headline, url) => ({ '@type': 'Article', headline, inLanguage: 'hi-IN', url: SITE + url, dateModified: PASHU_REVIEWED, author: { '@type': 'Organization', name: 'Mridak', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'Mridak', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/icons/icon-512.png' } } });
const topicNav = (a, cur) => `<nav class="topics">${TOPICS.map(([k, hi, ic]) => `<a href="/pashu/${a}/${k}"${k === cur ? ' class="on" aria-current="page"' : ''}>${ic} ${esc(hi)}</a>`).join('')}</nav>`;
const TITLE = {
  breeds: (n) => `${n} की नस्लें — पहचान कैसे करें, राज्य के अनुसार देसी नस्लें`,
  feed: (n) => `${n} को क्या और कितना खिलाएँ — चारा, दाना, पानी`,
  housing: (n) => `${n} का बाड़ा, गर्मी (लू) और सर्दी में देखभाल`,
  vaccination: (n) => `${n} का टीकाकरण कैलेंडर — कौन सा टीका, किस उम्र में`,
  diseases: (n) => `${n} के प्रमुख रोग, लक्षण और बचाव`,
  breeding: (n) => `${n} का प्रजनन — गर्मी के लक्षण और सही समय`,
  schemes: (n) => `${n} पालन की सरकारी योजनाएँ — सब्सिडी और बीमा`,
  sick: (n) => `${n} बीमार है? आज क्या करें, कब डॉक्टर बुलाएँ`
};

export function buildPashu({ CSS, head }) {
  const files = new Map();
  const put = (url, o) => files.set(url, shell({ url, ...o }).replace('__HEAD__', () => head).replace('__CSS__', () => CSS.trim()));
  for (const a of ORDER) {
    const A = ANIMALS[a], n = short(a), base = `/pashu/${a}`;
    for (const [t, hi, ic] of TOPICS) {
      const url = `${base}/${t}`, h = TITLE[t](n);
      const warn = ['vaccination', 'diseases', 'sick'].includes(t) ? `<p class="warn">${esc(VET_BOX)}</p>` : '';
      put(url, {
        title: `${h} | मृदक`, desc: `${A.icon} ${h}। ICAR, NDDB और सरकारी स्रोतों पर आधारित, हिन्दी में, निःशुल्क।`,
        h1: `${A.icon} ${esc(h)}`, crumbs: [['मृदक', '/'], ['पशुपालन', '/pashu'], [A.hi, base], [hi, url]],
        graph: [article(h, url)],
        body: `${topicNav(a, t)}${warn}${topicBody(a, t)}
<div class="cta"><a href="${base}">${A.icon} ${esc(A.hi)} — सभी विषय</a><a class="alt" href="/pashu">🐾 दूसरे पशु</a></div>`
      });
    }
    const hubTitle = `${A.hi} पालन की पूरी जानकारी — नस्ल, चारा, टीके, रोग, योजनाएँ`;
    put(base, {
      title: `${hubTitle} | मृदक`, desc: A.lead, h1: `${A.icon} ${esc(hubTitle)}`, crumbs: [['मृदक', '/'], ['पशुपालन', '/pashu'], [A.hi, base]],
      graph: [{ '@type': 'CollectionPage', name: hubTitle, inLanguage: 'hi-IN', url: SITE + base, dateModified: PASHU_REVIEWED }],
      body: `<p class="lead">${esc(A.lead)}</p>
<div class="grid">${TOPICS.map(([k, hi, ic]) => `<a href="${base}/${k}">${ic} ${esc(hi)}<small>${esc(TITLE[k](n))}</small></a>`).join('')}</div>
<p class="warn">${esc(VET_BOX)}</p>
<h2>दूसरे पशु</h2><div class="grid">${ORDER.filter((x) => x !== a).map((x) => `<a href="/pashu/${x}">${ANIMALS[x].icon} ${esc(ANIMALS[x].hi)}</a>`).join('')}</div>`
    });
  }
  const iTitle = 'पशुपालन की जानकारी — गाय, भैंस, बकरी, भेड़ और मुर्गी';
  put('/pashu', {
    title: `${iTitle} (हिन्दी) | मृदक`, desc: 'गाय, भैंस, बकरी, भेड़ और घर-आँगन की मुर्गी: नस्लें, चारा, टीकाकरण कैलेंडर, रोगों की पहचान, प्रजनन और सरकारी योजनाएँ — ICAR व NDDB के स्रोतों से, हिन्दी में, निःशुल्क।',
    h1: `🐾 ${esc(iTitle)}`, crumbs: [['मृदक', '/'], ['पशुपालन', '/pashu']],
    graph: [{ '@type': 'CollectionPage', name: iTitle, inLanguage: 'hi-IN', url: SITE + '/pashu', dateModified: PASHU_REVIEWED }],
    body: `<p class="lead">हर पशु के लिए 8 विषय: नस्लें, आहार, आवास, टीके, रोग, प्रजनन, योजनाएँ, और पशु बीमार हो तो आज क्या करें। हर बात के नीचे उसका सरकारी स्रोत दिया है।</p>
<h2>पशु चुनें</h2><div class="grid">${ORDER.map((a) => `<a href="/pashu/${a}">${ANIMALS[a].icon} ${esc(ANIMALS[a].hi)}<small>${EN[a]}</small></a>`).join('')}</div>
<h2>पशु बीमार है?</h2><div class="grid">${ORDER.map((a) => `<a href="/pashu/${a}/sick">${ANIMALS[a].icon} ${esc(short(a))} बीमार हो तो<small>आज क्या करें, कब डॉक्टर बुलाएँ</small></a>`).join('')}</div>
<h2>टीकाकरण कैलेंडर</h2><div class="grid">${ORDER.map((a) => `<a href="/pashu/${a}/vaccination">${ANIMALS[a].icon} ${esc(short(a))} के टीके<small>कौन सा टीका, किस उम्र में</small></a>`).join('')}</div>
<div class="cta"><a href="/">📱 मृदक ऐप खोलें</a><a class="alt" href="/#question">❓ प्रश्न पूछें</a></div>
<p class="warn">${esc(VET_BOX)}</p>
${section(ANIMALS.cow.sick.at(-1))}`
  });
  return files;
}
