#!/usr/bin/env node
// ============================================================================
// Public crop pages for search engines (SEO / AEO)
//   web_simulator/crops/index.html      — all 163 crops, grouped
//   web_simulator/crops/<slug>.html     — one page per crop (served as /crops/<slug>)
//   web_simulator/crops/<lang>/…        — the same guides in regional languages
//   web_simulator/machines/…            — machines, irrigation and spraying methods
//   web_simulator/sitemap.xml           — rewritten with every page
// Source of truth: backend/src/data/crop-variety-almanac.json (refreshed monthly)
// + web_simulator/crop-catalog-data.js (names, icons, groups).
// Pages are plain HTML + inline CSS, no app JavaScript, so they open fast on
// 4G and are fully crawlable. Output is deterministic (dates come from the
// almanac), so CI's "build outputs up to date" check stays stable.
// Called by scripts/build_pwa.mjs; can also run alone: node scripts/seo/build_crop_pages.mjs
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS } from '../share-pages.mjs';
import { buildRegional, cropNames, regionalLinks } from './regional-guides.mjs';
import { buildMachines, loadMachines, machineBase, machineLinks, MACHINE_WORDS } from './machine-pages.mjs';
import { buildPashu } from './pashu-pages.mjs';
import { buildModernPages, techniquesFor, techUrl, MODERN_BASE } from './modern-pages.mjs';
import { buildSoilGapPage, SOIL_URL } from './soil-gap-page.mjs';
import { GUIDES } from './crop-lang.mjs';
import { englishName, midName } from './english-guide.mjs';
import { MORE_LANG_NAMES } from './more-langs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const web = path.join(root, 'web_simulator');
const SITE = 'https://mridak.com';
const GTM = 'GTM-MBCCK936';

const almanac = JSON.parse(fs.readFileSync(path.join(root, 'backend/src/data/crop-variety-almanac.json'), 'utf8'));
const catSrc = fs.readFileSync(path.join(web, 'crop-catalog-data.js'), 'utf8');
const GROUPS = JSON.parse(catSrc.match(/window\.MRIDAK_CROP_GROUPS = (\{.*?\});/s)[1]);
const CATALOG = JSON.parse(catSrc.match(/window\.MRIDAK_CROP_CATALOG = (\[.*?\]);/s)[1]);
const reviewed = (almanac.meta && almanac.meta.lastReviewedAt) || '2026-12-01';

const textScope = {};
new Function('self', fs.readFileSync(path.join(web, 'crop-text-hi.js'), 'utf8'))(textScope);
const HI = textScope.KrishiCropText; // the same Hindi figures the app shows

// ---------------------------------------------------------------- helpers
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugOf = (c) => String(c.en || c.code).split('/')[0].toLowerCase().replace(/\(.*?\)/g, '').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const hiMonth = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'][m - 1]} ${y}`; };

