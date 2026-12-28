// ============================================================================
// Public page for Google: /khad-calculator — "खाद की मात्रा: ज़िले की मिट्टी जाँच से".
// What the calculator does, a worked example from government records, and the
// ICAR-IISS 2026 district dose table (kg per acre) for every state, folded by state.
// The calculator itself lives in the app at /#soil-gap.
// ============================================================================
import { build as buildSoil } from '../soil/build_soil_data.mjs';

const SITE = 'https://mridak.com';
export const SOIL_URL = '/khad-calculator';
const HA = 2.471;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const acre = (v) => (v || []).map((x) => Math.round(x / HA)).join(' : ');
const CROP = { wheat: 'गेहूँ', rice: 'धान (खरीफ)', rice_rabi: 'धान (रबी)', maize_kharif: 'मक्का (खरीफ)', maize_rabi: 'मक्का (रबी)', sugarcane: 'गन्ना' };
const ORDER = ['wheat', 'rice', 'rice_rabi', 'maize_kharif', 'maize_rabi', 'sugarcane'];
const ST_HI = { 'Andhra Pradesh': 'आंध्र प्रदेश', 'Arunachal Pradesh': 'अरुणाचल प्रदेश', Assam: 'असम', Bihar: 'बिहार', Chhattisgarh: 'छत्तीसगढ़', Delhi: 'दिल्ली', Goa: 'गोवा', Gujarat: 'गुजरात', Haryana: 'हरियाणा', 'Himachal Pradesh': 'हिमाचल प्रदेश', 'Jammu and Kashmir': 'जम्मू-कश्मीर', Jharkhand: 'झारखंड', Karnataka: 'कर्नाटक', Kerala: 'केरल', 'Madhya Pradesh': 'मध्य प्रदेश', Maharashtra: 'महाराष्ट्र', Manipur: 'मणिपुर', Meghalaya: 'मेघालय', Mizoram: 'मिज़ोरम', Nagaland: 'नागालैंड', Odisha: 'ओडिशा', Puducherry: 'पुडुचेरी', Punjab: 'पंजाब', Rajasthan: 'राजस्थान', 'Tamil Nadu': 'तमिलनाडु', Telangana: 'तेलंगाना', Tripura: 'त्रिपुरा', 'Uttar Pradesh': 'उत्तर प्रदेश', Uttarakhand: 'उत्तराखंड', 'West Bengal': 'पश्चिम बंगाल' };

