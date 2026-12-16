// New almanac crops, batch 3: spices, plantation crops, flowers and medicinal.
// Sources: ICAR-IISR Kozhikode, ICAR-NRCSS Ajmer, ICAR-CPCRI Kasaragod, ICAR-DCR Puttur, Tea / Coffee / Rubber Boards,
// ICAR-IIOPR, ICAR-DFR, CSIR-CIMAP / AAU Anand packages of practice.
import { crop, v, d } from './crop-helpers.mjs';

const ROT = d('कंद/प्रकंद सड़न', 'disease', 'स्वस्थ बीज प्रकंद; बोने से पहले मैंकोज़ेब 2.5 g/लीटर + ट्राइकोडर्मा से उपचार; जल निकास।');
const SEEDSPICE_PM = d('चूर्णिल आसिता (पाउडरी मिल्ड्यू)', 'disease', 'घुलनशील सल्फर 2 g/लीटर; अधिक पर हेक्साकोनाजोल 1 ml/लीटर।');
const APHID = d('माहू (चेपा)', 'pest', 'नीम तेल 5 ml/लीटर; पीले चिपचिपे ट्रैप।');

export default {
  TURMERIC: crop({
    hi: 'हल्दी', en: 'Turmeric', bot: 'Curcuma longa', seasons: ['KHARIF'],
    seed: '800–1,000 kg rhizomes', winHi: 'अप्रैल – जून (मानसून से पहले/साथ)', winEn: 'April – June',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'ALLUVIAL', 'CLAY_LOAM'], ph: '5.5–7.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: '8–9 माह की फसल; मेड़/बेड पर लगाएं, पत्तियों की मल्चिंग से उपज बढ़ती है।',
    npk: '24 : 24 : 48', fertHi: 'रोपाई पर गोबर खाद 10 टन + DAP 52 kg; MOP 80 kg व यूरिया 50 kg दो-तीन भाग में (45, 90 दिन) प्रति एकड़।',
    minHi: 'जिंक सल्फेट 10 kg/एकड़; लोहे की कमी में फेरस सल्फेट 0.5%।', waterHi: 'वर्षा के बाद 7–10 दिन पर; खुदाई से 1 माह पहले बंद।',
    dis: [ROT, d('पत्ती धब्बा व पत्ती झुलसा', 'disease', 'मैंकोज़ेब 2.5 g/लीटर।'), d('तना छेदक', 'pest', 'ग्रसित तने काटें; नीम तेल 5 ml/लीटर।')],
    vars: [v('IISR Pragati', 'ICAR-IISR Kozhikode', '180–190', '100–120 (fresh)', ['EARLY', 'HIGH_YIELD'], ['Kerala', 'Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Maharashtra'], 'कम अवधि, करक्यूमिन अच्छा।'),
      v('Salem (local)', 'Tamil Nadu farmer selection, TNAU recommended', '270', '100–120 (fresh)', ['LOCAL_PREMIUM', 'GI_TAG'], ['Tamil Nadu'], 'सेलम हल्दी — GI टैग।'),
      v('Rajendra Sonia', 'RPCAU Pusa', '195–210', '90–110 (fresh)', ['HIGH_YIELD'], ['Bihar', 'Uttar Pradesh', 'Jharkhand'], 'पूर्वी भारत हेतु।')]
  }),
  GINGER: crop({
    hi: 'अदरक', en: 'Ginger', bot: 'Zingiber officinale', seasons: ['KHARIF'],
    seed: '600–800 kg rhizomes (20–25 g bits)', winHi: 'अप्रैल – मई (पहली वर्षा पर)', winEn: 'April – May (pre-monsoon showers)',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'HILL_ACIDIC'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'एक ही खेत में लगातार न लगाएं (प्रकंद सड़न); 3 साल फसल चक्र।',
    npk: '30 : 20 : 20', fertHi: 'रोपाई पर गोबर खाद 10 टन + DAP 44 kg; यूरिया 50 kg व MOP 33 kg दो भाग में (45 व 90 दिन) प्रति एकड़।',
    minHi: 'जिंक सल्फेट 10 kg/एकड़।', waterHi: 'नमी बनी रहे; जलभराव बिल्कुल न हो।',
    dis: [ROT, d('जीवाणु उकठा', 'disease', 'रोगमुक्त बीज; मिट्टी सौर्यीकरण; संक्रमित खेत में 3 साल अदरक न लगाएं।'), d('तना छेदक', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [v('IISR Varada', 'ICAR-IISR Kozhikode', '200', '90–100 (fresh)', ['HIGH_YIELD'], ['Kerala', 'Karnataka', 'Northeast', 'Odisha'], 'कम रेशा।'),
      v('Suprabha', 'OUAT Pottangi', '230', '80–90 (fresh)', ['HIGH_YIELD'], ['Odisha', 'Chhattisgarh', 'Jharkhand'], 'पूर्वी पठार हेतु।')]
  }),
  GARLIC: crop({
    hi: 'लहसुन', en: 'Garlic', bot: 'Allium sativum', seasons: ['RABI'],
    seed: '200–240 kg cloves', winHi: 'मैदान: 15 सितम्बर – 31 अक्टूबर • पहाड़: अक्टूबर – नवम्बर', winEn: 'Plains: 15 Sep – 31 Oct • Hills: Oct – Nov',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'MEDIUM_BLACK'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'प्याज-लहसुन के बाद दलहन लें।',
    npk: '40 : 20 : 20', fertHi: 'रोपाई पर गोबर खाद 8 टन + DAP 44 kg + MOP 33 kg + सल्फर 10 kg; यूरिया 70 kg दो भाग में (30, 45 दिन) प्रति एकड़।',
    minHi: 'गंधक 10 kg/एकड़ से तीखापन व भंडारण बढ़ता है।', waterHi: '8–10 दिन पर; खुदाई से 15 दिन पहले बंद।',
    dis: [d('बैंगनी धब्बा (पर्पल ब्लॉच)', 'disease', 'मैंकोज़ेब 2.5 g/लीटर + चिपकने वाला पदार्थ।'), d('थ्रिप्स', 'pest', 'नीले ट्रैप; नीम तेल 5 ml/लीटर; अधिक पर फिप्रोनिल 5 SC 1.5 ml/लीटर।')],
    vars: [v('G 282 (Yamuna Safed 3)', 'NHRDF Nashik', '140–150', '70–80', ['EXPORT_GRADE', 'BOLD_SEED'], ['Madhya Pradesh', 'Rajasthan', 'Gujarat', 'Uttar Pradesh', 'Maharashtra'], 'बड़ी गाँठ, निर्यात माँग।'),
      v('Bhima Purple', 'ICAR-DOGR Rajgurunagar', '135–150', '65–75', ['GOOD_STORAGE'], ['Maharashtra', 'Madhya Pradesh', 'Karnataka'], 'बैंगनी गाँठ; भंडारण अच्छा।')]
  }),
  CORIANDER: crop({
    hi: 'धनिया', en: 'Coriander', bot: 'Coriandrum sativum', seasons: ['RABI'],
    seed: '6–8 kg (split seed)', winHi: '15 अक्टूबर – 15 नवम्बर (हरा धनिया: लगभग पूरे वर्ष)', winEn: '15 Oct – 15 Nov (leaf coriander: most of the year)',
    soil: ['MEDIUM_BLACK', 'BLACK_COTTON', 'ALLUVIAL', 'SANDY_LOAM'], ph: '6.5–8.0', water: 'LIMITED_IRRIGATION', drought: 'MEDIUM',
    rotHi: 'राजस्थान (हाड़ौती), मध्य प्रदेश व गुजरात की बीज मसाला फसल।',
    npk: '24 : 16 : 8', fertHi: 'बुवाई पर DAP 35 kg + MOP 13 kg + यूरिया 15 kg; 30 दिन पर यूरिया 20 kg प्रति एकड़।', minHi: 'जिंक सल्फेट 8 kg/एकड़।',
    waterHi: '4–5 सिंचाई; फूल व दाना बनते समय ज़रूरी।',
    dis: [d('लौंगिया (स्टेम गॉल)', 'disease', 'बीज उपचार कार्बेन्डाजिम 2 g/kg; प्रतिरोधी किस्म।'), SEEDSPICE_PM, APHID],
    vars: [v('RCr 436', 'SKNAU (Jobner)', '90–100', '4–5', ['EARLY'], ['Rajasthan', 'Madhya Pradesh', 'Gujarat'], 'जल्दी पकने वाली।'),
      v('Gujarat Coriander 2', 'JAU Jamnagar', '105–110', '5–6', ['HIGH_YIELD'], ['Gujarat', 'Rajasthan'], 'गुजरात हेतु।'),
      v('Sudha (LCC 128)', 'ANGRAU Guntur', '85–90', '3–4', ['DROUGHT_TOLERANT'], ['Andhra Pradesh', 'Telangana'], 'वर्षा आधारित।')]
  }),
  CUMIN: crop({
    hi: 'जीरा', en: 'Cumin (Jeera)', bot: 'Cuminum cyminum', seasons: ['RABI'],
    seed: '5–6 kg', winHi: '1–25 नवम्बर', winEn: '1–25 November', soil: ['SANDY_LOAM', 'SANDY_ARID', 'ALLUVIAL'], ph: '6.8–8.3',
    water: 'LIMITED_IRRIGATION', drought: 'HIGH', rotHi: 'एक खेत में लगातार जीरा न लें (उकठा); बाजरा–जीरा चक्र अच्छा। बादल व नमी से झुलसा।',
    npk: '12 : 8 : 0', fertHi: 'बुवाई पर DAP 17 kg + यूरिया 5 kg; पहली सिंचाई पर यूरिया 13 kg प्रति एकड़।', minHi: 'गंधक 8 kg/एकड़।',
    waterHi: 'बुवाई पर हल्की, फिर 8–10 दिन पर; कुल 4–5। दाना बनते समय सिंचाई न करें (झुलसा बढ़ता है)।',
    dis: [d('झुलसा (ब्लाइट)', 'disease', 'बादल छाने पर मैंकोज़ेब 2.5 g/लीटर; 10 दिन बाद दोहराएं।'), d('उकठा (विल्ट)', 'disease', 'बीज उपचार ट्राइकोडर्मा 4 g/kg; 3 साल फसल चक्र।'), SEEDSPICE_PM],
    vars: [v('GC 4', 'SDAU (Jagudan)', '105–110', '4–5', ['WILT_RESISTANT'], ['Gujarat', 'Rajasthan'], 'उकठा प्रतिरोधी।'),
      v('RZ 223', 'SKNAU (Jobner)', '110–115', '3–4', ['WILT_RESISTANT'], ['Rajasthan', 'Gujarat'], 'राजस्थान हेतु।')]
  }),
  FENNEL: crop({
    hi: 'सौंफ', en: 'Fennel (Saunf)', bot: 'Foeniculum vulgare', seasons: ['RABI'],
    seed: '3–4 kg (direct), 1–1.5 kg (nursery)', winHi: 'सितम्बर अंत – अक्टूबर', winEn: 'Late September – October', soil: ['SANDY_LOAM', 'ALLUVIAL', 'MEDIUM_BLACK'], ph: '6.5–8.0',
    water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'गुजरात-राजस्थान की बीज मसाला फसल; 5–6 माह।',
    npk: '36 : 16 : 0', fertHi: 'बुवाई पर DAP 35 kg + यूरिया 20 kg; 45 व 90 दिन पर यूरिया 25-25 kg प्रति एकड़।', minHi: 'गंधक 8 kg/एकड़।',
    waterHi: '8–10 सिंचाई; फूल व दाना भरते समय ज़रूरी।', dis: [d('रेमुलेरिया झुलसा', 'disease', 'मैंकोज़ेब 2.5 g/लीटर।'), APHID],
    vars: [v('GF 12', 'SDAU (Jagudan)', '150–160', '8–10', ['HIGH_YIELD'], ['Gujarat', 'Rajasthan'], 'अधिक उपज।'),
      v('RF 205', 'SKNAU (Jobner)', '150–160', '6–8', ['HIGH_YIELD'], ['Rajasthan', 'Madhya Pradesh'], 'राजस्थान हेतु।')]
  }),
  FENUGREEK: crop({
    hi: 'मेथी', en: 'Fenugreek (Methi)', bot: 'Trigonella foenum-graecum', seasons: ['RABI'],
    seed: '8–10 kg', winHi: 'अक्टूबर – नवम्बर (पत्ती मेथी: सितम्बर से)', winEn: 'October – November (leafy: from September)', soil: ['ALLUVIAL', 'SANDY_LOAM', 'MEDIUM_BLACK'], ph: '6.5–8.0',
    water: 'LIMITED_IRRIGATION', drought: 'MEDIUM', rotHi: 'दलहनी कुल — मिट्टी में नाइट्रोजन बढ़ाती है।',
    npk: '12 : 16 : 8', fertHi: 'बुवाई पर DAP 35 kg + MOP 13 kg प्रति एकड़; बीज उपचार राइजोबियम।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '4–5 सिंचाई।',
    dis: [SEEDSPICE_PM, d('जड़ गलन', 'disease', 'बीज उपचार ट्राइकोडर्मा 4 g/kg।'), APHID],
    vars: [v('RMt 305', 'SKNAU (Jobner)', '120–130', '6–7', ['POWDERY_MILDEW_TOLERANT'], ['Rajasthan', 'Madhya Pradesh', 'Gujarat'], 'छाछिया सहनशील।'),
      v('Pusa Kasuri', 'ICAR-IARI New Delhi', '5–6 cuts (leaf)', '25–30 (green leaves)', ['FAST_GROWING'], ['Punjab', 'Haryana', 'Rajasthan', 'Uttar Pradesh'], 'पत्ती (कसूरी) मेथी।')]
  }),
  AJWAIN: crop({
    hi: 'अजवाइन', en: 'Ajwain (Carom)', bot: 'Trachyspermum ammi', seasons: ['RABI'],
    seed: '1.5–2 kg', winHi: 'अक्टूबर – नवम्बर', winEn: 'October – November', soil: ['MEDIUM_BLACK', 'SANDY_LOAM', 'ALLUVIAL'], ph: '6.5–8.0',
    water: 'LIMITED_IRRIGATION', drought: 'HIGH', rotHi: 'कम पानी में भी उपज; राजस्थान-गुजरात-म.प्र.।',
    npk: '16 : 8 : 8', fertHi: 'बुवाई पर DAP 17 kg + MOP 13 kg + यूरिया 10 kg; 30 दिन पर यूरिया 17 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '3–4 सिंचाई।',
    dis: [SEEDSPICE_PM, APHID], vars: [v('AA 1', 'AAU Anand (NRCSS network)', '150–160', '5–6', ['HIGH_YIELD'], ['Gujarat', 'Rajasthan', 'Madhya Pradesh'], 'गुजरात हेतु।'),
      v('Ajmer Ajwain 2', 'ICAR-NRCSS Ajmer', '140–150', '4–5', ['DROUGHT_TOLERANT'], ['Rajasthan', 'Madhya Pradesh'], 'असिंचित में भी।')]
  }),
  BLACK_PEPPER: crop({
    hi: 'काली मिर्च', en: 'Black Pepper', bot: 'Piper nigrum', seasons: ['PERENNIAL'],
    seed: '~1,100 rooted cuttings per acre (on standards)', winHi: 'जून – जुलाई (मानसून में रोपण)', winEn: 'June – July (monsoon planting)',
    soil: ['RED_LATERITIC', 'HILL_ACIDIC'], ph: '5.0–6.5', water: 'RAINFED_OK', drought: 'LOW', rotHi: 'सुपारी, नारियल व कॉफी बागान में सहारे पर बेल।',
    npk: '20 : 8 : 28 (पुरानी बेलें)', fertHi: 'प्रति बेल (3+ वर्ष): गोबर खाद 10 kg + यूरिया 110 g + SSP 250 g + MOP 230 g, दो भाग में (मई-जून व सितम्बर)।', minHi: 'अम्लीय मिट्टी में चूना 500 g/बेल (अप्रैल-मई)।',
    waterHi: 'वर्षा आधारित; गर्मी में (जनवरी–मई) सिंचाई से उपज बढ़ती है।',
    dis: [d('क्विक विल्ट (फाइटोफ्थोरा जड़ सड़न)', 'disease', 'बेल के पास जल निकास; पोटैशियम फॉस्फोनेट 3 ml/लीटर छिड़काव व जड़ में; ट्राइकोडर्मा।'), d('पोल्लू भृंग', 'pest', 'जुलाई व सितम्बर में नीम तेल; अधिक पर क्विनालफॉस 25 EC 2 ml/लीटर।')],
    vars: [v('Panniyur 1', 'KAU Panniyur', 'Bearing from year 3', '5–8 (dry, per acre)', ['HIGH_YIELD'], ['Kerala', 'Karnataka', 'Tamil Nadu'], 'खुले बागान हेतु संकर।'),
      v('IISR Thevam', 'ICAR-IISR Kozhikode', 'Bearing from year 3', '5–7 (dry, per acre)', ['WILT_TOLERANT'], ['Kerala', 'Karnataka'], 'फाइटोफ्थोरा सहनशील।')]
  }),
  CARDAMOM: crop({
    hi: 'छोटी इलायची', en: 'Small Cardamom', bot: 'Elettaria cardamomum', seasons: ['PERENNIAL'],
    seed: '~400–450 suckers / seedlings per acre', winHi: 'जून – जुलाई (मानसून में रोपण)', winEn: 'June – July (monsoon planting)',
    soil: ['HILL_ACIDIC', 'RED_LATERITIC'], ph: '5.0–6.5', water: 'RAINFED_OK', drought: 'LOW', rotHi: 'केरल-कर्नाटक-तमिलनाडु के छायादार पहाड़ी जंगल-बागान।',
    npk: '30 : 30 : 60 (फल देने वाले बाग)', fertHi: 'फल देने वाले बागान में प्रति एकड़ यूरिया 65 kg + SSP 190 kg + MOP 100 kg, दो भाग में (मई-जून व सितम्बर-अक्टूबर)।', minHi: 'जिंक सल्फेट 0.5% छिड़काव।',
    waterHi: 'गर्मी (फरवरी–मई) में 10–15 दिन पर छिड़काव/ड्रिप सिंचाई।',
    dis: [d('कट्टे (मोज़ेक)', 'disease', 'रोगी पौधे उखाड़ें; रोगमुक्त पौध।'), d('थ्रिप्स व तना छेदक', 'pest', 'नीम तेल; अधिक पर अनुशंसित कीटनाशक मसाला बोर्ड सलाह अनुसार।')],
    vars: [v('Njallani Green Gold', 'Farmer variety, Spices Board recognised', 'Bearing from year 3', '3–6 (dry, per acre)', ['HIGH_YIELD'], ['Kerala', 'Tamil Nadu'], 'सर्वाधिक प्रचलित।'),
      v('ICRI 1', 'ICAR-ICRI Myladumpara (Spices Board)', 'Bearing from year 3', '2–3 (dry, per acre)', ['HIGH_YIELD'], ['Kerala', 'Karnataka'], 'मालाबार प्रकार।')]
  }),
  COCONUT: crop({
    hi: 'नारियल', en: 'Coconut', bot: 'Cocos nucifera', seasons: ['PERENNIAL'],
    seed: '70 seedlings per acre (7.5 × 7.5 m)', winHi: 'मई – जून (मानसून से पहले) या सितम्बर – अक्टूबर', winEn: 'May – June (pre-monsoon) or Sep – Oct',
    soil: ['COASTAL_SANDY', 'RED_LATERITIC', 'SANDY_LOAM', 'ALLUVIAL'], ph: '5.2–8.0', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'पेड़ों के बीच केला, अनानास, काली मिर्च, कोको अंतरफसल।',
    npk: 'प्रति ताड़ पेड़, हर साल: 500 g N : 320 g P : 1200 g K', fertHi: 'प्रति पेड़ प्रति वर्ष: गोबर खाद 25–50 kg + यूरिया 1.1 kg + SSP 2 kg + MOP 2 kg, दो भाग में (मई-जून व सितम्बर-अक्टूबर)।', minHi: 'मैग्नीशियम सल्फेट 500 g व बोरेक्स 50 g प्रति पेड़ प्रति वर्ष।',
    waterHi: 'गर्मी में ड्रिप से 40–60 लीटर/पेड़/दिन; नारियल की भूसी से थाला ढकें।',
    dis: [d('गैंडा भृंग (राइनो बीटल)', 'pest', 'खाद गड्ढों में मेटाराइज़ियम; फेरोमोन ट्रैप; पत्तों की धुरी में नीम खली + रेत।'), d('रूट (विल्ट) व कली सड़न', 'disease', 'कली सड़न पर ग्रसित भाग साफ कर बोर्डो पेस्ट; जल निकास।'), d('सफेद मक्खी (रुगोस स्पाइरलिंग)', 'pest', 'पीले चिपचिपे ट्रैप; मित्र कीट (एनकार्सिया) संरक्षण; रासायनिक छिड़काव न करें।')],
    vars: [v('Kalpa Sankara', 'ICAR-CPCRI Kasaragod', 'Bearing from year 4', '100–130 nuts/palm/year', ['HYBRID', 'EARLY'], ['Kerala', 'Karnataka', 'Tamil Nadu'], 'बौना×लंबा संकर।'),
      v('West Coast Tall', 'Traditional, CPCRI recommended', 'Bearing from year 6–7', '80–100 nuts/palm/year', ['HARDY'], ['Kerala', 'Karnataka', 'Goa', 'Maharashtra'], 'लंबी आयु, सूखा सहनशील।'),
      v('Chowghat Orange Dwarf', 'CPCRI / KAU', 'Bearing from year 3–4', '60–80 nuts/palm/year', ['DWARF'], ['Kerala', 'Tamil Nadu', 'Karnataka'], 'नरम (कच्चा) नारियल हेतु।')]
  }),
  ARECANUT: crop({
    hi: 'सुपारी', en: 'Arecanut', bot: 'Areca catechu', seasons: ['PERENNIAL'],
    seed: '540 seedlings per acre (2.7 × 2.7 m)', winHi: 'मई – जून या सितम्बर – अक्टूबर', winEn: 'May – June or Sep – Oct',
    soil: ['RED_LATERITIC', 'CLAY_LOAM', 'ALLUVIAL'], ph: '5.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'काली मिर्च, केला, कोको अंतरफसल।',
    npk: 'प्रति ताड़ पेड़, हर साल: 100 g N : 40 g P : 140 g K', fertHi: 'प्रति पेड़ प्रति वर्ष: गोबर खाद 12 kg + यूरिया 220 g + SSP 250 g + MOP 235 g, दो भाग में।', minHi: 'अम्लीय मिट्टी में चूना 500 g/पेड़।',
    waterHi: 'गर्मी में 4–7 दिन पर; ड्रिप सर्वोत्तम।', dis: [d('कोलेरोगा (फल सड़न)', 'disease', 'मानसून से पहले व 40 दिन बाद 1% बोर्डो मिश्रण।'), d('पीली पत्ती रोग', 'disease', 'संतुलित खाद; जल निकास; बहुत ग्रसित पेड़ बदलें।')],
    vars: [v('Mangala', 'ICAR-CPCRI Vittal', 'Bearing from year 5', '4–5 kg chali/palm', ['HIGH_YIELD', 'DWARF'], ['Karnataka', 'Kerala'], 'अर्ध-लंबी, जल्दी फल।'),
      v('Sumangala', 'ICAR-CPCRI Vittal', 'Bearing from year 5', '4–5 kg chali/palm', ['HIGH_YIELD'], ['Karnataka', 'Kerala', 'Assam'], 'अधिक उपज।')]
  }),
  CASHEW: crop({
    hi: 'काजू', en: 'Cashew', bot: 'Anacardium occidentale', seasons: ['PERENNIAL'],
    seed: '80 grafts per acre (7 × 7 m); high density 200', winHi: 'जून – अगस्त (मानसून में ग्राफ्ट रोपण)', winEn: 'June – August (graft planting in monsoon)',
    soil: ['RED_LATERITIC', 'COASTAL_SANDY', 'SANDY_LOAM'], ph: '5.0–6.5', water: 'RAINFED_OK', drought: 'HIGH', rotHi: 'कोंकण, गोवा, ओडिशा, आंध्र तट; ढलान वाली लैटेराइट ज़मीन हेतु।',
    npk: 'प्रति पेड़, हर साल: 500 g N : 125 g P : 125 g K', fertHi: 'प्रति पेड़ प्रति वर्ष (5+ वर्ष): यूरिया 1.1 kg + SSP 750 g + MOP 200 g, मानसून में।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'वर्षा आधारित; फूल-फल पर 2–3 सिंचाई से उपज बढ़ती है।', dis: [d('चाय मच्छर (टी मॉस्किटो बग)', 'pest', 'नई कोपल, फूल व फल पर लैम्डा-साइहैलोथ्रिन 5 EC 0.6 ml/लीटर — तीन बार।'), d('तना व जड़ छेदक', 'pest', 'ग्रसित भाग से सुंडी निकालें; प्रभावित पेड़ हटाएं।')],
    vars: [v('Vengurla 7', 'Dr. BSKKV Vengurla', 'Bearing from year 3', '8–10 kg nuts/tree', ['HIGH_YIELD', 'BOLD_SEED'], ['Maharashtra', 'Goa', 'Karnataka'], 'मोटे दाने।'),
      v('Ullal 3', 'UAHS Ullal', 'Bearing from year 3', '8–10 kg nuts/tree', ['HIGH_YIELD'], ['Karnataka', 'Kerala'], 'निर्यात ग्रेड।'),
      v('BPP 8', 'ANGRAU Bapatla', 'Bearing from year 3', '8–10 kg nuts/tree', ['HIGH_YIELD'], ['Andhra Pradesh', 'Odisha'], 'पूर्वी तट हेतु।')]
  }),
  TEA: crop({
    hi: 'चाय', en: 'Tea', bot: 'Camellia sinensis', seasons: ['PERENNIAL'],
    seed: '~5,000–5,500 plants per acre', winHi: 'असम: अक्टूबर – नवम्बर / अप्रैल – मई • दक्षिण: जून – जुलाई', winEn: 'Assam: Oct – Nov / Apr – May • South: Jun – Jul',
    soil: ['HILL_ACIDIC', 'TERAI_ALLUVIAL', 'RED_LATERITIC'], ph: '4.5–5.5', water: 'RAINFED_OK', drought: 'LOW', rotHi: 'छाया वृक्ष ज़रूरी; छोटे चाय किसान (असम, उत्तर बंगाल) हेतु चाय बोर्ड योजनाएँ।',
    npk: 'प्रति एकड़, हर साल (पूरी बढ़ी फसल, kg): 40–60 N : 10 : 40–60 K', fertHi: 'चाय बोर्ड/TRA सलाह अनुसार: परिपक्व बागान में यूरिया 90–130 kg + MOP 70–100 kg प्रति एकड़, 2–3 भाग में।', minHi: 'जिंक सल्फेट 2% छिड़काव; अम्लता अधिक हो तो डोलोमाइट।',
    waterHi: 'वर्षा आधारित; सर्दी-बसंत के सूखे में सिंचाई से पहली फ्लश बेहतर।', dis: [d('टी मॉस्किटो बग', 'pest', 'चाय बोर्ड की प्लांट प्रोटेक्शन कोड में अनुमत दवा ही; अवशेष सीमा (MRL) का ध्यान।'), d('लाल मकड़ी (रेड स्पाइडर माइट)', 'pest', 'सल्फर/नीम आधारित; PPC अनुसार।'), d('ब्लिस्टर ब्लाइट', 'disease', 'कॉपर ऑक्सीक्लोराइड (PPC अनुसार)।')],
    vars: [v('TV 1', 'Tea Research Association, Tocklai', 'Plucking from year 3', '8–12 (made tea, per acre)', ['HIGH_YIELD'], ['Assam', 'West Bengal'], 'टॉकलाई क्लोन।'),
      v('UPASI 9', 'UPASI Tea Research Foundation', 'Plucking from year 3', '10–14 (made tea, per acre)', ['DROUGHT_TOLERANT'], ['Tamil Nadu', 'Kerala', 'Karnataka'], 'दक्षिण भारत हेतु।')]
  }),
  COFFEE: crop({
    hi: 'कॉफी', en: 'Coffee', bot: 'Coffea arabica / C. canephora (robusta)', seasons: ['PERENNIAL'],
    seed: 'Arabica ~1,200, Robusta ~450 plants per acre', winHi: 'जून – जुलाई (मानसून में)', winEn: 'June – July (monsoon)',
    soil: ['HILL_ACIDIC', 'RED_LATERITIC'], ph: '5.0–6.5', water: 'RAINFED_OK', drought: 'LOW', rotHi: 'कर्नाटक (कोडगु, चिकमगलूर), केरल (वायनाड), तमिलनाडु; छाया में काली मिर्च के साथ।',
    npk: 'प्रति एकड़, हर साल (फल देने वाले बाग, kg): 32–48 N : 24–36 P : 32–48 K', fertHi: 'कॉफी बोर्ड सलाह अनुसार: फल देने वाले बागान में 3 भाग में — ब्लॉसम पूर्व, मानसून पूर्व व मानसून बाद।', minHi: 'जिंक सल्फेट + बोरॉन पत्तियों पर; अम्लता हो तो चूना।',
    waterHi: 'फरवरी–मार्च में "ब्लॉसम" व "बैकिंग" सिंचाई निर्णायक।', dis: [d('सफेद तना छेदक (अरेबिका)', 'pest', 'ग्रसित पौधे उखाड़कर जलाएं; छाया बनाए रखें; तने की रगड़ाई।'), d('पत्ती रतुआ', 'disease', '1% बोर्डो मिश्रण मानसून से पहले व बाद।')],
    vars: [v('Chandragiri (Sln 13)', 'CCRI Balehonnur (Coffee Board)', 'Bearing from year 3–4', '3–4 (clean coffee, per acre)', ['DWARF', 'RUST_RESISTANT'], ['Karnataka', 'Kerala', 'Tamil Nadu'], 'अरेबिका; पत्ती रतुआ सहनशील।'),
      v('S.274 (Robusta)', 'CCRI Balehonnur (Coffee Board)', 'Bearing from year 4', '4–5 (clean coffee, per acre)', ['HIGH_YIELD'], ['Karnataka', 'Kerala'], 'रोबस्टा चयन।')]
  }),
  RUBBER: crop({
    hi: 'रबड़', en: 'Natural Rubber', bot: 'Hevea brasiliensis', seasons: ['PERENNIAL'],
    seed: '~170–200 budded plants per acre', winHi: 'जून – जुलाई (मानसून में)', winEn: 'June – July (monsoon)',
    soil: ['RED_LATERITIC', 'HILL_ACIDIC'], ph: '4.5–6.0', water: 'RAINFED_OK', drought: 'LOW', rotHi: 'केरल, त्रिपुरा, असम; टैपिंग से पहले 6–7 साल अनानास/केला अंतरफसल।',
    npk: 'रबर बोर्ड का मिश्रण (जैसे 10:10:4:1.5 NPKMg)', fertHi: 'रबर बोर्ड की मिट्टी-पत्ती जाँच आधारित खाद; आमतौर पर मानसून से पहले व बाद दो भाग में।', minHi: 'मैग्नीशियम कमी में मैग्नीशियम सल्फेट।',
    waterHi: 'वर्षा आधारित; युवा पौधों को गर्मी में सिंचाई व छाया।', dis: [d('असामान्य पत्ती झड़न (फाइटोफ्थोरा)', 'disease', 'मानसून से पहले कॉपर ऑक्सीक्लोराइड का तेल-आधारित छिड़काव (रबर बोर्ड सलाह)।'), d('पिंक रोग', 'disease', 'ग्रसित छाल पर बोर्डो पेस्ट।')],
    vars: [v('RRII 105', 'Rubber Research Institute of India', 'Tapping from year 7', '~600–700 kg dry rubber/acre/year', ['HIGH_YIELD'], ['Kerala', 'Karnataka', 'Tamil Nadu'], 'सर्वाधिक प्रचलित क्लोन।'),
      v('RRII 430', 'Rubber Research Institute of India', 'Tapping from year 7', '~700–800 kg dry rubber/acre/year', ['HIGH_YIELD'], ['Kerala', 'Tripura', 'Assam'], 'नई उच्च उपज क्लोन।')]
  }),
  OIL_PALM: crop({
    hi: 'ऑयल पाम', en: 'Oil Palm', bot: 'Elaeis guineensis', seasons: ['PERENNIAL'],
    seed: '57 seedlings per acre (9 m triangle)', winHi: 'जून – सितम्बर (मानसून में)', winEn: 'June – September (monsoon)',
    soil: ['ALLUVIAL', 'RED_LATERITIC', 'COASTAL_SANDY', 'CLAY_LOAM'], ph: '5.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'NMEO-OP मिशन में पौध व रखरखाव अनुदान; पहले 3 साल अंतरफसल।',
    npk: 'प्रति ताड़ पेड़, हर साल: 1.2 kg N : 0.6 kg P : 1.2 kg K', fertHi: 'प्रति पेड़ प्रति वर्ष (4+ वर्ष): यूरिया 2.6 kg + SSP 3.75 kg + MOP 2 kg + मैग्नीशियम सल्फेट 0.5 kg, 2–3 भाग में।', minHi: 'बोरेक्स 100 g/पेड़/वर्ष।',
    waterHi: 'रोज़ 150–200 लीटर/पेड़ (ड्रिप) — पानी की कमी से उपज घटती है।', dis: [d('गैंडा भृंग', 'pest', 'फेरोमोन ट्रैप; खाद गड्ढों में मेटाराइज़ियम।'), d('बड रॉट', 'disease', 'ग्रसित ऊतक हटाकर बोर्डो पेस्ट।')],
    vars: [v('Tenera hybrid (D × P)', 'ICAR-IIOPR Pedavegi seed gardens', 'Bearing from year 3–4', '8–10 t FFB/acre/year (mature, irrigated)', ['HYBRID', 'HIGH_YIELD'], ['Andhra Pradesh', 'Telangana', 'Karnataka', 'Mizoram', 'Assam'], 'केवल मान्य बीज उद्यान के अंकुरित बीज लें।')]
  }),
  MARIGOLD: crop({
    hi: 'गेंदा', en: 'Marigold', bot: 'Tagetes erecta / T. patula', seasons: ['KHARIF', 'RABI', 'ZAID'],
    seed: '600–800 g nursery', winHi: 'वर्षा: जून – जुलाई • सर्दी: सितम्बर – अक्टूबर • गर्मी: जनवरी – फरवरी (पौध 25–30 दिन)', winEn: 'Rainy: Jun – Jul • Winter: Sep – Oct • Summer: Jan – Feb (25–30-day seedlings)',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.5–7.5', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'त्योहार/शादी के मौसम के अनुसार रोपाई; टमाटर-बैंगन की बॉर्डर फसल सूत्रकृमि घटाती है।',
    npk: '40 : 32 : 32', fertHi: 'रोपाई पर गोबर खाद 8 टन + DAP 70 kg + MOP 53 kg; 30 व 45 दिन पर यूरिया 25-25 kg प्रति एकड़।', minHi: 'जिंक सल्फेट 8 kg/एकड़।',
    waterHi: '5–7 दिन (गर्मी), 10–12 दिन (सर्दी) पर। रोपाई के 30–40 दिन पर शीर्ष तोड़ने (पिंचिंग) से फूल अधिक।',
    dis: [d('लाल मकड़ी (माइट)', 'pest', 'घुलनशील सल्फर 2 g/लीटर; नीम तेल।'), d('फूल सड़न / झुलसा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Pusa Narangi Gainda', 'ICAR-IARI New Delhi', '120–130', '80–100 (flowers)', ['HIGH_YIELD'], ['Delhi', 'Uttar Pradesh', 'Haryana', 'Rajasthan', 'Madhya Pradesh'], 'नारंगी बड़े फूल।'),
      v('Pusa Basanti Gainda', 'ICAR-IARI New Delhi', '135–145', '70–90 (flowers)', ['HIGH_YIELD'], ['Delhi', 'Uttar Pradesh', 'Punjab'], 'पीले फूल।')]
  }),
  TUBEROSE: crop({
    hi: 'रजनीगंधा', en: 'Tuberose', bot: 'Polianthes tuberosa', seasons: ['ZAID', 'KHARIF'],
    seed: '40,000–48,000 bulbs (2–3 cm)', winHi: 'फरवरी – अप्रैल (उत्तर) • दक्षिण: पूरे वर्ष', winEn: 'Feb – Apr (North) • South: most of the year',
    soil: ['SANDY_LOAM', 'ALLUVIAL'], ph: '6.5–7.5', water: 'IRRIGATED', drought: 'LOW', rotHi: '3 साल तक कटे फूल व खुले फूल; बल्ब की बिक्री भी।',
    npk: '80 : 32 : 32', fertHi: 'रोपाई पर गोबर खाद 10 टन + DAP 70 kg + MOP 53 kg; यूरिया 140 kg तीन भाग में प्रति एकड़।', minHi: 'जिंक/आयरन कमी में चिलेटेड छिड़काव।',
    waterHi: 'गर्मी में 5–7 दिन पर।', dis: [d('जड़ गाँठ सूत्रकृमि', 'pest', 'नीम खली 100 kg/एकड़; गेंदा अंतरफसल।'), d('तना सड़न', 'disease', 'जल निकास; बल्ब उपचार कार्बेन्डाजिम 2 g/लीटर।')],
    vars: [v('Prajwal', 'ICAR-IIHR Bengaluru', 'Flowering in 90–100 days', '50–60 (loose flowers)', ['HIGH_YIELD'], ['Karnataka', 'West Bengal', 'Tamil Nadu', 'Maharashtra'], 'सिंगल — खुले फूल हेतु।'),
      v('Arka Vaibhav', 'ICAR-IIHR Bengaluru', 'Flowering in 100–110 days', '1.2–1.5 lakh spikes/acre', ['HIGH_YIELD'], ['Karnataka', 'West Bengal', 'Uttar Pradesh'], 'सेमी-डबल — कटे फूल।')]
  }),
  ISABGOL: crop({
    hi: 'इसबगोल', en: 'Isabgol (Psyllium)', bot: 'Plantago ovata', seasons: ['RABI'],
    seed: '1.5–2 kg', winHi: '1–25 नवम्बर', winEn: '1–25 November', soil: ['SANDY_LOAM', 'SANDY_ARID', 'ALLUVIAL'], ph: '7.0–8.5',
    water: 'LIMITED_IRRIGATION', drought: 'HIGH', rotHi: 'गुजरात-राजस्थान की औषधीय फसल; पकते समय वर्षा से बीज झड़ जाते हैं।',
    npk: '12 : 10 : 0', fertHi: 'बुवाई पर DAP 22 kg + यूरिया 10 kg; 30 दिन पर यूरिया 8 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'बुवाई के तुरंत बाद हल्की, फिर 3–4 सिंचाई।', dis: [d('डाउनी मिल्ड्यू', 'disease', 'बीज उपचार मेटालैक्सिल; लक्षण पर मैंकोज़ेब 2 g/लीटर।'), APHID],
    vars: [v('GI 2', 'SDAU (Jagudan)', '110–120', '4–5', ['HIGH_YIELD'], ['Gujarat', 'Rajasthan'], 'प्रचलित किस्म।'),
      v('RI 89', 'SKNAU (Jobner)', '110–115', '4–5', ['DOWNY_MILDEW_RESISTANT'], ['Rajasthan', 'Madhya Pradesh'], 'राजस्थान हेतु।')]
  })
};