const SOIL = { ALLUVIAL: 'जलोढ़ (दोमट)', BLACK_COTTON: 'काली (कपास वाली)', CLAY_LOAM: 'चिकनी दोमट', COASTAL_SALINE: 'तटीय लवणीय', COASTAL_SANDY: 'तटीय रेतीली', HILL_ACIDIC: 'पहाड़ी अम्लीय', MEDIUM_BLACK: 'मध्यम काली', RED_LATERITIC: 'लाल / लैटेराइट', SALINE_SODIC: 'लवणीय-क्षारीय', SANDY_ARID: 'रेतीली (शुष्क)', SANDY_LOAM: 'बलुई दोमट', TERAI_ALLUVIAL: 'तराई जलोढ़' };
const WATER = { IRRIGATED: 'सिंचित खेती', LIMITED_IRRIGATION: 'कम सिंचाई में भी', RAINFED_OK: 'वर्षा-आधारित (असिंचित) भी' };
const DROUGHT = { LOW: 'कम', MEDIUM: 'मध्यम', HIGH: 'अच्छी', VERY_HIGH: 'बहुत अच्छी' };
const SEASON = Object.fromEntries(Object.entries(almanac.seasonWindows || {}).map(([k, v]) => [k, v.nameHi]));
const WORD = { RUST: 'रतुआ', BLAST: 'ब्लास्ट', BLB: 'झुलसा (BLB)', BACTERIAL_BLIGHT: 'जीवाणु झुलसा', WILT: 'उकठा', MOSAIC: 'मोज़ेक', YELLOW_MOSAIC: 'पीला मोज़ेक', YVMV: 'पीली शिरा मोज़ेक', DOWNY_MILDEW: 'मृदुरोमिल फफूंद', POWDERY_MILDEW: 'चूर्णिल फफूंद', WHITE_RUST: 'सफ़ेद रतुआ', LEAF_SPOT: 'पत्ती धब्बा', RED_ROT: 'लाल सड़न', SIGATOKA: 'सिगाटोका', PANAMA_WILT: 'पनामा उकठा', CHARCOAL_ROT: 'चारकोल सड़न', LATE_BLIGHT: 'पछेती झुलसा', SUCKING_PEST: 'रस-चूसक कीट', PEST: 'कीट', DROUGHT: 'सूखा', HEAT: 'गर्मी', SALINITY: 'लवणता', WATERLOGGING: 'जलभराव', LODGING: 'गिरना (लॉजिंग)' };
const TRAIT = {
  HIGH_YIELD: 'अधिक उपज', EARLY: 'अगेती', EARLY_MATURING: 'जल्दी पकने वाली', EXTRA_EARLY: 'बहुत अगेती', SHORT_DURATION: 'कम अवधि', LONG_DURATION: 'लंबी अवधि',
  TIMELY_SOWN: 'समय से बुवाई', LATE_SOWN_OK: 'देर से बुवाई योग्य', IRRIGATED: 'सिंचित', RAINFED: 'असिंचित', RAINFED_UPLAND: 'असिंचित ऊँची भूमि', LIMITED_IRRIGATION: 'कम सिंचाई',
  BIOFORTIFIED: 'पोषण-समृद्ध', BIOFORTIFIED_IRON: 'आयरन-समृद्ध', BIOFORTIFIED_IRON_ZINC: 'आयरन-जिंक समृद्ध', HIGH_ZINC: 'अधिक जिंक', HIGH_PROTEIN: 'अधिक प्रोटीन', HIGH_OIL: 'अधिक तेल',
  HYBRID: 'संकर (हाइब्रिड)', OPV: 'खुली परागित (बीज रख सकते हैं)', OPV_SEED_SAVEABLE: 'बीज रख सकते हैं', SEED_SAVEABLE: 'बीज रख सकते हैं', BASMATI: 'बासमती', FINE_GRAIN: 'पतला दाना',
  EXPORT: 'निर्यात योग्य', EXPORT_GRADE: 'निर्यात योग्य', GI_TAG: 'GI टैग', DWARF: 'बौनी', MACHINE_HARVEST: 'मशीन कटाई योग्य', MECHANICAL_HARVEST: 'मशीन कटाई योग्य', WIDE_ADAPTABILITY: 'हर क्षेत्र में अनुकूल',
  LONG_STORAGE: 'लंबा भंडारण', GOOD_STORAGE: 'अच्छा भंडारण', LONG_SHELF_LIFE: 'देर तक ताज़ा', PROCESSING_CHIPS: 'चिप्स हेतु', DESI: 'देसी', KABULI: 'काबुली', DURUM: 'कठिया (ड्यूरम)',
  CHAPATI_QUALITY: 'उत्तम चपाती गुण', SUMMER: 'गर्मी की फसल', SUMMER_FIT: 'गर्मी हेतु', WATER_SAVING: 'पानी की बचत', FODDER: 'चारा भी', HEAT_TOLERANT: 'गर्मी सहनशील', DROUGHT_TOLERANT: 'सूखा सहनशील'
};
const STATE_HI = { 'Uttar Pradesh': 'उत्तर प्रदेश', Bihar: 'बिहार', 'Madhya Pradesh': 'मध्य प्रदेश', Maharashtra: 'महाराष्ट्र', Punjab: 'पंजाब', Haryana: 'हरियाणा', Rajasthan: 'राजस्थान', Gujarat: 'गुजरात', 'West Bengal': 'पश्चिम बंगाल', Odisha: 'ओडिशा', Assam: 'असम', Chhattisgarh: 'छत्तीसगढ़', Jharkhand: 'झारखंड', Karnataka: 'कर्नाटक', Telangana: 'तेलंगाना', 'Andhra Pradesh': 'आंध्र प्रदेश', 'Tamil Nadu': 'तमिलनाडु', Kerala: 'केरल', 'Himachal Pradesh': 'हिमाचल प्रदेश', Uttarakhand: 'उत्तराखंड', Delhi: 'दिल्ली', 'Jammu & Kashmir': 'जम्मू-कश्मीर', 'Jammu and Kashmir': 'जम्मू-कश्मीर', Goa: 'गोवा', Ladakh: 'लद्दाख', Manipur: 'मणिपुर', Meghalaya: 'मेघालय', Mizoram: 'मिज़ोरम', Nagaland: 'नागालैंड', Sikkim: 'सिक्किम', Tripura: 'त्रिपुरा', 'Arunachal Pradesh': 'अरुणाचल प्रदेश', 'All India': 'पूरा भारत' };
const stateHi = (s) => STATE_HI[s] || s;
function traitHi(t) {
  if (TRAIT[t]) return TRAIT[t];
  const m = t.match(/^(.*?)_(RESISTANT|TOLERANT)$/);
  if (m && WORD[m[1]]) return WORD[m[1]] + (m[2] === 'RESISTANT' ? ' प्रतिरोधी' : ' सहनशील');
  return null;
}