export function buildSoilGapPage({ CSS, head }) {
  const d = buildSoil();
  const m = d.meta;
  const modified = m.shc.fetchedAt || new Date().toISOString().slice(0, 10);
  const states = Object.keys(d.st).filter((s) => Object.values(d.st[s]).some((r) => r.g && Object.keys(r.g).length)).sort((a, b) => (ST_HI[a] || a).localeCompare(ST_HI[b] || b, 'hi'));
  const table = (st) => {
    const rows = Object.entries(d.st[st]).filter(([, r]) => r.g && Object.keys(r.g).length).sort(([a], [b]) => a.localeCompare(b));
    const cols = ORDER.filter((c) => rows.some(([, r]) => r.g[c]));
    return `<details><summary>${esc(ST_HI[st] || st)} <small>(${rows.length} ज़िले)</small></summary><div class="tw"><table><thead><tr><th>ज़िला</th>${cols.map((c) => `<th>${CROP[c]}</th>`).join('')}</tr></thead><tbody>${rows.map(([n, r]) => `<tr><td>${esc(n)}</td>${cols.map((c) => `<td>${r.g[c] ? acre(r.g[c]) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  };
  // Worked example: Aligarh wheat
  const al = (d.st['Uttar Pradesh'] || {}).Aligarh;
  const s = al && al.s;
  const ex = al && al.g.wheat ? `<h2>🧮 उदाहरण: अलीगढ़ (उत्तर प्रदेश), गेहूँ</h2><div class="card">
${s ? `<p><b>सरकारी रिकॉर्ड बताते हैं</b> (मृदा स्वास्थ्य कार्ड ${esc(s.cycle)}, ${s.samples.toLocaleString('en-IN')} मिट्टी जाँचें): नाइट्रोजन ${s.n[0]}% खेतों में कम; फॉस्फोरस ${s.p[0]}% कम, ${s.p[2]}% अधिक; पोटाश ${s.k[0]}% कम; जिंक ${s.zn}% खेतों में कम।</p>` : ''}
<p><b>कमी पूरी करने की मात्रा</b> (ICAR-IISS 2026): N : P₂O₅ : K₂O = <b>${acre(al.g.wheat)} kg प्रति एकड़</b>।</p>
${al.u ? `<p><b>किसान असल में कितना खरीदते हैं</b> (बिक्री 2023-24, सभी फसलें): ${acre(al.u)} kg प्रति एकड़ — यानी पोटाश बहुत कम।</p>` : ''}
<p>1 एकड़ गेहूँ के लिए लगभग: DAP ${(al.g.wheat[1] / HA / 0.46 / 50).toFixed(1)} बोरी, यूरिया ${(((al.g.wheat[0] / HA) - (al.g.wheat[1] / HA / 0.46) * 0.18) / 0.46 / 45).toFixed(1)} बोरी, पोटाश (MOP) ${(al.g.wheat[2] / HA / 0.6 / 50).toFixed(1)} बोरी।</p></div>` : '';
  const faq = [
    ['खाद की सही मात्रा कैसे पता करें?', 'सबसे सही तरीका अपने खेत की मिट्टी की जाँच है — KVK या मृदा परीक्षण प्रयोगशाला में यह मुफ़्त या बहुत सस्ती है। जाँच न हुई हो तो ICAR-IISS की 2026 की ज़िलेवार सिफारिश और सरकारी मृदा स्वास्थ्य कार्ड के ज़िले के आँकड़े एक अच्छा अंदाज़ा देते हैं। मृदक का कैलकुलेटर यही दोनों जोड़कर बोरी में मात्रा बताता है।'],
    ['ज़िलेवार खाद सिफारिश (GFR) क्या है?', 'ICAR-भारतीय मृदा विज्ञान संस्थान, भोपाल ने 2026 में 739 ज़िलों के लिए धान, गेहूँ, मक्का और गन्ने की नाइट्रोजन, फॉस्फोरस और पोटाश की मात्रा निकाली है। यह ज़िले की मिट्टी जाँच और ज़िले की औसत उपज पर आधारित है, इसलिए पुरानी राज्य-स्तर की एक जैसी सिफारिश से ज़्यादा सटीक है।'],
    ['मेरे ज़िले की मिट्टी में क्या कमी है?', 'मृदा स्वास्थ्य कार्ड पोर्टल (भारत सरकार) पर हर ज़िले की लाखों मिट्टी जाँचों का हिसाब है — कितने खेतों में नाइट्रोजन, फॉस्फोरस, पोटाश कम हैं और कितनों में सल्फर, जिंक, बोरॉन की कमी है। मृदक का कैलकुलेटर पिन कोड डालते ही यह दिखाता है।'],
    ['यूरिया और DAP की बोरी का दाम कितना है?', `सरकार के अनुसार यूरिया ₹${m.prices.urea45.toFixed(2)} प्रति 45 kg बोरी और DAP ₹${m.prices.dap50.toLocaleString('en-IN')} प्रति 50 kg बोरी पर मिलती है। पोटाश (MOP) और SSP का दाम कंपनी व दुकान के हिसाब से अलग होता है।`],
    ['क्या गोबर की खाद डालने पर रासायनिक खाद कम कर सकते हैं?', 'हाँ। ICAR-IISS के अनुसार अच्छी सड़ी गोबर की खाद में लगभग 0.5% नाइट्रोजन, 0.2% फॉस्फोरस और 0.5% पोटाश होता है, और पहली फसल में इसका कुछ हिस्सा ही मिलता है। कैलकुलेटर में गोबर खाद की मात्रा डालें, वह उतना घटा देता है।']
  ];
  const title = 'खाद की मात्रा कैलकुलेटर: ज़िले की मिट्टी जाँच से — गेहूँ, धान, मक्का, गन्ना (ज़िलेवार 2026)';
  const desc = 'पिन कोड डालें: सरकारी मृदा स्वास्थ्य कार्ड से आपके ज़िले की मिट्टी में क्या कम है, और ICAR-IISS 2026 के अनुसार यूरिया, DAP, पोटाश की कितनी बोरी डालें। 739 ज़िलों की सूची, मुफ़्त।';
  const graph = [
    { '@type': 'WebApplication', name: 'खाद की कमी कैलकुलेटर — मृदक', url: SITE + SOIL_URL, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Android, Web', inLanguage: 'hi-IN', offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' } },
    { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@type': 'BreadcrumbList', itemListElement: [['मृदक', '/'], ['खाद की मात्रा कैलकुलेटर', SOIL_URL]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) }
  ];
  const html = `<!DOCTYPE html>
<html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | मृदक</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${SOIL_URL}"><meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:url" content="${SITE}${SOIL_URL}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${SITE}/icons/icon-512.png"><meta property="og:site_name" content="मृदक (Mridak)"><meta property="og:locale" content="hi_IN">
<meta name="theme-color" content="#14532d"><link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
${head}
<style>${CSS.trim()}h1,h2,td{overflow-wrap:anywhere}.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top;white-space:nowrap}td:first-child{white-space:normal}th{background:var(--gw);color:var(--ink)}details{background:#fff;border:1px solid var(--line);border-radius:12px;margin:8px 0}summary{cursor:pointer;padding:12px 14px;font-weight:700;color:var(--ink)}details .tw{padding:0 10px 12px}.calc{display:block;margin:16px 0;padding:16px;border-radius:16px;background:linear-gradient(135deg,#14532d,#0f766e);color:#fff;text-decoration:none;font-weight:800;font-size:1.1rem}.calc small{display:block;font-weight:500;opacity:.9;margin-top:4px;font-size:.88rem}.steps{counter-reset:s;list-style:none;padding:0}.steps li{counter-increment:s;margin:8px 0;padding-left:36px;position:relative}.steps li:before{content:counter(s);position:absolute;left:0;top:0;width:26px;height:26px;border-radius:50%;background:var(--g);color:#fff;display:grid;place-items:center;font-weight:800;font-size:.85rem}.src{font-size:.85rem;color:var(--mute)}</style>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
</head>
<body><header class="top"><a href="/">🌱 मृदक (Mridak)</a><a class="app" href="/#soil-gap">कैलकुलेटर खोलें</a></header><main>
<nav class="crumbs"><a href="/">मृदक</a> › खाद की मात्रा कैलकुलेटर</nav>
<h1>🧪 खाद की मात्रा कैलकुलेटर: ज़िले की मिट्टी जाँच से</h1>
<p class="lead">पिन कोड और फसल बताइए — सरकारी मिट्टी जाँच रिकॉर्ड से आपके ज़िले की मिट्टी में क्या कम है, और यूरिया, DAP, पोटाश की कितनी बोरी डालनी है, यह तुरंत देखिए। मुफ़्त।</p>
<a class="calc" href="/#soil-gap">🧮 कैलकुलेटर खोलें<small>पिन कोड • फसल • एकड़ • गोबर खाद → कितनी बोरी, कब डालें, कितना खर्च</small></a>
<h2>यह कैसे काम करता है</h2>
<ol class="steps"><li><b>आपके ज़िले की मिट्टी:</b> भारत सरकार के मृदा स्वास्थ्य कार्ड पोर्टल से — कितने खेतों में नाइट्रोजन, फॉस्फोरस, पोटाश, सल्फर, जिंक कम हैं (हर महीने ताज़ा)।</li><li><b>कितनी खाद:</b> धान, गेहूँ, मक्का, गन्ने के लिए ICAR-IISS 2026 की ज़िलेवार सिफारिश; बाकी फसलों के लिए मृदक फसल गाइड की सामान्य मात्रा।</li><li><b>बोरी में हिसाब:</b> आपके खेत के एकड़ के हिसाब से DAP या SSP, यूरिया और पोटाश की बोरियाँ, कब डालें और सरकारी भाव से खर्च। मृदा कार्ड हो तो उसके अंक भी जुड़ते हैं।</li></ol>
${ex}
<h2>📋 ज़िलेवार खाद की मात्रा (N : P₂O₅ : K₂O, kg प्रति एकड़)</h2>
<p>ICAR-IISS भोपाल, 2026। अपना राज्य खोलें। उदाहरण: "40 : 28 : 20" यानी 40 kg नाइट्रोजन, 28 kg फॉस्फोरस और 20 kg पोटाश प्रति एकड़ (तत्व, बोरी नहीं)।</p>
${states.map(table).join('\n')}
<h2>❓ आम सवाल</h2>
${faq.map(([q, a]) => `<div class="card"><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('\n')}
<p class="warn">⚠️ ये ज़िले के औसत पर आधारित सामान्य सिफारिशें हैं (ICAR-IISS के अनुसार मिट्टी जाँच की सिफारिश की जगह नहीं लेतीं)। खाद डालने से पहले अपने खेत की मिट्टी जँचवाएँ या KVK से पूछें।</p>
<p class="src">स्रोत: <a href="${esc(m.iiss.url)}" rel="nofollow noopener">ICAR-IISS भोपाल (2026), District-wise general fertilizer recommendations for major crops in India</a> • <a href="${esc(m.shc.url)}" rel="nofollow noopener">मृदा स्वास्थ्य कार्ड पोर्टल, भारत सरकार</a>${m.shc.fetchedAt ? ` (लिया ${esc(m.shc.fetchedAt)})` : ''} • <a href="${esc(m.prices.url)}" rel="nofollow noopener">PIB, खाद के भाव</a></p>
<div class="cta"><a href="/#soil-gap">🧮 कैलकुलेटर खोलें</a><a class="alt" href="/crops">🌾 163 फसलों की जानकारी</a></div>
</main><footer><p><a href="/">मृदक ऐप</a> • <a href="/crops">फसलें</a> • <a href="/modern-farming">आधुनिक खेती</a> • <a href="/mandi">मंडी भाव</a> • <a href="/pashu">पशुपालन</a> • <a href="/about">हमारे बारे में</a> • <a href="/privacy">गोपनीयता</a></p></footer>
</body></html>
`;
  return { url: SOIL_URL, html, modified };
}
