#!/usr/bin/env node
// Crop protection checked against the Government of India "Major Uses of Pesticides" lists
// (CIB&RC, insecticides / fungicides / herbicides, as on 30.09.2026) and fertilizer against the
// ICAR Kharif Agro-Advisories 2025. Label doses are per hectare; here ÷ 2.47 = per acre.
//   node scripts/data/merge_label_review.mjs   (safe to re-run)
// PHI = days between the last spray and harvest. A chemical that is recommended by universities but
// not on the label for that crop carries NOT_ON_LABEL; the test suite enforces this.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(root, 'backend/src/data/crop-variety-almanac.json');
export const NOT_ON_LABEL = '(इस फसल के सरकारी लेबल पर दर्ज नहीं; KVK से पूछकर ही डालें)';
const phi = (d) => ` कटाई से ${d} दिन पहले छिड़काव बंद करें।`;

// Active ingredient (as written in the data) → crops on its label, any formulation
const CUCURBITS = ['BOTTLE_GOURD', 'BITTER_GOURD', 'CUCUMBER', 'PUMPKIN', 'WATERMELON', 'MUSKMELON', 'MUSKMELON_VEG_ZAID'];
const CITRUS = ['ACID_LIME', 'MANDARIN', 'SWEET_ORANGE'];
export const LABEL = {
  'मैंकोज़ेब': ['WHEAT', 'MAIZE', 'PADDY', 'POTATO', 'TOMATO', 'CHILLI', 'CAULIFLOWER', 'GROUNDNUT', 'GRAPES', 'BANANA', 'APPLE', 'CUMIN', 'CUCUMBER', 'MUSTARD_MIX'],
  'प्रोपिकोनाजोल': ['WHEAT', 'PADDY', 'GROUNDNUT', 'TEA', 'SOYBEAN', 'COTTON'],
  'हेक्साकोनाजोल': ['APPLE', 'PADDY', 'GROUNDNUT', 'MANGO', 'SOYBEAN', 'TEA', 'GRAPES'],
  'टेबुकोनाजोल': ['CHILLI', 'GROUNDNUT', 'PADDY', 'ONION', 'SOYBEAN', 'BLACKGRAM', 'WHEAT', 'CUMIN', 'CHICKPEA'],
  'ट्राइसाइक्लाजोल': ['PADDY'], 'ट्राइसाइक्लाज़ोल': ['PADDY'], 'वैलिडामाइसिन': ['PADDY'],
  'कार्बेन्डाजिम': ['PADDY', 'WHEAT', 'BARLEY', 'TAPIOCA', 'COTTON', 'JUTE', 'GROUNDNUT', 'FIELD_PEA', 'GUAR', 'BRINJAL', 'APPLE', 'GRAPES', 'ROSE', 'BER', 'CHILLI', 'GREENGRAM', 'COWPEA', ...CUCURBITS],
  'कॉपर ऑक्सीक्लोराइड': ['CHILLI', 'BANANA', 'COFFEE', 'POTATO', 'TOMATO', 'GRAPES', 'COCONUT', 'CARDAMOM', 'MANGO', ...CITRUS],
  'कॉपर हाइड्रॉक्साइड': ['PADDY', 'POTATO', 'GRAPES', 'CHILLI', 'CUCUMBER'],
  'सल्फर': ['APPLE', 'GRAPES', 'GROUNDNUT', 'COWPEA', 'GREENGRAM', 'BLACKGRAM', 'FIELD_PEA', 'CHILLI', 'OKRA', 'MANGO', 'GUAR', 'CUMIN', 'WHEAT', 'CORIANDER', 'RUBBER', ...CITRUS],
  'गंधक': ['CHILLI', 'OKRA', 'GRAPES', 'MANGO', 'CUMIN', 'FIELD_PEA', 'GREENGRAM', 'BLACKGRAM', 'COWPEA'],
  'मेटालैक्सिल': ['GRAPES', 'POTATO', 'MUSTARD', 'BLACK_PEPPER', 'POMEGRANATE', 'MAIZE', 'SORGHUM', 'PEARL_MILLET', 'SUNFLOWER'],
  'क्लोरोथैलोनिल': ['GROUNDNUT', 'POTATO', 'APPLE', 'GRAPES', 'CHILLI', 'CAULIFLOWER', 'WATERMELON'],
  'एज़ोक्सीस्ट्रोबिन': ['GRAPES', 'CHILLI', 'MANGO', 'TOMATO', 'POTATO', 'CUCUMBER', 'CUMIN'],
  'इमिडाक्लोप्रिड': ['COTTON', 'PADDY', 'CHILLI', 'SUGARCANE', 'MANGO', 'SUNFLOWER', 'OKRA', 'GROUNDNUT', 'TOMATO', 'GRAPES', 'TEA', 'SORGHUM', 'PEARL_MILLET', 'SOYBEAN', 'MAIZE', 'WHEAT', 'BLACKGRAM', 'CUMIN', ...CITRUS],
  'थायामेथोक्साम': ['PADDY', 'COTTON', 'OKRA', 'MANGO', 'WHEAT', 'MUSTARD', 'TOMATO', 'BRINJAL', 'TEA', 'POTATO', 'CUMIN', 'GRAPES', 'SORGHUM', 'SOYBEAN', 'CHILLI', 'MAIZE', 'SUNFLOWER', 'GROUNDNUT', ...CITRUS],
  'फिप्रोनिल': ['PADDY', 'CABBAGE', 'CHILLI', 'SUGARCANE', 'COTTON', 'ONION'],
  'क्लोरपायरीफॉस': ['PADDY', 'CHICKPEA', 'SUGARCANE', 'COTTON', 'GROUNDNUT', 'MUSTARD', 'BRINJAL', 'CABBAGE', 'ONION', 'APPLE', 'BER', 'WHEAT', 'BARLEY', ...CITRUS],
  'इमामेक्टिन': ['COTTON', 'OKRA', 'CABBAGE', 'CHILLI', 'BRINJAL', 'PIGEONPEA', 'CHICKPEA', 'GRAPES', 'TEA'],
  'स्पिनेटोरम': ['COTTON', 'SOYBEAN', 'CHILLI', 'OKRA', 'BRINJAL', 'CHICKPEA', 'PIGEONPEA', 'GRAPES', 'PADDY', 'TOMATO', 'MANGO', 'MAIZE'],
  'स्पिनोसैड': ['COTTON', 'CHILLI', 'PIGEONPEA', 'BRINJAL', 'GRAPES'],
  'क्विनालफॉस': ['PADDY', 'WHEAT', 'CHICKPEA', 'BLACKGRAM', 'FRENCH_BEAN', 'PIGEONPEA', 'SOYBEAN', 'GROUNDNUT', 'MUSTARD', 'SESAME', 'OKRA', 'CAULIFLOWER', 'CHILLI', 'TOMATO', 'APPLE', 'BANANA', 'POMEGRANATE', 'TEA', ...CITRUS],
  'डाइमेथोएट': ['PEARL_MILLET', 'COTTON', 'CAULIFLOWER', 'MAIZE', 'SORGHUM', 'CASTOR', 'MUSTARD', 'SAFFLOWER', 'POTATO', 'OKRA', 'BRINJAL', 'ROSE'],
  'लैम्डा-साइहैलोथ्रिन': ['COTTON', 'PADDY', 'BRINJAL', 'TOMATO', 'CHILLI', 'PIGEONPEA', 'ONION', 'OKRA', 'CHICKPEA', 'GROUNDNUT', 'MANGO']
};
LABEL['मैंकोज़ेब'] = LABEL['मैंकोज़ेब'].filter((c) => c !== 'MUSTARD_MIX').concat('MUSTARD'); // mustard: only metalaxyl-M 4% + mancozeb 64%