// ---------------------------------------------------------------- shared chrome
const CSS = `
:root{--g:#14532d;--g2:#166534;--gw:#f0fdf4;--ink:#0f172a;--body:#334155;--mute:#64748b;--line:#e2e8f0;--amber:#b45309;--aw:#fffbeb}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:'Noto Sans Devanagari','Noto Sans',system-ui,-apple-system,'Segoe UI',sans-serif;color:var(--body);background:#f8fafc;line-height:1.6;font-size:16px}
a{color:var(--g2)}header.top{background:var(--g);color:#fff;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px}
header.top a{color:#fff;text-decoration:none;font-weight:700}header.top .app{background:#fff;color:var(--g);padding:6px 12px;border-radius:99px;font-size:14px}
main{max-width:760px;margin:0 auto;padding:16px}nav.crumbs{font-size:13px;color:var(--mute);margin-bottom:8px}nav.crumbs a{color:var(--mute)}
h1{font-size:26px;line-height:1.3;color:var(--ink);margin:4px 0 8px}h2{font-size:20px;color:var(--ink);margin:28px 0 10px;line-height:1.35}h3{font-size:17px;color:var(--ink);margin:16px 0 6px}
.lead{font-size:17px;margin:0 0 14px}.facts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0}
.fact{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 12px}.fact b{display:block;font-size:12px;color:var(--mute);font-weight:600}.fact span{color:var(--ink);font-weight:600}
.cta{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.cta a{flex:1 1 200px;text-align:center;text-decoration:none;font-weight:700;padding:12px 14px;border-radius:12px;background:var(--g);color:#fff}.cta a.alt{background:#fff;color:var(--g);border:2px solid var(--g)}
.card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:10px 0}
.v{border-top:1px solid var(--line);padding:12px 0}.v:first-of-type{border-top:0;padding-top:0}.v h3{margin:0 0 4px}.v p{margin:2px 0;font-size:15px}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.tags span{background:var(--gw);color:var(--g2);font-size:12.5px;font-weight:600;padding:2px 9px;border-radius:99px}
.ask{background:var(--gw);border-radius:8px;padding:4px 10px;display:inline-block;margin:2px 0 4px!important}.ask small{color:var(--mute)}
.warn{background:var(--aw);border:1px solid #fcd34d;color:#78350f;border-radius:12px;padding:10px 12px;font-size:14px}
ul.d{padding-left:18px;margin:6px 0}ul.d li{margin:6px 0}
details{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:8px 0}summary{font-weight:700;color:var(--ink);cursor:pointer}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.grid a{display:block;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px;text-decoration:none;color:var(--ink);font-weight:600}
.grid a small{display:block;color:var(--mute);font-weight:400}
footer{max-width:760px;margin:24px auto 0;padding:16px;font-size:13px;color:var(--mute);border-top:1px solid var(--line)}
@media(max-width:420px){h1{font-size:22px}.facts{grid-template-columns:1fr}}`;

const gtmHead = `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:(function(){try{return localStorage.getItem('mridak_analytics_consent_v1')==='yes'?'granted':'denied'}catch(e){return 'denied'}})()});dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});</script>
<script async src="https://www.googletagmanager.com/gtm.js?id=${GTM}"></script>`;

function page({ urlPath, title, description, body, jsonld, ogType = 'article', versions = [] }) {
  const url = SITE + urlPath;
  return `<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">${versions.length ? [['hi', urlPath], ...versions, ['x-default', urlPath]].map(([l, u]) => `\n<link rel="alternate" hreflang="${l}" href="${SITE}${u}">`).join('') : ''}
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="${ogType}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/icons/icon-512.png">
<meta property="og:site_name" content="मृदक (Mridak)">
<meta property="og:locale" content="hi_IN">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#14532d">
<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
${gtmHead}
<style>${CSS.trim()}</style>
<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
</head>
<body>
<header class="top"><a href="/">🌱 मृदक (Mridak)</a><a class="app" href="/">ऐप खोलें</a></header>
<main>
${body}
</main>
<footer>
<p>जानकारी ICAR संस्थानों, राज्य कृषि विश्वविद्यालयों व केंद्रीय/राज्य किस्म विमोचन समितियों की सिफ़ारिशों पर आधारित है; किसी निजी ब्रांड का प्रचार नहीं। अंतिम समीक्षा: ${hiMonth(reviewed)}। अपने क्षेत्र के लिए नज़दीकी KVK या किसान कॉल सेंटर <b>1800-180-1551</b> से पुष्टि करें।</p>
<p><a href="/">मृदक ऐप</a> • <a href="/crops">सभी फसलें</a> • <a href="/download">Android ऐप</a> • <a href="/about">हमारे बारे में</a> • <a href="/privacy">गोपनीयता नीति</a></p>
</footer>
</body>
</html>
`;
}

// ---------------------------------------------------------------- crop page
const catByCode = Object.fromEntries(CATALOG.map((c) => [c.code, c]));
const crops = CATALOG.filter((c) => almanac.crops[c.code]).map((c) => ({ ...c, slug: slugOf(c), a: almanac.crops[c.code] }));
const seen = new Set();
for (const c of crops) { if (seen.has(c.slug)) c.slug = c.slug + '-' + c.code.toLowerCase().replace(/_/g, '-'); seen.add(c.slug); }

