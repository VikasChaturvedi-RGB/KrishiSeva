// ============================================================================
// Public pages for farm machines, irrigation and ways of applying fertilizer/spray:
//   /machines, /machines/<id>, /machines/research   (Hindi)
//   /machines/<lang>, /machines/<lang>/<id>, …      (regional)
// Same content as the app screen: web_simulator/farm-tech-data.js + language packs.
// Things still under test at institutes share one "research" page: they cannot be
// bought yet. Called by build_crop_pages.mjs.
// {M} machine, {E} English name, {N} number, {C} crop
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { latin, safeText } from './crop-lang.mjs';
import { MORE_MACHINE_WORDS } from './more-langs.mjs';
import { EN_MACHINE } from './english-guide.mjs';

const SITE = 'https://mridak.com';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (t, v) => t.replace(/\{(\w)\}/g, (m, k) => v[k]);
const ICON = { m: '🚜', w: '💧', a: '🧴' };

export const MACHINE_WORDS = {
  hi: {
    brand: 'मृदक', home: '/', all: 'मशीनें और तरीके', iTitle: 'खेती की मशीनें, सिंचाई और छिड़काव के तरीके | मृदक', iH: 'खेती की मशीनें, सिंचाई और खाद-दवा डालने के तरीके', iDesc: 'धान रोपाई मशीन से ड्रिप, ड्रोन और सही नोज़ल तक {N} मशीनें और तरीके: किस काम के, कैसे इस्तेमाल करें, सावधानी और सरकारी मदद। मुफ़्त, हिन्दी में।',
    title: '{M}: उपयोग, तरीका, सावधानी | मृदक', desc: '{M} ({E}): किस काम आता है, कैसे इस्तेमाल करें, क्या सावधानी रखें और किन फसलों के लिए सही है। मुफ़्त, हिन्दी में।',
    what: 'किस काम आता है', how: 'कैसे इस्तेमाल करें', works: 'कैसे काम करता है', gain: 'फ़ायदा', care: 'सावधानी', crops: 'किन फसलों के लिए', every: 'सभी {N} फसलों के लिए', help: 'सरकारी मदद', spray: 'दवा से पहले', rel: 'इसी तरह की और चीज़ें', src: 'स्रोत', page: 'पेज', photo: 'फोटो', cut: 'काटकर छोटी की गई', draw: 'समझाने के लिए बनाया चित्र', like: 'मिलती-जुलती चीज़ की फोटो',
    research: 'नई खोज: अभी बाज़ार में नहीं', rTitle: 'खेती की नई मशीनें: ICAR में क्या बन रहा है | मृदक', rDesc: 'सरकारी संस्थानों में जाँची जा रही {N} नई मशीनें और तरीके: क्या काम करती हैं और जाँच में क्या नतीजा मिला, स्रोत के साथ।', rNote: 'ये चीज़ें सरकारी संस्थानों में जाँची जा रही हैं। अभी खरीदने की जल्दी न करें।', forCrop: '{C} के लिए मशीन, सिंचाई और छिड़काव', share: 'WhatsApp पर भेजें', open: 'ऐप खोलें', guides: 'सभी फसलों की जानकारी', ask: 'किराये पर मिलने की जगह और सही मशीन के लिए KVK या 1800-180-1551 से पूछें।', foot: 'जानकारी ICAR संस्थानों और सरकारी नियमों पर आधारित है। किसी निजी कंपनी का प्रचार नहीं।', privacy: 'गोपनीयता नीति'
  },
  mr: {
    brand: 'मृदक', home: '/mr', all: 'यंत्रे आणि पद्धती', iTitle: 'शेतीची यंत्रे, सिंचन आणि फवारणी पद्धती | मृदक', iH: 'शेतीची यंत्रे, सिंचन आणि खत-औषध देण्याच्या पद्धती', iDesc: 'भात लावणी यंत्रापासून ठिबक, ड्रोन आणि योग्य नोझलपर्यंत {N} यंत्रे आणि पद्धती: कशासाठी, कसा वापर करावा, काळजी आणि सरकारी अनुदान. मोफत, मराठीत.',
    title: '{M}: उपयोग, वापर, काळजी | मृदक', desc: '{M} ({E}): कशासाठी उपयोगी, कसा वापर करावा, कोणती काळजी घ्यावी आणि कोणत्या पिकांसाठी योग्य. मोफत, मराठीत.',
    what: 'कशासाठी उपयोगी आहे', how: 'कसा वापर करावा', works: 'कसे काम करते', gain: 'फायदा', care: 'काळजी', crops: 'कोणत्या पिकांसाठी', every: 'सर्व {N} पिकांसाठी', help: 'सरकारी अनुदान', spray: 'औषधापूर्वी', rel: 'अशाच इतर गोष्टी', src: 'स्रोत', page: 'पान', photo: 'फोटो', cut: 'कापून लहान केला', draw: 'समजण्यासाठी काढलेले चित्र', like: 'मिळत्या-जुळत्या वस्तूचा फोटो',
    research: 'नवीन संशोधन: अजून बाजारात नाही', rTitle: 'शेतीची नवीन यंत्रे: ICAR मधील संशोधन | मृदक', rDesc: 'सरकारी संस्थांमध्ये चाचणी सुरू असलेली {N} नवीन यंत्रे आणि पद्धती: काय काम करतात आणि चाचणीत काय निकाल मिळाला, स्रोतासह.', rNote: 'या गोष्टींची सरकारी संस्थांमध्ये चाचणी सुरू आहे. आताच खरेदी करण्याची घाई करू नका.', forCrop: '{C}: यंत्रे, सिंचन आणि फवारणी', share: 'WhatsApp वर पाठवा', open: 'ॲप उघडा', guides: 'सर्व पिकांची माहिती', ask: 'यंत्र भाड्याने कुठे मिळेल आणि कोणते योग्य आहे, हे KVK ला किंवा 1800-180-1551 वर विचारा.', foot: 'ही माहिती ICAR संस्था आणि सरकारी नियमांवर आधारित आहे. कोणत्याही खासगी कंपनीची जाहिरात नाही.', privacy: 'गोपनीयता धोरण'
  },
  te: {
    brand: 'Mridak', home: '/te', all: 'యంత్రాలు, పద్ధతులు', iTitle: 'వ్యవసాయ యంత్రాలు, నీటిపారుదల, పిచికారీ పద్ధతులు | Mridak', iH: 'వ్యవసాయ యంత్రాలు, నీటిపారుదల, ఎరువులు-మందులు వేసే పద్ధతులు', iDesc: 'వరి నాటు యంత్రం నుండి డ్రిప్, డ్రోన్, సరైన నాజిల్ వరకు {N} యంత్రాలు, పద్ధతులు: దేనికి, ఎలా వాడాలి, జాగ్రత్తలు, ప్రభుత్వ రాయితీ. ఉచితం, తెలుగులో.',
    title: '{M}: ఉపయోగం, జాగ్రత్తలు | Mridak', desc: '{M} ({E}): దేనికి ఉపయోగపడుతుంది, ఎలా వాడాలి, ఏ జాగ్రత్తలు తీసుకోవాలి, ఏ పంటలకు సరిపోతుంది. ఉచితం, తెలుగులో.',
    what: 'దేనికి ఉపయోగపడుతుంది', how: 'ఎలా ఉపయోగించాలి', works: 'ఎలా పనిచేస్తుంది', gain: 'ప్రయోజనం', care: 'జాగ్రత్త', crops: 'ఏ పంటలకు', every: 'మొత్తం {N} పంటలకు', help: 'ప్రభుత్వ రాయితీ', spray: 'మందు వాడే ముందు', rel: 'ఇలాంటివే మరికొన్ని', src: 'మూలం', page: 'పేజీ', photo: 'ఫోటో', cut: 'కత్తిరించి చిన్నదిగా చేసినది', draw: 'అర్థం కావడానికి గీసిన చిత్రం', like: 'ఇలాంటి వస్తువు ఫోటో',
    research: 'కొత్త పరిశోధన: ఇంకా మార్కెట్లో లేవు', rTitle: 'కొత్త వ్యవసాయ యంత్రాలు: ICAR పరిశోధన | Mridak', rDesc: 'ప్రభుత్వ సంస్థల్లో పరీక్షిస్తున్న {N} కొత్త యంత్రాలు, పద్ధతులు: ఏమి చేస్తాయి, పరీక్షలో ఏ ఫలితం వచ్చింది, మూలంతో సహా.', rNote: 'వీటిని ప్రభుత్వ పరిశోధనా సంస్థల్లో పరీక్షిస్తున్నారు. ఇప్పుడే కొనడానికి తొందరపడవద్దు.', forCrop: '{C}: యంత్రాలు, నీటిపారుదల, పిచికారీ', share: 'WhatsApp లో పంపండి', open: 'యాప్ తెరవండి', guides: 'అన్ని పంటల సమాచారం', ask: 'యంత్రం అద్దెకు ఎక్కడ దొరుకుతుంది, ఏది సరైనది అని KVK ని లేదా 1800-180-1551 ను అడగండి.', foot: 'ఈ సమాచారం ICAR సంస్థలు, ప్రభుత్వ నిబంధనలపై ఆధారపడింది. ఏ ప్రైవేటు కంపెనీ ప్రచారం కాదు.', privacy: 'గోప్యతా విధానం'
  },
  ta: {
    brand: 'Mridak', home: '/ta', all: 'இயந்திரங்கள், முறைகள்', iTitle: 'விவசாய இயந்திரங்கள், பாசனம், தெளிப்பு முறைகள் | Mridak', iH: 'விவசாய இயந்திரங்கள், பாசனம், உரமும் மருந்தும் இடும் முறைகள்', iDesc: 'நெல் நடவு இயந்திரம் முதல் சொட்டுநீர், ட்ரோன், சரியான நாசில் வரை {N} இயந்திரங்கள், முறைகள்: எதற்கு, எப்படிப் பயன்படுத்துவது, கவனம், அரசு மானியம். இலவசம், தமிழில்.',
    title: '{M}: பயன், கவனம் | Mridak', desc: '{M} ({E}): எதற்குப் பயன்படுகிறது, எப்படிப் பயன்படுத்துவது, என்ன கவனம் தேவை, எந்தப் பயிர்களுக்கு ஏற்றது. இலவசம், தமிழில்.',
    what: 'எதற்குப் பயன்படுகிறது', how: 'எப்படிப் பயன்படுத்துவது', works: 'எப்படி வேலை செய்கிறது', gain: 'பயன்', care: 'கவனம்', crops: 'எந்தப் பயிர்களுக்கு', every: 'அனைத்து {N} பயிர்களுக்கும்', help: 'அரசு மானியம்', spray: 'மருந்துக்கு முன்', rel: 'இதுபோன்ற பிற', src: 'ஆதாரம்', page: 'பக்கம்', photo: 'புகைப்படம்', cut: 'வெட்டிச் சிறிதாக்கப்பட்டது', draw: 'விளக்கப் படம்', like: 'இதேபோன்ற பொருளின் புகைப்படம்',
    research: 'புதிய ஆராய்ச்சி: இன்னும் சந்தையில் இல்லை', rTitle: 'புதிய விவசாய இயந்திரங்கள்: ICAR ஆராய்ச்சி | Mridak', rDesc: 'அரசு நிறுவனங்களில் பரிசோதிக்கப்படும் {N} புதிய இயந்திரங்கள், முறைகள்: என்ன செய்கின்றன, சோதனையில் என்ன முடிவு கிடைத்தது, ஆதாரத்துடன்.', rNote: 'இவை அரசு நிறுவனங்களில் பரிசோதிக்கப்பட்டு வருகின்றன. உடனே வாங்க அவசரப்பட வேண்டாம்.', forCrop: '{C}: இயந்திரங்கள், பாசனம், தெளிப்பு', share: 'WhatsApp-இல் அனுப்பவும்', open: 'செயலியைத் திறக்கவும்', guides: 'அனைத்துப் பயிர்களின் தகவல்', ask: 'வாடகைக்கு எங்கே கிடைக்கும், எது சரியான இயந்திரம் என்பதை KVK அல்லது 1800-180-1551 இல் கேட்கவும்.', foot: 'இந்தத் தகவல் ICAR நிறுவனங்கள் மற்றும் அரசு விதிமுறைகளை அடிப்படையாகக் கொண்டது. எந்தத் தனியார் நிறுவனத்தின் விளம்பரமும் இல்லை.', privacy: 'தனியுரிமைக் கொள்கை'
  }
};
Object.assign(MACHINE_WORDS, MORE_MACHINE_WORDS, { en: EN_MACHINE });
export const MACHINE_LANGS = Object.keys(MACHINE_WORDS);
export const machineBase = (l) => (l === 'hi' ? '/machines' : '/machines/' + l);

