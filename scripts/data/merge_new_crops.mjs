#!/usr/bin/env node
// ============================================================================
// Adds the researched crops (scripts/data/new-crops-*.mjs) to the crop almanac
// and writes web_simulator/crop-catalog.js — the one list of all crops the app
// offers (code, Hindi + English name, icon, group), used by every crop picker.
//   node scripts/data/merge_new_crops.mjs            (safe to re-run)
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ALMANAC = path.join(root, 'backend/src/data/crop-variety-almanac.json');

// Group + icon for every crop (existing 19 + new 81)
const META = {
  CEREAL: { hi: 'अनाज', en: 'Cereals', crops: { WHEAT: '🌾', PADDY: '🌿', MAIZE: '🌽', SORGHUM: '🌾', BARLEY: '🌾' } },
  MILLET: { hi: 'मोटा अनाज (श्री अन्न)', en: 'Millets (Shree Anna)', crops: { PEARL_MILLET: '🌾', FINGER_MILLET: '🌾', KODO_MILLET: '🌾', LITTLE_MILLET: '🌾', FOXTAIL_MILLET: '🌾', PROSO_MILLET: '🌾', BARNYARD_MILLET: '🌾' } },
  PULSE: { hi: 'दलहन', en: 'Pulses', crops: { CHICKPEA: '🫘', PIGEONPEA: '🫘', GREENGRAM: '🫘', BLACKGRAM: '🫘', LENTIL: '🫘', FIELD_PEA: '🫛', HORSEGRAM: '🫘', MOTHBEAN: '🫘', COWPEA: '🫛', RAJMA: '🫘' } },
  OILSEED: { hi: 'तिलहन', en: 'Oilseeds', crops: { SOYBEAN: '🌱', GROUNDNUT: '🥜', MUSTARD: '🌼', SESAME: '🌱', SUNFLOWER: '🌻', CASTOR: '🌱', LINSEED: '🌱', NIGER: '🌼', SAFFLOWER: '🌼' } },
  CASH: { hi: 'नकदी व रेशा फसलें', en: 'Cash, fibre & fodder', crops: { COTTON: '☁️', SUGARCANE: '🎋', JUTE: '🌿', GUAR: '🌱', BERSEEM: '🍀', MENTHA: '🌿', ISABGOL: '🌱' } },
  VEGETABLE: { hi: 'सब्ज़ियाँ', en: 'Vegetables', crops: { POTATO: '🥔', ONION: '🧅', TOMATO: '🍅', BRINJAL: '🍆', CABBAGE: '🥬', CAULIFLOWER: '🥦', OKRA: '🫛', FRENCH_BEAN: '🫛', CAPSICUM: '🫑', CARROT: '🥕', RADISH: '🥕', SPINACH: '🥬', BOTTLE_GOURD: '🥒', BITTER_GOURD: '🥒', CUCUMBER: '🥒', PUMPKIN: '🎃', WATERMELON: '🍉', MUSKMELON: '🍈', MUSKMELON_VEG_ZAID: '🍈', SWEET_POTATO: '🍠', TAPIOCA: '🍠', TARO: '🍠', ELEPHANT_FOOT_YAM: '🍠', DRUMSTICK: '🌿' } },
  SPICE: { hi: 'मसाले', en: 'Spices', crops: { CHILLI: '🌶️', TURMERIC: '🫚', GINGER: '🫚', GARLIC: '🧄', CORIANDER: '🌿', CUMIN: '🌿', FENNEL: '🌿', FENUGREEK: '🌿', AJWAIN: '🌿', BLACK_PEPPER: '⚫', CARDAMOM: '🌿' } },
  FRUIT: { hi: 'फल', en: 'Fruits', crops: { BANANA: '🍌', MANGO: '🥭', GUAVA: '🍐', PAPAYA: '🍈', MANDARIN: '🍊', SWEET_ORANGE: '🍊', ACID_LIME: '🍋', GRAPES: '🍇', POMEGRANATE: '🍎', APPLE: '🍎', PINEAPPLE: '🍍', SAPOTA: '🟤', LITCHI: '🍒', JACKFRUIT: '🍈', AONLA: '🟢', BER: '🟠', CUSTARD_APPLE: '🍏', STRAWBERRY: '🍓' } },
  PLANTATION: { hi: 'बागान फसलें', en: 'Plantation crops', crops: { COCONUT: '🥥', ARECANUT: '🌴', CASHEW: '🌰', TEA: '🍵', COFFEE: '☕', RUBBER: '🌳', OIL_PALM: '🌴' } },
  EXOTIC: { hi: 'विदेशी फल', en: 'Exotic fruits', crops: { DRAGON_FRUIT: '🐉', AVOCADO: '🥑', KIWI: '🥝', PASSION_FRUIT: '🟣', BLUEBERRY: '🫐', MANGOSTEEN: '🟣', RAMBUTAN: '🔴', PERSIMMON: '🟠', FIG: '🟤', DATE_PALM: '🌴', STAR_FRUIT: '⭐', LONGAN: '🟤', RASPBERRY: '🍓', CAPE_GOOSEBERRY: '🟡', OLIVE: '🫒' } },
  FLOWER: { hi: 'फूल', en: 'Flowers', crops: { MARIGOLD: '🌼', TUBEROSE: '💐', ROSE: '🌹', DAMASK_ROSE: '🌹', MOGRA: '🤍', CHAMELI: '🤍', JUHI: '🤍', CHRYSANTHEMUM: '🌼', GERBERA: '🌼', CARNATION: '🌸', GLADIOLUS: '🌺', ORCHID: '🌸', ANTHURIUM: '❤️', LILIUM: '🌷', CROSSANDRA: '🧡', CHINA_ASTER: '🌸', GAILLARDIA: '🌼', CELOSIA: '🌺', GOMPHRENA: '🟣', ZINNIA: '🌸', DAHLIA: '🌺', LOTUS: '🪷', WATER_LILY: '🪷', HIBISCUS: '🌺', NERIUM: '🌸', GOLDENROD: '🌼', GYPSOPHILA: '🤍', BIRD_OF_PARADISE: '🧡', HELICONIA: '🌺', ALSTROEMERIA: '🌸', LIMONIUM: '💜', CALENDULA: '🌼', PETUNIA: '🌸', SALVIA: '🌺', BALSAM: '🌸', COSMOS: '🌼', DIANTHUS: '🌸', SHASTA_DAISY: '🌼', LAVENDER: '💜', CHAMPA: '🌼', TULIP: '🌷', FREESIA: '🌸', IXORA: '🌺', BOUGAINVILLEA: '🌸', CHAMOMILE: '🌼', PANSY: '🌸', SNAPDRAGON: '🌸', SWEET_PEA: '🌸', SPIDER_LILY: '🤍', CANNA: '🌺' } }
};