const M = loadMachines(web, CATALOG);
// Links from a crop (or, with no crop, from an index page) to the machine pages
// आधुनिक खेती: the techniques that suit this crop, linking to their public cost/subsidy pages
function modernBlock(c, name) {
  const ts = techniquesFor(c.code, c.group, 4);
  if (!ts.length) return '';
  return `<h2>🚀 ${esc(name)} में आधुनिक तकनीक</h2><div class="grid">${ts.map((t) => `<a href="${techUrl(t)}">${t.icon} ${esc(t.hi)}<small>लागत, अनुदान, तरीका</small></a>`).join('')}</div><p><a href="${MODERN_BASE}">सभी आधुनिक तकनीकें</a> • <a href="/#modern">अपने खेत की योजना व प्रोजेक्ट रिपोर्ट बनाएँ</a></p>`;
}
function machinesBlock(c, l, say, name) {
  const w = MACHINE_WORDS[l], all = `<a href="${machineBase(l)}">${esc(w.all)}</a>`;
  if (!c) return `<p>🚜 ${all}</p>`;
  const xs = machineLinks(M, c.code, l, say);
  return xs.length ? `<h2>${esc(w.forCrop.replace('{C}', name))}</h2><div class="grid">${xs.map(([u, n, i]) => `<a href="${u}">${i} ${esc(n)}</a>`).join('')}</div><p>${all}</p>\n` : '';
}

