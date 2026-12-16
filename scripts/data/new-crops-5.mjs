// New almanac crops, batch 5: commercial flowers (part 1 — loose & cut flowers grown at scale).
// Sources: ICAR-DFR Pune, ICAR-IIHR Bengaluru, ICAR-IARI (Floriculture), CSIR-NBRI Lucknow, CSIR-IHBT Palampur,
// TNAU / MPKV / YSPUHF floriculture packages, NHB crop guides. Doses per acre unless stated.
// Imported cut-flower cultivars are licensed/private; where no public variety exists the entry says so.
import { crop, v, d } from './crop-helpers.mjs';

const THRIPS_MITE = d('थ्रिप्स व लाल मकड़ी', 'pest', 'नीले/पीले चिपचिपे ट्रैप; नीम तेल 5 ml/लीटर; माइट पर घुलनशील सल्फर 2 g/लीटर।');
const PM = d('चूर्णिल आसिता (पाउडरी मिल्ड्यू)', 'disease', 'घुलनशील सल्फर 2 g/लीटर या हेक्साकोनाजोल 5 EC 1 ml/लीटर।');
const WILT = d('जड़/तना गलन व उकठा', 'disease', 'जल निकास; रोपण से पहले ट्राइकोडर्मा मिली गोबर खाद; ग्रसित पौधे हटाएं।');
const NEMA = d('जड़ गाँठ सूत्रकृमि', 'pest', 'नीम खली 100 kg/एकड़; गेंदा अंतरफसल; मिट्टी सौर्यीकरण।');
const ANNUAL_FERT = 'तैयारी पर गोबर खाद 8 टन + DAP 52 kg + MOP 33 kg; 30 व 45 दिन पर यूरिया 25-25 kg प्रति एकड़।';
const ANNUAL = { seasons: ['RABI'], soil: ['SANDY_LOAM', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', npk: '40 : 24 : 20', fertHi: ANNUAL_FERT, minHi: 'जिंक व बोरॉन 0.2% छिड़काव फूल की कली पर।' };
const cut = (o) => crop(Object.assign({}, ANNUAL, o));

export default {
  ROSE: crop({
    hi: 'गुलाब', en: 'Rose', bot: 'Rosa hybrida', seasons: ['PERENNIAL'],
    seed: 'Open field ~4,000 budded plants (1 × 1 m); polyhouse 25,000–28,000', winHi: 'मैदान: अक्टूबर – नवम्बर • पहाड़: फरवरी – मार्च; छँटाई: अक्टूबर', winEn: 'Plains: Oct – Nov • Hills: Feb – Mar; prune in October',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'RED_LATERITIC'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'खुले खेत में देसी गुलाब (माला/पूजा) व पॉलीहाउस में कटे फूल; 6–8 साल तक फूल।',
    npk: '80 : 80 : 80 (हर साल)', fertHi: 'छँटाई के बाद प्रति पौधा गोबर खाद 5 kg + नीम खली 100 g; प्रति एकड़ वर्ष में यूरिया 175 kg + SSP 500 kg + MOP 130 kg, 3–4 भाग में।',
    minHi: 'मैग्नीशियम सल्फेट व जिंक सल्फेट 0.2% नई कोपल पर।', waterHi: 'सर्दी में 7–10, गर्मी में 4–5 दिन पर; ड्रिप सर्वोत्तम।',
    dis: [d('काला धब्बा (ब्लैक स्पॉट)', 'disease', 'गिरी पत्तियाँ हटाएं; मैंकोज़ेब 2.5 g/लीटर।'), PM, d('डाईबैक (टहनी सूखना)', 'disease', 'सूखी टहनी स्वस्थ भाग तक काटें; कटे सिरे पर बोर्डो पेस्ट।'), THRIPS_MITE],
    vars: [v('Pusa Arun', 'ICAR-IARI New Delhi', 'Flowers from 4–5 months', '—', ['HIGH_YIELD'], ['Delhi', 'Uttar Pradesh', 'Haryana', 'Punjab'], 'गहरा लाल हाइब्रिड टी।'),
      v('Arka Parimala', 'ICAR-IIHR Bengaluru', 'Flowers from 4–5 months', '—', ['LOCAL_PREMIUM'], ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh'], 'सुगंधित, खुले फूल हेतु।'),
      v('Edward (Button rose)', 'Traditional', 'Year-round loose flowers', '—', ['HARDY'], ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Maharashtra'], 'देसी गुलाबी — माला व पूजा।')]
  }),
  DAMASK_ROSE: crop({
    hi: 'देसी/दमस्क गुलाब (गुलाब जल)', en: 'Damask Rose (Rose oil & water)', bot: 'Rosa damascena', seasons: ['PERENNIAL'],
    seed: '~4,000–5,000 cuttings per acre', winHi: 'जनवरी – फरवरी (कटिंग/रोपण); फूल: मार्च – अप्रैल', winEn: 'Plant Jan – Feb; flowers Mar – Apr',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'HILL_ACIDIC'], ph: '6.5–8.0', water: 'LIMITED_IRRIGATION', drought: 'MEDIUM',
    rotHi: 'कन्नौज (उ.प्र.), पुष्कर-हल्दीघाटी (राजस्थान), हिमाचल — गुलाब जल, गुलकंद व तेल हेतु।',
    npk: '40 : 24 : 24', fertHi: 'प्रति एकड़ गोबर खाद 8 टन; यूरिया 90 kg + SSP 150 kg + MOP 40 kg — छँटाई (दिसम्बर-जनवरी) के बाद।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'फूल के मौसम (फरवरी–अप्रैल) में 7–10 दिन पर।', dis: [PM, d('रोज़ स्केल / माहू', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [v('Noorjahan', 'CSIR-CIMAP Lucknow', 'Flowers from year 2', '12–16 (flowers)', ['HIGH_OIL'], ['Uttar Pradesh', 'Rajasthan', 'Punjab'], 'तेल की मात्रा अधिक।'),
      v('Himroz', 'CSIR-IHBT Palampur', 'Flowers from year 2', '12–15 (flowers)', ['HILL_ADAPTED', 'HIGH_OIL'], ['Himachal Pradesh', 'Uttarakhand', 'Jammu & Kashmir'], 'पहाड़ी क्षेत्र हेतु।')]
  }),
  MOGRA: crop({
    hi: 'मोगरा (बेला)', en: 'Jasmine — Mogra (Arabian)', bot: 'Jasminum sambac', seasons: ['PERENNIAL'],
    seed: '~2,700 rooted cuttings per acre (1.2 × 1.2 m)', winHi: 'जून – सितम्बर (मानसून में); छँटाई: नवम्बर-दिसम्बर', winEn: 'Plant Jun – Sep; prune Nov – Dec',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM',
    rotHi: 'तमिलनाडु (मदुरै मल्ली — GI), कर्नाटक, उ.प्र.; मार्च–जुलाई में सबसे अधिक भाव।',
    npk: 'प्रति पौधा, हर साल: 60 g N : 120 g P : 120 g K', fertHi: 'प्रति पौधा प्रति वर्ष गोबर खाद 10 kg + यूरिया 130 g + SSP 750 g + MOP 200 g, दो भाग में (छँटाई के बाद व जून)।', minHi: 'जिंक सल्फेट 0.25% + फेरस सल्फेट 0.5% छिड़काव।',
    waterHi: 'गर्मी में 4–5 दिन पर; छँटाई के बाद 2 सप्ताह पानी रोकें।', dis: [d('कली छेदक', 'pest', 'ग्रसित कलियाँ तोड़ें; नीम सत्व 5%।'), d('जैस्मिन माइट / सफेद मक्खी', 'pest', 'घुलनशील सल्फर 2 g/लीटर; नीम तेल।'), WILT],
    vars: [v('Ramanathapuram Gundumalli', 'Traditional, TNAU recommended', 'Flowers from year 1', '30–40 (flowers)', ['GI_TAG', 'LOCAL_PREMIUM'], ['Tamil Nadu', 'Karnataka', 'Andhra Pradesh'], 'मदुरै मल्ली — सुगंध के लिए प्रसिद्ध।'),
      v('Arka Aradhana', 'ICAR-IIHR Bengaluru', 'Flowers from year 1', '30–35 (flowers)', ['HIGH_YIELD'], ['Karnataka', 'Tamil Nadu', 'Kerala'], 'सुगंधित, अधिक कलियाँ।')]
  }),
  CHAMELI: crop({
    hi: 'चमेली (जाई)', en: 'Jasmine — Chameli (Spanish)', bot: 'Jasminum grandiflorum', seasons: ['PERENNIAL'],
    seed: '~2,700 rooted cuttings per acre', winHi: 'जून – सितम्बर', winEn: 'June – September',
    soil: ['SANDY_LOAM', 'RED_LATERITIC'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'इत्र (कंक्रीट) उद्योग में माँग; बेल को सहारा दें।',
    npk: 'प्रति पौधा, हर साल: 100 g N : 150 g P : 100 g K', fertHi: 'प्रति पौधा गोबर खाद 10 kg + यूरिया 220 g + SSP 950 g + MOP 170 g, दो भाग में।', minHi: 'जिंक सल्फेट 0.25% छिड़काव।',
    waterHi: '5–7 दिन पर।', dis: [d('कली छेदक', 'pest', 'नीम सत्व 5%।'), d('पत्ती झुलसा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Arka Surabhi', 'ICAR-IIHR Bengaluru', 'Flowers from year 1', '25–30 (flowers)', ['HIGH_OIL'], ['Karnataka', 'Tamil Nadu', 'Uttar Pradesh'], 'इत्र हेतु।'), v('CO 1 (Pitchi)', 'TNAU Coimbatore', 'Flowers from year 1', '25–30 (flowers)', ['HIGH_YIELD'], ['Tamil Nadu', 'Kerala'], 'दक्षिण हेतु।')]
  }),
  JUHI: crop({
    hi: 'जूही (मुल्लै)', en: 'Jasmine — Juhi (Mullai)', bot: 'Jasminum auriculatum', seasons: ['PERENNIAL'],
    seed: '~4,000 rooted cuttings per acre', winHi: 'जून – सितम्बर', winEn: 'June – September',
    soil: ['SANDY_LOAM', 'RED_LATERITIC'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'तमिलनाडु में बरसात के मौसम का प्रमुख फूल।',
    npk: 'प्रति पौधा, हर साल: 100 g N : 150 g P : 100 g K', fertHi: 'प्रति पौधा गोबर खाद 10 kg + यूरिया 220 g + SSP 950 g + MOP 170 g।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '5–7 दिन पर।',
    dis: [d('कली छेदक', 'pest', 'नीम सत्व 5%।'), WILT], vars: [v('CO 1 Mullai', 'TNAU Coimbatore', 'Flowers from year 1', '30–40 (flowers)', ['HIGH_YIELD'], ['Tamil Nadu', 'Karnataka'], 'अधिक फूल।'), v('Parimullai', 'TNAU Coimbatore', 'Flowers from year 1', '25–30 (flowers)', ['LOCAL_PREMIUM'], ['Tamil Nadu'], 'सुगंधित।')]
  }),
  CHRYSANTHEMUM: crop({
    hi: 'गुलदाउदी (सेवंती)', en: 'Chrysanthemum (Sevanti)', bot: 'Chrysanthemum morifolium', seasons: ['RABI'],
    seed: '~18,000–22,000 rooted cuttings per acre', winHi: 'जून – जुलाई (कटिंग रोपाई); फूल: अक्टूबर – जनवरी', winEn: 'Plant cuttings Jun – Jul; flowers Oct – Jan',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'ALLUVIAL'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'MEDIUM',
    rotHi: 'छोटे दिन का पौधा — दशहरा-दिवाली पर अच्छा भाव; 2–3 बार पिंचिंग से अधिक शाखाएँ।',
    npk: '80 : 32 : 32', fertHi: 'रोपाई पर गोबर खाद 10 टन + DAP 70 kg + MOP 53 kg; यूरिया 140 kg तीन भाग में प्रति एकड़।', minHi: 'जिंक व आयरन 0.2% छिड़काव।',
    waterHi: '5–7 दिन पर; जलभराव न हो।', dis: [THRIPS_MITE, d('पत्ती धब्बा (सेप्टोरिया)', 'disease', 'मैंकोज़ेब 2.5 g/लीटर।'), WILT],
    vars: [v('Pusa Anmol', 'ICAR-IARI New Delhi', '100–110', '30–40 (flowers)', ['HIGH_YIELD'], ['Delhi', 'Uttar Pradesh', 'Haryana', 'Punjab'], 'पीला, गमला व खुले फूल।'),
      v('Arka Ravi', 'ICAR-IIHR Bengaluru', '100–110', '40–45 (flowers)', ['HIGH_YIELD'], ['Karnataka', 'Tamil Nadu', 'Maharashtra'], 'पीले खुले फूल।'),
      v('Pusa Kesari', 'ICAR-IARI New Delhi', '100–110', '30–35 (flowers)', ['EARLY'], ['Delhi', 'Uttar Pradesh', 'Rajasthan'], 'नारंगी।')]
  }),
  GERBERA: crop({
    hi: 'जरबेरा', en: 'Gerbera', bot: 'Gerbera jamesonii', seasons: ['PERENNIAL'],
    seed: '~24,000–26,000 tissue-culture plants per acre (polyhouse)', winHi: 'पॉलीहाउस: सितम्बर – नवम्बर या फरवरी – मार्च', winEn: 'Polyhouse: Sep – Nov or Feb – Mar',
    soil: ['SANDY_LOAM', 'RED_LATERITIC'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'ऊँचे बेड व पॉलीहाउस में; 2–3 साल फूल; NHM में पॉलीहाउस अनुदान।',
    npk: 'ड्रिप से: 10 : 15 : 20 g प्रति वर्ग मीटर, हर महीने', fertHi: 'बेड में गोबर खाद 25 टन/एकड़; फिर ड्रिप से 19:19:19 व पोटाश घुलनशील खाद साप्ताहिक (फूल पर K अधिक)।', minHi: 'कैल्शियम नाइट्रेट व बोरॉन ड्रिप से; आयरन कमी में चिलेटेड आयरन।',
    waterHi: 'ड्रिप से रोज़ 500–700 ml/पौधा।', dis: [d('जड़ व कॉलर सड़न (फाइटोफ्थोरा)', 'disease', 'ऊँचे बेड; ट्राइकोडर्मा; मेटालैक्सिल-मैंकोज़ेब से भिगोना।'), PM, THRIPS_MITE],
    vars: [v('Arka Krishika', 'ICAR-IIHR Bengaluru', 'Flowers from 3 months', '45–50 flowers/plant/year', ['HIGH_YIELD'], ['Karnataka', 'Maharashtra', 'Tamil Nadu'], 'सार्वजनिक संकर; ज़्यादातर किसान आयातित (लाइसेंस) किस्में भी लगाते हैं।'),
      v('Arka Nesara', 'ICAR-IIHR Bengaluru', 'Flowers from 3 months', '40–45 flowers/plant/year', ['HIGH_YIELD'], ['Karnataka', 'Maharashtra'], 'लाल फूल।')]
  }),
  CARNATION: crop({
    hi: 'कार्नेशन', en: 'Carnation', bot: 'Dianthus caryophyllus', seasons: ['PERENNIAL'],
    seed: '~80,000–100,000 rooted cuttings per acre (polyhouse)', winHi: 'पॉलीहाउस: सितम्बर – अक्टूबर (मैदान) • पहाड़: फरवरी – मार्च', winEn: 'Polyhouse: Sep – Oct (plains) • Hills: Feb – Mar',
    soil: ['SANDY_LOAM', 'HILL_ACIDIC'], ph: '6.0–6.8', water: 'IRRIGATED', drought: 'LOW', rotHi: 'ठंडी जलवायु (हिमाचल, पुणे, बेंगलुरु) के पॉलीहाउस में; जाल (नेटिंग) से सहारा।',
    npk: 'ड्रिप से: 20 : 10 : 20 g प्रति वर्ग मीटर, हर महीने', fertHi: 'बेड में गोबर खाद 25 टन/एकड़; ड्रिप से संतुलित घुलनशील NPK साप्ताहिक।', minHi: 'बोरॉन कमी से तना फटना — बोरॉन ड्रिप से।',
    waterHi: 'ड्रिप; पत्तियों पर पानी न लगे।', dis: [d('फ्यूज़ेरियम उकठा', 'disease', 'रोगमुक्त कटिंग; मिट्टी उपचार; ग्रसित पौधे हटाएं।'), THRIPS_MITE],
    vars: [v('Licensed imported cultivars', 'Private breeders (licensed)', 'Flowers from 4–5 months', '200–250 stems/m²/year', ['HIGH_YIELD'], ['Himachal Pradesh', 'Maharashtra', 'Karnataka'], 'सार्वजनिक किस्में कम — लाइसेंस वाले विश्वसनीय नर्सरी से पौध लें; YSPUHF नौणी से सलाह।')]
  }),
  GLADIOLUS: crop({
    hi: 'ग्लेडियोलस', en: 'Gladiolus', bot: 'Gladiolus hybridus', seasons: ['RABI'],
    seed: '~60,000–70,000 corms (3–5 cm) per acre', winHi: 'मैदान: सितम्बर अंत – नवम्बर (15-15 दिन पर लगाएं) • पहाड़: मार्च – मई', winEn: 'Plains: late Sep – Nov (stagger every 15 days) • Hills: Mar – May',
    soil: ['SANDY_LOAM', 'ALLUVIAL'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'कटे फूल; कंद (कॉर्म) बेचकर भी आय; मिट्टी चढ़ाएं ताकि डंडी न गिरे।',
    npk: '60 : 60 : 60', fertHi: 'रोपण पर गोबर खाद 10 टन + DAP 130 kg + MOP 100 kg; 3 व 6 पत्ती पर यूरिया 40-40 kg प्रति एकड़।', minHi: 'जिंक व आयरन 0.2% छिड़काव।',
    waterHi: '7–10 दिन पर; डंडी निकलते समय नमी ज़रूरी।', dis: [d('फ्यूज़ेरियम कंद सड़न', 'disease', 'कॉर्म उपचार कार्बेन्डाजिम 2 g/लीटर (30 मिनट); फसल चक्र।'), THRIPS_MITE],
    vars: [v('Pusa Suhagin', 'ICAR-IARI New Delhi', '80–90 (to spike)', '60–65 thousand spikes', ['HIGH_YIELD'], ['Delhi', 'Uttar Pradesh', 'Haryana', 'Punjab'], 'लाल; अधिक कंद।'),
      v('Arka Amar', 'ICAR-IIHR Bengaluru', '80–90 (to spike)', '55–60 thousand spikes', ['HIGH_YIELD'], ['Karnataka', 'Maharashtra', 'Tamil Nadu'], 'दक्षिण हेतु।'), v('Pusa Shubham', 'ICAR-IARI New Delhi', '85–95 (to spike)', '55–60 thousand spikes', ['LOCAL_PREMIUM'], ['Delhi', 'Uttar Pradesh', 'Uttarakhand'], 'सफेद।')]
  }),
  ORCHID: crop({
    hi: 'ऑर्किड (डेंड्रोबियम)', en: 'Orchid (Dendrobium)', bot: 'Dendrobium hybrids', seasons: ['PERENNIAL'],
    seed: '~40,000 plants per acre (shade-net benches)', winHi: 'फरवरी – अप्रैल या अगस्त – सितम्बर (शेड नेट में)', winEn: 'Feb – Apr or Aug – Sep (under shade net)',
    soil: ['HILL_ACIDIC', 'RED_LATERITIC'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'केरल, पूर्वोत्तर, सिक्किम; 50% शेड नेट, नारियल भूसी/कोयले में — मिट्टी में नहीं।',
    npk: 'पत्तियों पर छिड़काव: 20:20:20 का 2 g प्रति लीटर घोल, सप्ताह में दो बार', fertHi: 'पत्तियों पर 19:19:19 (2 g/लीटर) सप्ताह में दो बार; फूल पर 10:20:20।', minHi: 'आमतौर पर अलग ज़रूरत नहीं।',
    waterHi: 'रोज़ फव्वारा/मिस्ट; जड़ें सूखें पर गलें नहीं।', dis: [d('काला सड़न / कली सड़न', 'disease', 'हवा का आवागमन; मैंकोज़ेब 2 g/लीटर।'), d('घोंघे व थ्रिप्स', 'pest', 'हाथ से हटाएं; नीम तेल।')],
    vars: [v('Dendrobium Sonia type', 'Imported hybrids (licensed nurseries)', 'Flowers from year 2', '8–12 spikes/plant/year', ['HIGH_YIELD'], ['Kerala', 'Sikkim', 'Meghalaya', 'Karnataka'], 'ICAR-NRC Orchids (पाक्योंग) व KAU से पौध/सलाह।')]
  }),
  ANTHURIUM: crop({
    hi: 'एन्थूरियम', en: 'Anthurium', bot: 'Anthurium andraeanum', seasons: ['PERENNIAL'],
    seed: '~24,000 tissue-culture plants per acre (shade net)', winHi: 'फरवरी – मार्च या अगस्त – सितम्बर', winEn: 'Feb – Mar or Aug – Sep',
    soil: ['HILL_ACIDIC', 'RED_LATERITIC'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW', rotHi: '70–80% छाया व अधिक नमी — केरल, पूर्वोत्तर, कर्नाटक तट।',
    npk: 'पत्तियों पर छिड़काव: 19:19:19 का 2 g प्रति लीटर घोल, हर सप्ताह', fertHi: 'पत्तियों/मीडिया पर 19:19:19 (2 g/लीटर) साप्ताहिक; गोबर खाद व नारियल भूसी मीडिया।', minHi: 'आमतौर पर अलग ज़रूरत नहीं।',
    waterHi: 'मिस्ट/ड्रिप; नमी 70–80%।', dis: [d('जीवाणु झुलसा', 'disease', 'ग्रसित पत्ते हटाएं; कॉपर ऑक्सीक्लोराइड 2 g/लीटर; एंटीबायोटिक प्रयोग न करें।'), d('थ्रिप्स व स्केल', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [v('Licensed tissue-culture cultivars', 'Private / KAU tissue-culture labs', 'Flowers from year 1–2', '6–8 flowers/plant/year', ['HIGH_YIELD'], ['Kerala', 'Karnataka', 'Mizoram'], 'प्रमाणित TC पौधे ही लें।')]
  }),
  LILIUM: crop({
    hi: 'लिलियम (लिली)', en: 'Lilium (Asiatic / Oriental Lily)', bot: 'Lilium hybrids', seasons: ['RABI'],
    seed: '~1.6–2 lakh bulbs per acre (polyhouse)', winHi: 'मैदान: अक्टूबर – दिसम्बर • पहाड़: मार्च – मई', winEn: 'Plains: Oct – Dec • Hills: Mar – May',
    soil: ['SANDY_LOAM', 'HILL_ACIDIC'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'ठंडे बल्ब से 70–100 दिन में कटे फूल; हिमाचल, उत्तराखंड, कश्मीर, बेंगलुरु।',
    npk: '40 : 40 : 40', fertHi: 'बेड में गोबर खाद 20 टन/एकड़; रोपाई के 3 सप्ताह बाद कैल्शियम नाइट्रेट 1 g/लीटर साप्ताहिक।', minHi: 'आयरन कमी में चिलेटेड आयरन।',
    waterHi: 'नमी एकसार; बल्ब के पास पानी न ठहरे।', dis: [d('बोट्राइटिस (पत्ती झुलसा)', 'disease', 'हवा का आवागमन; अनुमत कवकनाशी।'), d('माहू', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [v('Licensed imported bulbs', 'Private bulb suppliers (Netherlands)', '70–100 (to flower)', '1.5–1.8 lakh stems', ['HIGH_YIELD'], ['Himachal Pradesh', 'Jammu & Kashmir', 'Uttarakhand', 'Karnataka'], 'CSIR-IHBT पालमपुर से तकनीकी सलाह।')]
  }),
  CROSSANDRA: crop({
    hi: 'अबोली (कनकाम्बरम)', en: 'Crossandra (Kanakambaram)', bot: 'Crossandra infundibuliformis', seasons: ['PERENNIAL'],
    seed: '~16,000 seedlings per acre', winHi: 'जून – जुलाई या सितम्बर – अक्टूबर', winEn: 'June – July or Sep – Oct',
    soil: ['RED_LATERITIC', 'SANDY_LOAM'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'तमिलनाडु, कर्नाटक, आंध्र — गजरे का नारंगी फूल; 2 साल फूल।',
    npk: '30 : 24 : 24', fertHi: 'रोपाई पर गोबर खाद 10 टन + DAP 52 kg + MOP 40 kg; हर 3 माह पर यूरिया 20 kg प्रति एकड़।', minHi: 'जिंक सल्फेट 0.25% छिड़काव।',
    waterHi: '5–7 दिन पर।', dis: [d('उकठा व जड़ गाँठ सूत्रकृमि', 'disease', 'नीम खली 100 kg/एकड़; ट्राइकोडर्मा; जल निकास।')],
    vars: [v('Arka Ambara', 'ICAR-IIHR Bengaluru', 'Flowers from 3 months', '20–24 (flowers)', ['HIGH_YIELD'], ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh'], 'नारंगी, बड़े फूल।'), v('Arka Kanaka', 'ICAR-IIHR Bengaluru', 'Flowers from 3 months', '18–22 (flowers)', ['HIGH_YIELD'], ['Karnataka', 'Tamil Nadu'], 'खुबानी रंग।')]
  }),
  CHINA_ASTER: cut({
    hi: 'एस्टर (चाइना एस्टर)', en: 'China Aster', bot: 'Callistephus chinensis', seed: '400–500 g nursery', winHi: 'मैदान: सितम्बर – अक्टूबर (पौध) • दक्षिण: पूरे वर्ष', winEn: 'Plains nursery: Sep – Oct • South: year-round',
    rotHi: 'कर्नाटक, महाराष्ट्र, बंगाल — माला व कटे फूल; 3–4 माह की फसल।', waterHi: '5–7 दिन पर।', dis: [d('उकठा (फ्यूज़ेरियम)', 'disease', 'बीज उपचार ट्राइकोडर्मा; फसल चक्र।'), d('माहू व थ्रिप्स', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [v('Arka Kamini', 'ICAR-IIHR Bengaluru', '100–110', '50–60 (flowers)', ['HIGH_YIELD'], ['Karnataka', 'Maharashtra', 'Tamil Nadu'], 'गुलाबी।'), v('Arka Poornima', 'ICAR-IIHR Bengaluru', '100–110', '45–55 (flowers)', ['HIGH_YIELD'], ['Karnataka', 'Maharashtra'], 'सफेद।')]
  }),
  GAILLARDIA: cut({
    hi: 'गेलार्डिया', en: 'Gaillardia', bot: 'Gaillardia pulchella', seed: '500–600 g nursery', winHi: 'जून – जुलाई या सितम्बर – अक्टूबर', winEn: 'June – July or Sep – Oct',
    drought: 'HIGH', rotHi: 'कम पानी व खराब मिट्टी में भी — कर्नाटक, आंध्र में माला हेतु।', waterHi: '7–10 दिन पर।', dis: [d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Arka Gold', 'ICAR-IIHR Bengaluru', '90–100', '50–60 (flowers)', ['HIGH_YIELD'], ['Karnataka', 'Andhra Pradesh', 'Tamil Nadu'], 'पीला।')]
  }),
  CELOSIA: cut({
    hi: 'मुर्गकेश (सेलोसिया)', en: 'Celosia (Cockscomb)', bot: 'Celosia cristata / plumosa', seed: '300–400 g', winHi: 'मार्च – अप्रैल व जून – जुलाई', winEn: 'March – April and June – July',
    seasons: ['KHARIF', 'ZAID'], rotHi: 'गर्मी-बरसात में माला व सजावट; सूखे फूल भी बिकते हैं।', waterHi: '5–7 दिन पर।', dis: [d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Local selections', 'Farmer selections', '90–100', '30–40 (flowers)', ['HARDY'], ['West Bengal', 'Karnataka', 'Uttar Pradesh'], 'प्रचलित लाल/पीली किस्में।')]
  }),
  GOMPHRENA: cut({
    hi: 'गोम्फ्रेना (बटन फूल)', en: 'Gomphrena (Globe Amaranth)', bot: 'Gomphrena globosa', seed: '600–800 g', winHi: 'फरवरी – मार्च व जून – जुलाई', winEn: 'Feb – Mar and Jun – Jul',
    seasons: ['KHARIF', 'ZAID'], drought: 'HIGH', rotHi: 'माला व सूखे फूल; गर्मी सहनशील।', waterHi: '7–10 दिन पर।', dis: [d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Local purple / white', 'Farmer selections', '90–110', '25–30 (flowers)', ['HARDY'], ['Tamil Nadu', 'Karnataka', 'West Bengal'], 'बैंगनी व सफेद।')]
  }),
  ZINNIA: cut({
    hi: 'ज़िनिया', en: 'Zinnia', bot: 'Zinnia elegans', seed: '1.5–2 kg (direct)', winHi: 'फरवरी – मार्च व जून – जुलाई', winEn: 'Feb – Mar and Jun – Jul', seasons: ['KHARIF', 'ZAID'],
    rotHi: 'गर्मी व बरसात का रंगीन फूल; कटे फूल व बगीचे।', waterHi: '5–7 दिन पर।', dis: [PM],
    vars: [v('Open-pollinated mixtures', 'Public / farmer seed', '70–80', '30–40 (flowers)', ['EARLY'], ['Uttar Pradesh', 'Maharashtra', 'Karnataka'], 'बीज बचा सकते हैं।')]
  }),
  DAHLIA: cut({
    hi: 'डहेलिया', en: 'Dahlia', bot: 'Dahlia variabilis', seed: '~16,000 tubers / cuttings per acre', winHi: 'मैदान: सितम्बर – अक्टूबर • पहाड़: मार्च – अप्रैल', winEn: 'Plains: Sep – Oct • Hills: Mar – Apr',
    rotHi: 'बड़े फूल — सजावट, गमले व प्रदर्शनी।', waterHi: '6–8 दिन पर।', dis: [PM, d('कंद सड़न', 'disease', 'कंद उपचार कार्बेन्डाजिम 2 g/लीटर।')],
    vars: [v('Pusa Sudarshan', 'ICAR-IARI New Delhi', '90–100', '—', ['LOCAL_PREMIUM'], ['Delhi', 'Uttar Pradesh', 'Himachal Pradesh'], 'बड़े फूल।')]
  }),
  LOTUS: crop({
    hi: 'कमल', en: 'Lotus', bot: 'Nelumbo nucifera', seasons: ['PERENNIAL'],
    seed: '~1,600 rhizome pieces per acre (pond)', winHi: 'फरवरी – अप्रैल (तालाब में प्रकंद रोपण)', winEn: 'Feb – Apr (plant rhizomes in ponds)',
    soil: ['CLAY_LOAM', 'ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'तालाब/जलभराव वाले खेत में — फूल, कमल ककड़ी (भसीड़ा) व मखाना-जैसी आय।',
    npk: '24 : 16 : 16', fertHi: 'तालाब की तली में गोबर खाद 8 टन + DAP 35 kg + MOP 27 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: '30–60 cm पानी लगातार।', dis: [d('माहू व पत्ती खाने वाली सुंडी', 'pest', 'नीम तेल 5 ml/लीटर; मछली पालन से कीट कम।')],
    vars: [v('Local pink / white', 'Traditional', 'Flowers from 3 months', '—', ['HARDY'], ['West Bengal', 'Bihar', 'Uttar Pradesh', 'Kerala', 'Tamil Nadu'], 'पूजा व सजावट।')]
  }),
  WATER_LILY: crop({
    hi: 'कुमुदिनी (वाटर लिली)', en: 'Water Lily', bot: 'Nymphaea spp.', seasons: ['PERENNIAL'],
    seed: '~1,600 rhizomes per acre (pond)', winHi: 'फरवरी – अप्रैल', winEn: 'February – April', soil: ['CLAY_LOAM', 'ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'तालाब में; पूजा व सजावटी जल उद्यान।', npk: '16 : 16 : 16', fertHi: 'तली में गोबर खाद 6 टन + DAP 35 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '30–90 cm पानी।',
    dis: [d('माहू', 'pest', 'नीम तेल 5 ml/लीटर।')], vars: [v('Local / tropical hybrids', 'Traditional', 'Flowers from 3 months', '—', ['HARDY'], ['West Bengal', 'Kerala', 'Assam'], 'सफेद, लाल, नीले।')]
  }),
  HIBISCUS: crop({
    hi: 'गुड़हल', en: 'Hibiscus', bot: 'Hibiscus rosa-sinensis', seasons: ['PERENNIAL'],
    seed: '~1,600 rooted cuttings per acre (1.5 × 1.5 m)', winHi: 'जून – सितम्बर', winEn: 'June – September', soil: ['SANDY_LOAM', 'RED_LATERITIC', 'ALLUVIAL'], ph: '6.0–7.5',
    water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'पूजा के फूल, बाड़ व हर्बल चाय (सूखी पंखुड़ियाँ)।',
    npk: 'प्रति पौधा, हर साल: 50 : 50 : 50 g', fertHi: 'प्रति पौधा गोबर खाद 5 kg + यूरिया 110 g + SSP 300 g + MOP 85 g, दो भाग में।', minHi: 'मैग्नीशियम सल्फेट 0.2% छिड़काव।', waterHi: '5–7 दिन पर।',
    dis: [d('मिलीबग', 'pest', 'नीम तेल 5 ml/लीटर; ग्रसित टहनियाँ काटें।'), d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Red single (local)', 'Traditional', 'Flowers from 6 months', '—', ['HARDY'], ['Kerala', 'Tamil Nadu', 'West Bengal', 'Maharashtra'], 'पूजा हेतु लाल गुड़हल।')]
  }),
  NERIUM: crop({
    hi: 'कनेर', en: 'Nerium (Kaner, Arali)', bot: 'Nerium oleander', seasons: ['PERENNIAL'],
    seed: '~1,600 rooted cuttings per acre', winHi: 'जून – सितम्बर', winEn: 'June – September', soil: ['SANDY_LOAM', 'RED_LATERITIC', 'SANDY_ARID'], ph: '6.0–8.0',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'तमिलनाडु में माला हेतु (अरली); पौधा ज़हरीला — पशुओं को न खाने दें।',
    npk: 'प्रति पौधा, हर साल: 50 : 50 : 50 g', fertHi: 'प्रति पौधा गोबर खाद 5 kg + यूरिया 110 g + SSP 300 g + MOP 85 g।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'गर्मी में 10 दिन पर।',
    dis: [d('माहू व स्केल', 'pest', 'नीम तेल 5 ml/लीटर।')], vars: [v('Pink / red double', 'Traditional, TNAU recommended', 'Flowers from year 1', '—', ['HARDY'], ['Tamil Nadu', 'Karnataka', 'Andhra Pradesh'], 'माला हेतु।')]
  }),
  GOLDENROD: cut({
    hi: 'गोल्डन रॉड (सॉलिडागो)', en: 'Golden Rod (Solidago)', bot: 'Solidago canadensis', seasons: ['PERENNIAL'], seed: '~40,000 suckers per acre', winHi: 'फरवरी – मार्च या जून – जुलाई', winEn: 'Feb – Mar or Jun – Jul',
    rotHi: 'गुलदस्ते का पीला भराव फूल (फिलर); पश्चिम बंगाल, कर्नाटक।', waterHi: '5–7 दिन पर।', dis: [d('रतुआ', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Local selections', 'Farmer selections', 'Spikes from 3–4 months', '—', ['HIGH_YIELD'], ['West Bengal', 'Karnataka', 'Maharashtra'], 'कटे फूल।')]
  }),
  GYPSOPHILA: cut({
    hi: 'जिप्सोफिला (बेबी ब्रेथ)', en: 'Gypsophila (Baby’s Breath)', bot: 'Gypsophila paniculata', seasons: ['RABI'], seed: '~40,000 cuttings per acre', winHi: 'अक्टूबर – नवम्बर (मैदान) • मार्च – अप्रैल (पहाड़)', winEn: 'Oct – Nov (plains) • Mar – Apr (hills)',
    soil: ['SANDY_LOAM', 'HILL_ACIDIC'], rotHi: 'गुलदस्ते का सफेद भराव फूल; लंबे दिन से फूल — पॉलीहाउस में रोशनी।', waterHi: 'ड्रिप; जलभराव न हो।', dis: [WILT],
    vars: [v('Licensed cultivars', 'Private breeders (licensed)', '100–120', '—', ['HIGH_YIELD'], ['Himachal Pradesh', 'Maharashtra', 'Karnataka'], 'ठंडे क्षेत्र।')]
  }),
  BIRD_OF_PARADISE: crop({
    hi: 'बर्ड ऑफ पैराडाइज़', en: 'Bird of Paradise', bot: 'Strelitzia reginae', seasons: ['PERENNIAL'],
    seed: '~1,000–1,200 suckers per acre', winHi: 'फरवरी – मार्च या जुलाई – अगस्त', winEn: 'Feb – Mar or Jul – Aug', soil: ['SANDY_LOAM', 'RED_LATERITIC'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'MEDIUM',
    rotHi: 'महँगा कटा फूल; 3–4 साल में फूल शुरू, फिर 15+ साल।', npk: '40 : 40 : 40', fertHi: 'प्रति पौधा गोबर खाद 10 kg; वर्ष में दो बार 15:15:15 मिश्रण 200 g।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '7–10 दिन पर।',
    dis: [d('स्केल व मिलीबग', 'pest', 'नीम तेल 5 ml/लीटर।')], vars: [v('Strelitzia reginae (orange)', 'Introduced', 'Flowers from year 3–4', '—', ['LONG_SHELF_LIFE'], ['Karnataka', 'Maharashtra', 'Kerala'], 'लंबे समय टिकने वाला फूल।')]
  })
};
