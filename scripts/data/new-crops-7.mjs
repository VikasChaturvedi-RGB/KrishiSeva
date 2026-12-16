// New almanac crops, batch 7: exotic fruits now grown commercially in India.
// Sources: ICAR-CIAH Bikaner, ICAR-IIHR, ICAR-CITH Srinagar, ICAR-NRC (Pomegranate, Litchi), KAU, TNAU, SKUAST,
// YSPUHF Nauni, NHB "exotic fruits" guidance, MIDH. Doses per plant/tree unless stated.
import { crop, v, d } from './crop-helpers.mjs';

const FRUITFLY = d('फल मक्खी', 'pest', 'मिथाइल यूजीनॉल ट्रैप 4–6/एकड़; गिरे फल गड्ढे में दबाएं।');
const ROOTROT = d('जड़ सड़न (फाइटोफ्थोरा)', 'disease', 'ऊँची मेड़/जल निकास; ट्राइकोडर्मा मिली गोबर खाद; पौधे के पास पानी न ठहरे।');
const pub = (name, by, dur, yld, traits, states, note) => v(name, by, dur, yld, traits, states, note);

export default {
  DRAGON_FRUIT: crop({
    hi: 'ड्रैगन फ्रूट (कमलम)', en: 'Dragon Fruit (Kamalam)', bot: 'Selenicereus undatus / costaricensis', seasons: ['PERENNIAL'],
    seed: '~1,800–2,000 cuttings on ~450–500 posts per acre', winHi: 'फरवरी – अप्रैल या जुलाई – सितम्बर', winEn: 'Feb – Apr or Jul – Sep',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'SANDY_ARID', 'MEDIUM_BLACK'], ph: '5.5–7.5', water: 'LIMITED_IRRIGATION', drought: 'HIGH',
    rotHi: 'कम पानी में अधिक आय — गुजरात, महाराष्ट्र, कर्नाटक, राजस्थान; MIDH में खंभे-पौध अनुदान।',
    npk: 'प्रति खंभा, हर साल: 100 : 50 : 100 g (दूसरे साल से)', fertHi: 'प्रति खंभा गोबर खाद 10–15 kg; वर्ष में 3–4 बार 19:19:19 या यूरिया+SSP+MOP थोड़ा-थोड़ा (फूल पर पोटाश अधिक)।', minHi: 'मैग्नीशियम सल्फेट 0.5% छिड़काव।',
    waterHi: 'ड्रिप; फूल-फल (जून–नवम्बर) में नियमित, सर्दी में कम।', dis: [d('तना सड़न व कैंकर', 'disease', 'ग्रसित भाग काटें; कॉपर ऑक्सीक्लोराइड 3 g/लीटर; जल निकास।'), d('चींटी, मिलीबग व पक्षी', 'pest', 'नीम तेल; फल पर जाली/थैली।')],
    vars: [pub('Red flesh (Selenicereus costaricensis)', 'ICAR-CIAH / IIHR evaluated selections', 'Fruits from year 2', '40–60', ['HIGH_YIELD', 'LOCAL_PREMIUM'], ['Gujarat', 'Maharashtra', 'Karnataka', 'Rajasthan', 'Telangana'], 'लाल गूदा — बाज़ार में अधिक भाव।'),
      pub('White flesh (Selenicereus undatus)', 'Introduced', 'Fruits from year 2', '50–70', ['HARDY'], ['Gujarat', 'Maharashtra', 'West Bengal', 'Andhra Pradesh'], 'सफेद गूदा — अधिक उपज, कम भाव।')]
  }),
  AVOCADO: crop({
    hi: 'एवोकाडो (बटर फ्रूट)', en: 'Avocado (Butter Fruit)', bot: 'Persea americana', seasons: ['PERENNIAL'],
    seed: '~110 grafts per acre (6 × 6 m)', winHi: 'जून – अगस्त (मानसून)', winEn: 'June – August (monsoon)',
    soil: ['RED_LATERITIC', 'HILL_ACIDIC', 'SANDY_LOAM'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'कर्नाटक (कूर्ग, चिकमगलूर), तमिलनाडु (नीलगिरि), केरल, सिक्किम; जलभराव बिल्कुल न सहे।',
    npk: 'प्रति पेड़, हर साल (5 साल से पुराने पेड़): 500 g N : 250 g P : 500 g K', fertHi: 'प्रति पेड़ गोबर खाद 30 kg + यूरिया 1.1 kg + SSP 1.5 kg + MOP 850 g, दो भाग में।', minHi: 'जिंक व बोरॉन छिड़काव फूल से पहले।',
    waterHi: 'ड्रिप; जड़ के पास नमी पर जलभराव नहीं।', dis: [ROOTROT, d('एन्थ्रेक्नोज़', 'disease', 'फल बनने पर कॉपर ऑक्सीक्लोराइड 3 g/लीटर।')],
    vars: [pub('Arka Supreme', 'ICAR-IIHR Bengaluru', 'Fruits from year 4–5 (grafted)', '—', ['HIGH_YIELD'], ['Karnataka', 'Tamil Nadu', 'Kerala'], 'IIHR चयन।'),
      pub('Hass', 'Introduced (licensed nurseries)', 'Fruits from year 3–4', '—', ['EXPORT_GRADE'], ['Karnataka', 'Maharashtra', 'Sikkim'], 'शहरों में अधिक माँग।')]
  }),
  KIWI: crop({
    hi: 'कीवी', en: 'Kiwifruit', bot: 'Actinidia deliciosa', seasons: ['PERENNIAL'],
    seed: '~170–270 vines per acre (1 male : 8 female) on T-bar / pergola', winHi: 'जनवरी – फरवरी (सुप्तावस्था में)', winEn: 'January – February (dormancy)',
    soil: ['HILL_ACIDIC', 'SANDY_LOAM'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'अरुणाचल (ज़ीरो), हिमाचल, नागालैंड, सिक्किम, उत्तराखंड — 900–2000 m ऊँचाई; नर-मादा दोनों पौधे ज़रूरी।',
    npk: 'प्रति बेल, हर साल (5 साल से पुरानी बेलें): 500 g N : 250 g P : 500 g K', fertHi: 'प्रति बेल गोबर खाद 30 kg + यूरिया 1.1 kg + SSP 1.5 kg + MOP 850 g — फरवरी व मई।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'गर्मी में 7–10 दिन पर; ड्रिप।', dis: [ROOTROT, d('बोट्राइटिस फल सड़न', 'disease', 'हवा का आवागमन; छँटाई।')],
    vars: [pub('Allison', 'Introduced, YSPUHF recommended', 'Fruits from year 4–5', '—', ['HIGH_YIELD', 'HILL_ADAPTED'], ['Himachal Pradesh', 'Arunachal Pradesh', 'Sikkim', 'Nagaland'], 'सबसे प्रचलित; परागणकर्ता: Tomuri (नर)।'),
      pub('Hayward', 'Introduced', 'Fruits from year 4–5', '—', ['LONG_STORAGE'], ['Himachal Pradesh', 'Uttarakhand', 'Jammu & Kashmir'], 'बड़े फल, लंबा भंडारण।')]
  }),
  PASSION_FRUIT: crop({
    hi: 'पैशन फ्रूट (कृष्णफल)', en: 'Passion Fruit', bot: 'Passiflora edulis', seasons: ['PERENNIAL'],
    seed: '~400–650 vines per acre on trellis', winHi: 'मई – जून या सितम्बर – अक्टूबर', winEn: 'May – Jun or Sep – Oct',
    soil: ['HILL_ACIDIC', 'RED_LATERITIC', 'SANDY_LOAM'], ph: '5.5–7.0', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'पूर्वोत्तर (मिज़ोरम, मणिपुर, नागालैंड), केरल, कर्नाटक; रस उद्योग की माँग।',
    npk: 'प्रति बेल, हर साल: 110 : 60 : 140 g', fertHi: 'प्रति बेल गोबर खाद 10 kg + यूरिया 240 g + SSP 375 g + MOP 230 g, 2–3 भाग में।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '7–10 दिन पर।',
    dis: [d('वुडीनेस वायरस', 'disease', 'रोगमुक्त पौध; माहू नियंत्रण; ग्रसित बेल हटाएं।'), FRUITFLY],
    vars: [pub('Kaveri (hybrid)', 'ICAR-IIHR (Chettalli)', 'Fruits from 8–10 months', '40–60', ['HYBRID', 'HIGH_YIELD'], ['Karnataka', 'Kerala', 'Tamil Nadu'], 'बैंगनी-पीला संकर।'), pub('Purple (local)', 'Traditional', 'Fruits from 10–12 months', '30–40', ['HILL_ADAPTED'], ['Mizoram', 'Manipur', 'Nagaland', 'Sikkim'], 'पहाड़ी क्षेत्र।')]
  }),
  BLUEBERRY: crop({
    hi: 'ब्लूबेरी', en: 'Blueberry', bot: 'Vaccinium corymbosum (low-chill types)', seasons: ['PERENNIAL'],
    seed: '~1,600–2,000 plants per acre (beds / pots)', winHi: 'फरवरी – मार्च या सितम्बर – अक्टूबर', winEn: 'Feb – Mar or Sep – Oct',
    soil: ['HILL_ACIDIC', 'SANDY_LOAM'], ph: '4.5–5.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'बहुत अम्लीय मिट्टी चाहिए — कोकोपीट/पाइन बार्क में; नई फसल, उच्च लागत।',
    npk: 'ड्रिप से थोड़ी-थोड़ी मात्रा (अमोनियम वाली खाद)', fertHi: 'अमोनियम सल्फेट रूप में नाइट्रोजन, ड्रिप से थोड़ा-थोड़ा; यूरिया/नाइट्रेट व चूना न डालें।', minHi: 'आयरन कमी (पीलापन) में चिलेटेड आयरन; pH 5 के आसपास रखें।',
    waterHi: 'ड्रिप; मीडिया नम रहे।', dis: [d('जड़ सड़न व पत्ती पीलापन', 'disease', 'pH व जल निकास ठीक रखें।'), d('पक्षी', 'pest', 'फल पर जाली।')],
    vars: [pub('Low-chill southern highbush (licensed)', 'Private / imported', 'Fruits from year 2', '—', ['HIGH_YIELD'], ['Maharashtra', 'Karnataka', 'Himachal Pradesh', 'Meghalaya'], 'प्रायोगिक/व्यावसायिक; KVK से पहले सलाह लें।')]
  }),
  MANGOSTEEN: crop({
    hi: 'मैंगोस्टीन', en: 'Mangosteen', bot: 'Garcinia mangostana', seasons: ['PERENNIAL'],
    seed: '~60–70 plants per acre (8 × 8 m)', winHi: 'जून – अगस्त', winEn: 'June – August', soil: ['RED_LATERITIC', 'CLAY_LOAM'], ph: '5.0–6.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'केरल, तमिलनाडु (कल्लार-बर्लियार), कर्नाटक तट — नम छायादार जलवायु; 8–10 साल में फल; नारियल-सुपारी बाग़ में अंतरफसल।',
    npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 500 : 250 : 500 g', fertHi: 'प्रति पेड़ गोबर खाद 30 kg + यूरिया 1.1 kg + SSP 1.5 kg + MOP 850 g।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'गर्मी में सिंचाई; छोटे पौधों को छाया।',
    dis: [d('फल में पीला रस (गैंबोज)', 'disease', 'एकसार सिंचाई; कैल्शियम-बोरॉन।')], vars: [pub('Local (Kerala)', 'Traditional, KAU recommended', 'Fruits from year 8–10', '—', ['LOCAL_PREMIUM'], ['Kerala', 'Tamil Nadu', 'Karnataka'], 'फलों की रानी — उच्च भाव।')]
  }),
  RAMBUTAN: crop({
    hi: 'रामबुतान', en: 'Rambutan', bot: 'Nephelium lappaceum', seasons: ['PERENNIAL'],
    seed: '~60–70 budded plants per acre', winHi: 'जून – अगस्त', winEn: 'June – August', soil: ['RED_LATERITIC', 'CLAY_LOAM'], ph: '5.0–6.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'केरल, कर्नाटक तट, तमिलनाडु — गर्म-नम; बडेड पौधे 3–4 साल में फल।', npk: 'प्रति पेड़, हर साल (5 साल से पुराने पेड़): 400 : 200 : 400 g', fertHi: 'प्रति पेड़ गोबर खाद 25 kg + यूरिया 900 g + SSP 1.25 kg + MOP 700 g।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'फूल-फल पर (जनवरी–मई) नियमित सिंचाई।', dis: [d('फल छेदक व चमगादड़/पक्षी', 'pest', 'फल गुच्छों पर जाली।')], vars: [pub('N 18 / local budded', 'KAU-evaluated introductions', 'Fruits from year 3–4', '—', ['HIGH_YIELD'], ['Kerala', 'Karnataka'], 'बडेड पौधे ही लें (बीज के पौधे देर से व नर हो सकते हैं)।')]
  }),
  PERSIMMON: crop({
    hi: 'जापानी फल (परसिमन)', en: 'Persimmon (Japani Phal)', bot: 'Diospyros kaki', seasons: ['PERENNIAL'],
    seed: '~110 grafts per acre (6 × 6 m)', winHi: 'जनवरी – फरवरी (सुप्तावस्था)', winEn: 'January – February (dormancy)', soil: ['HILL_ACIDIC', 'SANDY_LOAM'], ph: '6.0–7.0', water: 'RAINFED_OK', drought: 'MEDIUM',
    rotHi: 'हिमाचल, उत्तराखंड, जम्मू-कश्मीर, नीलगिरि; सेब से कम देखभाल।', npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 500 : 250 : 500 g', fertHi: 'प्रति पेड़ गोबर खाद 40 kg + यूरिया 1.1 kg + SSP 1.5 kg + MOP 850 g — फरवरी में।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'वर्षा आधारित; फल विकास पर सूखा हो तो सिंचाई।', dis: [d('फल झड़ना', 'disease', 'संतुलित खाद व सिंचाई; परागणकर्ता पेड़।')], vars: [pub('Fuyu', 'Introduced, YSPUHF recommended', 'Fruits from year 4–5', '—', ['LOCAL_PREMIUM'], ['Himachal Pradesh', 'Uttarakhand', 'Jammu & Kashmir'], 'बिना कसैलेपन वाला।'), pub('Hachiya', 'Introduced', 'Fruits from year 4–5', '—', ['HIGH_YIELD'], ['Himachal Pradesh', 'Tamil Nadu'], 'पकाकर खाएं (कसैला)।')]
  }),
  FIG: crop({
    hi: 'अंजीर', en: 'Fig (Anjeer)', bot: 'Ficus carica', seasons: ['PERENNIAL'],
    seed: '~270–400 plants per acre', winHi: 'जुलाई – सितम्बर (या फरवरी)', winEn: 'Jul – Sep (or Feb)', soil: ['MEDIUM_BLACK', 'SANDY_LOAM', 'RED_LATERITIC'], ph: '6.0–8.0', water: 'LIMITED_IRRIGATION', drought: 'HIGH',
    rotHi: 'पुणे (पुरंदर अंजीर — GI), कर्नाटक, गुजरात, राजस्थान; छँटाई से बहार नियंत्रण।', npk: 'प्रति पौधा, हर साल: 250 : 125 : 250 g', fertHi: 'प्रति पौधा गोबर खाद 20 kg + यूरिया 550 g + SSP 800 g + MOP 420 g — छँटाई के बाद।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'फल विकास में 7–10 दिन पर; पकते समय कम।', dis: [d('अंजीर रतुआ', 'disease', 'मैंकोज़ेब 2.5 g/लीटर।'), d('तना छेदक', 'pest', 'छेद साफ कर उपचार।')],
    vars: [pub('Poona Fig (Purandar)', 'Traditional, MPKV recommended', 'Fruits from year 2', '—', ['GI_TAG', 'LOCAL_PREMIUM'], ['Maharashtra', 'Karnataka'], 'पुरंदर अंजीर — GI टैग।'), pub('Dinkar', 'MPKV Rahuri', 'Fruits from year 2', '—', ['HIGH_YIELD'], ['Maharashtra', 'Gujarat'], 'बड़े फल।')]
  }),
  DATE_PALM: crop({
    hi: 'खजूर', en: 'Date Palm', bot: 'Phoenix dactylifera', seasons: ['PERENNIAL'],
    seed: '~60 tissue-culture plants per acre (8 × 8 m; 1 male : 20 female)', winHi: 'फरवरी – मार्च या अगस्त – सितम्बर', winEn: 'Feb – Mar or Aug – Sep', soil: ['SANDY_ARID', 'SANDY_LOAM', 'SALINE_SODIC'], ph: '7.0–8.5', water: 'IRRIGATED', drought: 'HIGH',
    rotHi: 'कच्छ (गुजरात) व पश्चिमी राजस्थान; लवणीय पानी सह लेता है; बारिश से पहले (जून-जुलाई) डोका अवस्था में तोड़ें।', npk: 'प्रति ताड़ पेड़, हर साल: 600 : 300 : 600 g', fertHi: 'प्रति पेड़ गोबर खाद 40–50 kg + यूरिया 1.3 kg + SSP 1.9 kg + MOP 1 kg, दो भाग में।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'गर्मी में ड्रिप से नियमित; परागण हाथ से (मादा फूल पर नर पराग)।', dis: [d('लाल ताड़ घुन / गैंडा भृंग', 'pest', 'फेरोमोन ट्रैप; ग्रसित भाग साफ करें।')],
    vars: [pub('Barhee (TC)', 'Introduced; SDAU / RAU tissue-culture labs', 'Fruits from year 3–4', '—', ['HIGH_YIELD'], ['Gujarat', 'Rajasthan'], 'डोका (पीले कच्चे) अवस्था में मीठा।'), pub('Medjool (TC)', 'Introduced', 'Fruits from year 4–5', '—', ['EXPORT_GRADE'], ['Rajasthan', 'Gujarat'], 'सूखे खजूर।')]
  }),
  STAR_FRUIT: crop({
    hi: 'कमरख (स्टार फ्रूट)', en: 'Star Fruit (Kamrakh)', bot: 'Averrhoa carambola', seasons: ['PERENNIAL'],
    seed: '~110 plants per acre', winHi: 'जून – अगस्त', winEn: 'June – August', soil: ['RED_LATERITIC', 'ALLUVIAL', 'SANDY_LOAM'], ph: '5.5–7.0', water: 'IRRIGATED', drought: 'MEDIUM',
    rotHi: 'केरल, बंगाल, असम, कर्नाटक; साल में 2–3 बार फल।', npk: 'प्रति पेड़, हर साल (5 साल से पुराने पेड़): 300 : 150 : 300 g', fertHi: 'प्रति पेड़ गोबर खाद 20 kg + यूरिया 650 g + SSP 950 g + MOP 500 g।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '7–10 दिन पर।',
    dis: [FRUITFLY], vars: [pub('Sweet local', 'Traditional', 'Fruits from year 3', '—', ['HARDY'], ['Kerala', 'West Bengal', 'Assam', 'Karnataka'], 'मीठी किस्में चुनें।')]
  }),
  LONGAN: crop({
    hi: 'लोंगन', en: 'Longan', bot: 'Dimocarpus longan', seasons: ['PERENNIAL'],
    seed: '~40–60 air-layers per acre', winHi: 'जुलाई – सितम्बर', winEn: 'July – September', soil: ['ALLUVIAL', 'SANDY_LOAM', 'TERAI_ALLUVIAL'], ph: '5.5–7.0', water: 'IRRIGATED', drought: 'MEDIUM',
    rotHi: 'लीची जैसी देखभाल — बिहार, बंगाल; लीची के बाद पकता है (अगस्त)।', npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 500 : 250 : 500 g', fertHi: 'प्रति पेड़ गोबर खाद 40 kg + यूरिया 1.1 kg + SSP 1.5 kg + MOP 850 g।', minHi: 'बोरॉन छिड़काव।', waterHi: 'फल विकास में नियमित।',
    dis: [d('फल छेदक', 'pest', 'NRC Litchi सलाह अनुसार।')], vars: [pub('Local selections', 'ICAR-NRC Litchi evaluated', 'Fruits from year 5–6', '—', ['HIGH_YIELD'], ['Bihar', 'West Bengal'], 'प्रायोगिक/सीमित क्षेत्र।')]
  }),
  RASPBERRY: crop({
    hi: 'रसभरी (रास्पबेरी)', en: 'Raspberry', bot: 'Rubus idaeus', seasons: ['PERENNIAL'],
    seed: '~2,500 plants per acre (rows with trellis)', winHi: 'फरवरी – मार्च (पहाड़)', winEn: 'February – March (hills)', soil: ['HILL_ACIDIC', 'SANDY_LOAM'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'ठंडे पहाड़ — हिमाचल, उत्तराखंड, नीलगिरि; फल नाज़ुक — पास के बाज़ार/प्रसंस्करण।', npk: '40 : 24 : 40', fertHi: 'गोबर खाद 8 टन + DAP 52 kg + MOP 53 kg; वसंत में यूरिया 35 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'फल पर नियमित।',
    dis: [d('ग्रे मोल्ड', 'disease', 'हवा का आवागमन; पके फल रोज़ तोड़ें।')], vars: [pub('Licensed / introduced', 'YSPUHF Nauni evaluated', 'Fruits from year 2', '—', ['HILL_ADAPTED'], ['Himachal Pradesh', 'Uttarakhand', 'Tamil Nadu'], 'प्रायोगिक।')]
  }),
  CAPE_GOOSEBERRY: crop({
    hi: 'रसभरी (केप गूज़बेरी)', en: 'Cape Gooseberry (Rasbhari)', bot: 'Physalis peruviana', seasons: ['RABI'],
    seed: '~100–150 g seed (nursery)', winHi: 'पौध: सितम्बर – अक्टूबर, रोपाई: अक्टूबर – नवम्बर', winEn: 'Nursery Sep – Oct, transplant Oct – Nov', soil: ['SANDY_LOAM', 'ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM',
    rotHi: 'उ.प्र., बिहार, बंगाल, पंजाब — सर्दी-बसंत का फल; कम लागत।', npk: '24 : 24 : 24', fertHi: 'गोबर खाद 6 टन + DAP 52 kg + MOP 40 kg; 30 दिन पर यूरिया 20 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '8–10 दिन पर।',
    dis: [d('माहू व सफेद मक्खी', 'pest', 'नीम तेल 5 ml/लीटर; पीले ट्रैप।')], vars: [pub('Local / Pusa selections', 'Public seed', '120–150', '30–40', ['HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'West Bengal', 'Punjab'], 'जैम व ताज़ा फल।')]
  }),
  OLIVE: crop({
    hi: 'जैतून', en: 'Olive', bot: 'Olea europaea', seasons: ['PERENNIAL'],
    seed: '~110–270 plants per acre', winHi: 'जुलाई – अगस्त या फरवरी', winEn: 'Jul – Aug or Feb', soil: ['SANDY_LOAM', 'SANDY_ARID', 'HILL_ACIDIC'], ph: '6.5–8.0', water: 'LIMITED_IRRIGATION', drought: 'HIGH',
    rotHi: 'राजस्थान (ओलिव मिशन) व हिमाचल-कश्मीर में प्रयोग; अच्छी फलन हेतु सर्दी की ठंड ज़रूरी।', npk: 'प्रति पेड़, हर साल: 400 : 200 : 400 g', fertHi: 'प्रति पेड़ गोबर खाद 25 kg + यूरिया 900 g + SSP 1.25 kg + MOP 700 g।', minHi: 'बोरॉन छिड़काव फूल से पहले।',
    waterHi: 'ड्रिप; फल विकास में नियमित।', dis: [d('ऑलिव नॉट / पत्ती धब्बा', 'disease', 'कॉपर ऑक्सीक्लोराइड 3 g/लीटर।')], vars: [pub('Barnea / Arbequina', 'Introduced (Rajasthan Olive Cultivation Ltd.)', 'Fruits from year 4', '—', ['HIGH_OIL'], ['Rajasthan', 'Himachal Pradesh', 'Jammu & Kashmir'], 'तेल व अचार हेतु।')]
  })
};
