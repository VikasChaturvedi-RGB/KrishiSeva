// New almanac crops, batch 4: fruit crops.
// Sources: ICAR-CISH Lucknow, ICAR-CCRI Nagpur, ICAR-NRC Grapes / Pomegranate / Litchi, ICAR-CITH, ICAR-IIHR,
// ICAR-CIAH Bikaner, NHB crop guides, SAU packages of practice. Doses are per tree/plant unless stated.
import { crop, v, d } from './crop-helpers.mjs';

const FRUITFLY = d('फल मक्खी', 'pest', 'मिथाइल यूजीनॉल ट्रैप 4–6/एकड़; गिरे फल इकट्ठा कर गड्ढे में दबाएं।');
const MEALY = d('मिलीबग', 'pest', 'तने पर चिपचिपी पट्टी (दिसम्बर-जनवरी); गुड़ाई; अधिक पर नीम तेल।');

export default {
  MANGO: crop({
    hi: 'आम', en: 'Mango', bot: 'Mangifera indica', seasons: ['PERENNIAL'],
    seed: '40 grafts per acre (10 × 10 m); high density 160 (5 × 5 m)', winHi: 'जुलाई – अगस्त (मानसून में कलमी पौधे)', winEn: 'July – August (grafts in monsoon)',
    soil: ['ALLUVIAL', 'RED_LATERITIC', 'SANDY_LOAM', 'MEDIUM_BLACK'], ph: '5.5–7.5', water: 'RAINFED_OK', drought: 'MEDIUM',
    rotHi: 'पहले 4–5 साल बीच में दलहन/सब्जी अंतरफसल; पुराने बाग़ों का जीर्णोद्धार (कटाई-छँटाई) करें।',
    npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 1 kg N : 0.5 kg P : 1 kg K', fertHi: 'प्रति पेड़ (10 वर्ष+): गोबर खाद 50 kg + यूरिया 2.2 kg + SSP 3 kg + MOP 1.7 kg — फल तोड़ने के बाद (जून-जुलाई) व आधा सितम्बर में।',
    minHi: 'बोरेक्स 0.2% व जिंक सल्फेट 0.5% फूल से पहले — फल झड़ना कम।', waterHi: 'फल बनने से पकने तक 10–15 दिन पर; फूल आने से 2–3 माह पहले सिंचाई बंद।',
    dis: [d('आम का भुनगा (हॉपर)', 'pest', 'बौर निकलते ही इमिडाक्लोप्रिड 17.8 SL 0.3 ml/लीटर; फूल खुलने पर छिड़काव न करें (मधुमक्खी)।'),
      d('खर्रा (पाउडरी मिल्ड्यू)', 'disease', 'बौर पर घुलनशील सल्फर 2 g/लीटर या हेक्साकोनाजोल 1 ml/लीटर।'), MEALY, FRUITFLY],
    vars: [v('Amrapali', 'ICAR-IARI New Delhi', 'Bearing from year 3–4', '60–80', ['DWARF', 'HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'Delhi', 'Maharashtra', 'Madhya Pradesh'], 'बौनी — सघन बागवानी; हर साल फल।'),
      v('Dashehari', 'Traditional (Malihabad), CISH recommended', 'Bearing from year 5', '40–60', ['GI_TAG', 'LOCAL_PREMIUM'], ['Uttar Pradesh', 'Uttarakhand', 'Bihar', 'Haryana'], 'मलिहाबादी दशहरी — GI टैग।'),
      v('Alphonso (Hapus)', 'Traditional (Konkan), Dr. BSKKV recommended', 'Bearing from year 5', '30–40', ['GI_TAG', 'EXPORT_GRADE'], ['Maharashtra', 'Goa', 'Karnataka'], 'निर्यात माँग; एकांतर फलन।'),
      v('Arka Puneet', 'ICAR-IIHR Bengaluru', 'Bearing from year 4', '50–60', ['HIGH_YIELD'], ['Karnataka', 'Andhra Pradesh', 'Tamil Nadu'], 'हर साल फल; रंगीन।')]
  }),
  MANDARIN: crop({
    hi: 'संतरा', en: 'Mandarin (Santra)', bot: 'Citrus reticulata', seasons: ['PERENNIAL'],
    seed: '110 plants per acre (6 × 6 m)', winHi: 'जुलाई – अगस्त (मानसून में)', winEn: 'July – August (monsoon)',
    soil: ['MEDIUM_BLACK', 'BLACK_COTTON', 'SANDY_LOAM', 'HILL_ACIDIC'], ph: '5.5–7.5', water: 'IRRIGATED', drought: 'MEDIUM',
    rotHi: 'नागपुर (विदर्भ), मध्य प्रदेश (आगर-मालवा), राजस्थान (झालावाड़) प्रमुख; जड़ के पास पानी न ठहरे।',
    npk: 'प्रति पेड़, हर साल (6 साल से पुराने पेड़): 600 g N : 200 g P : 100 g K', fertHi: 'प्रति पेड़ (6 वर्ष+): गोबर खाद 40 kg + यूरिया 1.3 kg + SSP 1.25 kg + MOP 170 g — बहार के अनुसार दो भाग में।',
    minHi: 'जिंक, मैंगनीज़ व आयरन सल्फेट 0.5% नई कोपल पर।', waterHi: 'बहार (अंबिया/मृग) के अनुसार पानी रोकें व फिर दें; ड्रिप सर्वोत्तम।',
    dis: [d('फाइटोफ्थोरा (गोंद रोग/जड़ सड़न)', 'disease', 'तने पर बोर्डो पेस्ट; पौधे के पास पानी न रुके; मेटालैक्सिल-मैंकोज़ेब से भिगोना।'), d('सिट्रस साइला व पत्ती सुरंगक', 'pest', 'नई कोपल पर नीम तेल 5 ml/लीटर।'), FRUITFLY],
    vars: [v('Nagpur Santra', 'Traditional, ICAR-CCRI Nagpur recommended', 'Bearing from year 4–5', '60–80', ['GI_TAG', 'LOCAL_PREMIUM'], ['Maharashtra', 'Madhya Pradesh', 'Rajasthan'], 'नागपुर संतरा — GI टैग।'),
      v('Kinnow', 'PAU Ludhiana introduction', 'Bearing from year 4', '80–100', ['HIGH_YIELD'], ['Punjab', 'Haryana', 'Rajasthan', 'Himachal Pradesh'], 'उत्तर-पश्चिम का प्रमुख माल्टा/किन्नू।')]
  }),
  SWEET_ORANGE: crop({
    hi: 'मौसमी (मोसंबी)', en: 'Sweet Orange (Mosambi)', bot: 'Citrus sinensis', seasons: ['PERENNIAL'],
    seed: '110 plants per acre (6 × 6 m)', winHi: 'जुलाई – अगस्त', winEn: 'July – August', soil: ['MEDIUM_BLACK', 'SANDY_LOAM', 'RED_LATERITIC'], ph: '6.0–7.5',
    water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'मराठवाड़ा (जालना, औरंगाबाद), आंध्र (अनंतपुर) प्रमुख।',
    npk: 'प्रति पेड़, हर साल (6 साल से पुराने पेड़): 600 g N : 200 g P : 200 g K', fertHi: 'प्रति पेड़: गोबर खाद 40 kg + यूरिया 1.3 kg + SSP 1.25 kg + MOP 330 g, दो भाग में।', minHi: 'जिंक सल्फेट 0.5% नई कोपल पर।',
    waterHi: 'ड्रिप; बहार उपचार हेतु पानी रोकना।', dis: [d('फाइटोफ्थोरा', 'disease', 'बोर्डो पेस्ट; जल निकास।'), d('सिट्रस साइला', 'pest', 'नई कोपल पर नीम तेल।')],
    vars: [v('Nucellar Mosambi', 'MPKV / ICAR-CCRI', 'Bearing from year 4', '80–100', ['HIGH_YIELD'], ['Maharashtra', 'Andhra Pradesh', 'Telangana'], 'रोगमुक्त नुसेलर पौध।'),
      v('Sathgudi', 'Traditional, TNAU / ANGRAU recommended', 'Bearing from year 4', '80–100', ['LOCAL_PREMIUM'], ['Andhra Pradesh', 'Tamil Nadu', 'Telangana'], 'दक्षिण की प्रमुख मौसमी।')]
  }),
  ACID_LIME: crop({
    hi: 'कागज़ी नींबू', en: 'Acid Lime (Nimbu)', bot: 'Citrus aurantifolia', seasons: ['PERENNIAL'],
    seed: '200 plants per acre (4.5 × 4.5 m)', winHi: 'जुलाई – अगस्त', winEn: 'July – August', soil: ['SANDY_LOAM', 'MEDIUM_BLACK', 'RED_LATERITIC'], ph: '6.0–7.5',
    water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'गर्मी में भाव ऊँचा — हस्त बहार (सितम्बर-अक्टूबर फूल) से गर्मी में फल।',
    npk: 'प्रति पेड़, हर साल: 600 g N : 200 g P : 300 g K', fertHi: 'प्रति पेड़ (5 वर्ष+): गोबर खाद 30 kg + यूरिया 1.3 kg + SSP 1.25 kg + MOP 500 g।', minHi: 'जिंक सल्फेट 0.5% कोपल पर।',
    waterHi: '7–10 दिन पर; ड्रिप।', dis: [d('सिट्रस कैंकर', 'disease', 'ग्रसित टहनियाँ काटें; कॉपर ऑक्सीक्लोराइड 3 g/लीटर; एंटीबायोटिक का प्रयोग न करें।'), d('पत्ती सुरंगक', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [v('Phule Sharbati', 'MPKV Rahuri', 'Bearing from year 3', '60–80', ['HIGH_YIELD'], ['Maharashtra', 'Karnataka', 'Andhra Pradesh'], 'अधिक रस।'),
      v('Pramalini', 'Dr. PDKV Akola', 'Bearing from year 3', '60–80', ['HIGH_YIELD'], ['Maharashtra', 'Madhya Pradesh', 'Gujarat'], 'गुच्छों में फल।')]
  }),
  GUAVA: crop({
    hi: 'अमरूद', en: 'Guava', bot: 'Psidium guajava', seasons: ['PERENNIAL'],
    seed: '110 plants (6 × 6 m); high density 600–1,100', winHi: 'जुलाई – अगस्त (या फरवरी – मार्च सिंचित)', winEn: 'July – August (or Feb – Mar with irrigation)',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'MEDIUM_BLACK', 'SALINE_SODIC'], ph: '5.5–8.5', water: 'RAINFED_OK', drought: 'HIGH',
    rotHi: 'सर्दी की (मृग बहार) फसल का भाव व गुणवत्ता सबसे अच्छी — बरसात की फसल कम करें।',
    npk: 'प्रति पेड़, हर साल (5 साल से पुराने पेड़): 600 g N : 300 g P : 300 g K', fertHi: 'प्रति पेड़: गोबर खाद 50 kg + यूरिया 1.3 kg + SSP 1.9 kg + MOP 500 g, दो भाग में (जून व सितम्बर)।', minHi: 'जिंक सल्फेट 0.5% व बोरेक्स 0.3% फूल से पहले।',
    waterHi: 'गर्मी में 10–15 दिन पर; बहार नियमन हेतु अप्रैल-मई में पानी रोकें।', dis: [d('उकठा (विल्ट)', 'disease', 'जल निकास; ट्राइकोडर्मा + गोबर खाद; ग्रसित पेड़ हटाएं।'), FRUITFLY, MEALY],
    vars: [v('Allahabad Safeda', 'Traditional, CISH recommended', 'Bearing from year 2–3', '60–80', ['LOCAL_PREMIUM'], ['Uttar Pradesh', 'Madhya Pradesh', 'Bihar', 'Maharashtra'], 'सफेद गूदा, मीठा।'),
      v('Lalit', 'ICAR-CISH Lucknow', 'Bearing from year 2–3', '70–90', ['HIGH_YIELD'], ['Uttar Pradesh', 'Madhya Pradesh', 'Maharashtra', 'Bihar'], 'गुलाबी गूदा, प्रसंस्करण हेतु भी।'),
      v('Arka Kiran', 'ICAR-IIHR Bengaluru', 'Bearing from year 2', '70–90', ['HIGH_YIELD'], ['Karnataka', 'Andhra Pradesh', 'Tamil Nadu'], 'लाल गूदा, लाइकोपीन अधिक।')]
  }),
  PAPAYA: crop({
    hi: 'पपीता', en: 'Papaya', bot: 'Carica papaya', seasons: ['PERENNIAL'],
    seed: '~1,000 plants per acre (1.8 × 1.8 m); 60–80 g seed', winHi: 'फरवरी – मार्च, जून – जुलाई, सितम्बर – अक्टूबर', winEn: 'Feb – Mar, Jun – Jul, Sep – Oct',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'RED_LATERITIC'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'जलभराव से तुरंत मरता है — ऊँची मेड़ पर लगाएं; 2 साल की फसल।',
    npk: 'प्रति पौधा, हर साल: 200 g N : 200 g P : 250 g K', fertHi: 'प्रति पौधा प्रति वर्ष: गोबर खाद 10 kg + यूरिया 450 g + SSP 1.25 kg + MOP 400 g — हर 2 माह पर बराबर भाग।', minHi: 'बोरेक्स 0.1% व जिंक 0.5% छिड़काव (फल विकृति रोके)।',
    waterHi: 'गर्मी में 6–8 दिन, सर्दी में 10–12 दिन पर; तने के पास पानी न लगे।', dis: [d('पपीता रिंग स्पॉट वायरस (माहू से)', 'disease', 'नर्सरी नायलॉन जाली में; मेड़ पर मक्का/ज्वार अवरोध फसल; रोगी पौधे उखाड़ें।'), d('तना/जड़ गलन', 'disease', 'जल निकास; मेटालैक्सिल-मैंकोज़ेब से भिगोना।'), MEALY],
    vars: [v('Pusa Delicious', 'ICAR-IARI (Pusa, Bihar)', '8–9 months to fruit', '200–250', ['HIGH_YIELD', 'HIGH_TSS_SWEET'], ['Bihar', 'Uttar Pradesh', 'West Bengal', 'Delhi'], 'उभयलिंगी, गहरा नारंगी गूदा।'),
      v('Pusa Nanha', 'ICAR-IARI (Pusa, Bihar)', '8–9 months to fruit', '150–200', ['DWARF', 'OPV_SEED_SAVEABLE'], ['Bihar', 'Uttar Pradesh', 'Delhi', 'West Bengal'], 'बौनी — घर/सघन बाग़।'),
      v('Arka Prabhath', 'ICAR-IIHR Bengaluru', '8 months to fruit', '250–300', ['HIGH_YIELD'], ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh'], 'उभयलिंगी, लाल गूदा।')]
  }),
  GRAPES: crop({
    hi: 'अंगूर', en: 'Grapes', bot: 'Vitis vinifera', seasons: ['PERENNIAL'],
    seed: '~800–1,300 vines per acre', winHi: 'रूटस्टॉक रोपण: फरवरी – मार्च; कलम: अगस्त – सितम्बर • फल छँटाई: अक्टूबर', winEn: 'Rootstock: Feb – Mar; grafting: Aug – Sep • Fruit pruning: October',
    soil: ['MEDIUM_BLACK', 'SANDY_LOAM', 'RED_LATERITIC'], ph: '6.5–8.0', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'नासिक-सांगली-बीजापुर प्रमुख; निर्यात हेतु GrapeNet पंजीकरण व MRL पालन।',
    npk: 'प्रति एकड़, हर साल (kg): 200 N : 200 P : 240 K (अवस्था के अनुसार बाँटकर)', fertHi: 'ICAR-NRC Grapes की चरण-आधारित (फर्टिगेशन) अनुसूची अपनाएं — फल छँटाई के बाद P व K अधिक।', minHi: 'मैग्नीशियम, जिंक, बोरॉन — पत्ती जाँच अनुसार।',
    waterHi: 'ड्रिप; फल पकते समय सीमित पानी (मिठास व रंग)।', dis: [d('डाउनी मिल्ड्यू', 'disease', 'NRC Grapes अनुसूची अनुसार मेटालैक्सिल-मैंकोज़ेब / मैंडिप्रोपामिड; निर्यात हेतु PHI का ध्यान।'), d('पाउडरी मिल्ड्यू', 'disease', 'घुलनशील सल्फर 2 g/लीटर।'), d('थ्रिप्स व मिलीबग', 'pest', 'नीम तेल; अनुमत कीटनाशक ही।')],
    vars: [v('Thompson Seedless', 'Introduced, NRC Grapes recommended', 'Bearing from year 2', '100–120', ['EXPORT_GRADE'], ['Maharashtra', 'Karnataka'], 'हरा बीजरहित।'),
      v('Manjari Naveen', 'ICAR-NRC Grapes Pune', 'Bearing from year 2', '100–120', ['HIGH_YIELD'], ['Maharashtra', 'Karnataka', 'Telangana'], 'बड़े बीजरहित दाने।'),
      v('Manjari Medika', 'ICAR-NRC Grapes Pune', 'Bearing from year 2', '100–120', ['HIGH_YIELD'], ['Maharashtra', 'Karnataka'], 'रस (जूस) हेतु।')]
  }),
  POMEGRANATE: crop({
    hi: 'अनार', en: 'Pomegranate', bot: 'Punica granatum', seasons: ['PERENNIAL'],
    seed: '~270 plants per acre (4.5 × 3 m)', winHi: 'जुलाई – अगस्त (मानसून) • बहार: मृग (जून), हस्त (सितम्बर), अंबे (जनवरी)', winEn: 'Plant Jul – Aug • Bahar: Mrig (Jun), Hasta (Sep), Ambe (Jan)',
    soil: ['SANDY_LOAM', 'MEDIUM_BLACK', 'SANDY_ARID', 'RED_LATERITIC'], ph: '6.5–8.0', water: 'LIMITED_IRRIGATION', drought: 'HIGH', rotHi: 'सोलापुर-नासिक, गुजरात (कच्छ), राजस्थान (बाड़मेर) — कम पानी में उच्च आय; तेलिया रोग से सावधान।',
    npk: 'प्रति पौधा, हर साल (5 साल से पुराने पौधे): 625 g N : 250 g P : 250 g K', fertHi: 'प्रति पौधा: गोबर खाद 20 kg + यूरिया 1.35 kg + SSP 1.55 kg + MOP 420 g — बहार की शुरुआत व फल बनने पर।', minHi: 'जिंक, बोरॉन व आयरन 0.3–0.5% फूल से पहले।',
    waterHi: 'ड्रिप; बहार से पहले 30–40 दिन विश्राम; फल पकते समय एकसार नमी (फल फटना रोके)।',
    dis: [d('तेलिया (जीवाणु झुलसा)', 'disease', 'ग्रसित भाग काटकर जलाएं; औज़ार कीटाणुरहित; बोर्डो मिश्रण 1%; एंटीबायोटिक प्रयोग न करें; ICAR-NRCP सलाह।'), d('फल छेदक (अनार तितली)', 'pest', 'फल पर बटर पेपर/कपड़े की थैली; ग्रसित फल नष्ट करें।'), d('विल्ट', 'disease', 'जल निकास; ट्राइकोडर्मा।')],
    vars: [v('Bhagwa', 'MPKV Rahuri', 'Bearing from year 2–3', '50–60', ['EXPORT_GRADE', 'DARK_RED'], ['Maharashtra', 'Gujarat', 'Rajasthan', 'Karnataka', 'Andhra Pradesh'], 'गहरा लाल, निर्यात की प्रमुख किस्म।'),
      v('Solapur Lal', 'ICAR-NRC Pomegranate Solapur', 'Bearing from year 2', '50–60', ['BIOFORTIFIED_IRON_ZINC'], ['Maharashtra', 'Karnataka', 'Gujarat'], 'आयरन-जिंक युक्त।')]
  }),
  APPLE: crop({
    hi: 'सेब', en: 'Apple', bot: 'Malus domestica', seasons: ['PERENNIAL'],
    seed: 'Standard ~170, high density (M9/MM106) 500–1,200 plants per acre', winHi: 'दिसम्बर – फरवरी (सुप्तावस्था में)', winEn: 'December – February (dormancy)',
    soil: ['HILL_ACIDIC', 'SANDY_LOAM'], ph: '5.5–6.5', water: 'RAINFED_OK', drought: 'LOW', rotHi: 'जम्मू-कश्मीर, हिमाचल, उत्तराखंड; परागण हेतु 20–30% परागणकर्ता किस्में व मधुमक्खी बक्से।',
    npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 700 g N : 350 g P : 700 g K', fertHi: 'प्रति पेड़ (10 वर्ष+): गोबर खाद 50 kg + यूरिया 1.5 kg + SSP 2.2 kg + MOP 1.2 kg — फूल से 2–3 सप्ताह पहले।', minHi: 'बोरॉन, जिंक व कैल्शियम छिड़काव (कड़वा गड्ढा रोके)।',
    waterHi: 'वर्षा आधारित; फल विकास पर सूखा हो तो ड्रिप।', dis: [d('सेब स्कैब', 'disease', 'बागवानी विभाग स्प्रे शेड्यूल अनुसार (कलियाँ फूटने से)।'), d('समय से पहले पत्ती झड़न (अल्टरनेरिया/मार्सोनिना)', 'disease', 'राज्य स्प्रे शेड्यूल अनुसार मैंकोज़ेब/अनुमत कवकनाशी।'), d('वूली एफिड व सैन जोस स्केल', 'pest', 'सुप्तावस्था में बागवानी तेल छिड़काव।')],
    vars: [v('Royal Delicious', 'Traditional, state horticulture recommended', 'Bearing from year 6–7 (standard)', '40–60', ['LOCAL_PREMIUM'], ['Himachal Pradesh', 'Jammu & Kashmir', 'Uttarakhand'], 'सबसे प्रचलित लाल सेब।'),
      v('Gala (on M9 rootstock)', 'Introduced, YSPUHF / SKUAST recommended', 'Bearing from year 2–3', '60–80 (high density)', ['EARLY'], ['Himachal Pradesh', 'Jammu & Kashmir'], 'सघन बागवानी।')]
  }),
  PINEAPPLE: crop({
    hi: 'अनानास', en: 'Pineapple', bot: 'Ananas comosus', seasons: ['PERENNIAL'],
    seed: '~16,000–17,000 suckers per acre (double row)', winHi: 'अप्रैल – जून (भारी वर्षा से पहले)', winEn: 'April – June (before heavy rain)',
    soil: ['RED_LATERITIC', 'HILL_ACIDIC', 'SANDY_LOAM'], ph: '4.5–6.5', water: 'RAINFED_OK', drought: 'MEDIUM', rotHi: 'पूर्वोत्तर, केरल, पश्चिम बंगाल; रबर/नारियल की अंतरफसल।',
    npk: 'प्रति पौधा: 12 g N : 4 g P : 12 g K', fertHi: 'प्रति पौधा N 12 g व K 12 g, 4–6 भाग में (रोपण से 12 माह तक); P पूरी मात्रा रोपण पर।', minHi: 'अम्लीय मिट्टी में डोलोमाइट।',
    waterHi: 'वर्षा आधारित; सूखे में 15–20 दिन पर।', dis: [d('हृदय सड़न (हार्ट रॉट)', 'disease', 'जल निकास; सकर को मैंकोज़ेब/फॉसेटिल-Al में डुबोकर लगाएं।'), MEALY],
    vars: [v('Kew', 'Traditional, state recommended', '15–18 months to fruit', '160–200', ['HIGH_YIELD', 'PROCESSING_CHIPS'], ['Assam', 'Meghalaya', 'Tripura', 'West Bengal', 'Kerala'], 'प्रसंस्करण हेतु प्रमुख।'),
      v('Queen', 'Traditional', '15–18 months to fruit', '100–120', ['LOCAL_PREMIUM', 'HIGH_TSS_SWEET'], ['Tripura', 'Meghalaya', 'Manipur', 'West Bengal'], 'टेबल किस्म, मीठा।')]
  }),
  SAPOTA: crop({
    hi: 'चीकू (सपोटा)', en: 'Sapota (Chiku)', bot: 'Manilkara zapota', seasons: ['PERENNIAL'],
    seed: '~70 grafts per acre (8 × 8 m)', winHi: 'जुलाई – सितम्बर', winEn: 'July – September', soil: ['COASTAL_SANDY', 'SANDY_LOAM', 'MEDIUM_BLACK', 'ALLUVIAL'], ph: '6.0–8.0',
    water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'गुजरात (नवसारी-वलसाड), महाराष्ट्र (दहानू-घोलवड), कर्नाटक तट; लगभग पूरे साल फल।',
    npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 1 kg N : 500 g P : 500 g K', fertHi: 'प्रति पेड़: गोबर खाद 50 kg + यूरिया 2.2 kg + SSP 3 kg + MOP 850 g, दो भाग में।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'गर्मी में 10–15 दिन पर।', dis: [d('कली छेदक व पत्ती जाल', 'pest', 'ग्रसित टहनियाँ काटें; नीम तेल।'), FRUITFLY],
    vars: [v('Kalipatti', 'Traditional, NAU recommended', 'Bearing from year 3–4', '60–80', ['LOCAL_PREMIUM', 'HIGH_TSS_SWEET'], ['Gujarat', 'Maharashtra', 'Karnataka'], 'प्रमुख टेबल किस्म।'),
      v('Cricket Ball', 'Traditional', 'Bearing from year 3–4', '50–70', ['BOLD_SEED'], ['Karnataka', 'Maharashtra', 'Gujarat'], 'बड़े गोल फल।')]
  }),
  LITCHI: crop({
    hi: 'लीची', en: 'Litchi', bot: 'Litchi chinensis', seasons: ['PERENNIAL'],
    seed: '~40–70 air-layers per acre', winHi: 'अगस्त – सितम्बर (मानसून के अंत में)', winEn: 'August – September (late monsoon)',
    soil: ['ALLUVIAL', 'TERAI_ALLUVIAL', 'SANDY_LOAM'], ph: '5.5–7.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'मुजफ्फरपुर (बिहार) — शाही लीची GI टैग; फल पकते समय नमी से फल फटना कम।',
    npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 500 g N : 250 g P : 500 g K', fertHi: 'प्रति पेड़: गोबर खाद 50 kg + यूरिया 1.1 kg + SSP 1.5 kg + MOP 850 g — फल तोड़ने के बाद (जून-जुलाई) व फूल से पहले।', minHi: 'बोरेक्स 0.2% छिड़काव (फल फटना कम)।',
    waterHi: 'फल बनने से तुड़ाई तक (मार्च–मई) 5–7 दिन पर; फूल से पहले 2 माह पानी रोकें।', dis: [d('लीची फल व बीज छेदक', 'pest', 'ICAR-NRC Litchi अनुसूची अनुसार फल बनने पर छिड़काव; बाग़ साफ रखें।'), d('लीची माइट (इरिनोज़)', 'pest', 'ग्रसित टहनियाँ काटकर जलाएं; घुलनशील सल्फर।')],
    vars: [v('Shahi', 'Traditional (Muzaffarpur), NRC Litchi recommended', 'Bearing from year 5–6', '40–60', ['GI_TAG', 'LOCAL_PREMIUM'], ['Bihar', 'West Bengal', 'Jharkhand'], 'शाही लीची — GI टैग।'),
      v('China', 'Traditional', 'Bearing from year 6', '50–70', ['HIGH_YIELD'], ['Bihar', 'Uttarakhand', 'West Bengal'], 'देर से पकने वाली।')]
  }),
  JACKFRUIT: crop({
    hi: 'कटहल', en: 'Jackfruit', bot: 'Artocarpus heterophyllus', seasons: ['PERENNIAL'],
    seed: '~40 grafts per acre (10 × 10 m)', winHi: 'जून – अगस्त', winEn: 'June – August', soil: ['RED_LATERITIC', 'ALLUVIAL', 'SANDY_LOAM'], ph: '5.0–7.5',
    water: 'RAINFED_OK', drought: 'MEDIUM', rotHi: 'केरल, कर्नाटक, असम, झारखंड, उ.प्र.; कच्चा कटहल सब्जी के रूप में अच्छा भाव।',
    npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 500 g N : 250 g P : 500 g K', fertHi: 'प्रति पेड़: गोबर खाद 50 kg + यूरिया 1.1 kg + SSP 1.5 kg + MOP 850 g, दो भाग में।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'वर्षा आधारित; छोटे पौधों को गर्मी में सिंचाई।', dis: [d('फल सड़न (राइज़ोपस)', 'disease', 'गिरे फल हटाएं; मैंकोज़ेब 2 g/लीटर।'), d('तना छेदक', 'pest', 'छेद साफ कर कीटनाशक रुई से बंद करें।')],
    vars: [v('Swarna (Siddu)', 'ICAR-IIHR Bengaluru', 'Bearing from year 3–4', '—', ['LOCAL_PREMIUM'], ['Karnataka', 'Kerala', 'Tamil Nadu'], 'लाल-ताम्र रंग के कोये।'),
      v('Palur 1', 'TNAU Palur', 'Bearing from year 4–5', '—', ['HIGH_YIELD'], ['Tamil Nadu', 'Kerala'], 'दक्षिण हेतु।')]
  }),
  AONLA: crop({
    hi: 'आंवला', en: 'Aonla (Indian Gooseberry)', bot: 'Phyllanthus emblica', seasons: ['PERENNIAL'],
    seed: '~110 grafts per acre (6 × 6 m)', winHi: 'जुलाई – अगस्त', winEn: 'July – August', soil: ['SALINE_SODIC', 'SANDY_LOAM', 'ALLUVIAL', 'SANDY_ARID'], ph: '6.5–9.0',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'ऊसर/बंजर भूमि हेतु श्रेष्ठ; प्रतापगढ़ (उ.प्र.) प्रमुख। परागण हेतु 2–3 किस्में साथ लगाएं।',
    npk: 'प्रति पेड़, हर साल (10 साल से पुराने पेड़): 1 kg N : 500 g P : 500 g K', fertHi: 'प्रति पेड़: गोबर खाद 50 kg + यूरिया 2.2 kg + SSP 3 kg + MOP 850 g, दो भाग में।', minHi: 'बोरॉन 0.4% व जिंक 0.5% फल बनने पर (फल सड़न/फटना कम)।',
    waterHi: 'वर्षा आधारित; फल विकास पर सूखा हो तो 1–2 सिंचाई।', dis: [d('आंवला रतुआ', 'disease', 'मैंकोज़ेब 2.5 g/लीटर।'), d('छाल खाने वाली सुंडी', 'pest', 'जाला हटाकर छेद में केरोसिन-रुई; बाग़ साफ रखें।')],
    vars: [v('NA 7', 'NDUAT Faizabad', 'Bearing from year 3–4', '60–80', ['HIGH_YIELD'], ['Uttar Pradesh', 'Madhya Pradesh', 'Rajasthan', 'Gujarat'], 'सर्वाधिक प्रचलित।'),
      v('Krishna (NA 5)', 'NDUAT Faizabad', 'Bearing from year 3–4', '50–70', ['EARLY'], ['Uttar Pradesh', 'Rajasthan'], 'अगेती।')]
  }),
  BER: crop({
    hi: 'बेर', en: 'Ber (Indian Jujube)', bot: 'Ziziphus mauritiana', seasons: ['PERENNIAL'],
    seed: '~110 budded plants per acre (6 × 6 m)', winHi: 'जुलाई – अगस्त (या फरवरी – मार्च)', winEn: 'July – August (or Feb – Mar)', soil: ['SANDY_ARID', 'SANDY_LOAM', 'SALINE_SODIC'], ph: '6.5–9.0',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'शुष्क क्षेत्र का फल; मई में कड़ी छँटाई ज़रूरी।',
    npk: 'प्रति पेड़, हर साल (5 साल से पुराने पेड़): 500 g N : 250 g P : 250 g K', fertHi: 'प्रति पेड़: गोबर खाद 30 kg + यूरिया 1.1 kg + SSP 1.5 kg + MOP 420 g — छँटाई के बाद जुलाई में।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'फल विकास (अक्टूबर–जनवरी) में 15–20 दिन पर 2–4 सिंचाई।', dis: [FRUITFLY, d('चूर्णिल आसिता', 'disease', 'घुलनशील सल्फर 2 g/लीटर फल बनने पर।')],
    vars: [v('Gola', 'Traditional, CIAH recommended', 'Bearing from year 2', '60–80', ['EARLY'], ['Rajasthan', 'Haryana', 'Gujarat', 'Punjab'], 'अगेती, गोल फल।'),
      v('Umran', 'Traditional (Haryana), HAU recommended', 'Bearing from year 2–3', '80–100', ['HIGH_YIELD'], ['Haryana', 'Rajasthan', 'Punjab', 'Uttar Pradesh'], 'पछेती, बड़े फल।')]
  }),
  CUSTARD_APPLE: crop({
    hi: 'सीताफल (शरीफा)', en: 'Custard Apple', bot: 'Annona squamosa', seasons: ['PERENNIAL'],
    seed: '~270 plants per acre (4 × 4 m)', winHi: 'जुलाई – अगस्त', winEn: 'July – August', soil: ['RED_LATERITIC', 'SANDY_LOAM', 'MEDIUM_BLACK'], ph: '6.0–8.0',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'पथरीली, ढलान व कम पानी वाली ज़मीन पर अच्छी आय।',
    npk: 'प्रति पेड़, हर साल (5 साल से पुराने पेड़): 250 g N : 125 g P : 125 g K', fertHi: 'प्रति पेड़: गोबर खाद 20 kg + यूरिया 550 g + SSP 800 g + MOP 200 g — जून-जुलाई में।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'वर्षा आधारित; फूल-फल पर (जून–अगस्त) सूखा हो तो सिंचाई।', dis: [MEALY, d('फल सड़न (एन्थ्रेक्नोज़)', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Balanagar', 'Traditional, ANGRAU recommended', 'Bearing from year 3', '30–40', ['LOCAL_PREMIUM'], ['Telangana', 'Andhra Pradesh', 'Maharashtra', 'Karnataka'], 'मीठा, अधिक गूदा।'),
      v('Arka Sahan', 'ICAR-IIHR Bengaluru', 'Bearing from year 3', '30–40', ['HIGH_TSS_SWEET', 'LONG_SHELF_LIFE'], ['Karnataka', 'Maharashtra', 'Tamil Nadu'], 'कम बीज, देर तक टिकता है।')]
  }),
  STRAWBERRY: crop({
    hi: 'स्ट्रॉबेरी', en: 'Strawberry', bot: 'Fragaria × ananassa', seasons: ['RABI'],
    seed: '~22,000 runners per acre (raised beds)', winHi: 'मैदान/पठार: सितम्बर अंत – अक्टूबर • पहाड़: सितम्बर', winEn: 'Plains/plateau: late Sep – Oct • Hills: September',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'HILL_ACIDIC'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'महाबलेश्वर (महाराष्ट्र), हिमाचल, उत्तराखंड; मल्चिंग व ड्रिप ज़रूरी।',
    npk: '40 : 32 : 48 (ड्रिप से)', fertHi: 'बेड तैयारी में गोबर खाद 10 टन + DAP 70 kg + MOP 40 kg; बाकी NPK ड्रिप से साप्ताहिक।', minHi: 'कैल्शियम व बोरॉन छिड़काव — फल ठोस।',
    waterHi: 'ड्रिप से रोज़ थोड़ा; फल पर पानी न लगे।', dis: [d('ग्रे मोल्ड (फल सड़न)', 'disease', 'प्लास्टिक मल्च; सड़े फल हटाएं; अनुमत कवकनाशी।'), d('लाल मकड़ी', 'pest', 'घुलनशील सल्फर; नीम तेल।')],
    vars: [v('Winter Dawn', 'Introduced, state horticulture recommended', '60–70 days to first fruit', '40–60', ['EARLY'], ['Maharashtra', 'Himachal Pradesh', 'Uttarakhand', 'Haryana'], 'अगेती, मैदान में भी।'),
      v('Chandler', 'Introduced, YSPUHF recommended', '70–80 days to first fruit', '40–50', ['HIGH_YIELD'], ['Himachal Pradesh', 'Uttarakhand', 'Jammu & Kashmir'], 'पहाड़ी क्षेत्र।')]
  })
};