const almanac = JSON.parse(fs.readFileSync(ALMANAC, 'utf8'));
let added = 0;
for (const i of [1, 2, 3, 4, 5, 6, 7]) {
  const batch = (await import(`./new-crops-${i}.mjs`)).default;
  for (const [code, crop] of Object.entries(batch)) {
    delete crop.category;
    if (!almanac.crops[code]) added++;
    almanac.crops[code] = crop;
  }
}
almanac.meta.cropCount = Object.keys(almanac.crops).length;
fs.writeFileSync(ALMANAC, JSON.stringify(almanac, null, 1) + '\n');

const catalog = [];
const seen = new Set();
for (const [group, g] of Object.entries(META)) {
  for (const [code, icon] of Object.entries(g.crops)) {
    const c = almanac.crops[code];
    if (!c) throw new Error(`catalog crop missing from almanac: ${code}`);
    seen.add(code);
    catalog.push({ code, hi: c.cropNameHi, en: c.cropNameEn, icon, group });
  }
}
const missing = Object.keys(almanac.crops).filter((c) => !seen.has(c));
if (missing.length) throw new Error(`almanac crops without a catalog group: ${missing.join(', ')}`);

const groups = Object.fromEntries(Object.entries(META).map(([k, g]) => [k, { hi: g.hi, en: g.en }]));
const js = `// Generated by scripts/data/merge_new_crops.mjs — do not edit by hand.
// All ${catalog.length} crops the app offers, grouped for pickers.
window.MRIDAK_CROP_GROUPS = ${JSON.stringify(groups)};
window.MRIDAK_CROP_CATALOG = ${JSON.stringify(catalog)};
`;
fs.writeFileSync(path.join(root, 'web_simulator/crop-catalog-data.js'), js);
console.log(`almanac: +${added} new → ${almanac.meta.cropCount} crops; catalog ${catalog.length} crops in ${Object.keys(groups).length} groups`);