function cropPage(c) {
  const a = c.a, ag = a.agronomy || {}, vars = a.varieties || [];
  const hi = a.cropNameHi || c.hi, en = a.cropNameEn || c.en;
  const name = `${hi} (${en})`;
  const seasons = (a.seasons || []).map((s) => SEASON[s] || s).join(', ');
  const dur = HI.summary(vars.map((v) => v.durationDays), 'days');
  const yld = HI.summary(vars.map((v) => v.yieldQtlPerAcre), 'yield');
  const soils = (a.soilFit || []).map((s) => SOIL[s]).filter(Boolean);
  const states = [...new Set(vars.flatMap((v) => v.states || []))];
  const topVars = vars.slice(0, 3).map((v) => v.name);
  const group = GROUPS[c.group] || { hi: '' };

  // Google shows about 60 characters of a title and 155 of a description
  const shortHi = hi.replace(/\s*[(/].*$/, ''), shortEn = en.replace(/\s*[(/].*$/, '');
  // "बुवाई का समय" matches searches like "<crop> season" / "कब लगाएं"; only where the page gives the months
  const title = `${shortHi} की खेती (${shortEn}): ${a.sowingWindowHi ? 'बुवाई का समय, ' : ''}किस्में, खाद, रोग | मृदक`;
  const cut = (t, n) => (t.length <= n ? t : t.slice(0, n).replace(/[\s,;:–-]+\S*$/, '') + '…');
  const description = cut(`${hi}: ${a.sowingWindowHi ? 'बुवाई ' + a.sowingWindowHi.split('•')[0].replace(/\(.*$/, '').trim() + '। ' : ''}${vars.length} सरकारी किस्में, प्रति एकड़ खाद, सिंचाई, रोग-कीट और खरपतवार का इलाज। मुफ़्त, हिन्दी में।`, 155);

  const fact = (label, val) => (val ? `<div class="fact"><b>${esc(label)}</b><span>${esc(val)}</span></div>` : '');
  const facts = [
    fact('मौसम', seasons),
    fact('बुवाई / रोपाई का समय', a.sowingWindowHi),
    fact('अवधि', dur),
    fact('उपज (उन्नत किस्में)', yld),
    fact('बीज / पौधे (प्रति एकड़)', HI.seed(a.seedRatePerAcre)),
    fact('उपयुक्त मिट्टी', soils.join(', ')),
    fact('मिट्टी का pH', a.phRange),
    fact('पानी', [WATER[a.waterNeed], a.droughtBand ? 'सूखा सहनशीलता: ' + DROUGHT[a.droughtBand] : ''].filter(Boolean).join(' • '))
  ].join('');

  const varHtml = vars.map((v) => {
    const tags = [...new Set((v.traits || []).map(traitHi).filter(Boolean))].slice(0, 6);
    const meta = [v.releasedBy, v.releaseYear ? 'वर्ष ' + v.releaseYear : v.releaseYearText, HI.days(v.durationDays), HI.yield(v.yieldQtlPerAcre)].filter(Boolean).join(' • ');
    const ask = v.name.split('(')[0].trim();
    const otherNames = [...new Set([(v.name.match(/\(([^)]+)\)/) || [])[1], ...(v.altNames || [])].filter((x) => x && x !== ask))];
    return `<div class="v"><h3>${esc(v.name)}</h3><p class="ask">🏪 दुकान पर माँगें: <b>${esc(ask)}</b>${otherNames.length ? ` <small>(${esc(otherNames.join(', '))} नाम से भी)</small>` : ''}</p><p>${esc(meta)}</p>${v.noteHi ? `<p>${esc(v.noteHi)}</p>` : ''}${(v.states || []).length ? `<p><b>राज्य:</b> ${esc(v.states.map(stateHi).join(', '))}</p>` : ''}${tags.length ? `<div class="tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</div>`;
  }).join('');

  const dis = (ag.keyDiseases || []).filter((d) => d.type !== 'pest');
  const pests = (ag.keyDiseases || []).filter((d) => d.type === 'pest');
  const wc = ag.weedControl;
  const li = (d) => `<li><b>${esc(d.nameHi)}</b> — ${esc(d.remedyHi)}</li>`;
  const SAFETY = '<p class="warn">⚠️ दवा केवल डिब्बे के लेबल पर लिखी मात्रा व फसल के लिए ही डालें; मास्क-दस्ताने पहनें, हवा के रुख के साथ छिड़कें और कटाई से पहले की प्रतीक्षा अवधि मानें। पहले पहचान पक्की करें — मृदक ऐप में पत्ती की फोटो से मुफ़्त जाँच करें — और दवा से पहले KVK या 1800-180-1551 से पुष्टि करें।</p>';
  const disHtml = (dis.length ? `<h2>${esc(hi)} के प्रमुख रोग व उपचार (फफूंदनाशक)</h2><div class="card"><ul class="d">${dis.map(li).join('')}</ul></div>` : '') +
    (pests.length ? `<h2>${esc(hi)} के प्रमुख कीट व कीटनाशक</h2><div class="card"><ul class="d">${pests.map(li).join('')}</ul></div>` : '') +
    (wc ? `<h2>${esc(hi)} में खरपतवार नियंत्रण व खरपतवारनाशी</h2><div class="card">` +
      (wc.criticalHi ? `<p><b>सबसे ज़रूरी समय:</b> ${esc(wc.criticalHi)} — इस दौरान खेत साफ़ रखें।</p>` : '') +
      (wc.cultureHi ? `<p><b>बिना दवा के उपाय:</b> ${esc(wc.cultureHi)}</p>` : '') +
      (wc.herbicides && wc.herbicides.length
        ? `<h3>खरपतवारनाशी (प्रति एकड़)</h3><ul class="d">${wc.herbicides.map((h) => `<li><b>${esc(h.product)}</b> — ${esc(h.dose)}<br><small>कब: ${esc(h.timeHi)} • किस पर: ${esc(h.targetHi)}</small></li>`).join('')}</ul>`
        : '') +
      (wc.noteHi ? `<p><i>${esc(wc.noteHi)}</i></p>` : '') + '</div>' : '') +
    (dis.length || pests.length || (wc && wc.herbicides && wc.herbicides.length) ? SAFETY : '');

  // Per-tree / per-plant amounts (fruit trees, flowers) are not kg per acre
  const perAcre = /^\s*[\d.]+(\s*[–-]\s*[\d.]+)?\s*:\s*[\d.]+/.test(ag.npkKgPerAcre || '');
  // FAQ: answers come straight from the data shown on the page
  const faq = [];
  if (a.sowingWindowHi) faq.push([`${hi} की बुवाई का सही समय क्या है?`, a.sowingWindowHi]);
  if (topVars.length) faq.push([`${hi} की अच्छी उन्नत किस्में कौन-सी हैं?`, `सरकारी संस्थानों द्वारा जारी प्रमुख किस्में: ${vars.slice(0, 5).map((v) => v.name + (v.releasedBy ? ' (' + v.releasedBy + ')' : '')).join(', ')}। अपने राज्य के लिए सुझाई गई किस्म चुनें।`]);
  if (ag.npkKgPerAcre || ag.fertiliserPlanHi) faq.push([`${hi} में कितनी खाद डालें?`, [ag.npkKgPerAcre ? (perAcre ? `N:P:K लगभग ${ag.npkKgPerAcre} kg प्रति एकड़।` : `खाद (N:P:K): ${ag.npkKgPerAcre}।`) : '', ag.fertiliserPlanHi || ''].join(' ').trim() + ' मिट्टी जाँच (सॉइल हेल्थ कार्ड) के अनुसार मात्रा घटाएँ-बढ़ाएँ।']);
  if (dur) faq.push([`${hi} की फसल कितने दिन में तैयार होती है?`, `उन्नत किस्मों में: ${dur}।`]);
  if (ag.waterHi) faq.push([`${hi} में सिंचाई कब करें?`, ag.waterHi]);
  if (wc) faq.push([`${hi} में खरपतवार कैसे रोकें?`, [wc.cultureHi, wc.herbicides && wc.herbicides.length ? 'खरपतवारनाशी: ' + wc.herbicides.map((h) => `${h.product} ${h.dose} (${h.timeHi})`).join('; ') + '।' : wc.noteHi || ''].filter(Boolean).join(' ')]);
  if (pests.length) faq.push([`${hi} में कौन-से कीट लगते हैं और क्या करें?`, pests.map((d) => `${d.nameHi}: ${d.remedyHi}`).join(' ')]);

  const related = crops.filter((o) => o.group === c.group && o.code !== c.code).slice(0, 8);

  const body = `<nav class="crumbs"><a href="/">मृदक</a> › <a href="/crops">फसलें</a> › ${esc(group.hi)} › ${esc(hi)}</nav>
<h1>${c.icon || '🌱'} ${esc(hi)} की खेती — उन्नत किस्में, बुवाई, खाद, रोग, कीट व खरपतवार</h1>
<p class="lead">${esc(name)}${a.botanicalName ? ` <i>(${esc(a.botanicalName)})</i>` : ''}: ${esc(seasons)} की फसल। नीचे सरकारी संस्थानों (ICAR व कृषि विश्वविद्यालय) की ${vars.length} उन्नत किस्में, बुवाई का समय, खाद-पानी और प्रमुख रोगों की जानकारी है${states.length ? ` — ${esc(states.slice(0, 6).map(stateHi).join(', '))}${states.length > 6 ? ' आदि' : ''} के लिए` : ''}।</p>
<div class="facts">${facts}</div>
<div class="cta"><a href="/#scan">📷 ${esc(hi)} की पत्ती की फोटो से रोग जाँचें</a><a class="alt" href="/#mandi">₹ आज का मंडी भाव देखें</a></div>
${vars.length ? `<h2>${esc(hi)} की उन्नत किस्में</h2><div class="card">${varHtml}</div>` : ''}
${ag.npkKgPerAcre || ag.fertiliserPlanHi ? `<h2>${esc(hi)} में खाद व पोषण</h2><div class="card">${ag.npkKgPerAcre ? `<p><b>N : P : K${perAcre ? ' (kg/एकड़)' : ''}:</b> ${esc(ag.npkKgPerAcre)}</p>` : ''}${ag.fertiliserPlanHi ? `<p>${esc(ag.fertiliserPlanHi)}</p>` : ''}${ag.mineralsHi ? `<p><b>सूक्ष्म पोषक:</b> ${esc(ag.mineralsHi)}</p>` : ''}${perAcre ? `<p>🧪 <a href="${SOIL_URL}">अपने ज़िले की मिट्टी के हिसाब से मात्रा और बोरियाँ देखें — खाद कैलकुलेटर</a></p>` : ''}</div>` : ''}
${ag.waterHi ? `<h2>${esc(hi)} में सिंचाई</h2><div class="card"><p>${esc(ag.waterHi)}</p></div>` : ''}
${disHtml}
${a.rotationAdviceHi ? `<h2>फसल चक्र सलाह</h2><div class="card"><p>${esc(a.rotationAdviceHi)}</p></div>` : ''}
${faq.length ? `<h2>अक्सर पूछे जाने वाले सवाल</h2>${faq.map(([q, ans]) => `<details><summary>${esc(q)}</summary><p>${esc(ans)}</p></details>`).join('')}` : ''}
<p class="warn" style="background:var(--gw);border-color:#bbf7d0;color:var(--g2)">🏪 <b>बीज खरीदते समय:</b> ब्रांड कोई भी हो, बोरी के टैग पर किस्म का यही कोड छपा होना चाहिए। प्रमाणित बीज पर नीला टैग देखें, QR हो तो SATHI पोर्टल (seedtrace.gov.in) से जाँचें, और पक्का बिल लें। ऐप में “दुकानदार को दिखाएँ” कार्ड से नाम दिखाएँ या WhatsApp पर भेजें।</p>
<div class="cta"><a href="/">🌱 मृदक ऐप — मौसम, रोग-कीट अलर्ट और छिड़काव डायरी (मुफ़्त, बिना लॉगिन)</a></div>
${machinesBlock(c, 'hi', (x) => x, hi)}${modernBlock(c, hi)}${related.length ? `<h2>${esc(group.hi)} की अन्य फसलें</h2><div class="grid">${related.map((o) => `<a href="/crops/${o.slug}">${o.icon || '🌱'} ${esc(o.hi)}<small>${esc(o.en)}</small></a>`).join('')}</div>` : ''}`;

  const jsonld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Article', headline: `${hi} की खेती — उन्नत किस्में, बुवाई, खाद व रोग`, inLanguage: 'hi-IN', about: { '@type': 'Thing', name: en, alternateName: hi }, dateModified: reviewed, author: { '@type': 'Organization', name: 'Mridak (मृदक)', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'Mridak (मृदक)', logo: { '@type': 'ImageObject', url: SITE + '/icons/icon-512.png' } }, mainEntityOfPage: SITE + '/crops/' + c.slug, image: SITE + '/icons/icon-512.png' },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'मृदक', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'फसलें', item: SITE + '/crops' }, { '@type': 'ListItem', position: 3, name: hi, item: SITE + '/crops/' + c.slug }] },
    ...(faq.length ? [{ '@type': 'FAQPage', mainEntity: faq.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })) }] : [])
  ] };
  const versions = regionalLinks(c.code, c.slug);
  const other = versions.length ? `<p>${versions.map(([l, u]) => `<a href="${u}" hreflang="${l}">${LANG_NAME[l]}</a>`).join(' • ')}</p>\n` : '';
  return page({ urlPath: '/crops/' + c.slug, title, description, body: body.replace('<p class="lead">', () => other + '<p class="lead">'), jsonld, versions });
}

