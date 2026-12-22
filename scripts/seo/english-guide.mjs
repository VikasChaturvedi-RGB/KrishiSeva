// ============================================================================
// English crop guides (/crops/en, /machines/en), for the whole of India.
// Two things differ from the state languages:
//  - headings are the questions people type ("best fertilizer for coconut"), and the
//    first line under each is the short answer. The answers are our own data only.
//    No product or brand is ever called the best.
//  - no single state: every variety is shown with its states, and every sowing time
//    says which state or region it is for. No source for a date: no date.
// {C} crop, {c} crop in the middle of a sentence, {E} crop with its Indian name, {U} acre / tree / palm …
// ============================================================================
const TNAU = (p) => ['TNAU', 'https://agritech.tnau.ac.in/' + p];
const ANGRAU = ['ANGRAU RARS Tirupati 2016-17', 'https://rarstpt.org/files/rars/reports/Management%20practices%20for%202015-16.pdf'];
const MPKV = ['MPKV Rahuri', 'https://mpkv.ac.in/Uploads/Research/09%20-%20Sugarcane_20241014054253.pdf'];
const IIGR = ['ICAR-IIGR Junagadh', 'https://icar-iigr.org.in/wp-content/uploads/2018/12/Package-of-Practices.pdf'];

// The state guides' own dates (GUIDES.mr/te/ta .sowing) in English: [guide language, state, dates, source]
export const EN_SOWING = {
  COTTON: [['mr', 'Maharashtra', 'Rainfed: 15 June – 5 July'], ['te', 'Andhra Pradesh, Telangana', 'Kharif: from mid-June, after good rain; in Telangana by 20 July', ['PJTSAU (Telangana Today, 2024)', 'https://telanganatoday.com/pjtsau-suggests-farming-methods-for-six-crops-for-kharif-season']]],
  SUGARCANE: [['mr', 'Maharashtra', 'Adsali: 15 July – 15 August • Pre-seasonal: 15 October – 15 November • Suru: 15 January – 15 February', MPKV], ['ta', 'Tamil Nadu', 'Early: December – January • Mid: February – March • Late: April – May • Special season: June – July', TNAU('agriculture/sugarcrops_sugarcane.html')]],
  PADDY: [['te', 'Andhra Pradesh', 'Kharif: by 15 August • Rabi: from the first fortnight of November (southern Andhra zone)', ANGRAU], ['ta', 'Tamil Nadu', 'Kuruvai: June – July • Samba: August • Thaladi / Pishanam: September – October • Navarai: December – January', TNAU('agriculture/agri_seasonandvarieties_rice.html')]],
  CHILLI: [['te', 'Andhra Pradesh', 'Nursery: July • Transplanting: September • Direct sowing: July – August', ANGRAU]],
  MAIZE: [['te', 'Andhra Pradesh', 'Kharif: mid-June – mid-July • Rabi: 15 October – 15 November', ANGRAU]],
  GROUNDNUT: [['te', 'Andhra Pradesh, Telangana', 'Kharif: 15 June – 31 July • Rabi: November – December', IIGR], ['ta', 'Tamil Nadu', 'Rainfed: June – August • Irrigated: December – February, April – May', IIGR]],
  PIGEONPEA: [['te', 'Andhra Pradesh', 'Kharif: 15 June – August • Rabi: 20 September – 20 October', ANGRAU]],
  BANANA: [['ta', 'Tamil Nadu', 'Wetland: February – April (Nendran, Robusta: April – May) • Garden land: January – February, November – December • Padugai: January – February, August – September', TNAU('horticulture/horti_fruits_banana.html')]],
  TURMERIC: [['ta', 'Tamil Nadu', 'May – June', TNAU('horticulture/horti_spice%20crops_turmeric.html')]],
  BLACKGRAM: [['ta', 'Tamil Nadu', 'Adipattam: June – August • Purattasipattam: September – November • Rice fallow: third week of January – second week of February', TNAU('agriculture/pulses_blackgram.html')]]
};

