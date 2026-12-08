// New almanac crops, batch 1: cereals & millets, pulses, oilseeds, other field crops.
// Sources: ICAR institute / SAU packages of practice (ICAR-IIMR, IIPR, IIOR, IIMR-millets,
// CRIJAF, CAZRI, IGFRI, CIMAP), TNAU Agritech portal, DES crop calendars. Doses per acre.
// Varieties are public-sector releases; releaseYear is null where not verified.
import { crop, v, d } from './crop-helpers.mjs';

export default {
  SORGHUM: crop({
    hi: 'ज्वार', en: 'Sorghum (Jowar)', bot: 'Sorghum bicolor', seasons: ['KHARIF', 'RABI'],
    seed: '3–4 kg (line sowing)', winHi: 'खरीफ: 15 जून – 10 जुलाई (मानसून आने पर) • रबी: 15 सितम्बर – 15 अक्टूबर',
    winEn: 'Kharif: 15 Jun – 10 Jul • Rabi: 15 Sep – 15 Oct', soil: ['BLACK_COTTON', 'MEDIUM_BLACK', 'RED_LATERITIC', 'ALLUVIAL'], ph: '6.0–8.0',
    water: 'RAINFED_OK', drought: 'HIGH', rotHi: 'ज्वार के बाद चना/कुसुम लें; ज्वार–अरहर अंतरफसल (2:1) सूखे में सुरक्षित।',
    npk: '32 : 16 : 16', fertHi: 'बुवाई पर DAP 35 kg + MOP 27 kg + यूरिया 25 kg; 30 दिन पर यूरिया 35 kg प्रति एकड़।',
    minHi: 'जिंक सल्फेट 10 kg/एकड़ हर 2–3 साल; लोहे की कमी पर फेरस सल्फेट 0.5% छिड़काव।',
    waterHi: 'वर्षा आधारित। रबी में गभोट व दाना भरते समय 1–2 सिंचाई से उपज बढ़ती है।',
    dis: [d('तना मक्खी (शूट फ्लाई)', 'pest', 'जल्दी बुवाई; बीज उपचार इमिडाक्लोप्रिड 600 FS 6 ml/kg बीज।'),
      d('तना छेदक', 'pest', '20–35 दिन पर ट्राइकोग्रामा कार्ड; पौधे की पोंगली में नीम दाने/नीम तेल।'),
      d('दाने का फफूंद (ग्रेन मोल्ड)', 'disease', 'समय पर कटाई; फूल पर मैंकोज़ेब 2 g/लीटर छिड़काव; दाना अच्छी तरह सुखाएं।')],
    vars: [v('CSV 27', 'ICAR-IIMR Hyderabad', '110–115', '12–14', ['HIGH_YIELD', 'FODDER_BONUS'], ['Maharashtra', 'Karnataka', 'Telangana', 'Madhya Pradesh'], 'खरीफ हेतु दाना व चारा दोनों अच्छा।'),
      v('CSV 29R', 'ICAR-IIMR Hyderabad', '115–120', '9–11', ['RABI', 'DROUGHT_TOLERANT'], ['Maharashtra', 'Karnataka', 'Telangana'], 'रबी ज्वार; मालदांडी से अधिक उपज, रोटी गुणवत्ता अच्छी।'),
      v('M 35-1 (Maldandi)', 'MPKV Rahuri', '115–120', '6–8', ['RABI', 'DROUGHT_TOLERANT', 'LOCAL_PREMIUM'], ['Maharashtra', 'Karnataka'], 'परंपरागत रबी किस्म; दाना चमकदार, भाव अच्छा।')]
  }),
  BARLEY: crop({
    hi: 'जौ', en: 'Barley', bot: 'Hordeum vulgare', seasons: ['RABI'],
    seed: '35–40 kg (irrigated), 30 kg (rainfed)', winHi: 'सिंचित: 1–25 नवम्बर • असिंचित: 20 अक्टूबर – 10 नवम्बर',
    winEn: 'Irrigated: 1–25 Nov • Rainfed: 20 Oct – 10 Nov', soil: ['ALLUVIAL', 'SANDY_LOAM', 'SANDY_ARID', 'SALINE_SODIC'], ph: '6.5–8.5',
    water: 'LIMITED_IRRIGATION', drought: 'HIGH', rotHi: 'ऊसर/लवणीय व कम पानी वाले खेत में गेहूँ की जगह जौ लाभकारी; बाद में मूँग लें।',
    npk: '24 : 12 : 8', fertHi: 'बुवाई पर DAP 26 kg + MOP 13 kg + यूरिया 15 kg; पहली सिंचाई पर यूरिया 26 kg प्रति एकड़।',
    minHi: 'जिंक सल्फेट 10 kg/एकड़ बुवाई पर; ऊसर में जिप्सम मिट्टी जाँच अनुसार।',
    waterHi: '2–3 सिंचाई: 25–30 दिन (कल्ले), 60–65 दिन (बाली निकलते समय) व दाना भरते समय।',
    dis: [d('पीला रतुआ', 'disease', 'प्रोपिकोनाजोल 25 EC 200 ml/एकड़ 200 लीटर पानी में।'),
      d('आवृत कंडुआ (कवर्ड स्मट)', 'disease', 'बीज उपचार कार्बोक्सिन 75 WP 2.5 g/kg बीज।'),
      d('माहू (चेपा)', 'pest', 'पीले चिपचिपे ट्रैप; अधिक होने पर नीम तेल 1500 ppm 5 ml/लीटर।')],
    vars: [v('RD 2907', 'RARI Durgapura (SKNAU)', '120–125', '16–20', ['SALINITY_TOLERANT', 'HIGH_YIELD'], ['Rajasthan', 'Haryana', 'Uttar Pradesh', 'Madhya Pradesh'], 'लवणीय/क्षारीय मिट्टी हेतु उपयुक्त छिलकेदार जौ।'),
      v('DWRB 137', 'ICAR-IIWBR Karnal', '130–135', '18–21', ['HIGH_YIELD', 'IRRIGATED'], ['Punjab', 'Haryana', 'Rajasthan', 'Uttar Pradesh'], 'माल्ट (बीयर उद्योग) हेतु; अनुबंध खेती में अच्छा भाव।'),
      v('RD 2794', 'RARI Durgapura (SKNAU)', '120–125', '14–17', ['RAINFED', 'DROUGHT_TOLERANT'], ['Rajasthan', 'Madhya Pradesh', 'Gujarat'], 'कम सिंचाई व असिंचित क्षेत्र हेतु।')]
  }),
  KODO_MILLET: crop({
    hi: 'कोदो', en: 'Kodo Millet', bot: 'Paspalum scrobiculatum', seasons: ['KHARIF'],
    seed: '4–5 kg', winHi: 'जून अंत – जुलाई मध्य (पहली अच्छी वर्षा पर)', winEn: 'Late June – mid July (first good rain)',
    soil: ['RED_LATERITIC', 'SANDY_LOAM', 'HILL_ACIDIC', 'MEDIUM_BLACK'], ph: '5.5–7.5', water: 'RAINFED_OK', drought: 'VERY_HIGH',
    rotHi: 'ढलान व कम उपजाऊ ज़मीन के लिए; कोदो के बाद अलसी/मसूर लें। श्री अन्न खरीद में माँग।',
    npk: '16 : 8 : 8', fertHi: 'बुवाई पर गोबर खाद 2 टन + DAP 17 kg + MOP 13 kg; 25–30 दिन पर यूरिया 20 kg प्रति एकड़।',
    minHi: 'अम्लीय मिट्टी में चूना 2 क्विंटल/एकड़।', waterHi: 'वर्षा आधारित; जलभराव न होने दें।',
    dis: [d('अंगमारी (हेड स्मट)', 'disease', 'बीज उपचार कार्बेन्डाजिम 2 g/kg; रोगी बालियाँ निकालकर नष्ट करें।'),
      d('तना मक्खी', 'pest', 'समय पर बुवाई; अधिक प्रकोप पर नीम तेल 5 ml/लीटर।')],
    vars: [v('JK 137', 'JNKVV Jabalpur', '85–90', '6–8', ['EARLY', 'DROUGHT_TOLERANT'], ['Madhya Pradesh', 'Chhattisgarh', 'Odisha'], 'जल्दी पकने वाली, सूखे में सुरक्षित।'),
      v('JK 48', 'JNKVV Jabalpur', '95–100', '7–9', ['HIGH_YIELD', 'RAINFED'], ['Madhya Pradesh', 'Chhattisgarh', 'Uttar Pradesh'], 'मध्य भारत की प्रचलित किस्म।')]
  }),
  LITTLE_MILLET: crop({
    hi: 'कुटकी', en: 'Little Millet (Kutki)', bot: 'Panicum sumatrense', seasons: ['KHARIF'],
    seed: '3–4 kg', winHi: 'जून अंत – जुलाई मध्य', winEn: 'Late June – mid July', soil: ['RED_LATERITIC', 'SANDY_LOAM', 'HILL_ACIDIC'], ph: '5.5–7.5',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'आदिवासी व पहाड़ी क्षेत्रों की सुरक्षित फसल; बाद में चना/सरसों लें।',
    npk: '16 : 8 : 0', fertHi: 'गोबर खाद 2 टन + DAP 17 kg बुवाई पर; 25 दिन पर यूरिया 20 kg प्रति एकड़।', minHi: 'आमतौर पर अलग सूक्ष्म पोषक की ज़रूरत नहीं।',
    waterHi: 'वर्षा आधारित; 60–70 दिन में पक जाती है।',
    dis: [d('बाली का कंडुआ (स्मट)', 'disease', 'बीज उपचार कार्बेन्डाजिम 2 g/kg बीज।'), d('तना मक्खी', 'pest', 'जल्दी बुवाई; खेत साफ रखें।')],
    vars: [v('JK 8', 'JNKVV Jabalpur', '75–80', '5–6', ['EARLY', 'DROUGHT_TOLERANT'], ['Madhya Pradesh', 'Chhattisgarh'], 'मध्य प्रदेश की प्रमुख कुटकी।'),
      v('OLM 203', 'OUAT Odisha', '80–85', '5–7', ['HIGH_YIELD'], ['Odisha', 'Andhra Pradesh', 'Jharkhand'], 'पूर्वी पठार हेतु।')]
  }),
  FOXTAIL_MILLET: crop({
    hi: 'कंगनी (काकुन)', en: 'Foxtail Millet', bot: 'Setaria italica', seasons: ['KHARIF'],
    seed: '3–4 kg', winHi: 'जुलाई प्रथम पखवाड़ा', winEn: 'First half of July', soil: ['RED_LATERITIC', 'SANDY_LOAM', 'MEDIUM_BLACK'], ph: '6.0–7.5',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'कंगनी–अरहर अंतरफसल; बाद में चना।',
    npk: '16 : 8 : 0', fertHi: 'DAP 17 kg + गोबर खाद 2 टन बुवाई पर; 25 दिन पर यूरिया 20 kg प्रति एकड़।', minHi: 'जिंक कमी वाली मिट्टी में जिंक सल्फेट 8 kg/एकड़।',
    waterHi: 'वर्षा आधारित; 75–90 दिन में तैयार।',
    dis: [d('ब्लास्ट', 'disease', 'ट्राइसाइक्लाज़ोल 75 WP 0.6 g/लीटर छिड़काव।'), d('डाउनी मिल्ड्यू (हरी बाली)', 'disease', 'बीज उपचार मेटालैक्सिल 6 g/kg; रोगी पौधे उखाड़ें।')],
    vars: [v('SiA 3156', 'ANGRAU (Nandyal)', '80–85', '8–10', ['HIGH_YIELD'], ['Andhra Pradesh', 'Karnataka', 'Telangana'], 'दक्षिण भारत की प्रचलित कंगनी।'),
      v('SiA 3085', 'ANGRAU (Nandyal)', '80–85', '8–9', ['BLAST_TOLERANT'], ['Andhra Pradesh', 'Karnataka', 'Tamil Nadu'], 'ब्लास्ट सहनशील।')]
  }),
  PROSO_MILLET: crop({
    hi: 'चीना (बर्रे)', en: 'Proso Millet (Cheena)', bot: 'Panicum miliaceum', seasons: ['KHARIF', 'ZAID'],
    seed: '4–5 kg', winHi: 'खरीफ: जुलाई • जायद: मार्च (सिंचित)', winEn: 'Kharif: July • Zaid: March (irrigated)', soil: ['SANDY_LOAM', 'ALLUVIAL', 'HILL_ACIDIC'], ph: '6.0–7.5',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'सबसे कम अवधि (60–70 दिन) — आलू/सरसों के बीच खाली समय में।',
    npk: '16 : 8 : 0', fertHi: 'DAP 17 kg बुवाई पर; 20 दिन पर यूरिया 20 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'जायद में 3–4 सिंचाई; खरीफ में वर्षा आधारित।',
    dis: [d('कंडुआ (स्मट)', 'disease', 'बीज उपचार कार्बेन्डाजिम 2 g/kg।'), d('पक्षी नुकसान', 'pest', 'पकते समय चमकीली पट्टी/रखवाली।')],
    vars: [v('TNAU 202', 'TNAU Coimbatore', '65–70', '7–8', ['EXTRA_EARLY'], ['Tamil Nadu', 'Karnataka', 'Andhra Pradesh'], 'बहुत कम अवधि।'),
      v('GPUP 21', 'UAS Bengaluru', '70–75', '7–9', ['HIGH_YIELD', 'EARLY'], ['Karnataka', 'Bihar', 'Uttar Pradesh'], 'अखिल भारतीय परीक्षण में अच्छी।')]
  }),
  BARNYARD_MILLET: crop({
    hi: 'सांवा (झंगोरा)', en: 'Barnyard Millet (Sanwa)', bot: 'Echinochloa frumentacea', seasons: ['KHARIF'],
    seed: '4–5 kg', winHi: 'जून अंत – जुलाई', winEn: 'Late June – July', soil: ['SANDY_LOAM', 'HILL_ACIDIC', 'ALLUVIAL'], ph: '5.5–7.5',
    water: 'RAINFED_OK', drought: 'HIGH', rotHi: 'उत्तराखंड पहाड़ों व उ.प्र. में व्रत का अन्न — अच्छा भाव।',
    npk: '16 : 8 : 0', fertHi: 'गोबर खाद 2 टन + DAP 17 kg; 25 दिन पर यूरिया 20 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।',
    waterHi: 'वर्षा आधारित; हल्का जलभराव सह लेती है।',
    dis: [d('कंडुआ (स्मट)', 'disease', 'बीज उपचार कार्बेन्डाजिम 2 g/kg।'), d('तना मक्खी', 'pest', 'समय पर बुवाई।')],
    vars: [v('VL Madira 207', 'ICAR-VPKAS Almora', '85–95', '8–9', ['HILL_ADAPTED', 'HIGH_YIELD'], ['Uttarakhand', 'Himachal Pradesh', 'Uttar Pradesh'], 'पहाड़ों हेतु।'),
      v('DHBM 93-3', 'UAS Dharwad', '80–85', '7–8', ['EARLY'], ['Karnataka', 'Tamil Nadu'], 'दक्षिण भारत हेतु।')]
  }),
  BLACKGRAM: crop({
    hi: 'उड़द', en: 'Black Gram (Urad)', bot: 'Vigna mungo', seasons: ['KHARIF', 'ZAID'],
    seed: '6–8 kg (kharif), 10–12 kg (summer)', winHi: 'खरीफ: जुलाई प्रथम पखवाड़ा • जायद: 15 फरवरी – 15 मार्च', winEn: 'Kharif: early July • Summer: 15 Feb – 15 Mar',
    soil: ['ALLUVIAL', 'MEDIUM_BLACK', 'CLAY_LOAM', 'SANDY_LOAM'], ph: '6.5–7.8', water: 'RAINFED_OK', drought: 'MEDIUM',
    rotHi: 'दलहन से मिट्टी में नाइट्रोजन बढ़ता है; धान-परती में रिले बुवाई सफल।',
    npk: '8 : 16 : 8', fertHi: 'बुवाई पर DAP 35 kg + MOP 13 kg (+ जिप्सम/सल्फर 8 kg) प्रति एकड़; बीज उपचार राइजोबियम + PSB।',
    minHi: 'जिंक सल्फेट 8 kg/एकड़; मोलिब्डेनम कमी में सोडियम मोलिब्डेट से बीज उपचार।', waterHi: 'खरीफ में वर्षा आधारित, जलभराव न हो। जायद में 3–4 सिंचाई (फूल व फली पर ज़रूरी)।',
    dis: [d('पीला मोज़ेक (सफेद मक्खी से)', 'disease', 'प्रतिरोधी किस्म; पीले ट्रैप 10/एकड़; रोगी पौधे उखाड़ें।'),
      d('पत्ती धब्बा (सर्कोस्पोरा)', 'disease', 'कार्बेन्डाजिम 1 g/लीटर छिड़काव।'), d('फली छेदक', 'pest', 'फेरोमोन ट्रैप; नीम सत्व 5%।')],
    vars: [v('PU 31', 'GBPUAT Pantnagar', '70–75', '4–5', ['YELLOW_MOSAIC_RESISTANT', 'WIDE_ADAPTABILITY'], ['Uttar Pradesh', 'Madhya Pradesh', 'Andhra Pradesh', 'Tamil Nadu', 'Rajasthan'], 'पीला मोज़ेक प्रतिरोधी; खरीफ व जायद दोनों में।'),
      v('IPU 2-43', 'ICAR-IIPR Kanpur', '80–85', '4–5', ['YELLOW_MOSAIC_RESISTANT'], ['Uttar Pradesh', 'Madhya Pradesh', 'Karnataka', 'Maharashtra'], 'मध्य व दक्षिण क्षेत्र हेतु।'),
      v('LBG 752', 'ANGRAU Lam', '75–80', '5–6', ['RABI', 'HIGH_YIELD'], ['Andhra Pradesh', 'Telangana', 'Odisha'], 'धान-परती (रबी) हेतु।')]
  }),
  LENTIL: crop({
    hi: 'मसूर', en: 'Lentil (Masoor)', bot: 'Lens culinaris', seasons: ['RABI'],
    seed: '16–18 kg (small seed), 20–24 kg (bold)', winHi: 'असिंचित: 15 अक्टूबर – 5 नवम्बर • धान-परती: 1–25 नवम्बर', winEn: 'Rainfed: 15 Oct – 5 Nov • Rice-fallow: 1–25 Nov',
    soil: ['ALLUVIAL', 'CLAY_LOAM', 'MEDIUM_BLACK', 'TERAI_ALLUVIAL'], ph: '6.0–7.8', water: 'RAINFED_OK', drought: 'MEDIUM',
    rotHi: 'धान के बाद नमी पर सबसे अच्छी दलहन; गेहूँ से कम पानी।',
    npk: '8 : 16 : 8', fertHi: 'बुवाई पर DAP 35 kg + MOP 13 kg + सल्फर 8 kg प्रति एकड़; बीज उपचार राइजोबियम + PSB।',
    minHi: 'जिंक सल्फेट 8 kg/एकड़; अम्लीय मिट्टी में बोरॉन 1 kg/एकड़।', waterHi: 'असिंचित में नमी पर; सिंचाई हो तो फली बनते समय 1 हल्की सिंचाई।',
    dis: [d('उकठा (विल्ट)', 'disease', 'प्रतिरोधी किस्म; बीज उपचार ट्राइकोडर्मा 4 g/kg; 3 साल फसल चक्र।'),
      d('रतुआ (रस्ट)', 'disease', 'लक्षण पर मैंकोज़ेब 2 g/लीटर।'), d('माहू', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [v('IPL 316', 'ICAR-IIPR Kanpur', '110–120', '5–6', ['RUST_RESISTANT', 'WILT_TOLERANT'], ['Madhya Pradesh', 'Uttar Pradesh', 'Rajasthan'], 'मध्य क्षेत्र हेतु मोटा दाना।'),
      v('Pusa Vaibhav (L 4147)', 'ICAR-IARI New Delhi', '125–130', '5–6', ['BIOFORTIFIED_IRON', 'RUST_RESISTANT'], ['Punjab', 'Haryana', 'Uttar Pradesh', 'Bihar'], 'आयरन अधिक; छोटा दाना।'),
      v('HUL 57', 'BHU Varanasi', '120–125', '5–6', ['RUST_RESISTANT', 'HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'West Bengal', 'Jharkhand'], 'पूर्वी भारत व धान-परती हेतु।')]
  }),
  FIELD_PEA: crop({
    hi: 'मटर', en: 'Pea (Field & Garden)', bot: 'Pisum sativum', seasons: ['RABI'],
    seed: '30–35 kg (garden/tall), 40 kg (dwarf/field)', winHi: '15 अक्टूबर – 15 नवम्बर (अगेती हरी मटर: अक्टूबर प्रथम सप्ताह)', winEn: '15 Oct – 15 Nov (early green pea: first week of Oct)',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'CLAY_LOAM', 'TERAI_ALLUVIAL'], ph: '6.0–7.5', water: 'LIMITED_IRRIGATION', drought: 'MEDIUM',
    rotHi: 'हरी मटर के बाद पछेती गेहूँ या जायद मूँग; मिट्टी में नाइट्रोजन बढ़ाती है।',
    npk: '8 : 24 : 16', fertHi: 'बुवाई पर DAP 52 kg + MOP 27 kg + गोबर खाद 4 टन प्रति एकड़; बीज उपचार राइजोबियम।',
    minHi: 'जिंक सल्फेट 8 kg/एकड़; मोलिब्डेनम कमी में सोडियम मोलिब्डेट।', waterHi: '2–3 सिंचाई: फूल आने से पहले व फली भरते समय। ज़्यादा पानी से जड़ गलन।',
    dis: [d('चूर्णिल आसिता (पाउडरी मिल्ड्यू)', 'disease', 'घुलनशील सल्फर 2 g/लीटर या हेक्साकोनाजोल 1 ml/लीटर।'),
      d('रतुआ', 'disease', 'मैंकोज़ेब 2 g/लीटर।'), d('फली छेदक', 'pest', 'फेरोमोन ट्रैप; नीम सत्व 5%।')],
    vars: [v('Arkel', 'Introduced, IARI recommended', '60–65 (green pod)', '30–35 (green pods)', ['EARLY', 'TABLE_PURPOSE'], ['Uttar Pradesh', 'Punjab', 'Haryana', 'Madhya Pradesh', 'Himachal Pradesh'], 'अगेती हरी मटर; मीठे दाने।'),
      v('Kashi Nandini', 'ICAR-IIVR Varanasi', '60–65 (green pod)', '40–44 (green pods)', ['EARLY', 'HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'Punjab', 'Jharkhand'], 'अगेती सब्जी मटर।'),
      v('IPFD 10-12 (Indra)', 'ICAR-IIPR Kanpur', '110–115', '8–10', ['POWDERY_MILDEW_TOLERANT', 'DWARF'], ['Uttar Pradesh', 'Madhya Pradesh', 'Bihar'], 'दाने वाली (सूखी) मटर।')]
  }),
  HORSEGRAM: crop({
    hi: 'कुलथी', en: 'Horse Gram (Kulthi)', bot: 'Macrotyloma uniflorum', seasons: ['KHARIF', 'RABI'],
    seed: '10–12 kg', winHi: 'खरीफ: अगस्त – सितम्बर (देर से) • दक्षिण रबी: अक्टूबर – नवम्बर', winEn: 'Late Kharif: Aug – Sep • South Rabi: Oct – Nov',
    soil: ['RED_LATERITIC', 'SANDY_LOAM', 'HILL_ACIDIC'], ph: '5.5–7.5', water: 'RAINFED_OK', drought: 'VERY_HIGH',
    rotHi: 'सबसे कठोर दलहन — ढलान व खराब ज़मीन पर; मिट्टी कटाव रोकती है।',
    npk: '8 : 16 : 0', fertHi: 'बुवाई पर DAP 35 kg प्रति एकड़; बीज उपचार राइजोबियम।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'वर्षा/शेष नमी पर; सिंचाई की ज़रूरत नहीं।',
    dis: [d('पीला मोज़ेक', 'disease', 'पीले ट्रैप; रोगी पौधे उखाड़ें।'), d('पाउडरी मिल्ड्यू', 'disease', 'घुलनशील सल्फर 2 g/लीटर।')],
    vars: [v('PHG 9', 'UAS Bengaluru', '90–95', '4–5', ['DROUGHT_TOLERANT', 'HIGH_YIELD'], ['Karnataka', 'Tamil Nadu', 'Andhra Pradesh'], 'दक्षिण भारत की प्रचलित कुलथी।'),
      v('Birsa Kulthi 1', 'BAU Ranchi', '90–100', '3–4', ['RAINFED_UPLAND'], ['Jharkhand', 'Odisha', 'Chhattisgarh'], 'टांड भूमि हेतु।')]
  }),
  MOTHBEAN: crop({
    hi: 'मोठ', en: 'Moth Bean', bot: 'Vigna aconitifolia', seasons: ['KHARIF'],
    seed: '4–5 kg', winHi: 'जुलाई प्रथम पखवाड़ा (पहली वर्षा पर)', winEn: 'First half of July (first rain)', soil: ['SANDY_ARID', 'SANDY_LOAM'], ph: '7.0–8.5',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'थार के रेतीले खेतों की सबसे सूखा-सहनशील दलहन; बाजरा के साथ अंतरफसल।',
    npk: '4 : 16 : 0', fertHi: 'बुवाई पर DAP 35 kg प्रति एकड़; बीज उपचार राइजोबियम।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'वर्षा आधारित।',
    dis: [d('पीला मोज़ेक', 'disease', 'जल्दी बुवाई; पीले ट्रैप।'), d('जैसिड (हरा तेला)', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [v('RMO 2251', 'SKRAU Bikaner', '62–65', '3–4', ['EARLY', 'DROUGHT_TOLERANT', 'YELLOW_MOSAIC_TOLERANT'], ['Rajasthan', 'Gujarat', 'Haryana'], 'जल्दी पकने वाली।'),
      v('CAZRI Moth 2', 'ICAR-CAZRI Jodhpur', '65–70', '3–4', ['DROUGHT_TOLERANT'], ['Rajasthan', 'Gujarat'], 'पश्चिमी राजस्थान हेतु।')]
  }),
  COWPEA: crop({
    hi: 'लोबिया (बोड़ा)', en: 'Cowpea (Lobia)', bot: 'Vigna unguiculata', seasons: ['KHARIF', 'ZAID'],
    seed: '8–10 kg (grain), 6–8 kg (vegetable)', winHi: 'खरीफ: जून अंत – जुलाई • जायद: फरवरी – मार्च', winEn: 'Kharif: late Jun – Jul • Summer: Feb – Mar',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'RED_LATERITIC'], ph: '6.0–7.5', water: 'RAINFED_OK', drought: 'HIGH',
    rotHi: 'सब्जी, दाना व चारा तीनों; हरी खाद के रूप में भी उत्तम।',
    npk: '8 : 16 : 8', fertHi: 'बुवाई पर DAP 35 kg + MOP 13 kg प्रति एकड़; बीज उपचार राइजोबियम।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'जायद में 5–6 सिंचाई; खरीफ में वर्षा आधारित।',
    dis: [d('माहू (काला चेपा)', 'pest', 'नीम तेल 5 ml/लीटर; अधिक पर इमिडाक्लोप्रिड 17.8 SL 0.3 ml/लीटर।'), d('मोज़ेक', 'disease', 'रोगी पौधे हटाएं; प्रतिरोधी किस्म।')],
    vars: [v('Kashi Kanchan', 'ICAR-IIVR Varanasi', '50–55 (green pod)', '50–60 (green pods)', ['MOSAIC_RESISTANT', 'EARLY'], ['Uttar Pradesh', 'Bihar', 'Punjab', 'Jharkhand'], 'सब्जी लोबिया; झाड़ीदार।'),
      v('Pusa Komal', 'ICAR-IARI New Delhi', '70–75', '5–6', ['DOUBLE_CROP'], ['Delhi', 'Haryana', 'Uttar Pradesh', 'Rajasthan'], 'दाना व सब्जी दोनों।')]
  }),
  RAJMA: crop({
    hi: 'राजमा', en: 'Rajma (Kidney Bean)', bot: 'Phaseolus vulgaris', seasons: ['RABI', 'KHARIF'],
    seed: '40–48 kg', winHi: 'मैदान (रबी): 20 अक्टूबर – 10 नवम्बर • पहाड़ (खरीफ): मई – जून', winEn: 'Plains (Rabi): 20 Oct – 10 Nov • Hills (Kharif): May – Jun',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'HILL_ACIDIC'], ph: '5.5–7.5', water: 'IRRIGATED', drought: 'LOW',
    rotHi: 'राजमा में जड़ ग्रंथियाँ कम बनती हैं — नाइट्रोजन अन्य दलहन से अधिक चाहिए।',
    npk: '36 : 24 : 12', fertHi: 'बुवाई पर DAP 52 kg + MOP 20 kg + यूरिया 20 kg; पहली सिंचाई पर यूरिया 35 kg प्रति एकड़।',
    minHi: 'जिंक सल्फेट 10 kg/एकड़; पत्तियों पर यूरिया 2% छिड़काव (30 व 50 दिन)।', waterHi: '3–4 सिंचाई; फूल व फली पर ज़रूरी।',
    dis: [d('एन्थ्रेक्नोज़', 'disease', 'बीज उपचार कार्बेन्डाजिम 2 g/kg; मैंकोज़ेब 2 g/लीटर छिड़काव।'), d('कोणीय पत्ती धब्बा', 'disease', 'कॉपर ऑक्सीक्लोराइड 3 g/लीटर।')],
    vars: [v('HUR 137', 'BHU Varanasi', '120–125', '7–8', ['HIGH_YIELD', 'RABI'], ['Uttar Pradesh', 'Bihar', 'Madhya Pradesh'], 'मैदानी रबी राजमा।'),
      v('PDR 14 (Uday)', 'ICAR-IIPR Kanpur', '125–130', '6–7', ['BOLD_SEED'], ['Uttar Pradesh', 'Maharashtra', 'Madhya Pradesh'], 'लाल चित्तीदार मोटा दाना।')]
  }),
  SESAME: crop({
    hi: 'तिल', en: 'Sesame (Til)', bot: 'Sesamum indicum', seasons: ['KHARIF', 'ZAID'],
    seed: '1.5–2 kg (mix with sand)', winHi: 'खरीफ: जुलाई प्रथम पखवाड़ा • जायद: फरवरी अंत – मार्च', winEn: 'Kharif: first half of July • Summer: late Feb – Mar',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'MEDIUM_BLACK', 'RED_LATERITIC'], ph: '5.5–8.0', water: 'RAINFED_OK', drought: 'HIGH',
    rotHi: 'जलभराव बिल्कुल नहीं सहता — मेड़ पर बोएं; तिल के बाद गेहूँ/चना।',
    npk: '16 : 8 : 8', fertHi: 'बुवाई पर DAP 17 kg + MOP 13 kg + यूरिया 10 kg + सल्फर 8 kg; 30 दिन पर यूरिया 17 kg प्रति एकड़।',
    minHi: 'गंधक (सल्फर) तेल बढ़ाता है; जिंक सल्फेट 8 kg/एकड़।', waterHi: 'खरीफ में वर्षा आधारित; जायद में 4–5 सिंचाई (फूल व फली बनते समय)।',
    dis: [d('फाइलोडी (फूल पत्ती बन जाना)', 'disease', 'रोग फुदका कीट से — रोगी पौधे उखाड़ें; जल्दी बुवाई।'),
      d('जड़/तना गलन (मैक्रोफोमिना)', 'disease', 'बीज उपचार ट्राइकोडर्मा 4 g/kg; जलभराव न हो।'), d('पत्ती मोड़क व फली छेदक', 'pest', 'नीम सत्व 5%; फेरोमोन ट्रैप।')],
    vars: [v('GT 10', 'JAU Gujarat', '80–85', '4–5', ['HIGH_YIELD'], ['Gujarat', 'Rajasthan', 'Madhya Pradesh'], 'सफेद दाना, निर्यात माँग।'),
      v('TKG 308', 'JNKVV Tikamgarh', '80–85', '4–5', ['HIGH_OIL', 'CHARCOAL_ROT_TOLERANT'], ['Madhya Pradesh', 'Uttar Pradesh', 'Chhattisgarh'], 'बुंदेलखंड व मध्य भारत हेतु।'),
      v('RT 351', 'SKNAU Rajasthan', '80–85', '3–4', ['DROUGHT_TOLERANT'], ['Rajasthan', 'Gujarat'], 'शुष्क क्षेत्र हेतु।')]
  }),
  SUNFLOWER: crop({
    hi: 'सूरजमुखी', en: 'Sunflower', bot: 'Helianthus annuus', seasons: ['RABI', 'ZAID', 'KHARIF'],
    seed: '2–2.5 kg (hybrid), 3–4 kg (variety)', winHi: 'जायद (उत्तर): फरवरी • रबी (दक्षिण): अक्टूबर – नवम्बर • खरीफ: जुलाई', winEn: 'Spring (North): Feb • Rabi (South): Oct – Nov • Kharif: Jul',
    soil: ['ALLUVIAL', 'MEDIUM_BLACK', 'BLACK_COTTON', 'SANDY_LOAM'], ph: '6.5–8.0', water: 'LIMITED_IRRIGATION', drought: 'MEDIUM',
    rotHi: 'आलू/गन्ना के बाद बसंत में; मधुमक्खी बक्से रखने से दाना भराव बढ़ता है।',
    npk: '32 : 24 : 16', fertHi: 'बुवाई पर DAP 52 kg + MOP 27 kg + यूरिया 15 kg + सल्फर 8 kg; 30 दिन पर यूरिया 35 kg प्रति एकड़।',
    minHi: 'बोरॉन 0.2% (बोरेक्स) छिड़काव फूल की कली पर — खाली दाने कम होते हैं।', waterHi: '4–5 सिंचाई; कली, फूल व दाना भरते समय सबसे ज़रूरी।',
    dis: [d('अल्टरनेरिया पत्ती झुलसा', 'disease', 'मैंकोज़ेब 2.5 g/लीटर 10–15 दिन पर।'), d('सिर (हेड) छेदक', 'pest', 'फेरोमोन ट्रैप; NPV 250 LE/एकड़।'), d('तोता/पक्षी', 'pest', 'पकते समय रखवाली।')],
    vars: [v('KBSH 44', 'UAS Bengaluru', '90–95', '7–9', ['HYBRID', 'HIGH_YIELD'], ['Karnataka', 'Maharashtra', 'Andhra Pradesh', 'Telangana'], 'सार्वजनिक संकर।'),
      v('DRSH 1', 'ICAR-IIOR Hyderabad', '90–95', '7–8', ['HYBRID', 'HIGH_OIL'], ['Karnataka', 'Telangana', 'Maharashtra', 'Haryana'], 'तेल अधिक।'),
      v('Morden', 'Introduced, public-sector variety', '75–80', '4–5', ['EARLY', 'OPV_SEED_SAVEABLE'], ['Uttar Pradesh', 'Bihar', 'Punjab'], 'कम अवधि; बीज बचा सकते हैं।')]
  }),
  CASTOR: crop({
    hi: 'अरंडी', en: 'Castor', bot: 'Ricinus communis', seasons: ['KHARIF'],
    seed: '4–5 kg (hybrid)', winHi: 'वर्षा आधारित: जुलाई • सिंचित (गुजरात): अगस्त', winEn: 'Rainfed: July • Irrigated (Gujarat): August',
    soil: ['SANDY_LOAM', 'RED_LATERITIC', 'SANDY_ARID', 'MEDIUM_BLACK'], ph: '6.0–8.0', water: 'RAINFED_OK', drought: 'HIGH',
    rotHi: 'गुजरात-राजस्थान की नकदी फसल; अरंडी के बाद गेहूँ/जीरा न लें — अगले मौसम दलहन लें।',
    npk: '32 : 16 : 0', fertHi: 'बुवाई पर DAP 35 kg + यूरिया 15 kg; 35–40 व 60 दिन पर यूरिया 25-25 kg प्रति एकड़।',
    minHi: 'गंधक 8 kg/एकड़ तेल बढ़ाता है।', waterHi: 'सिंचित में ड्रिप सर्वोत्तम; बाली (स्पाइक) बनते समय नमी ज़रूरी।',
    dis: [d('विल्ट', 'disease', 'प्रतिरोधी संकर; बीज उपचार ट्राइकोडर्मा 10 g/kg।'), d('सेमीलूपर (अर्धकुंडलक) व कैप्सूल छेदक', 'pest', 'बेसिलस थुरिंजिएंसिस 1 g/लीटर; फेरोमोन ट्रैप।'), d('ग्रे रॉट (बाली सड़न)', 'disease', 'लगातार वर्षा में कार्बेन्डाजिम 1 g/लीटर।')],
    vars: [v('GCH 7', 'SDAU Gujarat', '210–240 (multiple pickings)', '14–18', ['HYBRID', 'WILT_RESISTANT', 'HIGH_YIELD'], ['Gujarat', 'Rajasthan'], 'विल्ट प्रतिरोधी संकर।'),
      v('DCH 519', 'ICAR-IIOR Hyderabad', '150–180', '8–10', ['HYBRID', 'WILT_RESISTANT'], ['Telangana', 'Andhra Pradesh', 'Karnataka'], 'वर्षा आधारित दक्षिण हेतु।')]
  }),
  LINSEED: crop({
    hi: 'अलसी', en: 'Linseed (Alsi)', bot: 'Linum usitatissimum', seasons: ['RABI'],
    seed: '10–12 kg (utera 15 kg)', winHi: 'असिंचित: 15 अक्टूबर – 5 नवम्बर • उतेरा (धान में): कटाई से 10–15 दिन पहले', winEn: 'Rainfed: 15 Oct – 5 Nov • Utera (relay in paddy): 10–15 days before harvest',
    soil: ['MEDIUM_BLACK', 'BLACK_COTTON', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.0–7.5', water: 'RAINFED_OK', drought: 'MEDIUM',
    rotHi: 'धान-परती में उतेरा से बिना जुताई अतिरिक्त आय।',
    npk: '16 : 8 : 8', fertHi: 'बुवाई पर DAP 17 kg + MOP 13 kg + यूरिया 10 kg + सल्फर 8 kg; सिंचित में 30 दिन पर यूरिया 17 kg प्रति एकड़।',
    minHi: 'गंधक 8 kg/एकड़।', waterHi: 'असिंचित; सिंचाई हो तो फूल व दाना भरते समय 1–2।',
    dis: [d('अल्टरनेरिया झुलसा व रतुआ', 'disease', 'मैंकोज़ेब 2.5 g/लीटर।'), d('बड फ्लाई (कली मक्खी)', 'pest', 'जल्दी बुवाई; नीम तेल 5 ml/लीटर।')],
    vars: [v('JLS 95', 'JNKVV Jabalpur', '110–115', '5–6', ['RUST_RESISTANT'], ['Madhya Pradesh', 'Chhattisgarh', 'Uttar Pradesh'], 'असिंचित हेतु।'),
      v('Shekhar', 'CSAUAT Kanpur', '120–125', '5–6', ['HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'Jharkhand'], 'मैदानी क्षेत्र।')]
  }),
  NIGER: crop({
    hi: 'रामतिल (जगनी)', en: 'Niger (Ramtil)', bot: 'Guizotia abyssinica', seasons: ['KHARIF'],
    seed: '2–3 kg', winHi: 'अगस्त – सितम्बर (देर खरीफ)', winEn: 'August – September (late Kharif)', soil: ['RED_LATERITIC', 'HILL_ACIDIC', 'SANDY_LOAM'], ph: '5.5–7.5',
    water: 'RAINFED_OK', drought: 'HIGH', rotHi: 'आदिवासी क्षेत्र की तेल फसल; कमज़ोर ज़मीन पर भी उपज।',
    npk: '8 : 8 : 4', fertHi: 'DAP 17 kg + MOP 7 kg + यूरिया 10 kg बुवाई पर प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'वर्षा आधारित।',
    dis: [d('अमरबेल (कस्कुटा)', 'pest', 'प्रमाणित साफ बीज; खेत में दिखते ही उखाड़ें।'), d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')],
    vars: [v('JNS 28', 'JNKVV Chhindwara', '95–100', '2–3', ['HIGH_OIL'], ['Madhya Pradesh', 'Chhattisgarh', 'Odisha', 'Maharashtra'], 'मध्य भारत हेतु।'),
      v('Birsa Niger 3', 'BAU Ranchi', '95–100', '2–3', ['RAINFED_UPLAND'], ['Jharkhand', 'Odisha'], 'टांड भूमि।')]
  }),
  SAFFLOWER: crop({
    hi: 'कुसुम (करडी)', en: 'Safflower (Kardi)', bot: 'Carthamus tinctorius', seasons: ['RABI'],
    seed: '6–8 kg', winHi: '15 सितम्बर – 15 अक्टूबर (शेष नमी पर)', winEn: '15 Sep – 15 Oct (residual moisture)', soil: ['BLACK_COTTON', 'MEDIUM_BLACK'], ph: '6.5–8.5',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'काली मिट्टी की गहरी नमी पर; ज्वार/सोयाबीन के बाद।',
    npk: '16 : 8 : 0', fertHi: 'बुवाई पर DAP 17 kg + यूरिया 25 kg प्रति एकड़।', minHi: 'गंधक 8 kg/एकड़।', waterHi: 'शेष नमी पर; 1 सिंचाई (शाखा बनते समय) से उपज बढ़ती है।',
    dis: [d('माहू (चेपा)', 'pest', 'नीम तेल 5 ml/लीटर; अधिक पर डाइमेथोएट 30 EC 1 ml/लीटर।'), d('अल्टरनेरिया पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2.5 g/लीटर।')],
    vars: [v('PBNS 12', 'VNMKV Parbhani', '130–135', '5–6', ['DROUGHT_TOLERANT'], ['Maharashtra', 'Karnataka'], 'काँटेदार; सूखा सहनशील।'),
      v('ISF 764', 'ICAR-IIOR Hyderabad', '125–130', '5–6', ['HIGH_OIL'], ['Maharashtra', 'Karnataka', 'Telangana'], 'तेल अधिक।')]
  }),
  JUTE: crop({
    hi: 'जूट (पटसन)', en: 'Jute', bot: 'Corchorus olitorius / C. capsularis', seasons: ['KHARIF'],
    seed: '2–2.5 kg (line sowing)', winHi: 'मार्च अंत – मई (तोषा: अप्रैल – मई)', winEn: 'Late March – May (tossa: April – May)', soil: ['ALLUVIAL', 'TERAI_ALLUVIAL', 'CLAY_LOAM'], ph: '5.5–7.5',
    water: 'RAINFED_OK', drought: 'LOW', rotHi: 'जूट के बाद रोपा धान; बंगाल-असम-बिहार की नकदी फसल।',
    npk: '24 : 12 : 12', fertHi: 'बुवाई पर DAP 26 kg + MOP 20 kg + यूरिया 15 kg; 21 व 42 दिन पर यूरिया 20-20 kg प्रति एकड़।',
    minHi: 'अम्लीय मिट्टी में चूना; गंधक 8 kg/एकड़।', waterHi: 'प्रारंभिक सूखे में 1–2 सिंचाई; बाद में वर्षा पर। सड़ाई (रेटिंग) हेतु साफ पानी चाहिए।',
    dis: [d('तना गलन (मैक्रोफोमिना)', 'disease', 'बीज उपचार कार्बेन्डाजिम 2 g/kg; जलभराव रोकें।'), d('सेमीलूपर व बिहार बालदार सुंडी', 'pest', 'नीम सत्व; अधिक पर लैम्डा-साइहैलोथ्रिन 5 EC 1 ml/लीटर।')],
    vars: [v('JRO 204 (Suren)', 'ICAR-CRIJAF Barrackpore', '120', '12–14 (fibre)', ['HIGH_YIELD'], ['West Bengal', 'Assam', 'Bihar', 'Odisha'], 'तोषा जूट; बारीक रेशा।'),
      v('JRO 8432 (Shakti Tossa)', 'ICAR-CRIJAF Barrackpore', '120', '12–13 (fibre)', ['HIGH_YIELD'], ['West Bengal', 'Assam', 'Bihar'], 'उच्च रेशा उपज।')]
  }),
  GUAR: crop({
    hi: 'ग्वार', en: 'Cluster Bean (Guar)', bot: 'Cyamopsis tetragonoloba', seasons: ['KHARIF'],
    seed: '6–8 kg (grain)', winHi: 'जुलाई प्रथम पखवाड़ा (पहली वर्षा पर)', winEn: 'First half of July (first rain)', soil: ['SANDY_ARID', 'SANDY_LOAM'], ph: '7.0–8.5',
    water: 'RAINFED_OK', drought: 'VERY_HIGH', rotHi: 'ग्वार गम उद्योग की माँग; ग्वार के बाद सरसों/गेहूँ में नाइट्रोजन कम लगती है।',
    npk: '8 : 16 : 0', fertHi: 'बुवाई पर DAP 35 kg प्रति एकड़; बीज उपचार राइजोबियम।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'वर्षा आधारित; फूल पर सूखा हो तो 1 सिंचाई।',
    dis: [d('जीवाणु पत्ती झुलसा', 'disease', 'बीज को 56°C गर्म पानी में 10 मिनट रखकर उपचारित करें; प्रतिरोधी किस्म लें; एंटीबायोटिक का प्रयोग न करें।'), d('जड़ गलन', 'disease', 'बीज उपचार ट्राइकोडर्मा 4 g/kg।')],
    vars: [v('RGC 1066', 'SKRAU / ARS Durgapura', '85–90', '4–5', ['EARLY', 'DROUGHT_TOLERANT'], ['Rajasthan', 'Haryana', 'Gujarat'], 'गम की मात्रा अच्छी।'),
      v('HG 365', 'CCS HAU Hisar', '85–90', '4–5', ['EARLY', 'HIGH_YIELD'], ['Haryana', 'Rajasthan', 'Punjab'], 'हरियाणा-राजस्थान हेतु।')]
  }),
  BERSEEM: crop({
    hi: 'बरसीम (चारा)', en: 'Berseem (Fodder)', bot: 'Trifolium alexandrinum', seasons: ['RABI'],
    seed: '10–12 kg (+ 1 kg mustard for first cut)', winHi: '1 अक्टूबर – 15 नवम्बर', winEn: '1 Oct – 15 Nov', soil: ['ALLUVIAL', 'CLAY_LOAM', 'MEDIUM_BLACK'], ph: '6.5–8.0',
    water: 'IRRIGATED', drought: 'LOW', rotHi: 'सर्दियों का सबसे पौष्टिक हरा चारा; 5–6 कटाई। बाद में मक्का/ज्वार चारा।',
    npk: '8 : 32 : 8', fertHi: 'बुवाई पर DAP 70 kg + MOP 13 kg प्रति एकड़; बीज उपचार राइजोबियम।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'हर कटाई के बाद सिंचाई; सर्दी में 12–15 दिन पर।',
    dis: [d('तना गलन', 'disease', 'जलभराव न हो; बीज उपचार कार्बेन्डाजिम 2 g/kg।'), d('कासनी खरपतवार', 'pest', 'प्रमाणित साफ बीज ही लें।')],
    vars: [v('BL 42', 'PAU Ludhiana', '5–6 cuts', '320–360 (green fodder)', ['HIGH_YIELD', 'FODDER'], ['Punjab', 'Haryana', 'Uttar Pradesh', 'Rajasthan'], 'लंबी अवधि तक कटाई।'),
      v('Wardan', 'ICAR-IGFRI Jhansi', '4–5 cuts', '280–320 (green fodder)', ['FODDER'], ['Uttar Pradesh', 'Madhya Pradesh', 'Bihar'], 'मध्य व पूर्वी भारत हेतु।')]
  }),
  MENTHA: crop({
    hi: 'मेंथा (पिपरमिंट)', en: 'Mentha (Mint)', bot: 'Mentha arvensis', seasons: ['ZAID'],
    seed: '160–200 kg suckers (roots)', winHi: 'जनवरी अंत – फरवरी (सकर) • गेहूँ बाद: मार्च – अप्रैल (पौध रोपाई)', winEn: 'Late Jan – Feb (suckers) • After wheat: Mar – Apr (transplant)',
    soil: ['ALLUVIAL', 'SANDY_LOAM', 'TERAI_ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'उ.प्र. की तेल फसल; मेंथा के बाद धान।',
    npk: '48 : 24 : 16', fertHi: 'रोपाई पर DAP 52 kg + MOP 27 kg; यूरिया 70 kg तीन भाग में (30, 60 दिन व पहली कटाई बाद) प्रति एकड़।',
    minHi: 'जिंक सल्फेट 10 kg/एकड़।', waterHi: 'गर्मी में 6–8 दिन पर सिंचाई; कटाई से 10 दिन पहले बंद।',
    dis: [d('पत्ती लपेटक व बालदार सुंडी', 'pest', 'नीम तेल 5 ml/लीटर; बेसिलस थुरिंजिएंसिस।'), d('जड़ सड़न', 'disease', 'स्वस्थ सकर; ट्राइकोडर्मा से उपचार।')],
    vars: [v('CIM Kranti', 'CSIR-CIMAP Lucknow', '90–100 (first harvest)', '50–60 kg oil per acre', ['HIGH_OIL', 'HIGH_YIELD'], ['Uttar Pradesh', 'Bihar', 'Punjab'], 'तेल उपज अधिक।'),
      v('CIM Unnati', 'CSIR-CIMAP Lucknow', '90–100 (first harvest)', '45–55 kg oil per acre', ['HIGH_OIL'], ['Uttar Pradesh', 'Uttarakhand', 'Madhya Pradesh'], 'मेंथॉल अधिक।')]
  })
};