/** The app's own data files, and which crops each item is for (same rule as farm-tech.js) */
export function loadMachines(web, catalog) {
  const w = {};
  for (const f of ['farm-tech-data.js', 'farm-tech-photos.js']) new Function('window', 'self', fs.readFileSync(path.join(web, f), 'utf8'))(w, w);
  const T = w.MRIDAK_FARM_TECH, photos = w.MRIDAK_FARM_TECH_PHOTOS;
  const expand = (spec, depth = 0) => {
    const out = new Set();
    if (depth > 4) return out;
    for (const tok of spec.split(/\s+/).filter(Boolean)) {
      const minus = tok[0] === '-', t = minus ? tok.slice(1) : tok;
      const hit = t[0] === '@' ? [...expand(T.sets[t.slice(1)] || '', depth + 1)] : catalog.filter((c) => t === '*' || c.code === t || c.group === t).map((c) => c.code);
      hit.forEach((k) => (minus ? out.delete(k) : out.add(k)));
    }
    return out;
  };
  return { T, photos, items: T.items.map((i) => ({ ...i, crops: expand(i.c) })) };
}

/** "Machines for this crop" links for a crop guide: what is special to the crop first */
export function machineLinks(M, code, l, say, n = 3) {
  return Object.keys(M.T.sections).flatMap((s) => M.items.filter((i) => i.st === 'now' && i.sec === s && i.crops.has(code)).sort((a, b) => a.crops.size - b.crops.size).slice(0, n)).map((i) => [`${machineBase(l)}/${i.id}`, say(i.hi), ICON[i.sec]]).filter((x) => x[1]);
}

