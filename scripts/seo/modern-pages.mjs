// आधुनिक खेती public pages (Hindi): mridak.com/modern-farming and /modern-farming/<technique>.
// Content, costs and subsidies come from scripts/modern/techniques.mjs (official sources, re-checked
// monthly by scripts/modern/check_sources.mjs); this file only lays them out for search and sharing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATS, TECHNIQUES } from '../modern/techniques.mjs';
import { SOURCES } from '../modern/sources.mjs';

const SITE = 'https://mridak.com';
export const MODERN_BASE = '/modern-farming';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LEVEL = { proven: ['✅', 'आज़माई हुई तकनीक'], growing: ['📈', 'तेज़ी से बढ़ रही तकनीक'], new: ['🆕', 'नई तकनीक'], caution: ['⚠️', 'सावधानी से — ज़्यादा जोखिम'] };
const ACRE_HA = 0.4047;

function inr(n) {
  n = Math.round(n);
  if (n >= 1e7) return '₹' + (n / 1e7).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' करोड़';
  if (n >= 1e5) return '₹' + (n / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' लाख';
  return '₹' + n.toLocaleString('en-IN');
}
const rng = (a, b) => (Math.round(a) === Math.round(b) ? inr(a) : `${inr(a)}–${inr(b)}`);

// Where to apply, by the scheme the subsidy comes from
const APPLY = {
  MIDH: 'ज़िला उद्यान (बागवानी) अधिकारी या राज्य बागवानी विभाग; कई राज्यों में आवेदन उनके ऑनलाइन पोर्टल पर होता है। काम शुरू करने से पहले मंज़ूरी लें — पहले लगाकर बाद में आवेदन करने पर अनुदान अक्सर नहीं मिलता।',
  PDMC: 'राज्य कृषि/बागवानी विभाग का सूक्ष्म सिंचाई (माइक्रो इरिगेशन) पोर्टल या ज़िला कार्यालय; सिस्टम केवल पंजीकृत (मंज़ूर) कंपनी से लगवाएँ।',
  PMMSY: 'ज़िला मत्स्य अधिकारी या राज्य मत्स्य विभाग; परियोजना रिपोर्ट (DPR) के साथ आवेदन होता है।',
  DRONE: 'राज्य कृषि अभियांत्रिकी विभाग / कृषि यंत्रीकरण (SMAM) योजना के ज़रिए; किराए के लिए कस्टम हायरिंग केंद्र या FPO से पूछें।',
  KUSUM: 'राज्य की नोडल एजेंसी (आम तौर पर अक्षय ऊर्जा विभाग) के PM-KUSUM पोर्टल पर, जब आवेदन खुले हों।',
  GENOME: 'बीज के लिए ICAR संस्थान, राज्य बीज निगम या अपने KVK से संपर्क करें।'
};

// Worked example from the official cost norm and the subsidy share
function example(t) {
  const c = t.cost || {};
  if (c.min == null || !t.subPct) return '';
  const pcts = Array.isArray(t.subPct) ? t.subPct : [t.subPct];
  const who = Array.isArray(t.subPct) ? (t.src.includes('PMMSY') ? ['SC/ST व महिला', 'सामान्य'] : ['छोटे व सीमांत किसान', 'अन्य किसान']) : [''];
  let size, lo, hi;
  if (c.unit === 'm2') { size = '1,000 वर्ग मीटर (लगभग एक-चौथाई एकड़)'; lo = c.min * 1000; hi = c.max * 1000; }
  else if (c.unit === 'ha') { size = '1 एकड़'; lo = c.min * ACRE_HA; hi = c.max * ACRE_HA; }
  else if (c.unit === 'box') { size = '10 बक्से'; lo = c.min * 10; hi = c.max * 10; }
  else { size = c.min === c.max ? '1 इकाई' : 'छोटी से बड़ी इकाई'; lo = c.min; hi = c.max; }
  const rows = pcts.map((p, i) => `<tr><td>${esc(who[i] || 'किसान')} (${p}%)</td><td>${rng(lo * p / 100, hi * p / 100)}</td><td>${rng(lo * (100 - p) / 100, hi * (100 - p) / 100)}</td></tr>`).join('');
  return `<h2>🧮 हिसाब का उदाहरण: ${esc(size)}</h2><div class="card"><p>सरकारी मानक लागत: <b>${rng(lo, hi)}</b></p>
<div class="tw"><table><thead><tr><th>किसान</th><th>अनुदान (लगभग)</th><th>आपका हिस्सा (लगभग)</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><small>अनुदान सरकारी मानक लागत पर जुड़ता है। असली ख़र्च मानक से ज़्यादा हो तो फ़र्क़ किसान देता है। कई राज्य ऊपर से अतिरिक्त अनुदान देते हैं, और कुछ योजनाओं में अनुदान बैंक कर्ज़ से जुड़ा (क्रेडिट-लिंक्ड) होता है।</small></p></div>`;
}

function srcList(keys) {
  const list = [...new Set(keys || [])].map((k) => { const s = SOURCES[k]; if (!s) throw new Error('unknown source ' + k); return s; });
  return list.length ? `<p class="src"><small>स्रोत: ${list.map((s) => `<a href="${esc(s.url)}" rel="nofollow noopener">${esc(s.titleHi)} — ${esc(s.org)} (${esc(s.year)})</a>`).join(' • ')}</small></p>` : '';
}

function shell({ url, title, desc, h1, crumbs, body, graph, CSS, head, modified, noindex }) {
  return `<!DOCTYPE html>
<html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${url}"><meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
<meta property="og:type" content="article"><meta property="og:url" content="${SITE}${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/icons/icon-512.png"><meta property="og:site_name" content="मृदक (Mridak)"><meta property="og:locale" content="hi_IN">
<meta name="twitter:card" content="summary"><meta name="theme-color" content="#14532d"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
${head}
<style>${CSS.trim()}h1,h2,h3,td,.grid a{overflow-wrap:anywhere}.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14.5px}th,td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}th{background:var(--gw);color:var(--ink)}.src{margin:8px 0 0;color:var(--mute)}.tags{display:flex;flex-wrap:wrap;gap:6px}.tags a{background:var(--gw);color:var(--g2);font-size:14px;font-weight:600;padding:4px 10px;border-radius:99px;text-decoration:none}.lv{display:inline-block;font-size:13px;font-weight:700;padding:3px 10px;border-radius:99px;background:var(--gw);color:var(--g2);margin:0 0 8px}.lv.caution{background:#fff7ed;color:#9a3412}ol.steps{padding-left:22px;line-height:1.6}.calc{display:block;text-align:center;font-size:17px;font-weight:800;padding:14px;border-radius:14px;color:#fff;text-decoration:none;background:linear-gradient(135deg,#059669,#0d9488);margin:16px 0}.calc small{display:block;font-weight:500;font-size:13px;opacity:.95}details.faq{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;background:#fff}details.faq summary{font-weight:700;cursor:pointer}</style>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [...graph, { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) }] })}</script>
</head>
<body><header class="top"><a href="/">🌱 मृदक (Mridak)</a><a class="app" href="/#modern">योजना बनाएँ</a></header><main>
<nav class="crumbs">${crumbs.map(([n, u], i) => (i === crumbs.length - 1 ? esc(n) : `<a href="${u}">${esc(n)}</a>`)).join(' › ')}</nav>
<h1>${h1}</h1>
${body}
</main><footer><p>लागत व अनुदान भारत सरकार के दस्तावेज़ों से: एकीकृत बागवानी विकास मिशन (MIDH) दिशानिर्देश 2025, प्रति बूंद अधिक फसल (PMKSY-PDMC) 2023, प्रधानमंत्री मत्स्य संपदा योजना, कृषि यंत्रीकरण उप-मिशन (SMAM), PM-KUSUM और ICAR। हर महीने स्रोत दोबारा जाँचे जाते हैं; अंतिम जाँच ${esc(modified)}। अनुदान राज्य के अनुसार बदलता है — आवेदन से पहले ज़िला अधिकारी से पुष्टि करें। यह मुनाफ़े की गारंटी नहीं है।</p>
<p><a href="/">मृदक ऐप</a> • <a href="${MODERN_BASE}">आधुनिक खेती</a> • <a href="/crops">फसलें</a> • <a href="/machines">खेती की मशीनें</a> • <a href="/mandi">मंडी भाव</a> • <a href="/pashu">पशुपालन</a> • <a href="/about">हमारे बारे में</a> • <a href="/privacy">गोपनीयता नीति</a></p></footer>
</body></html>
`;
}

const CALC = '<a class="calc" href="/#modern">🧮 अपने खेत की योजना बनाएँ — मुफ़्त कैलकुलेटर<small>पिन कोड, ज़मीन, पानी, मज़दूर और पूँजी बताएँ: सबसे सही फसल, तकनीक, लागत, पास की मंडी का भाव और प्रोजेक्ट रिपोर्ट (PDF)</small></a>';
const WARN = '<p class="warn">⚠️ ये सरकारी मानक व अनुमान हैं, मुनाफ़े की गारंटी नहीं। पैसा लगाने या कर्ज़ लेने से पहले KVK, ज़िला बागवानी/कृषि अधिकारी और बैंक से बात करें, और किसी चालू फ़ार्म को देखकर आएँ।</p>';

export function techUrl(t) { return `${MODERN_BASE}/${t.slug}`; }
// Hindi crop guide → the techniques that fit that crop (by name, then by crop group)
export function techniquesFor(code, group, n = 4) {
  const order = { proven: 0, growing: 1, new: 2, caution: 3 };
  return TECHNIQUES.filter((t) => (t.crops || []).includes(code) || (t.groups || []).includes(group))
    .sort((a, b) => ((b.crops || []).includes(code) - (a.crops || []).includes(code)) || order[a.level] - order[b.level]).slice(0, n);
}

export function buildModernPages({ CSS, head, crops }) {
  const files = new Map();
  const bySlug = new Map((crops || []).map((c) => [c.code, c]));
  let modified = new Date().toISOString().slice(0, 10);
  try {
    const ck = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../modern/source-checks.json'), 'utf8'));
    modified = Object.values(ck).map((x) => x.date).filter(Boolean).sort().pop() || modified;
  } catch { /* first run */ }
  const article = (headline, url) => ({ '@type': 'Article', headline, inLanguage: 'hi-IN', url: SITE + url, dateModified: modified, author: { '@type': 'Person', name: 'Vikas Chaturvedi', url: SITE + '/about' }, publisher: { '@type': 'Organization', name: 'Mridak', url: SITE + '/', logo: { '@type': 'ImageObject', url: SITE + '/icons/icon-512.png' } } });
  const put = (url, o) => files.set(url, shell({ url, CSS, head, modified, ...o }));

  for (const t of TECHNIQUES) {
    const url = techUrl(t), cat = CATS.find((c) => c.id === t.cat), lv = LEVEL[t.level];
    const year = Math.max(...(t.src || []).map((k) => Number(String(SOURCES[k].year).match(/\d{4}/)) || 0), 0);
    const h = `${t.hi}: लागत, सब्सिडी और तरीका`;
    const cropLinks = (t.crops || []).map((c) => bySlug.get(c)).filter(Boolean);
    const faqs = [
      t.cost && t.cost.hi ? [`${t.hi} की लागत कितनी है?`, t.cost.hi + (t.src && t.src.length ? ` (स्रोत: ${SOURCES[t.src[0]].titleHi}, ${SOURCES[t.src[0]].year})` : '')] : null,
      t.subsidy ? [`${t.hi} पर कितनी सब्सिडी (अनुदान) मिलती है?`, t.subsidy + ' अनुदान राज्य के अनुसार बदल सकता है; ज़िला अधिकारी से पुष्टि करें।'] : null,
      [`${t.hi} किन फसलों में फ़ायदेमंद है?`, t.suits + '।'],
      [`${t.hi} में क्या जोखिम है?`, t.watch || 'तकनीक आज़माई हुई है, फिर भी पहले छोटे हिस्से में शुरू करें और KVK से प्रशिक्षण लें।'],
      (t.src || []).some((k) => APPLY[k]) ? [`${t.hi} के अनुदान के लिए आवेदन कहाँ करें?`, APPLY[(t.src || []).find((k) => APPLY[k])]] : null
    ].filter(Boolean);
    const related = TECHNIQUES.filter((x) => x.cat === t.cat && x.id !== t.id);
    // A technique with no official source stays for people but out of Google
    put(url, {
      noindex: !(t.src || []).length,
      title: `${t.hi} (${t.en}): लागत, सब्सिडी और तरीका${year ? ` ${year}` : ''} | मृदक`,
      desc: `${t.icon} ${t.hi} (${t.en}) — ${t.what.slice(0, 90)}… सरकारी लागत मानक, अनुदान, कैसे लगाएँ और किन फसलों में फ़ायदेमंद। हिन्दी में, निःशुल्क।`,
      h1: `${t.icon} ${esc(h)}`,
      crumbs: [['मृदक', '/'], ['आधुनिक खेती', MODERN_BASE], [t.hi, url]],
      graph: [article(h, url), { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
      body: `<span class="lv ${t.level}">${lv[0]} ${esc(lv[1])}</span> <span class="lv">${cat.icon} ${esc(cat.hi)}</span>
<p class="lead">${esc(t.what)}</p>
<h2>💰 लागत और अनुदान</h2><div class="card">${t.cost && t.cost.hi ? `<p><b>लागत:</b> ${esc(t.cost.hi)}</p>` : ''}${t.subsidy ? `<p><b>अनुदान:</b> ${esc(t.subsidy)}</p>` : ''}${srcList(t.src)}</div>
${example(t)}
<h2>🛠️ कैसे करें</h2><div class="card"><ol class="steps">${t.how.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>
<h2>🌱 किन फसलों में</h2><div class="card"><p>${esc(t.suits)}</p>${cropLinks.length ? `<div class="tags">${cropLinks.map((c) => `<a href="/crops/${c.slug}">${c.icon || '🌱'} ${esc(c.hi)} की खेती</a>`).join('')}</div>` : ''}</div>
${t.watch ? `<p class="warn">⚠️ ${esc(t.watch)}</p>` : ''}
${CALC}
<h2>❓ अक्सर पूछे जाने वाले सवाल</h2>${faqs.map(([q, a]) => `<details class="faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
${WARN}
${related.length ? `<h2>${cat.icon} ${esc(cat.hi)} की दूसरी तकनीकें</h2><div class="grid">${related.map((x) => `<a href="${techUrl(x)}">${x.icon} ${esc(x.hi)}<small>${esc(LEVEL[x.level][1])}</small></a>`).join('')}</div>` : ''}
<div class="cta"><a href="${MODERN_BASE}">🧑‍🌾 सभी आधुनिक तकनीकें</a><a class="alt" href="/#question">❓ प्रश्न पूछें</a></div>`
    });
  }

  const iTitle = 'आधुनिक खेती की तकनीकें — लागत, सब्सिडी और तरीका';
  put(MODERN_BASE, {
    title: `${iTitle}: पॉलीहाउस, ड्रिप, ड्रोन, हाइड्रोपोनिक्स, मशरूम | मृदक`,
    desc: `पॉलीहाउस, शेड नेट, ड्रिप व स्प्रिंकलर, सोलर पंप, कृषि ड्रोन, हाइड्रोपोनिक्स, बायोफ्लॉक, मशरूम समेत ${TECHNIQUES.length} आधुनिक तकनीकें: सरकारी लागत मानक, अनुदान, कैसे करें और जोखिम — साथ में अपने खेत का मुफ़्त कैलकुलेटर।`,
    h1: `🚀 ${esc(iTitle)}`,
    crumbs: [['मृदक', '/'], ['आधुनिक खेती', MODERN_BASE]],
    graph: [{ '@type': 'CollectionPage', name: iTitle, inLanguage: 'hi-IN', url: SITE + MODERN_BASE, dateModified: modified }],
    body: `<p class="lead">${TECHNIQUES.length} आधुनिक तकनीकें — हर एक की सरकारी मानक लागत, कितना अनुदान मिलता है, कैसे की जाती है, किन फसलों में फ़ायदा है और क्या जोखिम है। लागत व अनुदान MIDH 2025, PMKSY-PDMC, PMMSY, SMAM और PM-KUSUM के दस्तावेज़ों से हैं और हर महीने दोबारा जाँचे जाते हैं।</p>
${CALC}
${CATS.map((c) => { const ts = TECHNIQUES.filter((t) => t.cat === c.id); return ts.length ? `<h2>${c.icon} ${esc(c.hi)}</h2><div class="grid">${ts.map((t) => `<a href="${techUrl(t)}">${t.icon} ${esc(t.hi)}<small>${esc(LEVEL[t.level][1])}${t.subsidy ? ' • अनुदान' : ''}</small></a>`).join('')}</div>` : ''; }).join('\n')}
<h2>कौन सी तकनीक आपके लिए?</h2><div class="card"><ul class="d"><li><b>कम पानी:</b> <a href="${MODERN_BASE}/drip-irrigation">ड्रिप</a>, <a href="${MODERN_BASE}/plastic-mulching">मल्चिंग</a>, <a href="${MODERN_BASE}/farm-pond">खेत तालाब</a> — सबसे कम ख़र्च में सबसे ज़्यादा असर।</li><li><b>ऊँचे दाम वाली सब्ज़ी/फूल:</b> <a href="${MODERN_BASE}/low-tunnel">लो टनल</a> → <a href="${MODERN_BASE}/shade-net-house">शेड नेट</a> → <a href="${MODERN_BASE}/polyhouse">पॉलीहाउस</a>, इसी क्रम में आगे बढ़ें।</li><li><b>ज़मीन कम या नहीं:</b> <a href="${MODERN_BASE}/mushroom-farming">मशरूम</a>, <a href="${MODERN_BASE}/beekeeping">मधुमक्खी पालन</a>, <a href="${MODERN_BASE}/vermicompost">वर्मीकम्पोस्ट</a>।</li><li><b>सावधानी:</b> हाइड्रोपोनिक्स, वर्टिकल फार्मिंग, बायोफ्लॉक और RAS में बिना प्रशिक्षण और पक्के ख़रीदार के घाटा आम है।</li></ul></div>
${WARN}
<div class="cta"><a href="/crops">🌾 163 फसलों की जानकारी</a><a class="alt" href="/machines">🚜 खेती की मशीनें</a></div>`
  });
  return files;
}
