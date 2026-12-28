// Cost basis for every crop in the planner — only official figures, never guesses.
//  CACP: All-India cost of production (A2+FL, ₹ per quintal) from the MSP press releases → full cost.
//  MIDH: Government cost norm (₹ per hectare) for establishing the crop under MIDH (planting
//        material + inputs; used for subsidy) → a starting-cost guide, NOT the full cost of growing.
//  null: no official figure published → the planner says so and points to the KVK.
const HA = 2.471; // acres per hectare

// ₹ per quintal, A2+FL (PIB: kharif 2026-27, rabi 2027-28)
export const CACP = {
  PADDY: 1627, SORGHUM: 2682, PEARL_MILLET: 1858, FINGER_MILLET: 3470, MAIZE: 1544,
  PIGEONPEA: 5496, GREENGRAM: 5438, BLACKGRAM: 5418, GROUNDNUT: 5011, SUNFLOWER: 5562,
  SOYBEAN: 3805, SESAME: 6897, NIGER: 6701, COTTON: 5511,
  WHEAT: 1264, BARLEY: 1447, CHICKPEA: 3751, LENTIL: 3854, MUSTARD: 3367, SAFFLOWER: 4810
};
const RABI_CACP = new Set(['WHEAT', 'BARLEY', 'CHICKPEA', 'LENTIL', 'MUSTARD', 'SAFFLOWER']);

// MIDH Annexure V categories: ₹ per hectare, label, and optional higher-tech variants
const M = {
  VEG_HYB: { ha: 60000, hi: 'हाइब्रिड सब्ज़ी', en: 'Hybrid vegetables' },
  VEG_OP: { ha: 50000, hi: 'खुले परागण वाली सब्ज़ी (प्याज़, पत्तेदार)', en: 'Open-pollinated vegetables' },
  SEED_SPICE: { ha: 50000, hi: 'बीज मसाले', en: 'Seed spices' },
  RHIZ_SPICE: { ha: 100000, hi: 'कंद व गांठ वाले मसाले', en: 'Rhizome & bulb spices' },
  PER_SPICE: { ha: 100000, hi: 'बहुवर्षीय मसाले', en: 'Perennial spices' },
  ORCHARD: { ha: 125000, hi: 'नया बाग (सामान्य दूरी)', en: 'New orchard, regular spacing', hd: 200000, uhd: 300000 },
  APPLE: { ha: 125000, hi: 'सेब बाग (सामान्य दूरी)', en: 'Apple orchard, regular spacing', hd: 500000, uhd: 750000 },
  FRUIT_75: { ha: 75000, hi: 'फल (पपीता, चीकू, आंवला, बेर आदि)', en: 'Fruits like papaya, sapota, aonla, ber' },
  FRUIT_125: { ha: 125000, hi: 'फल (एवोकाडो, अंजीर, नाशपाती आदि)', en: 'Fruits like avocado, fig, pear' },
  BANANA: { ha: 110000, hi: 'केला/अनानास (सकर से)', en: 'Banana / pineapple by suckers', tc: 175000 },
  STRAWBERRY: { ha: 200000, hi: 'स्ट्रॉबेरी', en: 'Strawberry' },
  GRAPE: { ha: 300000, hi: 'अंगूर (सहारा ढाँचे सहित)', en: 'Grape incl. support system' },
  DRAGON: { ha: 675000, hi: 'ड्रैगन फ्रूट (सहारा ढाँचे सहित)', en: 'Dragon fruit with support' },
  PASSION: { ha: 275000, hi: 'पैशन फ्रूट (सहारा ढाँचे सहित)', en: 'Passion fruit with support' },
  KIWI: { ha: 250000, hi: 'कीवी (सहारा ढाँचे सहित)', en: 'Kiwi with support' },
  DATE: { ha: 400000, hi: 'खजूर (टिशू कल्चर)', en: 'Date palm (tissue culture)' },
  CASHEW: { ha: 75000, hi: 'काजू (सामान्य दूरी)', en: 'Cashew, regular spacing', hd: 150000 },
  LOOSE_FLOWER: { ha: 50000, hi: 'खुले फूल (गेंदा, गुलाब, चमेली आदि)', en: 'Loose flowers' },
  BULB_FLOWER: { ha: 250000, hi: 'कंद वाले फूल (रजनीगंधा, ग्लेडियोलस, जरबेरा आदि)', en: 'Bulbous flowers' },
  CUT_FLOWER: { ha: 125000, hi: 'कट फ्लावर', en: 'Cut flowers' },
  AROMA_HIGH: { ha: 125000, hi: 'महँगे सुगंधित पौधे (दमस्क गुलाब, लैवेंडर आदि)', en: 'Cost-intensive aromatic plants' },
  AROMA: { ha: 50000, hi: 'सुगंधित पौधे (मेंथा, लेमनग्रास आदि)', en: 'Other aromatic plants' },
  MEDICINAL: { ha: 150000, hi: 'औषधीय पौधे', en: 'Medicinal plants' }
};

