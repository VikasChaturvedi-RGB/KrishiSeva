// New almanac crops, batch 6: flowers (part 2 — seasonal, bedding, aromatic, bulbous & landscape flowers).
// Sources as batch 5 (ICAR-DFR, IIHR, IARI, CSIR-IHBT/CIMAP, SKUAST-K, YSPUHF, TNAU, NHB). Doses per acre.
import { crop, v, d } from './crop-helpers.mjs';

const APHID = d('माहू (चेपा)', 'pest', 'नीम तेल 5 ml/लीटर; पीले चिपचिपे ट्रैप।');
const PM = d('चूर्णिल आसिता (पाउडरी मिल्ड्यू)', 'disease', 'घुलनशील सल्फर 2 g/लीटर या हेक्साकोनाजोल 5 EC 1 ml/लीटर।');
const DAMP = d('पौध गलन (डैम्पिंग ऑफ)', 'disease', 'नर्सरी में ट्राइकोडर्मा; बीज उपचार कैप्टान/थायरम 3 g/kg; अधिक पानी नहीं।');
const ANNUAL_FERT = 'तैयारी पर गोबर खाद 8 टन + DAP 52 kg + MOP 33 kg; 30 व 45 दिन पर यूरिया 25-25 kg प्रति एकड़।';
// Winter annuals of the plains (Oct–Mar), grown for seed, nurseries, gardens and loose/cut flowers
const WINTER = {
  seasons: ['RABI'], soil: ['SANDY_LOAM', 'ALLUVIAL', 'CLAY_LOAM'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM',
  winHi: 'मैदान: पौध सितम्बर – अक्टूबर, रोपाई अक्टूबर – नवम्बर • पहाड़: मार्च – अप्रैल', winEn: 'Plains: nursery Sep – Oct, transplant Oct – Nov • Hills: Mar – Apr',
  npk: '40 : 24 : 20', fertHi: ANNUAL_FERT, minHi: 'आमतौर पर अलग ज़रूरत नहीं।', waterHi: 'सर्दी में 8–10 दिन पर; जलभराव न हो।'
};
const winter = (o) => crop(Object.assign({}, WINTER, o));
const SHRUB = {
  seasons: ['PERENNIAL'], soil: ['SANDY_LOAM', 'RED_LATERITIC', 'ALLUVIAL'], ph: '6.0–7.5', water: 'IRRIGATED', drought: 'MEDIUM', winHi: 'जून – सितम्बर (मानसून में)', winEn: 'June – September (monsoon)',
  npk: 'प्रति पौधा, हर साल: 50 : 50 : 50 g', fertHi: 'प्रति पौधा गोबर खाद 5 kg + यूरिया 110 g + SSP 300 g + MOP 85 g, दो भाग में।', minHi: 'आमतौर पर अलग ज़रूरत नहीं।', waterHi: 'गर्मी में 7–10 दिन पर।'
};
const shrub = (o) => crop(Object.assign({}, SHRUB, o));
const pub = (name, by, note, states, traits) => v(name, by, '—', '—', traits || ['HARDY'], states, note);

export default {
  HELICONIA: shrub({ hi: 'हेलिकोनिया', en: 'Heliconia', bot: 'Heliconia spp.', seed: '~2,000 rhizomes per acre', soil: ['RED_LATERITIC', 'CLAY_LOAM'], ph: '5.5–6.5', drought: 'LOW',
    rotHi: 'गर्म-नम तट व पूर्वोत्तर; लंबे समय टिकने वाला कटा फूल।', dis: [d('प्रकंद सड़न', 'disease', 'जल निकास; ट्राइकोडर्मा।')], vars: [pub('Heliconia psittacorum cultivars', 'Introduced (KAU / IIHR evaluated)', 'कटे फूल हेतु।', ['Kerala', 'Karnataka', 'Assam'], ['LONG_SHELF_LIFE'])] }),
  ALSTROEMERIA: crop({ hi: 'अल्स्ट्रोमेरिया', en: 'Alstroemeria', bot: 'Alstroemeria hybrids', seasons: ['PERENNIAL'], seed: '~16,000 rhizomes per acre (polyhouse)', winHi: 'पहाड़: फरवरी – मार्च • ठंडे पॉलीहाउस: सितम्बर – अक्टूबर', winEn: 'Hills: Feb – Mar • Cool polyhouse: Sep – Oct',
    soil: ['HILL_ACIDIC', 'SANDY_LOAM'], ph: '5.5–6.5', water: 'IRRIGATED', drought: 'LOW', rotHi: 'ठंडी जलवायु — हिमाचल, उत्तराखंड, कश्मीर, नीलगिरि।', npk: '40 : 30 : 60', fertHi: 'बेड में गोबर खाद 20 टन/एकड़; ड्रिप से घुलनशील NPK (K अधिक)।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'ड्रिप; मिट्टी ठंडी रहे।',
    dis: [d('जड़ सड़न', 'disease', 'जल निकास; ट्राइकोडर्मा।'), APHID], vars: [pub('Licensed cultivars', 'Private breeders (licensed)', 'CSIR-IHBT पालमपुर से सलाह।', ['Himachal Pradesh', 'Uttarakhand', 'Tamil Nadu'], ['HIGH_YIELD'])] }),
  LIMONIUM: winter({ hi: 'लिमोनियम (स्टेटिस)', en: 'Limonium (Statice)', bot: 'Limonium sinuatum', seed: '~400 g nursery', drought: 'HIGH', rotHi: 'सूखा व कटा फूल — गुलदस्ते का भराव; कम पानी।', dis: [DAMP],
    vars: [pub('Seed mixtures', 'Public / imported seed', 'बैंगनी, सफेद, पीले।', ['Himachal Pradesh', 'Karnataka', 'Maharashtra'])] }),
  CALENDULA: winter({ hi: 'गेंदा (कैलेंडुला)', en: 'Calendula (Pot Marigold)', bot: 'Calendula officinalis', seed: '~800 g nursery', rotHi: 'सर्दी का फूल; औषधीय/हर्बल उत्पादों में माँग।', dis: [PM, APHID],
    vars: [pub('Local orange / yellow', 'Public seed', 'बगीचे व सूखे फूल।', ['Punjab', 'Haryana', 'Uttar Pradesh', 'Himachal Pradesh'])] }),
  PETUNIA: winter({ hi: 'पेटूनिया', en: 'Petunia', bot: 'Petunia hybrida', seed: '~50–80 g nursery (fine seed)', rotHi: 'गमले व क्यारी का सर्दी फूल — नर्सरी पौध की बिक्री से आय।', dis: [DAMP],
    vars: [pub('F1 / OP seed mixtures', 'Public / private seed', 'नर्सरी व्यवसाय हेतु।', ['Delhi', 'Punjab', 'Karnataka', 'Maharashtra'])] }),
  SALVIA: winter({ hi: 'सैल्विया', en: 'Salvia (Scarlet Sage)', bot: 'Salvia splendens', seed: '~300 g nursery', rotHi: 'लाल फूल — क्यारी व गमले; नर्सरी व्यवसाय।', dis: [DAMP, APHID],
    vars: [pub('Local scarlet', 'Public seed', 'नर्सरी व बगीचे।', ['Delhi', 'Uttar Pradesh', 'Karnataka'])] }),
  BALSAM: crop({ hi: 'गुलमेहंदी (बालसम)', en: 'Balsam', bot: 'Impatiens balsamina', seasons: ['KHARIF'], seed: '~1 kg', winHi: 'जून – जुलाई (वर्षा)', winEn: 'June – July (rains)',
    soil: ['SANDY_LOAM', 'ALLUVIAL'], ph: '6.0–7.0', water: 'RAINFED_OK', drought: 'LOW', rotHi: 'बरसात का पारंपरिक फूल; पूजा व बगीचे।', npk: '24 : 16 : 16', fertHi: 'गोबर खाद 6 टन + DAP 35 kg + MOP 27 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'वर्षा आधारित; जल निकास।',
    dis: [d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')], vars: [pub('Local double', 'Traditional', 'गुलाबी, सफेद, बैंगनी।', ['West Bengal', 'Uttar Pradesh', 'Maharashtra'])] }),
  COSMOS: crop({ hi: 'कॉसमॉस', en: 'Cosmos', bot: 'Cosmos bipinnatus / sulphureus', seasons: ['KHARIF', 'RABI'], seed: '~1.5 kg', winHi: 'जून – जुलाई या सितम्बर – अक्टूबर', winEn: 'Jun – Jul or Sep – Oct',
    soil: ['SANDY_LOAM', 'ALLUVIAL', 'RED_LATERITIC'], ph: '6.0–7.5', water: 'RAINFED_OK', drought: 'HIGH', rotHi: 'कम देखभाल; मधुमक्खी व मित्र कीट आकर्षित करता है।', npk: '16 : 16 : 16', fertHi: 'गोबर खाद 4 टन + DAP 35 kg प्रति एकड़ (अधिक नाइट्रोजन से फूल कम)।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '10 दिन पर।',
    dis: [PM], vars: [pub('Open-pollinated', 'Public seed', 'पीले, नारंगी, गुलाबी।', ['Maharashtra', 'Karnataka', 'Uttar Pradesh'])] }),
  DIANTHUS: winter({ hi: 'डायनथस (स्वीट विलियम)', en: 'Dianthus (Sweet William)', bot: 'Dianthus barbatus / chinensis', seed: '~300 g nursery', rotHi: 'सर्दी में क्यारी, गमले व कटे फूल।', dis: [DAMP],
    vars: [pub('Seed mixtures', 'Public / private seed', 'नर्सरी हेतु।', ['Delhi', 'Punjab', 'Himachal Pradesh'])] }),
  SHASTA_DAISY: crop({ hi: 'शास्ता डेज़ी', en: 'Shasta Daisy', bot: 'Leucanthemum × superbum', seasons: ['PERENNIAL'], seed: '~25,000 suckers per acre', winHi: 'मैदान: सितम्बर – अक्टूबर • पहाड़: मार्च', winEn: 'Plains: Sep – Oct • Hills: March',
    soil: ['SANDY_LOAM', 'RED_LATERITIC'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'MEDIUM', rotHi: 'कर्नाटक में सफेद खुला फूल (माला); 2–3 साल।', npk: '40 : 24 : 24', fertHi: 'गोबर खाद 8 टन + DAP 52 kg + MOP 40 kg; हर 3 माह यूरिया 20 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '5–7 दिन पर।',
    dis: [d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')], vars: [pub('Local white', 'Farmer selections', 'माला हेतु।', ['Karnataka', 'Tamil Nadu'])] }),
  LAVENDER: crop({ hi: 'लैवेंडर', en: 'Lavender', bot: 'Lavandula angustifolia', seasons: ['PERENNIAL'], seed: '~6,000–8,000 plants per acre', winHi: 'मार्च – अप्रैल या सितम्बर – अक्टूबर (पहाड़)', winEn: 'Mar – Apr or Sep – Oct (hills)',
    soil: ['HILL_ACIDIC', 'SANDY_LOAM'], ph: '6.5–7.5', water: 'RAINFED_OK', drought: 'HIGH', rotHi: 'जम्मू-कश्मीर (भद्रवाह — "बैंगनी क्रांति"), हिमाचल; अरोमा मिशन में पौध व आसवन सहायता।',
    npk: '24 : 16 : 16', fertHi: 'गोबर खाद 8 टन + DAP 35 kg + MOP 27 kg; हर साल वसंत में यूरिया 25 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'वर्षा आधारित; जलभराव से जड़ सड़न।',
    dis: [d('जड़ सड़न', 'disease', 'ढलान/उठी क्यारी; जल निकास।')], vars: [v('RRL-12', 'CSIR-IIIM Jammu', 'Flowers from year 2', '8–10 kg oil/acre/year', ['HIGH_OIL', 'HILL_ADAPTED'], ['Jammu & Kashmir', 'Himachal Pradesh', 'Uttarakhand'], 'अरोमा मिशन की प्रमुख किस्म।')] }),
  CHAMPA: shrub({ hi: 'चंपा (सोन चंपा)', en: 'Champak (Sonchampa)', bot: 'Magnolia champaca (Michelia)', seed: '~100 plants per acre (6 × 6 m)', drought: 'LOW', rotHi: 'सुगंधित फूल — पूजा, गजरा व इत्र; 4–5 साल में फूल।',
    dis: [d('स्केल कीट', 'pest', 'नीम तेल 5 ml/लीटर।')], vars: [pub('Local golden', 'Traditional', 'सुगंधित पीले फूल।', ['Maharashtra', 'Karnataka', 'Kerala', 'West Bengal'])] }),
  TULIP: crop({ hi: 'ट्यूलिप', en: 'Tulip', bot: 'Tulipa hybrids', seasons: ['RABI'], seed: '~1.2–1.5 lakh bulbs per acre', winHi: 'कश्मीर/हिमाचल: अक्टूबर – नवम्बर (फूल मार्च – अप्रैल)', winEn: 'Kashmir/Himachal: Oct – Nov (flowers Mar – Apr)',
    soil: ['HILL_ACIDIC', 'SANDY_LOAM'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'केवल ठंडे पहाड़ (कश्मीर, हिमाचल, उत्तराखंड, सिक्किम); बल्ब हर साल ठंड चाहता है।', npk: '24 : 24 : 32', fertHi: 'गोबर खाद 10 टन/एकड़; रोपण पर DAP 52 kg + MOP 53 kg।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: 'बर्फ़ पिघलने के बाद नमी एकसार।',
    dis: [d('बोट्राइटिस (टुलिप फायर)', 'disease', 'रोगमुक्त बल्ब; ग्रसित पौधे हटाएं।')], vars: [pub('Imported bulbs', 'Private suppliers (Netherlands); SKUAST-K advice', 'श्रीनगर ट्यूलिप गार्डन वाली किस्में।', ['Jammu & Kashmir', 'Himachal Pradesh'], ['HILL_ADAPTED'])] }),
  FREESIA: crop({ hi: 'फ्रीसिया', en: 'Freesia', bot: 'Freesia hybrida', seasons: ['RABI'], seed: '~1.6 lakh corms per acre', winHi: 'मैदान (ठंडे): अक्टूबर • पहाड़: सितम्बर – अक्टूबर', winEn: 'Cool plains: Oct • Hills: Sep – Oct',
    soil: ['SANDY_LOAM', 'HILL_ACIDIC'], ph: '6.0–7.0', water: 'IRRIGATED', drought: 'LOW', rotHi: 'सुगंधित कटा फूल; ठंडे क्षेत्र।', npk: '24 : 24 : 24', fertHi: 'गोबर खाद 10 टन + DAP 52 kg + MOP 40 kg प्रति एकड़।', minHi: 'आमतौर पर ज़रूरत नहीं।', waterHi: '7–10 दिन पर।',
    dis: [APHID], vars: [pub('Licensed cultivars', 'Private breeders; YSPUHF Nauni advice', 'ठंडे क्षेत्र।', ['Himachal Pradesh', 'Uttarakhand'], ['HILL_ADAPTED'])] }),
  IXORA: shrub({ hi: 'इक्ज़ोरा (रुक्मिणी)', en: 'Ixora', bot: 'Ixora coccinea', seed: '~2,700 cuttings per acre', ph: '5.5–6.5', rotHi: 'बाड़, बगीचे व पूजा; दक्षिण व तटीय क्षेत्र।', dis: [d('मिलीबग', 'pest', 'नीम तेल 5 ml/लीटर।')],
    vars: [pub('Red / orange local', 'Traditional', 'पूरे साल फूल।', ['Kerala', 'Tamil Nadu', 'Karnataka'])] }),
  BOUGAINVILLEA: shrub({ hi: 'बोगनविलिया', en: 'Bougainvillea', bot: 'Bougainvillea spp.', seed: 'Nursery cuttings', drought: 'VERY_HIGH', water: 'RAINFED_OK', rotHi: 'नर्सरी, सड़क किनारे व बगीचे — गमलों की बिक्री; सूखा सहनशील।',
    dis: [d('पत्ती धब्बा', 'disease', 'मैंकोज़ेब 2 g/लीटर।')], vars: [v('Dr. B.P. Pal', 'ICAR-IARI New Delhi', '—', '—', ['HARDY'], ['Delhi', 'Uttar Pradesh', 'Maharashtra', 'Karnataka'], 'बैंगनी-गुलाबी।'), v('Arka Akash', 'ICAR-IIHR Bengaluru', '—', '—', ['HARDY'], ['Karnataka', 'Tamil Nadu'], 'IIHR चयन।')] }),
  CHAMOMILE: winter({ hi: 'कैमोमाइल (बाबूना)', en: 'Chamomile', bot: 'Matricaria chamomilla', seed: '~400 g', drought: 'HIGH', rotHi: 'हर्बल चाय व तेल हेतु फूल; उ.प्र., राजस्थान, पंजाब।', dis: [APHID],
    vars: [v('Vallary', 'CSIR-CIMAP Lucknow', '120–150', '8–10 (dry flowers)', ['HIGH_OIL'], ['Uttar Pradesh', 'Punjab', 'Rajasthan'], 'तेल अधिक।')] }),
  PANSY: winter({ hi: 'पैंज़ी', en: 'Pansy', bot: 'Viola × wittrockiana', seed: '~100 g nursery', rotHi: 'सर्दी/पहाड़ का गमला फूल; नर्सरी व्यवसाय।', dis: [DAMP],
    vars: [pub('Seed mixtures', 'Public / private seed', 'नर्सरी हेतु।', ['Himachal Pradesh', 'Delhi', 'Punjab'])] }),
  SNAPDRAGON: winter({ hi: 'स्नैपड्रैगन (डॉग फ्लावर)', en: 'Snapdragon', bot: 'Antirrhinum majus', seed: '~100 g nursery', rotHi: 'सर्दी का कटा फूल व क्यारी; लंबी डंडी।', dis: [d('रतुआ', 'disease', 'मैंकोज़ेब 2 g/लीटर।'), DAMP],
    vars: [pub('Tall seed mixtures', 'Public / private seed', 'कटे फूल हेतु लंबी किस्में।', ['Delhi', 'Punjab', 'Himachal Pradesh', 'Karnataka'])] }),
  SWEET_PEA: winter({ hi: 'स्वीट पी', en: 'Sweet Pea', bot: 'Lathyrus odoratus', seed: '~6–8 kg (direct)', rotHi: 'सुगंधित सर्दी फूल; सहारे पर बेल; खाने योग्य नहीं।', dis: [PM],
    vars: [pub('Seed mixtures', 'Public / private seed', 'सुगंधित।', ['Punjab', 'Himachal Pradesh', 'Delhi'])] }),
  SPIDER_LILY: shrub({ hi: 'स्पाइडर लिली', en: 'Spider Lily', bot: 'Hymenocallis littoralis', seed: '~20,000 bulbs per acre', soil: ['SANDY_LOAM', 'CLAY_LOAM'], drought: 'LOW', rotHi: 'तमिलनाडु-कर्नाटक में खुला सफेद फूल (माला/गुलदस्ता)।',
    dis: [d('बल्ब सड़न', 'disease', 'जल निकास; बल्ब उपचार कार्बेन्डाजिम 2 g/लीटर।')], vars: [pub('Local white', 'Traditional', 'सुगंधित सफेद।', ['Tamil Nadu', 'Karnataka', 'Kerala'])] }),
  CANNA: shrub({ hi: 'कैना (सर्वजया)', en: 'Canna', bot: 'Canna indica hybrids', seed: '~10,000 rhizomes per acre', soil: ['ALLUVIAL', 'CLAY_LOAM', 'SANDY_LOAM'], winHi: 'फरवरी – मार्च या जून – जुलाई', winEn: 'Feb – Mar or Jun – Jul',
    rotHi: 'बगीचे, पार्क व नर्सरी; गीली ज़मीन सह लेता है।', dis: [d('पत्ती लपेटक सुंडी', 'pest', 'ग्रसित पत्ते तोड़ें; नीम सत्व 5%।')], vars: [pub('Local / Indian hybrids', 'Traditional; IARI collections', 'लाल, पीले, नारंगी।', ['Uttar Pradesh', 'Delhi', 'Maharashtra', 'Karnataka'])] })
};