// crop → [start of the problem's name, new remedy]
const PM_CUCURBIT = 'कार्बेन्डाजिम 50 WP 0.5 g/लीटर (120 g/एकड़); पत्तियों के बीच हवा आने दें, ग्रसित पत्तियाँ हटाएँ।';
const DM_CUCURBIT = 'ऊपर से पानी न दें; ज़िनेब 75 WP 2 g/लीटर (600–800 g/एकड़)।';
const REMEDY = {
  SOYBEAN: [['पीला मोजेक', 'रोगी पौधे उखाड़ें; पीले चिपचिपे ट्रैप 10/एकड़; बीज उपचार थायामेथोक्साम 30 FS 10 ml/kg; सफेद मक्खी बढ़ने पर फ्लोनिकामिड 50 WG 80 g/एकड़।' + phi(35)], ['पत्ती धब्बा / एन्थ', 'टेबुकोनाजोल 25.9 EC 250 ml/एकड़ 200 लीटर पानी में।' + phi(14)], ['गर्डल बीटल', 'ग्रसित टहनियाँ तोड़कर नष्ट करें; क्लोरएन्ट्रानिलिप्रोल 18.5 SC 60 ml/एकड़।' + phi(22)]],
  WHEAT: [['पीला / भूरा रतुआ', 'लक्षण दिखते ही प्रोपिकोनाजोल 25 EC 200 ml/एकड़ 200 लीटर पानी में; ज़रूरत हो तो 15 दिन बाद दोहराएँ।' + phi(30)], ['अनावृत कंडुआ', 'बीज उपचार कार्बोक्सिन 75 WP 2–2.5 g/kg या कार्बेन्डाजिम 50 WP 2 g/kg।'], ['करनाल बंट', 'बाली निकलते समय प्रोपिकोनाजोल 25 EC 200 ml/एकड़; प्रमाणित बीज ही लें।' + phi(30)], ['दीमक', 'बीज उपचार थायामेथोक्साम 30 FS 3.3 ml/kg या क्लोरपायरीफॉस 20 EC 3–4 ml/kg; कच्ची गोबर खाद न डालें।']],
  PADDY: [['झोंका', 'ट्राइसाइक्लाजोल 75 WP 120–160 g/एकड़ 200 लीटर पानी में; नाइट्रोजन ज़्यादा न दें।' + phi(30) + ' बासमती में ट्राइसाइक्लाजोल न डालें: अवशेष के कारण निर्यात में फसल लौट सकती है और कुछ राज्यों में रोक लगती है।'], ['जीवाणु झुलसा', 'प्रतिरोधी किस्म; नाइट्रोजन रोकें, खेत का पानी निकालें; कॉपर हाइड्रॉक्साइड 53.8 DF 600 g/एकड़।' + phi(10) + ' (एंटीबायोटिक प्रयोग न करें।)'], ['शीथ ब्लाइट', 'हेक्साकोनाजोल 5 EC 400 ml/एकड़ या वैलिडामाइसिन 3 L 800 ml/एकड़, तने के निचले हिस्से पर। कटाई से 40 दिन पहले (वैलिडामाइसिन 14 दिन) छिड़काव बंद करें।'], ['भूरा फुदका', 'हर 8–10 कतार पर 20 cm पगडंडी छोड़ें; पाइमेट्रोज़ीन 50 WG 120 g/एकड़ जड़ के पास।' + phi(19)]],
  COTTON: [['रस चूसक', 'पीले ट्रैप; नीम तेल 1500 ppm 1 लीटर/एकड़; ज़रूरत पर फ्लोनिकामिड 50 WG 60 g/एकड़।' + phi(25)], ['जीवाणु झुलसा', 'बीज उपचार कार्बोक्सिन 75 WP 2–2.5 g/kg; अल्टरनेरिया धब्बे पर प्रोपिकोनाजोल 25 EC 200 ml/एकड़।' + phi(23)]],
  CHICKPEA: [['फली छेदक', 'फेरोमोन ट्रैप 5/एकड़; NPV 100 LE/एकड़; इमामेक्टिन बेंज़ोएट 5 SG 88 g/एकड़।' + phi(14)]],
  MUSTARD: [['सफेद रतुआ', 'मेटालैक्सिल-M 4% + मैंकोज़ेब 64% WP 2.5 g/लीटर (1 kg/एकड़, 400 लीटर पानी)।' + phi(60)], ['माहू', 'शुरुआत में ग्रसित टहनियाँ तोड़ें; ज़रूरत पर थायामेथोक्साम 25 WG 20–40 g/एकड़ (शाम को, मधुमक्खी बचाएँ)।' + phi(21)]],
  MAIZE: [['फॉल आर्मीवर्म', 'गोभ में रेत + चूना (9:1) डालें; फेरोमोन ट्रैप 5/एकड़; क्लोरएन्ट्रानिलिप्रोल 18.5 SC 80 ml/एकड़ (कटाई से 10 दिन पहले तक) या स्पिनेटोरम 11.7 SC 100 ml/एकड़ (32 दिन पहले तक), गोभ में।']],
  PIGEONPEA: [['फली छेदक', 'फेरोमोन ट्रैप; फूल पर NPV 250 LE/एकड़ या इमामेक्टिन बेंज़ोएट 5 SG 88 g/एकड़।' + phi(14)]],
  GROUNDNUT: [['टिक्का', 'क्लोरोथैलोनिल 75 WP 2 g/लीटर (कटाई से 14 दिन पहले तक) या टेबुकोनाजोल 25.9 EC 1–1.5 ml/लीटर (49 दिन पहले तक), 35 व 50 दिन पर।'], ['रतुआ', 'क्लोरोथैलोनिल 75 WP 2 g/लीटर।' + phi(14)], ['सफेद लट', 'पहली बारिश पर प्रकाश प्रपंच; गर्मी की गहरी जुताई; प्रकोप पर क्लोरपायरीफॉस 20 EC 450 ml/एकड़ जड़ के पास।']],
  SUGARCANE: [['अगोला', 'प्रकोपित पौधे काटें; क्लोरएन्ट्रानिलिप्रोल 18.5 SC 150 ml/एकड़ जड़ के पास, शुरुआती अवस्था में एक बार।' + phi(208)]],
  POTATO: [['पछेती झुलसा', 'बादल/कोहरे से पहले मैंकोज़ेब 75 WP 2.5 g/लीटर; रोग दिखने पर साइमोक्सानिल + मैंकोज़ेब 3 g/लीटर, 7–10 दिन पर।' + phi(10)], ['विषाणु रोग', 'प्रमाणित बीज; बीज आलू में माहू दिखने पर (जनवरी) डंठल काटें; माहू पर फ्लोनिकामिड 50 WG 80 g/एकड़।' + phi(20)], ['माहू (एफिड)', 'बीज फसल में पीले ट्रैप; फ्लोनिकामिड 50 WG 80 g/एकड़।' + phi(20) + ' बीज आलू में माहू बढ़ते ही (जनवरी) डंठल काट दें; खाने के आलू में डंठल जल्दी न काटें।']],
  ONION: [['बैंगनी धब्बा', 'टेबुकोनाजोल 25.9 EC 1.25–1.5 ml/लीटर + चिपकने वाला पदार्थ।' + phi(21)], ['थ्रिप्स', 'नीले चिपचिपे ट्रैप; लैम्डा-साइहैलोथ्रिन 5 EC 120 ml/एकड़ (कटाई से 5 दिन पहले तक) या फिप्रोनिल 80 WG 30 g/एकड़ (15 दिन पहले तक)।']],
  FINGER_MILLET: [['झोंका', 'प्रतिरोधी किस्म (जैसे GPU 28); बाली निकलते समय ज़िनेब 75 WP 2 g/लीटर (600–800 g/एकड़)।']],
  GREENGRAM: [['चूर्णिल आसिता', 'घुलनशील सल्फर 80 WP 3 g/लीटर (ठंडे समय में)।']],
  BLACKGRAM: [['पत्ती धब्बा', 'टेबुकोनाजोल 25.9 EC 300 ml/एकड़ 200 लीटर पानी में।' + phi(17)]],
  FIELD_PEA: [['चूर्णिल आसिता', 'घुलनशील सल्फर 80 WP 3 g/लीटर (ठंडे समय में) या कार्बेन्डाजिम 50 WP 100 g/एकड़।']],
  TOMATO: [['अगेती', 'मैंकोज़ेब 75 WP 2.5 g/लीटर; पछेती में साइमोक्सानिल + मैंकोज़ेब 3 g/लीटर।' + phi(10)], ['फल छेदक', 'फेरोमोन ट्रैप; गेंदा ट्रैप फसल; क्लोरएन्ट्रानिलिप्रोल 18.5 SC 60 ml/एकड़।' + phi(3)]],
  CHILLI: [['पत्ती मोड़क', 'नर्सरी नेट में; नीले व पीले ट्रैप; नीम तेल 5 ml/लीटर; थ्रिप्स बढ़ने पर फिप्रोनिल 5 SC 320–400 ml/एकड़ (2 ml/लीटर)।' + phi(7)], ['डाई-बैक', 'ग्रसित टहनी व फल हटाएँ; एज़ोक्सीस्ट्रोबिन 23 SC 1 ml/लीटर (कटाई से 5 दिन पहले तक) या डाइफेनोकोनाजोल 25 EC 0.5 ml/लीटर (15 दिन पहले तक)।'], ['चूर्णिल आसिता', 'टेबुकोनाजोल 25.9 EC 1–1.5 ml/लीटर या घुलनशील सल्फर 80 WP 3 g/लीटर (ठंडे समय में)।' + phi(5)]],
  BANANA: [['सिगाटोका', 'ग्रसित पत्तियाँ काटकर नष्ट करें; मैंकोज़ेब 75 WP 2–2.5 g/लीटर + चिपकने वाला पदार्थ।']],
  SORGHUM: [['तना मक्खी', 'जल्दी बुवाई; बीज उपचार थायामेथोक्साम 30 FS 10 ml/kg।']],
  COWPEA: [['माहू', 'पीले चिपचिपे ट्रैप; नीम तेल 5 ml/लीटर, 7 दिन पर दोहराएँ; ज़्यादा प्रकोप पर KVK से पूछें।']],
  JUTE: [['सेमीलूपर', 'इल्लियों के झुंड वाली पत्तियाँ तोड़कर नष्ट करें; नीम सत्व; ज़्यादा प्रकोप पर KVK से पूछें।']],
  BRINJAL: [['तना व फल छेदक', 'फेरोमोन ट्रैप 40/एकड़; ग्रसित शाखाएँ/फल तोड़कर नष्ट करें; अधिक पर क्लोरएन्ट्रानिलिप्रोल 18.5 SC 80 ml/एकड़।' + phi(22)]],
  OKRA: [['चूर्णिल आसिता', 'घुलनशील सल्फर 80 WP 3 g/लीटर (ठंडे समय में)।']],
  CAPSICUM: [['थ्रिप्स', 'नीले ट्रैप; नीम तेल 5 ml/लीटर, 7 दिन पर दोहराएँ; पॉलीहाउस में जाली; ज़्यादा प्रकोप पर KVK से पूछें।']],
  GARLIC: [['थ्रिप्स', 'नीले ट्रैप; नीम तेल 5 ml/लीटर, 7 दिन पर दोहराएँ; ज़्यादा प्रकोप पर KVK से पूछें।']],
  CUCUMBER: [['मृदुरोमिल', 'साइमोक्सानिल + मैंकोज़ेब 3 g/लीटर।' + phi(10)], ['चूर्णिल', 'एज़ोक्सीस्ट्रोबिन 23 SC 1 ml/लीटर।' + phi(5)]]
};
for (const c of CUCURBITS) if (c !== 'CUCUMBER') REMEDY[c] = [['चूर्णिल', PM_CUCURBIT], ['मृदुरोमिल', DM_CUCURBIT]];