const MAP = {
  VEG_HYB: 'TOMATO BRINJAL CABBAGE CAULIFLOWER OKRA FRENCH_BEAN CAPSICUM CARROT RADISH BOTTLE_GOURD BITTER_GOURD CUCUMBER PUMPKIN WATERMELON MUSKMELON MUSKMELON_VEG_ZAID DRUMSTICK TARO CHILLI',
  VEG_OP: 'ONION SPINACH',
  SEED_SPICE: 'CORIANDER CUMIN FENNEL FENUGREEK AJWAIN',
  RHIZ_SPICE: 'TURMERIC GINGER GARLIC',
  PER_SPICE: 'BLACK_PEPPER CARDAMOM',
  ORCHARD: 'MANGO GUAVA LITCHI POMEGRANATE MANDARIN SWEET_ORANGE ACID_LIME',
  APPLE: 'APPLE',
  FRUIT_75: 'PAPAYA SAPOTA JACKFRUIT AONLA BER CUSTARD_APPLE',
  FRUIT_125: 'AVOCADO RAMBUTAN PERSIMMON BLUEBERRY FIG MANGOSTEEN',
  BANANA: 'BANANA PINEAPPLE',
  STRAWBERRY: 'STRAWBERRY',
  GRAPE: 'GRAPES',
  DRAGON: 'DRAGON_FRUIT',
  PASSION: 'PASSION_FRUIT',
  KIWI: 'KIWI',
  DATE: 'DATE_PALM',
  CASHEW: 'CASHEW',
  LOOSE_FLOWER: 'MARIGOLD ROSE MOGRA CHAMELI JUHI CHRYSANTHEMUM CROSSANDRA GAILLARDIA LOTUS NERIUM HIBISCUS',
  BULB_FLOWER: 'TUBEROSE GLADIOLUS LILIUM GERBERA',
  CUT_FLOWER: 'CARNATION ORCHID ANTHURIUM',
  AROMA_HIGH: 'DAMASK_ROSE LAVENDER CHAMOMILE',
  AROMA: 'MENTHA',
  MEDICINAL: 'ISABGOL'
};
const OF = {};
for (const [k, list] of Object.entries(MAP)) for (const c of list.split(' ')) OF[c] = k;
// MIDH lists end with "etc.": these crops are not named but clearly belong to the same category.
// They get that category's norm, marked approx so the app says "same-category norm".
const SAME_CAT = {
  LOOSE_FLOWER: 'CHINA_ASTER CELOSIA GOMPHRENA ZINNIA CALENDULA CHAMPA IXORA',
  CUT_FLOWER: 'GOLDENROD GYPSOPHILA BIRD_OF_PARADISE HELICONIA ALSTROEMERIA LIMONIUM SNAPDRAGON',
  BULB_FLOWER: 'DAHLIA TULIP FREESIA SPIDER_LILY CANNA',
  FRUIT_125: 'STAR_FRUIT LONGAN RASPBERRY CAPE_GOOSEBERRY OLIVE'
};
const APPROX = new Set();
for (const [k, list] of Object.entries(SAME_CAT)) for (const c of list.split(' ')) { OF[c] = k; APPROX.add(c); }

const perAcre = (ha) => Math.round(ha / HA / 100) * 100;

// Protected cultivation inputs (MIDH B.5 items 6–9), ₹ per m² of covered area
export const PROTECTED_INPUT = { ORCHID: 700, ANTHURIUM: 700, CARNATION: 600, GERBERA: 600, ROSE: 450, CHRYSANTHEMUM: 450, LILIUM: 450 };
const PROTECTED_VEG = new Set(['CAPSICUM', 'CUCUMBER', 'MUSKMELON', 'TOMATO']);

export function costFor(code) {
  if (CACP[code]) return { basis: 'CACP', perQtl: CACP[code], src: RABI_CACP.has(code) ? 'CACP_R' : 'CACP_K' };
  const k = OF[code];
  if (!k) return null;
  const m = M[k];
  const out = { basis: 'MIDH', cat: k, hi: m.hi, en: m.en, perAcre: perAcre(m.ha), src: 'MIDH' };
  if (APPROX.has(code)) out.approx = true;
  if (m.hd) out.hdPerAcre = perAcre(m.hd);
  if (m.uhd) out.uhdPerAcre = perAcre(m.uhd);
  if (m.tc) out.tcPerAcre = perAcre(m.tc);
  if (PROTECTED_INPUT[code]) out.protectedPerM2 = PROTECTED_INPUT[code];
  else if (PROTECTED_VEG.has(code)) out.protectedPerM2 = 150;
  return out;
}

// Work needed, from how the crop is grown (general guide, not a measured figure)
export function labourFor(group, code) {
  if (code === 'SUGARCANE' || code === 'COTTON' || code === 'TEA') return 3;
  return { CEREAL: 1, MILLET: 1, PULSE: 1, OILSEED: 1, CASH: 2, SPICE: 2, FRUIT: 2, EXOTIC: 2, PLANTATION: 2, VEGETABLE: 3, FLOWER: 3 }[group] || 2;
}