const NORTH = ['Uttar Pradesh', 'Bihar', 'Punjab', 'Haryana', 'Rajasthan', 'Madhya Pradesh', 'Delhi'];
/** Sowing times with the place each is for: [{place, text, src}]. guides = GUIDES, a = the crop's almanac entry */
export function sowingRows(code, a, guides) {
  const rows = (EN_SOWING[code] || []).map(([, place, text, src]) => ({ place, text, src }));
  const text = a.sowingWindowEn, states = [...new Set(Object.values(guides).filter((g) => !g.india && g.dates.includes(code)).flatMap((g) => g.states))];
  const grownIn = new Set((a.varieties || []).flatMap((v) => v.states || [])), north = NORTH.filter((s) => grownIn.has(s)).length > 1;
  // The general date is shown only with the region it fits: checked states, the north, or places it names itself
  const named = /\b(?:North|South|Plains|Hills|Kerala|Assam|Kashmir|Gujarat)\b/.test(text || '');
  // A date that names the south, or starts with a state, says itself which part is for whom
  const place = /\bSouth\b|^(?:Kerala|Assam|Kashmir)/.test(text || '') ? 'By region' : [north && 'North and central India', states.join(', ')].filter(Boolean).join('; ') || (named ? 'By region' : '');
  if (text && place) rows.push({ place, text });
  return rows;
}

const NAME = {
  PADDY: 'Paddy (rice)', CHICKPEA: 'Chickpea (gram, chana)', PIGEONPEA: 'Pigeon pea (tur, arhar)', GREENGRAM: 'Green gram (moong)', BLACKGRAM: 'Black gram (urad)', FIELD_PEA: 'Pea (matar)', MUSTARD: 'Mustard (sarson)', RUBBER: 'Rubber', KIWI: 'Kiwi',
  CARDAMOM: 'Cardamom (small, elaichi)', MENTHA: 'Mint (mentha)', MOGRA: 'Mogra jasmine (Arabian)', CHAMELI: 'Chameli jasmine (Spanish)', JUHI: 'Juhi jasmine (mullai)', NERIUM: 'Nerium (oleander, kaner, arali)', GOLDENROD: 'Goldenrod (solidago)',
  TARO: 'Taro (arbi, colocasia)', LILIUM: 'Lilium (Asiatic, Oriental lily)', MUSKMELON_VEG_ZAID: 'Summer vegetables (melon, gourd, okra)', GUAR: 'Cluster bean (guar)', GYPSOPHILA: 'Gypsophila (baby’s breath)', CHINA_ASTER: 'China aster', SHASTA_DAISY: 'Shasta daisy', AONLA: 'Aonla (Indian gooseberry, amla)', BER: 'Ber (Indian jujube)'
};
/** Name for a page: "Pearl millet (bajra)" */
export const englishName = (code, en) => NAME[code] || en[0] + en.slice(1).toLowerCase();
/** The same in the middle of a sentence: "pearl millet" */
export const midName = (n) => (/^(?:China|Shasta|Indian)\b/.test(n) ? n : n[0].toLowerCase() + n.slice(1));
/** Seed rate from the almanac's own English text (it tells bulbs, corms and tubers apart) */
export const seedText = (t) => String(t || '').replace(/\s*per acre\b/, '').replace(/~\s*/g, '').replace(/≈\s*/g, 'about ').replace(/\bDSR\b/, 'direct-seeded rice').replace(/\bHDPS\b/, 'high-density planting').replace(/\bOP\b/, 'open-pollinated').replace(/\bqtl\b/, 'quintals');
/** What the fertilizer plan is counted for: acre, tree, palm, plant, vine, post, or '' when the plan has no such unit */
export const planUnit = (plan, npk = '') => {
  if (/per acre|\/acre/i.test(plan)) return 'acre';
  const m = /per (?:bearing )?(tree|palm|plant|vine|pole|post)\b/i.exec(plan);
  return m ? m[1].toLowerCase().replace('pole', 'post') : /^[\d.–-]+ : |प्रति एकड़/.test(npk) ? 'acre' : '';
};