const LANG_NAME = { hi: 'हिन्दी', mr: 'मराठी', te: 'తెలుగు', ta: 'தமிழ்', en: 'English', ...MORE_LANG_NAMES };
function indexPage() {
  const byGroup = Object.keys(GROUPS).map((g) => [g, crops.filter((c) => c.group === g)]).filter(([, l]) => l.length);
  const body = `<nav class="crumbs"><a href="/">मृदक</a> › फसलें</nav>
<h1>🌾 ${crops.length} फसलों की खेती की जानकारी — उन्नत किस्में, बुवाई, खाद व रोग</h1>
<p class="lead">अनाज, दलहन, तिलहन, सब्ज़ी, फल, फूल और मसाले — हर फसल के लिए सरकारी संस्थानों की उन्नत किस्में, बुवाई का सही समय, खाद की मात्रा, सिंचाई और प्रमुख रोग, हिन्दी में और निःशुल्क।</p>
<p>${Object.keys(GUIDES).map((l) => `<a href="/crops/${l}" hreflang="${l}">${LANG_NAME[l]}</a>`).join(' • ')}</p>
${machinesBlock(null, 'hi')}<p>🐄 <a href="/pashu">पशुपालन: गाय, भैंस, बकरी, भेड़ और मुर्गी की जानकारी</a></p><p>🧪 <a href="${SOIL_URL}">खाद की मात्रा कैलकुलेटर: ज़िले की मिट्टी जाँच से</a></p><p>🚀 <a href="${MODERN_BASE}">आधुनिक खेती: पॉलीहाउस, ड्रिप, ड्रोन, मशरूम व मछली पालन — लागत और सब्सिडी</a></p><div class="cta"><a href="/#scan">📷 फोटो से फसल रोग जाँचें</a><a class="alt" href="/#mandi">₹ आज का मंडी भाव</a></div>
${byGroup.map(([g, list]) => `<h2>${esc(GROUPS[g].hi)} <small style="color:var(--mute);font-weight:400">(${esc(GROUPS[g].en)})</small></h2><div class="grid">${list.map((c) => `<a href="/crops/${c.slug}">${c.icon || '🌱'} ${esc(c.hi)}<small>${esc(c.en)}</small></a>`).join('')}</div>`).join('\n')}`;
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', name: 'फसलों की खेती की जानकारी', inLanguage: 'hi-IN', url: SITE + '/crops', dateModified: reviewed },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'मृदक', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'फसलें', item: SITE + '/crops' }] },
    { '@type': 'ItemList', itemListElement: crops.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/crops/' + c.slug, name: c.hi })) }
  ] };
  return page({ urlPath: '/crops', title: `${crops.length} फसलों की खेती — उन्नत किस्में, बुवाई का समय, खाद व रोग (हिन्दी) | मृदक`, description: `गेहूँ, धान, सरसों, चना, सोयाबीन, कपास, टमाटर, आम, गेंदा समेत ${crops.length} फसलों की सरकारी उन्नत किस्में, बुवाई का समय, खाद, सिंचाई और रोग — निःशुल्क, हिन्दी में।`, body, jsonld, ogType: 'website', versions: Object.keys(GUIDES).map((l) => [l, '/crops/' + l]) });
}