// Fertilizer brought in line with the ICAR advisory (kg/ha ÷ 2.5)
const FERT = {
  COTTON: ['40–60 : 20–30 : 20–30', 'बुवाई पर DAP 45–65 kg + MOP 35–50 kg; यूरिया 70–105 kg तीन भाग में — बुवाई, 30 व 60 दिन पर प्रति एकड़। असिंचित खेत में कम वाली मात्रा, सिंचित Bt कपास में अधिक।'],
  CHILLI: ['40–60 : 20–30 : 20–30', 'रोपाई पर DAP 45–65 kg + MOP 35–50 kg; यूरिया 70–105 kg तीन भाग में — 30, 60 व 90 दिन पर प्रति एकड़। असिंचित में कम वाली मात्रा, सिंचित में अधिक।'],
  OKRA: ['48 : 32 : 24', 'बुवाई पर गोबर खाद 6 टन + DAP 70 kg + MOP 40 kg; यूरिया 77 kg दो भाग में (30 व 45 दिन) प्रति एकड़।'],
  BRINJAL: ['48 : 32 : 24', 'रोपाई पर गोबर खाद 6–8 टन + DAP 70 kg + MOP 40 kg; यूरिया 77 kg तीन भाग में (30, 60, 90 दिन) प्रति एकड़।']
};