export const EN_GUIDE = {
  india: true, brand: 'Mridak', states: [], home: '/en', mandi: '/mandi/en', dates: [],
  crops: ['PADDY', 'WHEAT', 'COTTON', 'SUGARCANE', 'COCONUT', 'POTATO', 'ONION', 'TOMATO', 'CHILLI', 'BANANA', 'MANGO', 'GROUNDNUT'],
  sowing: {}, noRotation: [],
  q: {
    sow: 'When is the right time to sow or plant {c}?', seed: 'How much {c} seed per acre?', plants: 'How many {c} plants per acre?', stock: 'How much {c} planting material per acre?', vars: 'Which {c} varieties are recommended in India?', fert: 'What is the best fertilizer for {c}, and how much per {U}?', fert0: 'What is the best fertilizer for {c}?',
    short: 'No single product or brand is best for every field. Recommended dose for {c}:', water: 'When should {c} be irrigated?', dis: 'What are the main diseases of {c}, and how to control them?', pest: 'Which pests attack {c}, and what to do?', weed: 'How to control weeds in {c}?',
    rot: 'Crop rotation and other advice for {c}', north: 'Mainly for north and central India:', safe: 'Use a chemical only if the label names your crop, and only in the dose on the label.', place: 'The right time depends on your area:'
  },
  w: {
    S: 'India', open: 'Open app', all: 'All crops', iTitle: 'Crop guides for India: fertilizer, varieties, diseases | Mridak', iH: '{N} crop guides: fertilizer, varieties, diseases, pests and weeds', iDesc: 'Cereals, pulses, oilseeds, vegetables, fruits, flowers and spices: fertilizer dose, government varieties, irrigation, diseases, pests and weed control for {N} crops of India. Free.',
    vars2: '{C} varieties', vars2Note: 'Ask your KVK which variety suits your area.', forStates: 'States', main: 'Popular crops',
    title: '{C}: best fertilizer, dose per {U}, varieties, diseases | Mridak', h: '{E} farming: fertilizer, varieties, irrigation, diseases, pests and weeds', desc: '{E}: which fertilizer and how much per {U}, recommended varieties by state, irrigation, diseases, pests and weed control. From ICAR and state university advice. Free.',
    lead: 'Short answers for {c} growers in India: which fertilizer and how much, which varieties for your state, when to irrigate, and how to control diseases, pests and weeds.',
    sow: 'Sowing or planting time', ask: 'For the exact date in your district, ask your KVK or call 1800-180-1551.', src: 'Source', dur: 'Duration', seed: 'Seed or plants per acre', ph: 'Soil pH', days: 'days', months: 'months', yield: 'Yield', qtl: 'quintals/acre',
    vars: '{C} varieties', shop: 'Ask for this name in the shop', fert: 'Fertilizer', npk: 'N : P : K (kg/acre)', micro: 'Micronutrients', water: 'Irrigation', dis: 'Main diseases and control', pest: 'Main pests and control', weed: 'Weed control', crit: 'Most important period', cult: 'Without chemicals', herb: 'Weedicides (per acre)', when: 'When', on: 'Controls', rot: 'Crop rotation', others: 'Other crops', share: 'Send on WhatsApp', scan: '📷 Check a disease from a leaf photo', price: '₹ Today’s mandi price', more: '{C}: sowing time, fertilizer and diseases',
    safe: '⚠️ Use a chemical only for the crop and in the dose written on its label. Wear a mask and gloves, spray with the wind, and keep the waiting period before harvest. Be sure of the disease first, and ask your KVK or call 1800-180-1551 before using a chemical.',
    soil: 'Raise or lower the dose according to a soil test.', foot: 'Based on the recommendations of ICAR institutes and state agricultural universities. Not an advertisement for any private company.', checked: 'Last checked', app: 'Mridak app: weather, pest alerts and mandi prices (free)', privacy: 'Privacy policy',
    q1: 'When is the right time to sow or plant {c}?', q2: 'What is the best fertilizer for {c}?', q3: 'When should {c} be irrigated?'
  },
  groups: { CEREAL: 'Cereals', MILLET: 'Millets', PULSE: 'Pulses', OILSEED: 'Oilseeds', CASH: 'Cash and fibre crops', VEGETABLE: 'Vegetables', SPICE: 'Spices', FRUIT: 'Fruits', PLANTATION: 'Plantation crops', EXOTIC: 'Exotic fruits', FLOWER: 'Flowers' }
};

