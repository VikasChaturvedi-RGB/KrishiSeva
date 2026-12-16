// New almanac crops, batch 2: vegetables and tuber crops.
// Sources: ICAR-IIVR Varanasi, ICAR-IARI, ICAR-IIHR Bengaluru, ICAR-CTCRI, PAU / TNAU packages of practice.
import { crop, v, d } from './crop-helpers.mjs';

const FRUITFLY = d('फल मक्खी', 'pest', 'क्यू-ल्यूर ट्रैप 6/एकड़; गिरे व सड़े फल गड्ढे में दबाएं।');
const PM = d('चूर्णिल आसिता (पाउडरी मिल्ड्यू)', 'disease', 'घुलनशील सल्फर 2 g/लीटर या हेक्साकोनाजोल 5 EC 1 ml/लीटर।');
const DM = d('मृदुरोमिल आसिता (डाउनी मिल्ड्यू)', 'disease', 'मेटालैक्सिल + मैंकोज़ेब 2.5 g/लीटर।');
const CUC_FERT = 'बुवाई/रोपाई पर गोबर खाद 4 टन + DAP 44 kg + MOP 33 kg; यूरिया 50 kg दो भाग में — बेल बढ़ते समय व फूल पर प्रति एकड़।';

export default {
  BRINJAL: crop({
    hi: 'बैंगन', en: 'Brinjal (Eggplant)', bot: 'Solanum melongena', seasons: ['KHARIF', 'RABI', 'ZAID'],
    seed: '160–200 g (nursery), hybrid 100–120 g', winHi: 'खरीफ पौध: जून • रबी पौध: अक्टूबर • जायद पौध: जनवरी; रोपाई 25–30 दिन की पौध', winEn: 'Nursery Jun (Kharif), Oct (Rabi), Jan (Summer); transplant 25–30-day seedlings',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'CLAY_LOAM', 'MEDIUM_BLACK'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'टमाटर–मिर्च–बैंगन (एक ही कुल) लगातार न लगाएं; बीच में दलहन/गोभी लें।',
    npk: '48 : 24 : 24', fertHi: 'रोपाई पर गोबर खाद 8 टन + DAP 52 kg + MOP 40 kg; यूरिया 85 kg तीन भाग में (30, 60, 90 दिन) प्रति एकड़।',
    minHi: 'बोरॉन 0.1% व जिंक 0.5% छिड़काव फूल पर।', waterHi: 'गर्मी में 4–5 दिन, सर्दी में 10–12 दिन पर; ड्रिप सर्वोत्तम।',
    dis: [d('तना व फल छेदक', 'pest', 'फेरोमोन ट्रैप 40/एकड़; ग्रसित शाखाएँ/फल तोड़कर नष्ट करें; अधिक पर क्लोरएंट्रानिलिप्रोल 18.5 SC 0.3 ml/लीटर।'),
      d('छोटी पत्ती रोग (फुदका से)', 'disease', 'रोगी पौधे उखाड़ें; फुदका हेतु नीम तेल 5 ml/लीटर।'), d('जीवाणु उकठा', 'disease', 'प्रतिरोधी किस्म; फसल चक्र; जलभराव न हो।')],
    vars: [v('Pusa Purple Long', 'ICAR-IARI New Delhi', '120–140', '100–120', ['HIGH_YIELD'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh', 'Rajasthan'], 'लंबा बैंगनी फल; उत्तरी मैदान।'),
      v('Kashi Taru', 'ICAR-IIVR Varanasi', '140–150', '140–160', ['HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'Jharkhand', 'Punjab'], 'लंबा बैंगनी फल, अधिक उपज।'),
      v('Arka Neelkanth', 'ICAR-IIHR Bengaluru', '140–150', '120–140', ['WILT_RESISTANT'], ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Kerala'], 'जीवाणु उकठा प्रतिरोधी; गोल-अंडाकार फल।')]
  }),
  CABBAGE: crop({
    hi: 'पत्ता गोभी', en: 'Cabbage', bot: 'Brassica oleracea var. capitata', seasons: ['RABI'],
    seed: '200–250 g (OP), 100–150 g (hybrid) nursery', winHi: 'मैदान पौध: सितम्बर – अक्टूबर (रोपाई अक्टूबर – नवम्बर) • पहाड़: मार्च – जून', winEn: 'Plains nursery: Sep – Oct (transplant Oct – Nov) • Hills: Mar – Jun',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'CLAY_LOAM'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'गोभी कुल के बाद गोभी कुल न लें (क्लब रूट/कीट बढ़ते हैं)।',
    npk: '48 : 24 : 24', fertHi: 'रोपाई पर गोबर खाद 8 टन + DAP 52 kg + MOP 40 kg; यूरिया 85 kg दो भाग में (25 व 45 दिन) प्रति एकड़।',
    minHi: 'बोरॉन 1 kg/एकड़ (सिर फटना कम); मोलिब्डेनम कमी में सोडियम मोलिब्डेट।', waterHi: '8–10 दिन पर; सिर बनते समय नमी एकसार रखें (सूखा-गीला से सिर फटता है)।',
    dis: [d('डायमंड बैक मॉथ (हीरक पृष्ठ पतंगा)', 'pest', 'हर 25 पंक्ति पर 2 पंक्ति सरसों (ट्रैप फसल); बीटी 1 g/लीटर; नीम सत्व 5%।'),
      d('काला सड़न (ब्लैक रॉट)', 'disease', 'बीज को 50°C गर्म पानी में 30 मिनट; रोगी पौधे हटाएं; कॉपर ऑक्सीक्लोराइड 3 g/लीटर।')],
    vars: [v('Golden Acre', 'ICAR-IARI recommended', '60–70 (after transplant)', '80–100', ['EARLY'], ['Punjab', 'Haryana', 'Uttar Pradesh', 'Bihar', 'Madhya Pradesh'], 'अगेती; छोटे गोल सिर।'),
      v('Pusa Drumhead', 'ICAR-IARI New Delhi', '90–100 (after transplant)', '120–140', ['HIGH_YIELD'], ['Uttar Pradesh', 'Punjab', 'Himachal Pradesh', 'Uttarakhand'], 'पछेती; बड़े चपटे सिर।')]
  }),
  CAULIFLOWER: crop({
    hi: 'फूल गोभी', en: 'Cauliflower', bot: 'Brassica oleracea var. botrytis', seasons: ['KHARIF', 'RABI'],
    seed: '200–250 g nursery', winHi: 'अगेती पौध: मई – जून • मध्य: जुलाई – अगस्त • पछेती: सितम्बर – अक्टूबर (किस्म के अनुसार समूह ज़रूरी)', winEn: 'Early nursery: May – Jun • Mid: Jul – Aug • Late: Sep – Oct (match variety group to season)',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'CLAY_LOAM'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'गलत मौसम में गलत समूह की किस्म लगाने से फूल नहीं बनता या फूल बिखर जाता है।',
    npk: '48 : 24 : 24', fertHi: 'रोपाई पर गोबर खाद 8 टन + DAP 52 kg + MOP 40 kg; यूरिया 85 kg दो भाग में प्रति एकड़।',
    minHi: 'बोरॉन 1 kg/एकड़ (भूरा सड़न/खोखला तना रोके); मोलिब्डेनम कमी से "व्हिपटेल" — सोडियम मोलिब्डेट 0.1%।', waterHi: '7–10 दिन पर; फूल बनते समय नमी की कमी न हो।',
    dis: [d('डायमंड बैक मॉथ', 'pest', 'सरसों ट्रैप फसल; बीटी 1 g/लीटर।'), d('काला सड़न', 'disease', 'गर्म पानी से बीज उपचार; कॉपर ऑक्सीक्लोराइड 3 g/लीटर।'), d('बोरॉन कमी (भूरा फूल)', 'disease', 'बोरेक्स 0.2% छिड़काव।')],
    vars: [v('Pusa Meghna', 'ICAR-IARI New Delhi', '60–70 (after transplant)', '50–60', ['EARLY', 'HEAT_TOLERANT'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh'], 'अगेती गर्मी सहन समूह।'),
      v('Pusa Snowball K-1', 'ICAR-IARI (Katrain)', '90–100 (after transplant)', '80–100', ['RABI', 'HIGH_YIELD'], ['Punjab', 'Haryana', 'Uttar Pradesh', 'Himachal Pradesh'], 'पछेती सर्दी समूह; सफेद ठोस फूल।'),
      v('Pusa Sharad', 'ICAR-IARI New Delhi', '80–90 (after transplant)', '70–90', ['HIGH_YIELD'], ['Uttar Pradesh', 'Punjab', 'Bihar'], 'मध्य मौसम।')]
  }),
  OKRA: crop({
    hi: 'भिंडी', en: 'Okra (Bhindi)', bot: 'Abelmoschus esculentus', seasons: ['ZAID', 'KHARIF'],
    seed: '6–8 kg (summer), 4–5 kg (rainy)', winHi: 'जायद: फरवरी – मार्च • खरीफ: जून – जुलाई', winEn: 'Summer: Feb – Mar • Rainy: Jun – Jul',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM',
    rotHi: 'हर 2–3 दिन तुड़ाई से अच्छा भाव; पीला मोज़ेक सहनशील किस्म ही लें।',
    npk: '40 : 20 : 20', fertHi: 'बुवाई पर गोबर खाद 6 टन + DAP 44 kg + MOP 33 kg; यूरिया 70 kg दो भाग में (30 व 45 दिन) प्रति एकड़।',
    minHi: 'बोरॉन 0.1% फूल पर।', waterHi: 'गर्मी में 4–5 दिन पर; खरीफ में जल निकास ज़रूरी।',
    dis: [d('पीला शिरा मोज़ेक (सफेद मक्खी से)', 'disease', 'सहनशील किस्म; पीले ट्रैप 10/एकड़; रोगी पौधे उखाड़ें।'),
      d('तना व फल छेदक', 'pest', 'ग्रसित फल तोड़ें; फेरोमोन ट्रैप; नीम सत्व 5%।'), PM],
    vars: [v('Kashi Pragati', 'ICAR-IIVR Varanasi', '90–100', '50–60', ['YVMV_TOLERANT', 'HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'Jharkhand', 'Punjab'], 'पीला मोज़ेक सहनशील।'),
      v('Arka Anamika', 'ICAR-IIHR Bengaluru', '100–110', '45–55', ['YVMV_TOLERANT'], ['Karnataka', 'Andhra Pradesh', 'Maharashtra', 'Tamil Nadu'], 'दोनों मौसम हेतु।'),
      v('Parbhani Kranti', 'VNMKV Parbhani', '90–100', '40–48', ['YVMV_TOLERANT'], ['Maharashtra', 'Madhya Pradesh', 'Gujarat'], 'मध्य भारत में प्रचलित।')]
  }),
  SWEET_POTATO: crop({
    hi: 'शकरकंद', en: 'Sweet Potato', bot: 'Ipomoea batatas', seasons: ['KHARIF', 'RABI'],
    seed: '16,000–20,000 vine cuttings (20–30 cm)', winHi: 'खरीफ: जून – अगस्त • रबी (दक्षिण/पूर्व): अक्टूबर – नवम्बर', winEn: 'Kharif: Jun – Aug • Rabi (South/East): Oct – Nov',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'RED_LATERITIC'], ph: '5.5–7.0', water: 'RAINFED_OK', drought: 'MEDIUM',
    rotHi: 'मेड़ पर लगाएं; 100–120 दिन में तैयार — कम लागत की फसल।',
    npk: '20 : 20 : 30', fertHi: 'रोपाई पर गोबर खाद 4 टन + DAP 44 kg + MOP 50 kg; 30 दिन पर यूरिया 25 kg प्रति एकड़।',
    minHi: 'पोटाश से कंद अच्छे बनते हैं।', waterHi: 'वर्षा आधारित; सूखे में 10–12 दिन पर; खुदाई से 3 सप्ताह पहले बंद।',
    dis: [d('शकरकंद घुन (वीविल)', 'pest', 'स्वस्थ बेल; मिट्टी चढ़ाएं ताकि कंद खुले न रहें; फेरोमोन ट्रैप।')],
    vars: [v('Sree Bhadra', 'ICAR-CTCRI Thiruvananthapuram', '90–105', '80–100', ['EARLY'], ['Kerala', 'Odisha', 'West Bengal', 'Uttar Pradesh'], 'कम अवधि।'),
      v('Bhu Sona', 'ICAR-CTCRI (RS Bhubaneswar)', '105–110', '70–80', ['BIOFORTIFIED'], ['Odisha', 'West Bengal', 'Bihar', 'Uttar Pradesh'], 'नारंगी गूदा — बीटा कैरोटीन अधिक।')]
  }),
  TAPIOCA: crop({
    hi: 'टैपिओका (कसावा)', en: 'Tapioca (Cassava)', bot: 'Manihot esculenta', seasons: ['PERENNIAL'],
    seed: '4,000 stem cuttings (15–20 cm)', winHi: 'केरल: अप्रैल – मई व सितम्बर – अक्टूबर • तमिलनाडु: दिसम्बर – फरवरी', winEn: 'Kerala: Apr – May & Sep – Oct • Tamil Nadu: Dec – Feb',
    soil: ['RED_LATERITIC', 'SANDY_LOAM', 'COASTAL_SANDY'], ph: '5.0–7.0', water: 'RAINFED_OK', drought: 'HIGH',
    rotHi: 'केरल-तमिलनाडु की प्रमुख कंद फसल; साबूदाना व स्टार्च उद्योग की माँग।',
    npk: '20 : 20 : 40', fertHi: 'रोपाई पर गोबर खाद 5 टन + DAP 44 kg + MOP 33 kg; 60 दिन पर यूरिया 25 kg + MOP 33 kg प्रति एकड़।',
    minHi: 'अम्लीय मिट्टी में चूना/डोलोमाइट; जिंक कमी में जिंक सल्फेट।', waterHi: 'वर्षा आधारित; सिंचाई से उपज दोगुनी।',
    dis: [d('कसावा मोज़ेक', 'disease', 'रोगमुक्त कटिंग; सफेद मक्खी नियंत्रण; प्रतिरोधी किस्म।')],
    vars: [v('Sree Reksha', 'ICAR-CTCRI Thiruvananthapuram', '10 months', '160–180', ['MOSAIC_RESISTANT', 'HIGH_YIELD'], ['Kerala', 'Tamil Nadu'], 'मोज़ेक प्रतिरोधी।'),
      v('H 226', 'ICAR-CTCRI Thiruvananthapuram', '10 months', '120–140', ['HIGH_YIELD'], ['Kerala', 'Tamil Nadu', 'Andhra Pradesh'], 'स्टार्च उद्योग हेतु।')]
  }),
  RADISH: crop({
    hi: 'मूली', en: 'Radish', bot: 'Raphanus sativus', seasons: ['RABI', 'KHARIF'],
    seed: '4–5 kg', winHi: 'एशियाई (मैदान): अगस्त – नवम्बर • यूरोपियन: अक्टूबर – फरवरी', winEn: 'Asiatic (plains): Aug – Nov • European: Oct – Feb',
    soil: ['SANDY_LOAM', 'ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: '40–50 दिन की फसल; मेड़ पर बोएं — जड़ सीधी व लंबी।',
    npk: '24 : 20 : 20', fertHi: 'बुवाई पर गोबर खाद 4 टन + DAP 44 kg + MOP 33 kg; 20 दिन पर यूरिया 17 kg प्रति एकड़।',
    minHi: 'बोरॉन कमी से जड़ खोखली — बोरेक्स 4 kg/एकड़।', waterHi: '6–8 दिन पर हल्की; अधिक-कम पानी से जड़ फटती है।',
    dis: [d('माहू', 'pest', 'नीम तेल 5 ml/लीटर।'), d('सफेद रतुआ / पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('Pusa Chetki', 'ICAR-IARI New Delhi', '40–45', '100–120', ['EARLY', 'HEAT_TOLERANT'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh'], 'गर्मी/बरसात में भी।'),
      v('Kashi Sweta', 'ICAR-IIVR Varanasi', '40–45', '120–130', ['HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'Jharkhand'], 'सफेद लंबी जड़।')]
  }),
  CARROT: crop({
    hi: 'गाजर', en: 'Carrot', bot: 'Daucus carota', seasons: ['RABI'],
    seed: '2.5–3 kg', winHi: 'एशियाई (लाल देसी): अगस्त अंत – अक्टूबर • यूरोपियन: अक्टूबर – नवम्बर', winEn: 'Asiatic (red desi): late Aug – Oct • European: Oct – Nov',
    soil: ['SANDY_LOAM', 'ALLUVIAL'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'गहरी भुरभुरी मिट्टी ज़रूरी; कच्ची गोबर खाद से जड़ें फट जाती हैं।',
    npk: '24 : 20 : 24', fertHi: 'बुवाई पर सड़ी गोबर खाद 6 टन + DAP 44 kg + MOP 40 kg; 30 दिन पर यूरिया 17 kg प्रति एकड़।',
    minHi: 'बोरॉन 4 kg/एकड़ बोरेक्स।', waterHi: 'अंकुरण तक हल्की-हल्की; फिर 10–12 दिन पर।',
    dis: [d('पत्ती झुलसा', 'disease', 'मैंकोज़ेब 2 g/लीटर।'), d('जड़ गाँठ सूत्रकृमि', 'pest', 'फसल चक्र; गेंदा की अंतरफसल; नीम खली 100 kg/एकड़।')],
    vars: [v('Pusa Rudhira', 'ICAR-IARI New Delhi', '90–100', '120–140', ['HIGH_YIELD'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh', 'Rajasthan'], 'लाल देसी गाजर।'),
      v('Pusa Kesar', 'ICAR-IARI New Delhi', '90–100', '100–120', ['EARLY'], ['Punjab', 'Haryana', 'Uttar Pradesh', 'Madhya Pradesh'], 'गहरा लाल रंग।')]
  }),
  BOTTLE_GOURD: crop({
    hi: 'लौकी', en: 'Bottle Gourd (Lauki)', bot: 'Lagenaria siceraria', seasons: ['ZAID', 'KHARIF'],
    seed: '1.5–2 kg', winHi: 'जायद: फरवरी – मार्च • खरीफ: जून – जुलाई', winEn: 'Summer: Feb – Mar • Rainy: Jun – Jul',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'मचान पर चढ़ाने से फल सीधे व साफ, उपज अधिक।',
    npk: '32 : 20 : 20', fertHi: CUC_FERT, minHi: 'बोरॉन 0.1% फूल पर।', waterHi: 'गर्मी में 4–5 दिन पर; ड्रिप सर्वोत्तम।',
    dis: [FRUITFLY, PM, DM],
    vars: [v('Pusa Naveen', 'ICAR-IARI New Delhi', '55–60 (first picking)', '100–120', ['HIGH_YIELD', 'STRAIGHT_FRUIT'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh', 'Rajasthan'], 'सीधे बेलनाकार फल।'),
      v('Kashi Ganga', 'ICAR-IIVR Varanasi', '50–55 (first picking)', '160–180', ['EARLY', 'HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'Jharkhand', 'Madhya Pradesh'], 'अगेती, अधिक उपज।')]
  }),
  BITTER_GOURD: crop({
    hi: 'करेला', en: 'Bitter Gourd (Karela)', bot: 'Momordica charantia', seasons: ['ZAID', 'KHARIF'],
    seed: '2–2.5 kg', winHi: 'जायद: फरवरी – मार्च • खरीफ: जून – जुलाई', winEn: 'Summer: Feb – Mar • Rainy: Jun – Jul',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'मचान पर उपज व भाव दोनों अधिक; बीज 24 घंटे भिगोकर बोएं।',
    npk: '32 : 20 : 20', fertHi: CUC_FERT, minHi: 'बोरॉन 0.1% फूल पर।', waterHi: 'गर्मी में 5–6 दिन पर।',
    dis: [FRUITFLY, DM, PM],
    vars: [v('Pusa Do Mausami', 'ICAR-IARI New Delhi', '55–60 (first picking)', '50–60', ['DOUBLE_CROP'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh'], 'दोनों मौसम हेतु।'),
      v('Arka Harit', 'ICAR-IIHR Bengaluru', '55–60 (first picking)', '40–50', ['HIGH_YIELD'], ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh', 'Maharashtra'], 'मध्यम आकार, कम कड़वा।')]
  }),
  CUCUMBER: crop({
    hi: 'खीरा', en: 'Cucumber', bot: 'Cucumis sativus', seasons: ['ZAID', 'KHARIF'],
    seed: '1–1.5 kg', winHi: 'जायद: फरवरी – मार्च • खरीफ: जून – जुलाई • पॉलीहाउस: पूरे वर्ष', winEn: 'Summer: Feb – Mar • Rainy: Jun – Jul • Polyhouse: year-round',
    soil: ['SANDY_LOAM', 'ALLUVIAL'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: '40–45 दिन में तुड़ाई शुरू — कम समय की नकदी फसल।',
    npk: '32 : 20 : 20', fertHi: CUC_FERT, minHi: 'बोरॉन 0.1% फूल पर।', waterHi: 'गर्मी में 3–4 दिन पर; ड्रिप + मल्चिंग।',
    dis: [DM, PM, d('लाल कद्दू भृंग', 'pest', 'सुबह हाथ से पकड़ें; नीम तेल 5 ml/लीटर।')],
    vars: [v('Pusa Sanyog', 'ICAR-IARI New Delhi', '45–50 (first picking)', '80–100', ['HYBRID', 'EARLY'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh'], 'सार्वजनिक संकर।'),
      v('Swarna Sheetal', 'ICAR-RCER Ranchi', '45–50 (first picking)', '100–120', ['HIGH_YIELD', 'DOWNY_MILDEW_RESISTANT'], ['Jharkhand', 'Bihar', 'Odisha', 'West Bengal'], 'पूर्वी भारत हेतु।')]
  }),
  PUMPKIN: crop({
    hi: 'कद्दू (सीताफल)', en: 'Pumpkin', bot: 'Cucurbita moschata', seasons: ['ZAID', 'KHARIF'],
    seed: '1–1.5 kg', winHi: 'जायद: फरवरी – मार्च • खरीफ: जून – जुलाई', winEn: 'Summer: Feb – Mar • Rainy: Jun – Jul',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.0–7.5', water: 'RAINFED_OK', drought: 'MEDIUM', rotHi: 'लंबे समय तक भंडारण — दूर की मंडी तक बेच सकते हैं।',
    npk: '32 : 20 : 20', fertHi: CUC_FERT, minHi: 'बोरॉन 0.1% फूल पर।', waterHi: 'गर्मी में 6–7 दिन पर।',
    dis: [FRUITFLY, PM, d('लाल कद्दू भृंग', 'pest', 'सुबह हाथ से पकड़ें; नीम तेल 5 ml/लीटर।')],
    vars: [v('Kashi Harit', 'ICAR-IIVR Varanasi', '60–65 (first harvest)', '150–170', ['HIGH_YIELD', 'GOOD_STORAGE'], ['Uttar Pradesh', 'Bihar', 'Punjab', 'Jharkhand'], 'हरा फल, अधिक उपज।'),
      v('Arka Chandan', 'ICAR-IIHR Bengaluru', '120 (mature fruit)', '120–140', ['GOOD_STORAGE'], ['Karnataka', 'Tamil Nadu', 'Kerala', 'Andhra Pradesh'], 'नारंगी गूदा, लंबा भंडारण।')]
  }),
  WATERMELON: crop({
    hi: 'तरबूज', en: 'Watermelon', bot: 'Citrullus lanatus', seasons: ['ZAID'],
    seed: '1–1.5 kg (OP), 300–400 g (hybrid)', winHi: 'उत्तर: 15 फरवरी – 15 मार्च (नदी तट: जनवरी) • दक्षिण: दिसम्बर – जनवरी', winEn: 'North: 15 Feb – 15 Mar (river beds: Jan) • South: Dec – Jan',
    soil: ['SANDY_LOAM', 'SANDY_ARID', 'ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'गेहूँ के बाद खाली खेत में; ड्रिप + मल्चिंग से 40% पानी बचता है।',
    npk: '32 : 20 : 24', fertHi: CUC_FERT, minHi: 'बोरॉन 0.1% फूल पर; कैल्शियम कमी से फल का निचला भाग सड़ता है।', waterHi: 'गर्मी में 4–6 दिन पर; पकने से 7–10 दिन पहले सिंचाई कम (मिठास बढ़ती है)।',
    dis: [FRUITFLY, PM, d('लाल कद्दू भृंग', 'pest', 'सुबह हाथ से पकड़ें; नीम तेल 5 ml/लीटर।')],
    vars: [v('Arka Manik', 'ICAR-IIHR Bengaluru', '100–110', '100–120', ['HIGH_TSS_SWEET', 'POWDERY_MILDEW_TOLERANT'], ['Karnataka', 'Maharashtra', 'Andhra Pradesh', 'Tamil Nadu'], 'गहरा लाल गूदा, मीठा।'),
      v('Sugar Baby', 'Introduced, IARI recommended', '85–90', '80–100', ['EARLY', 'HIGH_TSS_SWEET'], ['Uttar Pradesh', 'Punjab', 'Rajasthan', 'Madhya Pradesh', 'Bihar'], 'छोटे गोल गहरे हरे फल।')]
  }),
  MUSKMELON: crop({
    hi: 'खरबूजा', en: 'Muskmelon', bot: 'Cucumis melo', seasons: ['ZAID'],
    seed: '400–500 g', winHi: 'उत्तर: 15 फरवरी – 15 मार्च (नदी तट: जनवरी)', winEn: 'North: 15 Feb – 15 Mar (river beds: Jan)',
    soil: ['SANDY_LOAM', 'SANDY_ARID', 'ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'रेतीली नदी तट भूमि में अगेती फसल — अच्छा भाव।',
    npk: '32 : 20 : 20', fertHi: CUC_FERT, minHi: 'बोरॉन 0.1% फूल पर।', waterHi: 'गर्मी में 5–6 दिन पर; पकने से पहले सिंचाई घटाएं।',
    dis: [d('चूर्णिल आसिता', 'disease', 'हेक्साकोनाजोल 5 EC 1 ml/लीटर (खरबूज में सल्फर कम मात्रा)।'), DM, FRUITFLY],
    vars: [v('Pusa Madhuras', 'ICAR-IARI New Delhi', '90–95', '50–60', ['HIGH_TSS_SWEET'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh', 'Rajasthan'], 'बहुत मीठा।'),
      v('Punjab Sunehri', 'PAU Ludhiana', '90–95', '55–65', ['HIGH_TSS_SWEET', 'GOOD_TRANSPORT'], ['Punjab', 'Haryana', 'Rajasthan'], 'मोटा छिलका — दूर भेजने योग्य।')]
  }),
  CAPSICUM: crop({
    hi: 'शिमला मिर्च', en: 'Capsicum', bot: 'Capsicum annuum var. grossum', seasons: ['RABI', 'KHARIF'],
    seed: '200 g (OP), 80–100 g (hybrid) nursery', winHi: 'मैदान पौध: अगस्त – सितम्बर (रोपाई सितम्बर – अक्टूबर) • पहाड़: मार्च – अप्रैल', winEn: 'Plains nursery: Aug – Sep (transplant Sep – Oct) • Hills: Mar – Apr',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'टमाटर/मिर्च/बैंगन के बाद न लगाएं; पॉलीहाउस में अधिक लाभ।',
    npk: '60 : 32 : 32', fertHi: 'रोपाई पर गोबर खाद 8 टन + DAP 70 kg + MOP 53 kg; यूरिया 100 kg तीन भाग में प्रति एकड़।',
    minHi: 'कैल्शियम नाइट्रेट 0.5% (फल का निचला सड़न रोके); बोरॉन 0.1%।', waterHi: '7–10 दिन पर; ड्रिप सर्वोत्तम।',
    dis: [d('थ्रिप्स व माइट (पत्ती मुड़ना)', 'pest', 'नीले ट्रैप; नीम तेल 5 ml/लीटर; अधिक पर फिप्रोनिल 5 SC 1.5 ml/लीटर।'), d('एन्थ्रेक्नोज़ / फल सड़न', 'disease', 'मैंकोज़ेब 2.5 g/लीटर।')],
    vars: [v('California Wonder', 'Introduced, public-sector recommended', '120–130', '60–80', ['TABLE_PURPOSE'], ['Himachal Pradesh', 'Karnataka', 'Maharashtra', 'Uttarakhand'], 'मोटी दीवार वाले बड़े फल।'),
      v('Arka Mohini', 'ICAR-IIHR Bengaluru', '130–140', '80–100', ['HIGH_YIELD'], ['Karnataka', 'Maharashtra', 'Tamil Nadu'], 'बड़े हरे फल।')]
  }),
  FRENCH_BEAN: crop({
    hi: 'फ्रासबीन (सेम)', en: 'French Bean', bot: 'Phaseolus vulgaris', seasons: ['RABI', 'KHARIF'],
    seed: '30–35 kg (bush)', winHi: 'मैदान: अक्टूबर – नवम्बर व फरवरी • पहाड़: मार्च – जून', winEn: 'Plains: Oct – Nov & Feb • Hills: Mar – Jun',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'HILL_ACIDIC'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'पाला व अधिक गर्मी दोनों से नुकसान — समय पर बुवाई।',
    npk: '24 : 24 : 20', fertHi: 'बुवाई पर गोबर खाद 6 टन + DAP 52 kg + MOP 33 kg; 30 दिन पर यूरिया 17 kg प्रति एकड़।', minHi: 'मोलिब्डेनम कमी में सोडियम मोलिब्डेट।',
    waterHi: '7–10 दिन पर; फूल पर सूखा न हो।', dis: [d('एन्थ्रेक्नोज़', 'disease', 'बीज उपचार कार्बेन्डाजिम 2 g/kg; मैंकोज़ेब 2 g/लीटर।'), d('रतुआ', 'disease', 'हेक्साकोनाजोल 1 ml/लीटर।')],
    vars: [v('Arka Komal', 'ICAR-IIHR Bengaluru', '70–75', '35–40', ['RUST_RESISTANT'], ['Karnataka', 'Maharashtra', 'Tamil Nadu', 'Kerala'], 'झाड़ीदार; फलियाँ सीधी।'),
      v('Pant Anupama', 'GBPUAT Pantnagar', '65–70', '35–40', ['EARLY'], ['Uttarakhand', 'Uttar Pradesh', 'Himachal Pradesh'], 'उत्तर भारत हेतु।')]
  }),
  SPINACH: crop({
    hi: 'पालक', en: 'Spinach (Palak)', bot: 'Spinacia oleracea / Beta vulgaris var. bengalensis', seasons: ['RABI'],
    seed: '10–12 kg', winHi: 'सितम्बर – नवम्बर (हर 15 दिन पर बुवाई से लगातार आपूर्ति)', winEn: 'Sep – Nov (sow every 15 days for steady supply)',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'CLAY_LOAM'], ph: '6.5–7.5', water: 'IRRIGATED', drought: 'LOW', rotHi: '25–30 दिन में पहली कटाई; 5–6 कटाई।',
    npk: '40 : 16 : 16', fertHi: 'बुवाई पर गोबर खाद 6 टन + DAP 35 kg + MOP 27 kg; हर कटाई बाद यूरिया 10–12 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: '6–8 दिन पर हल्की सिंचाई।', dis: [d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर; कटाई से 10 दिन पहले छिड़काव बंद।')],
    vars: [v('All Green', 'ICAR-IARI New Delhi', '6–7 cuts', '60–70', ['HIGH_YIELD'], ['Delhi', 'Punjab', 'Haryana', 'Uttar Pradesh'], 'देसी पालक; मुलायम पत्तियाँ।'),
      v('Pusa Bharati', 'ICAR-IARI New Delhi', '6–8 cuts', '70–80', ['HIGH_YIELD'], ['Delhi', 'Punjab', 'Uttar Pradesh', 'Bihar'], 'बड़ी पत्तियाँ, देर तक फूल नहीं।')]
  }),
  TARO: crop({
    hi: 'अरबी (घुइयाँ)', en: 'Taro (Arbi / Colocasia)', bot: 'Colocasia esculenta', seasons: ['KHARIF', 'ZAID'],
    seed: '300–350 kg cormels (20–25 g each)', winHi: 'फरवरी – मार्च (सिंचित) • जून – जुलाई (वर्षा)', winEn: 'Feb – Mar (irrigated) • Jun – Jul (rainfed)',
    soil: ['ALLUVIAL', 'CLAY_LOAM', 'SANDY_LOAM'], ph: '5.5–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'छायादार बाग़ में अंतरफसल के रूप में भी।',
    npk: '32 : 20 : 32', fertHi: 'रोपाई पर गोबर खाद 6 टन + DAP 44 kg + MOP 53 kg; 45 व 90 दिन पर यूरिया 25-25 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'नमी लगातार बनी रहे; 7–10 दिन पर।', dis: [d('अरबी पत्ती झुलसा (फाइटोफ्थोरा)', 'disease', 'मैंकोज़ेब 2.5 g/लीटर; जल निकास अच्छा रखें।')],
    vars: [v('Muktakeshi', 'ICAR-CTCRI (RS Bhubaneswar)', '160–180', '60–70', ['LEAF_SPOT_TOLERANT'], ['Odisha', 'West Bengal', 'Bihar', 'Uttar Pradesh'], 'पत्ती झुलसा सहनशील।'),
      v('Sree Rashmi', 'ICAR-CTCRI Thiruvananthapuram', '180–200', '60–70', ['HIGH_YIELD'], ['Kerala', 'Tamil Nadu', 'Odisha'], 'दक्षिण हेतु।')]
  }),
  ELEPHANT_FOOT_YAM: crop({
    hi: 'जिमीकंद (सूरन)', en: 'Elephant Foot Yam (Suran)', bot: 'Amorphophallus paeoniifolius', seasons: ['KHARIF'],
    seed: '2,000–2,400 kg (500 g corm pieces)', winHi: 'मार्च – मई (वर्षा से पहले)', winEn: 'March – May (before monsoon)',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'ALLUVIAL'], ph: '5.5–7.0', water: 'RAINFED_OK', drought: 'MEDIUM', rotHi: 'बीज लागत अधिक पर भाव अच्छा; बाग़ में अंतरफसल।',
    npk: '32 : 24 : 40', fertHi: 'रोपाई पर गोबर खाद 10 टन + DAP 52 kg + MOP 33 kg; 45 व 75 दिन पर यूरिया 25 kg + MOP 17 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'वर्षा आधारित; जलभराव से कंद सड़ता है।', dis: [d('कॉलर/कंद सड़न', 'disease', 'कंद के टुकड़े गोबर घोल + ट्राइकोडर्मा में डुबोकर लगाएं; जल निकास।')],
    vars: [v('Gajendra', 'ANGRAU (Kovvur)', '8–9 months', '120–160', ['HIGH_YIELD'], ['Andhra Pradesh', 'Bihar', 'West Bengal', 'Odisha', 'Uttar Pradesh'], 'खुजली रहित; बाज़ार में पसंद।'),
      v('Sree Padma', 'ICAR-CTCRI Thiruvananthapuram', '8–9 months', '120–150', ['HIGH_YIELD'], ['Kerala', 'Tamil Nadu', 'Odisha'], 'खुजली रहित।')]
  }),
  DRUMSTICK: crop({
    hi: 'सहजन (मुनगा)', en: 'Drumstick (Moringa)', bot: 'Moringa oleifera', seasons: ['PERENNIAL'],
    seed: '200–250 g seed (≈ 640 plants at 2.5 × 2.5 m)', winHi: 'जून – सितम्बर (वर्षा में रोपाई)', winEn: 'June – September (plant in rains)',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'MEDIUM_BLACK'], ph: '6.0–8.0', water: 'RAINFED_OK', drought: 'HIGH', rotHi: 'साल में 2 बार फली वाली (वार्षिक) किस्में; मेड़ पर भी लगा सकते हैं।',
    npk: '18 : 12 : 12 (प्रति पौधा: 45:15:30 g)', fertHi: 'प्रति पौधा गोबर खाद 10 kg; 3 माह पर यूरिया 100 g + SSP 100 g + MOP 50 g; 6 माह पर फिर यूरिया 100 g।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'स्थापना तक हर सप्ताह; फिर सूखा सह लेता है। फूल पर अधिक सिंचाई से फूल झड़ते हैं।', dis: [d('बालदार सुंडी', 'pest', 'तने पर इकट्ठी सुंडियाँ जला दें/नष्ट करें; नीम सत्व 5%।'), FRUITFLY],
    vars: [v('PKM 1', 'TNAU Periyakulam', '6–7 months to first pods', '80–100 (pods)', ['EARLY', 'HIGH_YIELD'], ['Tamil Nadu', 'Karnataka', 'Andhra Pradesh', 'Maharashtra', 'Gujarat'], 'बीज से वार्षिक सहजन।'),
      v('PKM 2', 'TNAU Periyakulam', '6–7 months to first pods', '90–110 (pods)', ['HIGH_YIELD'], ['Tamil Nadu', 'Kerala', 'Karnataka'], 'लंबी फलियाँ।')]
  })
};