export function review(almanac) {
  let changed = 0, flagged = 0;
  for (const [code, list] of Object.entries(REMEDY)) {
    for (const [name, text] of list) {
      const hit = almanac.crops[code].agronomy.keyDiseases.filter((d) => d.nameHi.includes(name));
      if (!hit.length && CUCURBITS.includes(code)) continue; // not every gourd lists both mildews
      if (!hit.length) throw new Error(`${code}: no problem named "${name}"`);
      hit.forEach((d) => { if (d.remedyHi !== text) { d.remedyHi = text; changed++; } });
    }
  }
  for (const [code, [npk, plan]] of Object.entries(FERT)) Object.assign(almanac.crops[code].agronomy, { npkKgPerAcre: npk, fertiliserPlanHi: plan });
  for (const [code, crop] of Object.entries(almanac.crops)) {
    for (const d of crop.agronomy.keyDiseases || []) {
      const bad = unapproved(code, d.remedyHi);
      if (bad.length) { d.remedyHi = d.remedyHi.replace(/\s*$/, '') + ' ' + NOT_ON_LABEL; flagged++; }
    }
  }
  almanac.meta.cropProtectionSource = { name: 'CIB&RC Major Uses of Pesticides', asOn: '2026-09-30', url: 'https://ppqs.gov.in/divisions/cib-rc/major-uses-of-pesticides' };
  return { changed, flagged };
}
// Chemicals named in a remedy that are not on the label for this crop and not marked as such
export function unapproved(code, text) {
  if (text.includes(NOT_ON_LABEL) || /न डालें \(2023/.test(text)) return [];
  return Object.keys(LABEL).filter((p) => text.includes(p) && (!LABEL[p].includes(code) || (p === 'मैंकोज़ेब' && ['MUSTARD', 'CUCUMBER'].includes(code) && !/मेटालैक्सिल|साइमोक्सानिल/.test(text))));
}

if (process.argv[1] && process.argv[1].endsWith('merge_label_review.mjs')) {
  const almanac = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const r = review(almanac);
  fs.writeFileSync(FILE, JSON.stringify(almanac, null, 2) + '\n');
  console.log(`✓ label review: ${r.changed} remedies corrected, ${r.flagged} marked "not on label"`);
}