// ---------------------------------------------------------------- write
const outDir = path.join(web, 'crops');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'index.html'), indexPage());
for (const c of crops) fs.writeFileSync(path.join(outDir, c.slug + '.html'), cropPage(c));

// The same guides in regional languages
const keyOf = new Map(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-strings.json'), 'utf8')).strings.map((s) => [s.text, s.key]));
const packs = Object.fromEntries(Object.keys(GUIDES).map((l) => { const p = JSON.parse(fs.readFileSync(path.join(web, 'i18n', l + '.json'), 'utf8')).strings; return [l, (t) => p[keyOf.get(t)]]; }));
// English names come from the catalog and the machine list, where they were written by hand
const enNames = new Map([...crops.map((c) => [c.hi, englishName(c.code, c.en)]), ...M.items.map((i) => [i.hi, i.en])]), enPack = packs.en;
packs.en = (t) => enNames.get(t) || enPack(t);
const names = { hi: (c) => c.hi, ...Object.fromEntries(Object.keys(GUIDES).map((l) => [l, cropNames(crops, packs[l])])) };
const regional = buildRegional(crops, packs, { CSS, head: gtmHead, reviewed, figures: HI, stateHi, machines: (c, l) => machinesBlock(c, l, packs[l], c && (l === 'en' ? midName(names[l](c)) : names[l](c))) });
const machines = buildMachines(M, crops, { says: packs, names, cropUrl: (l, c) => (l === 'hi' ? '/crops/' : `/crops/${l}/`) + c.slug, langName: LANG_NAME, CSS, head: gtmHead, reviewed });
fs.rmSync(path.join(web, 'machines'), { recursive: true, force: true });
// Short machine pages stay for people (crop guides link to them) but are kept out of Google:
// thousands of near-template pages on a new site look like mass-made content (Google's "scaled content" rule).
const THIN_WORDS = 250;
const mainWords = (html) => { const m = html.match(/<main[^>]*>([\s\S]*)<\/main>/); return (m ? m[1] : html).replace(/<(script|style|nav|header|footer)[^>]*>[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').split(/\s+/).filter(Boolean).length; };
const hub = (u) => /^\/machines(\/\w\w)?$|\/research$/.test(u);
const thin = new Set([...machines.files].filter(([u, html]) => !hub(u) && mainWords(html) < THIN_WORDS).map(([u]) => u));
for (const u of thin) machines.files.set(u, machines.files.get(u).replace('<meta name="robots" content="index, follow, max-image-preview:large">', '<meta name="robots" content="noindex, follow">'));
for (const [u, html] of [...regional.files, ...machines.files]) {
  const file = path.join(web, /^\/(crops|machines)\/\w\w$|^\/machines$/.test(u) ? u + '/index.html' : u + '.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
// Animal husbandry guides (Hindi)
const pashu = buildPashu({ CSS, head: gtmHead });
fs.rmSync(path.join(web, 'pashu'), { recursive: true, force: true });
for (const [u, html] of pashu) {
  const file = path.join(web, u === '/pashu' || /^\/pashu\/[a-z]+$/.test(u) ? u + '/index.html' : u + '.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
// आधुनिक खेती technique pages (Hindi)
const modern = buildModernPages({ CSS, head: gtmHead, crops });
fs.rmSync(path.join(web, MODERN_BASE.slice(1)), { recursive: true, force: true });
for (const [u, html] of modern) {
  const file = path.join(web, u === MODERN_BASE ? u + '/index.html' : u + '.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
// खाद की मात्रा कैलकुलेटर public page (Hindi)
const soilPage = buildSoilGapPage({ CSS, head: gtmHead });
fs.writeFileSync(path.join(web, SOIL_URL.slice(1) + '.html'), soilPage.html);
[...regional.skipped, ...machines.skipped].forEach((s) => console.warn('⚠️ left out: ' + s));

// Google understands two-letter language codes only
const langs = Object.keys(CARDS).filter((l) => l.length === 2);
const alternates = [['hi', '/'], ...langs.map((l) => [l, '/' + l]), ['x-default', '/']].map(([l, u]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${u}"/>`).join('');
const urls = [
  ['/', 'weekly', '1.0'], ...langs.map((l) => ['/' + l, 'weekly', '0.7']), ['/crops', 'monthly', '0.9'],
  ...crops.map((c) => ['/crops/' + c.slug, 'monthly', '0.8']),
  ...[...regional.files.keys()].map((u) => [u, 'monthly', '0.8']),
  ...[...machines.files.keys()].filter((u) => !thin.has(u)).map((u) => [u, 'monthly', '0.7']),
  ...[...pashu.keys()].map((u) => [u, 'monthly', u === '/pashu' ? '0.8' : '0.7']),
  ...[...modern].filter(([, html]) => !html.includes('content="noindex')).map(([u]) => [u, 'monthly', u === MODERN_BASE ? '0.8' : '0.7']),
  [SOIL_URL, 'monthly', '0.8'],
  ['/download', 'monthly', '0.6'], ['/about', 'yearly', '0.5'], ['/privacy', 'yearly', '0.3']
];
fs.writeFileSync(path.join(web, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.map(([u, f, p]) => `  <url><loc>${SITE}${u}</loc><lastmod>${reviewed}</lastmod><changefreq>${f}</changefreq><priority>${p}</priority>${u === '/' || langs.includes(u.slice(1)) ? alternates : ''}</url>`).join('\n')}
</urlset>
`);
// The same addresses for scripts/seo/build_mandi_pages.mjs
fs.writeFileSync(path.join(root, 'scripts/seo/crop-slugs.json'), JSON.stringify(Object.fromEntries(crops.map((c) => [c.code, c.slug]))) + '\n');
const missing = CATALOG.filter((c) => !almanac.crops[c.code]).map((c) => c.code);
console.log(`✓ crops/ (${crops.length} crop pages + index, ${regional.files.size} regional), machines/ (${machines.files.size} pages, ${thin.size} short ones kept out of Google), pashu/ (${pashu.size} pages), modern-farming/ (${modern.size} pages), sitemap.xml (${urls.length} URLs)${missing.length ? ' — not in almanac: ' + missing.join(', ') : ''}`);