export const EN_MACHINE = {
  brand: 'Mridak', home: '/en', all: 'Machines and methods', iTitle: 'Farm machines, irrigation and spraying methods | Mridak', iH: 'Farm machines, irrigation, and ways to apply fertilizer and sprays', iDesc: 'From the rice transplanter to drip, drones and the right nozzle: {N} machines and methods. What each is for, how to use it, safety and government help. Free.',
  title: '{M}: uses, how to use, safety | Mridak', desc: '{M}: what it is used for, how to use it, what to be careful about and which crops it suits. Free guide for Indian farmers.',
  what: 'What is it used for', how: 'How to use it', works: 'How it works', gain: 'Benefit', care: 'Be careful', crops: 'For which crops', every: 'For all {N} crops', help: 'Government help', spray: 'Before you spray', rel: 'Similar machines and methods', src: 'Source', page: 'page', photo: 'Photo', cut: 'cropped and made smaller', draw: 'Drawing to explain', like: 'Photo of a similar item',
  research: 'New research: not in the market yet', rTitle: 'New farm machines being developed at ICAR | Mridak', rDesc: '{N} new machines and methods being tested at government institutes: what they do and what the tests showed, with sources.', rNote: 'These are being tested at government institutes. Do not hurry to buy them now.', forCrop: 'Machines, irrigation and spraying for {C}', share: 'Send on WhatsApp', open: 'Open app', guides: 'All crop guides', ask: 'To know where to rent a machine and which one is right, ask your KVK or call 1800-180-1551.', foot: 'Based on ICAR institutes and government rules. Not an advertisement for any private company.', privacy: 'Privacy policy'
};

// In the same order as the keys of crop-units.mjs, ten to a line
export const EN_UNITS = `bold seed|timely sown|late|early|medium|transplanted|direct sowing|dense sowing|desi|kabuli
sole crop|intercrop|kernels|bunch type|three-bud setts|quintals|seed tubers|nursery|kharif|line sowing
trays|tissue-culture plants|muskmelon|bottle gourd|okra|rainfed|irrigated|summer|rainy season|small grain
bold grain|orchard|tall|dwarf|field|grain|vegetable|mixed with sand|hybrid|open-pollinated variety
variety|utera (relay)|mustard for the first cut|suckers|roots|vine cuttings|stem cuttings|bush type|cormels|each
corm pieces|seed|plants|seedlings|spacing|rhizome pieces|rhizomes|pieces|cloves|split seed
rooted cuttings|on support trees|grafts|budded plants|air-layers|high density|Arabica|Robusta|triangular|tubers
vines|normal|double row|runners|raised beds|open field|polyhouse|cuttings on|posts|cuttings
shade-net benches|shade net|lakh|thousand|pond|fine seed|male|female|beds|pots
on trellis|trellis|in rows|nursery to harvest|for fodder|months|days|days to first picking|green pods|several pickings
harvest|picking|to first harvest|after transplanting|to first picking|ripe fruit|months to first pods|green leaf|leaf|years to first fruit
years to first plucking|years to first tapping|years to first flowers|days to flowers|months to fruit|days to first fruit|months to first flowers|months to first fruit|loose flowers all year|to flower spikes
to flowering|spikes|grafted|acre|green fodder|green|dry|dry|fresh|fibre
oil|pods|fruits|tree|year|dry nuts|nuts|made tea|clean coffee|about
dry rubber|tonnes of fruit bunches|mature irrigated orchard|flowers|loose flowers|dry flowers|high-density orchard|plant|square metre|T-bar
flower stems|foliar spray|per litre of water|, |twice a week|every week|small amounts at a time|ammonium fertilizer|sulphur|basmati
more for hybrids|per plant|per palm|per tree|per vine|per post|per acre|every year|years and older|years and older
years and older|mature vines|bearing plantation|mature crop|Rubber Board mixture|such as|split by growth stage|by drip|per square metre|every month
from the second year`;