/** names: {lang: (crop) => name}, says: {lang: (hindi) => text}. Returns {files, skipped} */
export function buildMachines(M, crops, { says, names, cropUrl, langName, CSS, head, reviewed }) {
  const files = new Map(), skipped = [], by = Object.fromEntries(crops.map((c) => [c.code, c]));
  const now = M.items.filter((i) => i.st === 'now'), lab = M.items.filter((i) => i.st === 'lab');
  for (const [l, w] of Object.entries(MACHINE_WORDS)) {
    const base = machineBase(l), name = names[l];
    const tr = (hi) => {
      if (!hi) return '';
      if (l === 'hi') return hi;
      const x = says[l](hi), bad = safeText(hi, x);
      if (bad) { skipped.push(`machines ${l}: ${bad}: ${hi.slice(0, 60)}`); return ''; }
      return latin(x).trim();
    };
    const versions = (tail) => [...MACHINE_LANGS.map((x) => [x, machineBase(x) + tail]), ['x-default', '/machines' + tail]];
    const source = (ref) => { const [k, p] = (ref || '').split(':'), s = M.T.src[k]; return s ? `${esc(w.src)}: <a href="${esc(s.url)}" rel="nofollow">${esc(/[\u0900-\u097F]/.test(s.name) ? tr(s.name) || s.name : s.name)}</a>${p ? `, ${esc(w.page)} ${esc(p)}` : ''}` : ''; };
    const picture = (i) => {
      const p = i.img && M.photos[i.img];
      if (!p) return '';
      const note = p.draw ? w.draw : p.like || i.like || i.st === 'lab' ? w.like : '';
      const credit = p.draw ? '' : `${esc(w.photo)}: <a href="${esc(p.url)}" rel="nofollow">${esc(p.by)}</a>, <a href="${esc(p.licUrl || p.url)}" rel="nofollow">${esc(p.lic)}</a>, ${esc(w.cut)}`;
      return `<figure><img src="/images/farm-tech/${esc(i.img)}${p.draw ? '.svg' : '.webp'}" width="480" height="320" loading="${i.st === 'lab' ? 'lazy' : 'eager'}" decoding="async" alt="${esc(tr(i.hi))}"><figcaption>${[note && `<b>${esc(note)}</b>`, credit].filter(Boolean).join(' • ')}</figcaption></figure>`;
    };
    const ogImage = (i) => { const p = i && i.img && M.photos[i.img]; return p && !p.draw ? `${SITE}/images/farm-tech/${i.img}.webp` : SITE + '/icons/icon-512.png'; };
    // On a page for many crops "this crop" has no meaning: keep the sentences before it
    const use = (i) => (/इस फसल/.test(i.use) ? tr(i.use).split(/(?<=[।.])\s/)[0] : tr(i.use));
    const steps = (i) => `<ol>${i.how.map(tr).filter(Boolean).map((h) => `<li>${esc(h)}</li>`).join('')}</ol>`;
    const brief = (n, v) => { const t = fill(w.title, v); return t.length > 70 ? `${n} | ${w.brand}` : t; };
    const shell = ({ url, tail, title, desc, body, graph, img }) => `<!DOCTYPE html>
<html lang="${l}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${url}"><meta name="robots" content="index, follow, max-image-preview:large">
${versions(tail).map(([x, u]) => `<link rel="alternate" hreflang="${x}" href="${SITE}${u}">`).join('')}
<meta property="og:type" content="article"><meta property="og:url" content="${SITE}${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${img}"><meta property="og:site_name" content="Mridak"><meta property="og:locale" content="${l}_IN">
<meta name="twitter:card" content="summary"><meta name="theme-color" content="#14532d"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
${head}
<style>${CSS.trim()}h1,h2,h3,summary,.cta a,.grid a{overflow-wrap:anywhere}figure{margin:12px 0}figure img{display:block;width:100%;max-width:480px;height:auto;border-radius:14px;background:#fff}figcaption{font-size:12.5px;color:var(--mute);overflow-wrap:anywhere}ol{padding-left:22px;margin:6px 0}ol li{margin:6px 0}</style><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script></head>
<body><header class="top"><a href="${w.home}">🌱 ${w.brand}</a><a class="app" href="${w.home}">${esc(w.open)}</a></header><main>
${body}
</main><footer><p>${esc(w.foot)} ${esc(w.ask)}</p><p><a href="${w.home}">${w.brand}</a> • <a href="${base}">${esc(w.all)}</a> • <a href="/crops${l === 'hi' ? '' : '/' + l}">${esc(w.guides)}</a> • <a href="/privacy">${esc(w.privacy)}</a></p><p>${MACHINE_LANGS.filter((x) => x !== l).map((x) => `<a href="${machineBase(x)}${tail}" hreflang="${x}" lang="${x}">${langName[x]}</a>`).join(' • ')}</p></footer></body></html>
`;
    const crumbs = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) });
    const org = { '@type': 'Organization', name: 'Mridak', url: SITE + '/' };
    const share = (t, url) => `<a href="https://wa.me/?text=${encodeURIComponent(t + '\n' + SITE + url)}" rel="nofollow">${esc(w.share)}</a>`;
    const grid = (xs) => `<div class="grid">${xs.map((i) => `<a href="${base}/${i.id}">${ICON[i.sec]} ${esc(tr(i.hi))}${l === 'en' ? '' : `<small lang="en">${esc(i.en)}</small>`}</a>`).join('')}</div>`;
    const helpBox = (s) => `<div class="card"><p>${esc(tr(M.T.help[s].text))}</p>${M.T.help[s].src ? `<p><small>${source(M.T.help[s].src)}</small></p>` : ''}</div>`;

    for (const i of now) {
      const n = tr(i.hi), url = `${base}/${i.id}`, v = { M: n, E: i.en };
      if (!n || !use(i)) { skipped.push(`machines ${l} ${i.id}: no name or use`); continue; }
      const care = tr(i.care), gain = tr(i.gain), list = [...i.crops].map((k) => by[k]).filter((c) => c && name(c));
      const faq = [[`${n}: ${w.what}?`, use(i)], [`${n}: ${w.how}?`, i.how.map(tr).filter(Boolean).join(' ')]];
      const near = now.filter((o) => o !== i && o.sec === i.sec).map((o) => [o, [...o.crops].filter((k) => i.crops.has(k)).length / Math.max(o.crops.size, i.crops.size)]).sort((a, b) => b[1] - a[1]).slice(0, 6).map((x) => x[0]);
      files.set(url, shell({
        url, tail: '/' + i.id, title: brief(n, v), desc: fill(w.desc, v), img: ogImage(i),
        graph: [{ '@type': 'Article', headline: n, inLanguage: l + '-IN', about: { '@type': 'Thing', name: i.en, alternateName: n }, dateModified: reviewed, author: org, publisher: { ...org, logo: { '@type': 'ImageObject', url: SITE + '/icons/icon-512.png' } }, mainEntityOfPage: SITE + url, image: ogImage(i) },
          crumbs([[w.brand, w.home], [w.all, base], [n, url]]),
          { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }],
        body: `<nav class="crumbs"><a href="${w.home}">${w.brand}</a> › <a href="${base}">${esc(w.all)}</a> › ${esc(n)}</nav>
<h1>${ICON[i.sec]} ${esc(n)}${l === 'en' ? '' : ` <small lang="en" style="font-size:.6em;color:var(--mute)">${esc(i.en)}</small>`}</h1>
${picture(i)}
<h2>${esc(w.what)}</h2><div class="card"><p>${esc(use(i))}</p></div>
<h2>${esc(w.how)}</h2><div class="card">${steps(i)}</div>
${gain ? `<h2>${esc(w.gain)}</h2><div class="card"><p>${esc(gain)}</p>${i.src ? `<p><small>${source(i.src)}</small></p>` : ''}</div>` : i.src ? `<p><small>${source(i.src)}</small></p>` : ''}
${care ? `<p class="warn">⚠️ <b>${esc(w.care)}:</b> ${esc(care)}</p>` : ''}
${i.sec === 'a' ? `<h2>${esc(w.spray)}</h2>${helpBox('a')}` : i.sec === 'w' && !/^(drip|sprinkler|micro-sprinkler|rain-gun)$/.test(i.id) ? '' : i.sub ? `<h2>${esc(w.help)}</h2>${helpBox(i.sec)}` : ''}
<h2>${esc(w.crops)}</h2><div class="card"><p>${list.length > crops.length * 0.6 ? `<a href="/crops${l === 'hi' ? '' : '/' + l}">${esc(list.length === crops.length ? fill(w.every, { N: crops.length }) : w.guides)}</a>` : list.map((c) => `<a href="${cropUrl(l, c)}">${esc(name(c))}</a>`).join(' • ')}</p></div>
<div class="cta">${share(n, url)}<a class="alt" href="${w.home}">${esc(w.open)}</a></div>
<h2>${esc(w.rel)}</h2>${grid(near)}`
      }));
    }

    const rUrl = base + '/research', secName = (s) => `${ICON[s]} ${esc(tr(M.T.sections[s].hi))}`;
    files.set(rUrl, shell({ url: rUrl, tail: '/research', title: w.rTitle, desc: fill(w.rDesc, { N: lab.length }), img: SITE + '/icons/icon-512.png',
      graph: [{ '@type': 'CollectionPage', name: w.research, inLanguage: l + '-IN', url: SITE + rUrl, dateModified: reviewed }, crumbs([[w.brand, w.home], [w.all, base], [w.research, rUrl]])],
      body: `<nav class="crumbs"><a href="${w.home}">${w.brand}</a> › <a href="${base}">${esc(w.all)}</a> › ${esc(w.research)}</nav><h1>🔬 ${esc(w.research)}</h1><p class="lead">${esc(fill(w.rDesc, { N: lab.length }))}</p><p class="warn">${esc(w.rNote)}</p>
${Object.keys(M.T.sections).map((s) => `<h2>${secName(s)}</h2>${lab.filter((i) => i.sec === s).map((i) => `<div class="card" id="${i.id}"><h3>${esc(tr(i.hi))}${l === 'en' ? '' : ` <small lang="en">${esc(i.en)}</small>`}</h3>${picture(i)}<p>${esc(use(i))}</p><p><b>${esc(w.works)}</b></p>${steps(i)}${i.gain && tr(i.gain) ? `<p><b>${esc(tr(i.gain))}</b></p>` : ''}${i.care && tr(i.care) ? `<p class="warn">⚠️ ${esc(tr(i.care))}</p>` : ''}${i.src ? `<p><small>${source(i.src)}</small></p>` : ''}</div>`).join('')}`).join('\n')}` }));
    files.set(base, shell({ url: base, tail: '', title: w.iTitle, desc: fill(w.iDesc, { N: M.items.length }), img: ogImage(now[0]),
      graph: [{ '@type': 'CollectionPage', name: w.iH, inLanguage: l + '-IN', url: SITE + base, dateModified: reviewed }, crumbs([[w.brand, w.home], [w.all, base]])],
      body: `<nav class="crumbs"><a href="${w.home}">${w.brand}</a> › ${esc(w.all)}</nav><h1>🚜 ${esc(w.iH)}</h1><p class="lead">${esc(fill(w.iDesc, { N: M.items.length }))}</p>
${Object.keys(M.T.sections).map((s) => `<h2>${secName(s)}</h2>${grid(now.filter((i) => i.sec === s))}`).join('\n')}
<h2>🔬 ${esc(w.research)}</h2><p>${esc(w.rNote)}</p><p>${lab.map((i) => `<a href="${rUrl}#${i.id}">${esc(tr(i.hi))}</a>`).join(' • ')}</p>
<h2>${esc(w.help)}</h2>${helpBox('m')}${helpBox('w')}<div class="cta">${share(w.iH, base)}<a class="alt" href="/crops${l === 'hi' ? '' : '/' + l}">${esc(w.guides)}</a></div>` }));
  }
  return { files, skipped };
}
