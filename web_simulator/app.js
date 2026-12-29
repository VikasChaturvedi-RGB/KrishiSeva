// Krishi Swasthya Sahayak (AgriScan AI) - Unified Interactive Client & PWA Engine
// Inside the Android app the page lives on a private address, so site links must name the real site
const MRIDAK_SITE = 'https://mridak.com';
// Each language has its own address (mridak.com/kn), because WhatsApp shows the preview of the
// address that was shared. Pages: scripts/share-pages.mjs.
function languageFromAddress() {
  const m = /^\/([a-z]{2,3})$/.exec(window.location.pathname);
  return m && (window.KRISHI_SUPPORTED_LANGUAGES || []).some((l) => l.code === m[1]) ? m[1] : null;
}
languageFromAddress.first = languageFromAddress();
// The crop and machine guides linked at the foot of the page open in the language on screen, where there is one
function syncGuideLinks(lang) {
  const box = document.querySelector('.app-legal-links[data-guides]');
  if (!box) return; // the page of one language (mridak.com/ta) already links to its own guides
  const own = box.dataset.guides.split(' ').includes(lang) ? '/' + lang : '';
  box.querySelectorAll('a').forEach((a) => {
    a.setAttribute('href', a.getAttribute('href').replace(/\/(crops|machines)(\/[a-z]{2}(?=\/|$))?(?=\/|$)/, (m, kind) => '/' + kind + own));
  });
}
window.mridakShareUrl = () => MRIDAK_SITE + (!window.currentLanguage || window.currentLanguage === 'hi' ? '' : '/' + window.currentLanguage);
// Keep the address bar (and the link the browser's own Share button sends) in the language on screen
function syncLanguageAddress(lang) {
  const { hostname, pathname, search, hash } = window.location;
  if (!/(^|\.)mridak\.com$|^kris-seva\.|^localhost$|^127\.0\.0\.1$/.test(hostname)) return; // not inside the Android app
  if (pathname !== '/' && pathname !== '/index.html' && !languageFromAddress()) return;
  const want = lang === 'hi' ? '/' : '/' + lang;
  try { if (pathname !== want) window.history.replaceState(window.history.state, '', want + search + hash); } catch (e) { return; }
  // The tab title is in the language of the page that was opened; a browser's Share button sends it too
  const opened = syncLanguageAddress.opened = syncLanguageAddress.opened || { lang: languageFromAddress.first || 'hi', title: document.title };
  document.title = lang === opened.lang ? opened.title : 'Mridak — mridak.com';
  const link = document.querySelector('link[rel="canonical"]');
  if (link) link.href = MRIDAK_SITE + want;
}
if (typeof document !== 'undefined' && window.location.hostname === 'appassets.androidplatform.net') {
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('a[href^="/"]').forEach((a) => a.setAttribute('href', MRIDAK_SITE + a.getAttribute('href')));
  });
}
// Android WebView has no speechSynthesis: route every "listen" button to the phone's own voice
if (typeof window !== 'undefined' && !window.speechSynthesis && window.AndroidBridge && typeof window.AndroidBridge.speak === 'function') {
  window.SpeechSynthesisUtterance = function (text) { this.text = String(text || ''); this.lang = 'hi-IN'; };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speak(u) { window.AndroidBridge.speak(u.text, u.lang || 'hi-IN'); },
    cancel() { if (window.AndroidBridge.stopSpeaking) window.AndroidBridge.stopSpeaking(); },
    pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {}
  } });
}

const API_BASE = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http'))
  ? `${window.location.origin}/v1`
  : 'http://localhost:8080/v1';

let currentLanguage = 'hi';
let currentCrop = 'SOYBEAN';
let currentAcreage = 2.0;
let authToken = 'google-free-anon-session';
let currentUser = { name: 'किसान मित्र', mobileNumber: 'निःशुल्क किसान प्रोफाइल', location: 'मध्य प्रदेश • 3.5 एकड़', crop: 'SOYBEAN' };
let pendingProtectedView = null;
let currentDiagnosisData = null;
let isSpeaking = false;

// Hardware Camera & Video Recording State
let liveCameraStream = null;
let currentFacingMode = 'environment'; // 'environment' (rear) or 'user' (front)
let mediaRecorder = null;
let recordedVideoChunks = [];
let isRecordingVideo = false;
let videoTimerInterval = null;
let videoSecondsRecorded = 0;
let liveFrameAnalysisInterval = null;

// PWA & Network Simulation State
let deferredInstallPrompt = null;
let isSimulatedOffline = false;

// ==========================================
// Regional Languages Dictionary (10 Indian Languages: hi, en, pa, mr, te, ta, gu, bn, kn, ml)
// ==========================================
const localizations = {
  "hi": {
    "langName": "हिन्दी",
    "appName": "मृदक (Mridak)",
    "home": "होम",
    "cropDoctor": "फसल जांच",
    "clinic": "क्लिनिक",
    "mandi": "मंडी भाव",
    "calendar": "खाद/मौसम",
    "schemes": "योजना/बीमा",
    "mitra": "ई-मित्र AI",
    "history": "जांच इतिहास",
    "welcomeFarmer": "शुभ दिन,",
    "activeCrop": "सोयाबीन (JS 20-34)",
    "tileMandiTitle": "मंडी भाव (e-NAM)",
    "tileMandiSub": "सोयाबीन ₹5,120/क्विं (+MSP)",
    "tileMitraSub": "उज्जैन: 38 खेतों में अलर्ट",
    "quickShop": "अधिकृत कृषि स्नातक",
    "quickShopSub": "प्रमाणित बीज, समाधान व बही-खाता",
    "viewAll": "सभी देखें (View All)",
    "newScan": "+ नई जांच",
    "camTitle": "पत्ती की जाँच",
    "tabPhoto": "फोटो",
    "tabVideo": "वीडियो",
    "tabUpload": "गैलरी",
    "tabSamples": "नमूने",
    "retakeBtn": "दोबारा फोटो/वीडियो लें (Retake)",
    "proceedBtn": "फसल की शारीरिक जांच शुरू करें",
    "reticleOptimal": "पत्ती को इस चौखट में रखें",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 फोटो कैप्चर सफल (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "उच्च सटीकता पुष्टि",
    "zincDef": "सोयाबीन: जिंक (जस्ता) की कमी",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "सलाह सुनें (Voice)",
    "pdfBtn": "पर्चा डाउनलोड (PDF)",
    "farmAreaLabel": "खेत का क्षेत्रफल (Farm Area):",
    "step1Badge": "चरण 1: सूक्ष्म पोषक तत्व पर्णीय छिड़काव (Foliar Mineral)",
    "step1Title": "जिंक सल्फेट (ZnSO4 21% हेप्टाहाइड्रेट) + बुझा हुआ चूना",
    "step1Foliar": "जिंक सल्फेट 500 ग्राम + 250 ग्राम बुझा हुआ चूना (या 1 किग्रा यूरिया) प्रति 200 लीटर पानी प्रति एकड़ छिड़कें।",
    "step2Badge": "चरण 2: जैविक एवं मृदा सुधार (Soil Biology)",
    "step2Title": "जिंक सोल्युबिलाइजिंग बैक्टीरिया (ZSB बायो-फर्टिलाइजर)",
    "step2Bio": "1 किग्रा ZSB प्रति एकड़ 50 किग्रा सड़ी हुई गोबर की खाद (FYM) के साथ मिलाकर मृदा में दें।",
    "step3Badge": "चरण 3: रासायनिक कीटनाशक हस्तक्षेप (Chemical)",
    "step3Title": "रासायनिक कीटनाशक की आवश्यकता नहीं (Zero Chemical)",
    "step3Chem": "यह एक शुद्ध सूक्ष्म पोषक तत्व विकार है। अनावश्यक कीटनाशक रसायनों के प्रयोग से बचें।",
    "gradKitBadge": "B.Sc. (Agri) अधिकृत क्लीनिकल समाधान",
    "gradKitTitle": "🌿 इस रोग/कमी हेतु तैयार डॉक्टर क्योर किट उपलब्ध",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "डॉक्टर किट ऑर्डर करें (Rx-to-Cart)",
    "retakeOther": "अन्य पौधे की जांच करें (Retake)",
    "orderBtn": "अधिकृत कृषि स्नातक क्लिनिक खोलें",
    "clinicTitleText": "अधिकृत कृषि स्नातक क्लिनिक",
    "catSeed": "🌾 प्रमाणित बीज",
    "catMicro": "🧪 कस्टम सूक्ष्म पोषक",
    "catKit": "🩺 डॉक्टर क्योर किट",
    "catBioFert": "🦠 बायो-कल्चर (ZSB)",
    "catBioPest": "🛡️ बायो-फंगीसाइड",
    "mandiScreenTitle": "लाइव मंडी भाव (e-NAM)",
    "mandiCropAll": "सभी फसलें (All)",
    "mandiQtyLabel": "बेचने हेतु उपज मात्रा (Lot Size):",
    "mandiBestNetPrefix": "सर्वोत्तम शुद्ध प्राप्ति:",
    "mandiMspCompare": "सरकारी MSP तुलना",
    "mandiAboveMsp": "ऊपर",
    "mandiBelowMsp": "नीचे",
    "mandiNonMsp": "गैर-MSP फसल",
    "mandiTransportHamali": "भाड़ा + हमाली",
    "mandiNetPayout": "शुद्ध हाथ में राशि",
    "mandiSellNow": "तुरंत बेचें (SELL)",
    "mandiHoldStore": "रोकें / भंडारण (HOLD)",
    "mandiArrival": "आवक",
    "mandiDistance": "दूर",
    "mandiPerQtl": "क्विं",
    "mandiToday": "आज",
    "calScreenTitle": "खाद व मौसम",
    "npkSectionTitle": "संतुलित खाद (NPK + जिंक) बोरी गणक",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "बुवाई से कटाई वैज्ञानिक फसल कैलेंडर",
    "schemesScreenTitle": "सरकारी योजनाएं",
    "pmfbyBadge72h": "PMFBY: 72 घंटे में नुकसान की सूचना",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "72 घंटे में दावा कैसे करें",
    "mitraScreenTitle": "किसान ई-मित्र AI एवं रोग रडार",
    "mitraBotHeading": "किसान ई-मित्र (Bhashini Voice AI)",
    "mitraBotSub": "अपनी आवाज में हिंदी या अंग्रेजी में खेती का कोई भी सवाल पूछें",
    "mitraPrompt1": "सोयाबीन मंडी भाव?",
    "mitraPrompt2": "आज स्प्रे करें या नहीं?",
    "mitraPrompt3": "3 एकड़ खाद मात्रा?",
    "mitraPrompt4": "सरकारी योजना व बीमा?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "राज्य-वार कृषि समस्या व तकनीकी समाधान",
    "historyScreenTitle": "फसल जांच एवं पर्चा इतिहास",
    "historySearchPlaceholder": "फसल या रोग का नाम खोजें (उदा. सोयाबीन, केला, धान)...",
    "historyCropAll": "सभी (All)",
    "historyTotalScansLbl": "कुल जांचें (Scans)",
    "historyActiveCropsLbl": "सक्रिय फसलें (Crops)",
    "historyAvgAccLbl": "औसत सटीकता (Avg Acc)",
    "historyNewScanBtnText": "नई फसल की जांच करें (+ New Scan)",
    "loginTitle": "किसान मोबाइल लॉगिन",
    "loginSubtitle": "बिना पासवर्ड केवल 10 अंकों का मोबाइल नंबर डालें",
    "namePlaceholder": "किसान का पूरा नाम (Full Name)",
    "authBtnGetOtp": "OTP प्राप्त करें",
    "authBtnVerify": "लॉगिन सत्यापित करें",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "लॉगआउट",
    "offlineBanner": "ऑफ़लाइन मोड - स्कैन स्थानीय रूप से कतारबद्ध होंगे",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "अपनी भाषा चुनें / Select Language",
    "viewRxBtn": "पर्चा व किट देखें"
  },
  "en": {
    "langName": "English",
    "appName": "Mridak — Krishi Sahayak",
    "home": "Home",
    "cropDoctor": "Crop Doctor",
    "clinic": "Agri Clinic",
    "mandi": "Mandi Bhav",
    "calendar": "Fertilizer & Weather",
    "schemes": "Schemes & Insurance",
    "mitra": "e-Mitra AI",
    "history": "Scan History",
    "welcomeFarmer": "Good day,",
    "activeCrop": "Soybean (JS 20-34)",
    "tileMandiTitle": "Mandi Bhav (e-NAM)",
    "tileMandiSub": "Soybean ₹5,120/Qtl (+MSP)",
    "tileMitraSub": "Ujjain: 38 Farms Alert",
    "quickShop": "Licensed Agri Graduate",
    "quickShopSub": "Certified Seeds, Kits & Ledger",
    "viewAll": "View All",
    "newScan": "+ New Scan",
    "camTitle": "Plant Leaf Health Scanner",
    "tabPhoto": "Photo",
    "tabVideo": "Video",
    "tabUpload": "Gallery",
    "tabSamples": "Samples",
    "retakeBtn": "Retake Photo/Video",
    "proceedBtn": "Start Plant Physiological Analysis",
    "reticleOptimal": "Keep the leaf inside this frame",
    "lightLabel": "Lighting:",
    "blurLabel": "Sharpness:",
    "captureCaption": "Capture leaf photo or record video for diagnosis & nutrition advice",
    "mediaReadyBadge": "📸 Photo Captured Successfully (1920x1080)",
    "stage1Title": "1. Reading the photo",
    "stage1Desc": "Opening your photo/video.",
    "stage2Title": "2. Measuring colour and spots",
    "stage2Desc": "Leaf colour, yellowing and spots are measured on the phone.",
    "stage3Title": "3. AI looks at the photo",
    "stage3Desc": "The photo is sent to the AI over the internet.",
    "stage4Title": "4. Likely cause & advice",
    "stage4Desc": "Likely cause and what to do.",
    "rxHighConf": "High Accuracy Confirmed",
    "zincDef": "Soybean: Zinc Deficiency",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "Listen Voice Advisory",
    "pdfBtn": "Download Rx (PDF)",
    "farmAreaLabel": "Farm Area (Acreage):",
    "step1Badge": "Step 1: Foliar Mineral Correction (Mineral Foliar)",
    "step1Title": "Zinc Sulphate (ZnSO4 21% Heptahydrate) + Slaked Lime",
    "step1Foliar": "Foliar spray Zinc Sulphate 21% @ 500g + 250g Slaked Lime (or 1 kg Urea) in 200L water per acre.",
    "step2Badge": "Step 2: Biological & Soil Remediation (Soil Biology)",
    "step2Title": "Zinc Solubilizing Bacteria (ZSB Bio-Fertilizer)",
    "step2Bio": "Soil application of 1 kg ZSB per acre mixed with 50 kg well-decomposed FYM.",
    "step3Badge": "Step 3: Chemical (only if needed)",
    "step3Title": "No Chemical Pesticide Required (Zero Chemical)",
    "step3Chem": "Pure physiological micronutrient disorder. Avoid unnecessary chemical pesticide sprays.",
    "gradKitBadge": "B.Sc. (Agri) Authorized Clinical Solution",
    "gradKitTitle": "🌿 Curative Doctor Kit Available for this Condition",
    "gradKitDesc": "Chelated nutrition + bio-protectant + approved molecules (1-click prescription delivery / Pay-After-Harvest credit)",
    "gradKitOrderBtn": "Order Doctor Kit (Rx-to-Cart)",
    "retakeOther": "Scan Another Plant (Retake)",
    "orderBtn": "Open Licensed Agri-Graduate Clinic",
    "clinicTitleText": "Licensed Agriculture Graduate Clinic",
    "catSeed": "🌾 Certified Seed",
    "catMicro": "🧪 Custom Micronutrient",
    "catKit": "🩺 Doctor Curative Kit",
    "catBioFert": "🦠 Bio-Fertilizer (ZSB)",
    "catBioPest": "🛡️ Bio-Pesticide",
    "mandiScreenTitle": "Live Mandi Bhav (e-NAM)",
    "mandiCropAll": "All Crops",
    "mandiQtyLabel": "Harvest Lot Size to Sell:",
    "mandiBestNetPrefix": "Best Net Payout:",
    "mandiMspCompare": "Govt MSP Comparison",
    "mandiAboveMsp": "Above",
    "mandiBelowMsp": "Below",
    "mandiNonMsp": "Non-MSP Crop",
    "mandiTransportHamali": "Transport & Hamali",
    "mandiNetPayout": "Net In-Hand Realization",
    "mandiSellNow": "SELL NOW",
    "mandiHoldStore": "HOLD / STORE",
    "mandiArrival": "Arrival",
    "mandiDistance": "Away",
    "mandiPerQtl": "Qtl",
    "mandiToday": "Today",
    "calScreenTitle": "Fertilizer & weather",
    "npkSectionTitle": "Balanced Fertilizer (NPK + Zinc) Calculator",
    "npkAcreLabel": "Acreage:",
    "cropCalTitle": "Sowing to Harvest Scientific Crop Calendar",
    "schemesScreenTitle": "Government schemes",
    "pmfbyBadge72h": "PMFBY: report loss within 72 hours",
    "pmfbyBadgeAi": "AI Report Attached",
    "pmfbyClaimDesc": "If heavy rain, hail or disease destroys your crop, report it within 72 hours: helpline 14447, the PMFBY app or your bank. Keep photos of the damage.",
    "btnSubmitClaimText": "How to claim within 72 hours",
    "mitraScreenTitle": "Kisan e-Mitra AI & Outbreak Radar",
    "mitraBotHeading": "Kisan e-Mitra (Bhashini Voice AI)",
    "mitraBotSub": "Ask any farming question in your own voice in Hindi or English",
    "mitraPrompt1": "Soybean Mandi Bhav?",
    "mitraPrompt2": "Safe to spray today?",
    "mitraPrompt3": "3 Acre Fertilizer Dose?",
    "mitraPrompt4": "Govt Schemes & PMFBY?",
    "mitraAnsTag": "Kisan e-Mitra Response:",
    "stateMatrixScreenTitle": "State-Wise Agro Challenges & Tech Interventions",
    "historyScreenTitle": "Crop Diagnoses & Rx History",
    "historySearchPlaceholder": "Search by crop or disease name (e.g., Soybean, Banana, Paddy)...",
    "historyCropAll": "All Crops",
    "historyTotalScansLbl": "Total Scans",
    "historyActiveCropsLbl": "Active Crops",
    "historyAvgAccLbl": "Average Accuracy",
    "historyNewScanBtnText": "+ New Crop Scan",
    "loginTitle": "Farmer Mobile Login",
    "loginSubtitle": "Enter 10-digit mobile number without password",
    "namePlaceholder": "Farmer Full Name",
    "authBtnGetOtp": "Get OTP",
    "authBtnVerify": "Verify & Login",
    "authBannerDesc": "Please log in first to access Crop Doctor, Nutrition Rx, Soil Card and Agri-Clinic.",
    "logout": "Logout",
    "offlineBanner": "Offline Mode - Scans will queue locally",
    "pwaCardSub": "Works completely offline in farm without internet",
    "pwaCardBtn": "Install",
    "langModalTitle": "Select Language / अपनी भाषा चुनें",
    "viewRxBtn": "View Rx & Kit"
  },
  "pa": {
    "langName": "ਪੰਜਾਬੀ",
    "appName": "ਕ੍ਰਿਸ਼ੀ ਸਵਾਸਥ ਸਹਾਇਕ",
    "home": "ਮੁੱਖ ਪੰਨਾ",
    "cropDoctor": "ਫ਼ਸਲ ਜਾਂਚ",
    "clinic": "ਖੇਤੀ ਕਲੀਨਿਕ",
    "mandi": "ਮੰਡੀ ਭਾਅ",
    "calendar": "ਖਾਦ ਤੇ ਮੌਸਮ",
    "schemes": "ਸਰਕਾਰੀ ਯੋਜਨਾਵਾਂ",
    "mitra": "ਈ-ਮਿੱਤਰ AI",
    "history": "ਜਾਂਚ ਇਤਿਹਾਸ",
    "welcomeFarmer": "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ,",
    "activeCrop": "ਸੋਇਆਬੀਨ (JS 20-34)",
    "tileMandiTitle": "ਮੰਡੀ ਭਾਅ (e-NAM)",
    "tileMandiSub": "ਸੋਇਆਬੀਨ ₹5,120/ਕੁਇੰਟਲ (+MSP)",
    "tileMitraSub": "ਉਜੈਨ: 38 ਖੇਤਾਂ ਵਿੱਚ ਚੇਤਾਵਨੀ",
    "quickShop": "ਖੇਤੀ ਕਲੀਨਿਕ",
    "quickShopSub": "ਸਰਟੀਫਾਈਡ ਬੀਜ ਤੇ ਵਹੀ-ਖਾਤਾ",
    "viewAll": "ਸਾਰੇ ਵੇਖੋ (View All)",
    "newScan": "+ ਨਵੀਂ ਜਾਂਚ",
    "camTitle": "ਫ਼ਸਲ ਦੇ ਪੱਤੇ ਦੀ ਜਾਂਚ",
    "tabPhoto": "ਫੋਟੋ",
    "tabVideo": "ਵੀਡੀਓ",
    "tabUpload": "ਗੈਲਰੀ",
    "tabSamples": "ਨਮੂਨੇ",
    "retakeBtn": "ਦੁਬਾਰਾ ਫੋਟੋ/ਵੀਡੀਓ ਲਓ (Retake)",
    "proceedBtn": "ਸਰੀਰਕ ਲੱਛਣਾਂ ਦੀ ਜਾਂਚ ਸ਼ੁਰੂ ਕਰੋ",
    "reticleOptimal": "ਪੱਤਾ ਇਸ ਚੌਖਟੇ ਵਿੱਚ ਰੱਖੋ",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 ਫੋਟੋ ਸਫਲਤਾਪੂਰਵਕ ਕੈਪਚਰ ਹੋਈ (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "ਉੱਚ ਸ਼ੁੱਧਤਾ ਪੁਸ਼ਟੀ",
    "zincDef": "ਸੋਇਆਬੀਨ: ਜ਼ਿੰਕ ਦੀ ਘਾਟ",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "ਸਲਾਹ ਸੁਣੋ (Voice)",
    "pdfBtn": "ਪਰਚਾ ਡਾਊਨਲੋਡ (PDF)",
    "farmAreaLabel": "ਖੇਤ ਦਾ ਰਕਬਾ (ਏਕੜ):",
    "step1Badge": "ਪੜਾਅ 1: ਸੂਖਮ ਪੋਸ਼ਕ ਤੱਤ ਸਪਰੇਅ",
    "step1Title": "ਜ਼ਿੰਕ ਸਲਫੇਟ 21% + ਬੁਝਿਆ ਚੂਨਾ",
    "step1Foliar": "ਪ੍ਰਤੀ ਏਕੜ 200 ਲੀਟਰ ਪਾਣੀ ਵਿੱਚ 500 ਗ੍ਰਾਮ ਜ਼ਿੰਕ ਸਲਫੇਟ 21% + 250 ਗ੍ਰਾਮ ਚੂਨਾ ਛਿੜਕੋ।",
    "step2Badge": "ਪੜਾਅ 2: ਜੈਵਿਕ ਸੁਧਾਰ",
    "step2Title": "ਜ਼ਿੰਕ ਸੋਲਿਊਬਿਲਾਈਜ਼ਿੰਗ ਬੈਕਟੀਰੀਆ (ZSB)",
    "step2Bio": "1 ਕਿਲੋ ZSB ਬੈਕਟੀਰੀਆ 50 ਕਿਲੋ ਰੂੜੀ ਖਾਦ ਨਾਲ ਮਿੱਟੀ ਵਿੱਚ ਮਿਲਾਓ।",
    "step3Badge": "ਪੜਾਅ 3: ਰਸਾਇਣਕ ਕੀਟਨਾਸ਼ਕ ਲੋੜ ਨਹੀਂ",
    "step3Title": "ਕੋਈ ਰਸਾਇਣਕ ਕੀਟਨਾਸ਼ਕ ਦੀ ਲੋੜ ਨਹੀਂ (ਜ਼ੀਰੋ ਕੈਮੀਕਲ)",
    "step3Chem": "ਇਹ ਸ਼ੁੱਧ ਪੋਸ਼ਕ ਤੱਤਾਂ ਦਾ ਵਿਗਾੜ ਹੈ। ਬੇਲੋੜੀ ਰਸਾਇਣਕ ਸਪਰੇਅ ਤੋਂ ਬਚੋ।",
    "gradKitBadge": "B.Sc. (Agri) ਅਧਿਕਾਰਤ ਕਲੀਨਿਕਲ ਹੱਲ",
    "gradKitTitle": "🌿 ਇਸ ਰੋਗ ਲਈ ਤਿਆਰ ਡਾਕਟਰ ਕਿੱਟ ਉਪਲਬਧ",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "ਡਾਕਟਰ ਕਿੱਟ ਆਰਡਰ ਕਰੋ (Rx-to-Cart)",
    "retakeOther": "ਹੋਰ ਪੌਦੇ ਦੀ ਜਾਂਚ ਕਰੋ",
    "orderBtn": "ਖੇਤੀ ਗ੍ਰੈਜੂਏਟ ਕਲੀਨਿਕ ਖੋਲ੍ਹੋ",
    "clinicTitleText": "ਅਧਿਕਾਰਤ ਖੇਤੀ ਗ੍ਰੈਜੂਏਟ ਕਲੀਨਿਕ",
    "catSeed": "🌾 ਪ੍ਰਮਾਣਿਤ ਬੀਜ",
    "catMicro": "🧪 ਸੂਖਮ ਪੋਸ਼ਕ ਤੱਤ",
    "catKit": "🩺 ਡਾਕਟਰ ਕਿੱਟ",
    "catBioFert": "🦠 ਬਾਇਓ ਖਾਦ (ZSB)",
    "catBioPest": "🛡️ ਬਾਇਓ ਕੀਟਨਾਸ਼ਕ",
    "mandiScreenTitle": "ਲਾਈਵ ਮੰਡੀ ਭਾਅ (e-NAM)",
    "mandiCropAll": "ਸਾਰੀਆਂ ਫ਼ਸਲਾਂ (All)",
    "mandiQtyLabel": "ਵੇਚਣ ਲਈ ਮਾਤਰਾ (ਲਾਟ ਸਾਈਜ਼):",
    "mandiBestNetPrefix": "ਸਭ ਤੋਂ ਵਧੀਆ ਕਮਾਈ:",
    "mandiMspCompare": "ਸਰਕਾਰੀ MSP ਤੁਲਨਾ",
    "mandiAboveMsp": "ਉੱਪਰ",
    "mandiBelowMsp": "ਹੇਠਾਂ",
    "mandiNonMsp": "ਗੈਰ-MSP ਫ਼ਸਲ",
    "mandiTransportHamali": "ਭਾੜਾ + ਹਮਾਲੀ",
    "mandiNetPayout": "ਸ਼ੁੱਧ ਬਚਤ ਰਾਸ਼ੀ",
    "mandiSellNow": "ਤੁਰੰਤ ਵੇਚੋ (SELL)",
    "mandiHoldStore": "ਰੋਕੋ / ਸਟੋਰ ਕਰੋ (HOLD)",
    "mandiArrival": "ਆਮਦ",
    "mandiDistance": "ਦੂਰ",
    "mandiPerQtl": "ਕੁਇੰਟਲ",
    "mandiToday": "ਅੱਜ",
    "calScreenTitle": "ਸਪਰੇਅ ਮੌਸਮ, ਖਾਦ ਕੈਲਕੁਲੇਟਰ ਤੇ ਕੈਲੰਡਰ",
    "npkSectionTitle": "ਸੰਤੁਲਿਤ ਖਾਦ (NPK + ਜ਼ਿੰਕ) ਬੋਰੀ ਗਣਕ",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "ਬਿਜਾਈ ਤੋਂ ਕਟਾਈ ਵਿਗਿਆਨਕ ਕੈਲੰਡਰ",
    "schemesScreenTitle": "ਸਰਕਾਰੀ ਸਕੀਮਾਂ, KCC ਤੇ ਫ਼ਸਲ ਬੀਮਾ",
    "pmfbyBadge72h": "PMFBY: 72 ਘੰਟਿਆਂ ਵਿੱਚ ਸੂਚਨਾ",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "72 ਘੰਟਿਆਂ ਵਿੱਚ ਦਾਅਵਾ ਕਿਵੇਂ ਕਰੀਏ",
    "mitraScreenTitle": "ਕਿਸਾਨ ਈ-ਮਿੱਤਰ AI ਅਤੇ ਰੋਗ ਰਡਾਰ",
    "mitraBotHeading": "ਕਿਸਾਨ ਈ-ਮਿੱਤਰ (Bhashini Voice AI)",
    "mitraBotSub": "ਆਪਣੀ ਆਵਾਜ਼ ਵਿੱਚ ਖੇਤੀ ਦਾ ਕੋਈ ਵੀ ਸਵਾਲ ਪੁੱਛੋ",
    "mitraPrompt1": "ਸੋਇਆਬੀਨ ਮੰਡੀ ਭਾਅ?",
    "mitraPrompt2": "ਅੱਜ ਸਪਰੇਅ ਕਰੀਏ ਜਾਂ ਨਹੀਂ?",
    "mitraPrompt3": "3 ਏਕੜ ਖਾਦ ਮਾਤਰਾ?",
    "mitraPrompt4": "ਸਰਕਾਰੀ ਸਕੀਮਾਂ ਤੇ ਬੀਮਾ?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "ਰਾਜ-ਵਾਰ ਖੇਤੀ ਸਮੱਸਿਆ ਤੇ ਤਕਨੀਕੀ ਹੱਲ",
    "historyScreenTitle": "ਫ਼ਸਲ ਜਾਂਚ ਤੇ ਪਰਚਾ ਇਤਿਹਾਸ",
    "historySearchPlaceholder": "ਫ਼ਸਲ ਜਾਂ ਬਿਮਾਰੀ ਦਾ ਨਾਂ ਖੋਜੋ...",
    "historyCropAll": "ਸਾਰੇ (All)",
    "historyTotalScansLbl": "ਕੁੱਲ ਜਾਂਚਾਂ",
    "historyActiveCropsLbl": "ਕਿਰਿਆਸ਼ੀਲ ਫ਼ਸਲਾਂ",
    "historyAvgAccLbl": "ਔਸਤ ਸ਼ੁੱਧਤਾ",
    "historyNewScanBtnText": "+ ਨਵੀਂ ਫ਼ਸਲ ਸਕੈਨ ਕਰੋ",
    "loginTitle": "ਕਿਸਾਨ ਮੋਬਾਈਲ ਲੌਗਇਨ",
    "loginSubtitle": "ਬਿਨਾਂ ਪਾਸਵਰਡ ਸਿਰਫ਼ 10 ਅੰਕਾਂ ਦਾ ਮੋਬਾਈਲ ਨੰਬਰ ਦਰਜ ਕਰੋ",
    "namePlaceholder": "ਕਿਸਾਨ ਦਾ ਪੂਰਾ ਨਾਂ",
    "authBtnGetOtp": "OTP ਪ੍ਰਾਪਤ ਕਰੋ",
    "authBtnVerify": "ਲੌਗਇਨ ਤਸਦੀਕ ਕਰੋ",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "ਲਾਗਆਉਟ",
    "offlineBanner": "ਆਫ਼ਲਾਈਨ ਮੋਡ - ਸਕੈਨ ਲੋਕਲ ਸਟੋਰ ਹੋਣਗੇ",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ / Select Language",
    "viewRxBtn": "ਪਰਚਾ ਤੇ ਕਿੱਟ ਵੇਖੋ"
  },
  "mr": {
    "langName": "मराठी",
    "appName": "कृषी स्वास्थ्य सहाय्यक",
    "home": "होम",
    "cropDoctor": "पीक तपासणी",
    "clinic": "अॅग्री क्लिनिक",
    "mandi": "मंडी भाव",
    "calendar": "खते व हवामान",
    "schemes": "योजना व विमा",
    "mitra": "ई-मित्र AI",
    "history": "तपासणी इतिहास",
    "welcomeFarmer": "शुभ दिन,",
    "activeCrop": "सोयाबीन (JS 20-34)",
    "tileMandiTitle": "मंडी भाव (e-NAM)",
    "tileMandiSub": "सोयाबीन ₹५,१२०/क्विंटल (+MSP)",
    "tileMitraSub": "उज्जैन: ३८ शेतांमध्ये अलर्ट",
    "quickShop": "कृषी क्लिनिक",
    "quickShopSub": "प्रमाणित बियाणे व बही-खाते",
    "viewAll": "सर्व पहा (View All)",
    "newScan": "+ नवीन तपासणी",
    "camTitle": "पीक पानांची तपासणी",
    "tabPhoto": "फोटो",
    "tabVideo": "व्हिडिओ",
    "tabUpload": "गॅलरी",
    "tabSamples": "नमुने",
    "retakeBtn": "पुन्हा फोटो/व्हिडिओ घ्या (Retake)",
    "proceedBtn": "शारीरिक लक्षणांची तपासणी सुरू करा",
    "reticleOptimal": "पान या चौकटीत ठेवा",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 फोटो यशस्वीरीत्या कॅप्चर झाला (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "उच्च अचूकता पुष्टी",
    "zincDef": "सोयाबीन: जस्त (झिंक) ची कमतरता",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "सल्ला ऐका (Voice)",
    "pdfBtn": "प्रिस्क्रिप्शन डाऊनलोड (PDF)",
    "farmAreaLabel": "शेताचे क्षेत्रफळ (एकर):",
    "step1Badge": "टप्पा १: सूक्ष्म अन्नद्रव्य फवारणी",
    "step1Title": "झिंक सल्फेट २१% + चुना",
    "step1Foliar": "प्रति एकर २०० लिटर पाण्यात ५०० ग्रॅम झिंक सल्फेट २१% + २५० ग्रॅम चुना फवारा.",
    "step2Badge": "टप्पा २: जैविक व जमीन सुधारणा",
    "step2Title": "झिंक सोल्युबिलायझिंग जिवाणू (ZSB)",
    "step2Bio": "१ किलो ZSB जिवाणू शेणखतासोबत जमिनीत द्या.",
    "step3Badge": "टप्पा ३: रासायनिक कीटकनाशकाची गरज नाही",
    "step3Title": "रासायनिक कीटकनाशकाची आवश्यकता नाही (शून्य रासायनिक)",
    "step3Chem": "हा शुद्ध सूक्ष्म अन्नद्रव्यांचा विकार आहे. अनावश्यक रासायनिक फवारणी टाळा.",
    "gradKitBadge": "B.Sc. (Agri) अधिकृत क्लिनिकल उपाय",
    "gradKitTitle": "🌿 या रोगासाठी डॉक्टर क्युअर किट उपलब्ध",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "डॉक्टर किट ऑर्डर करा (Rx-to-Cart)",
    "retakeOther": "दुसऱ्या रोपाची तपासणी करा",
    "orderBtn": "अधिकृत कृषी पदवीधर क्लिनिक उघडा",
    "clinicTitleText": "अधिकृत कृषी पदवीधर क्लिनिक",
    "catSeed": "🌾 प्रमाणित बियाणे",
    "catMicro": "🧪 सूक्ष्म अन्नद्रव्ये",
    "catKit": "🩺 डॉक्टर क्युअर किट",
    "catBioFert": "🦠 बायो खत (ZSB)",
    "catBioPest": "🛡️ बायो बुरशीनाशक",
    "mandiScreenTitle": "थेट बाजार भाव (e-NAM)",
    "mandiCropAll": "सर्व पिके (All)",
    "mandiQtyLabel": "विक्रीसाठी पीक प्रमाण (Lot Size):",
    "mandiBestNetPrefix": "सर्वोत्तम निव्वळ उत्पन्न:",
    "mandiMspCompare": "सरकारी MSP तुलना",
    "mandiAboveMsp": "वर",
    "mandiBelowMsp": "खाली",
    "mandiNonMsp": "गैर-MSP पीक",
    "mandiTransportHamali": "वाहतूक + हमाली",
    "mandiNetPayout": "हातात मिळणारी निव्वळ रक्कम",
    "mandiSellNow": "त्वरित विका (SELL)",
    "mandiHoldStore": "साठवा / विक्री थांबवा (HOLD)",
    "mandiArrival": "आवक",
    "mandiDistance": "दूर",
    "mandiPerQtl": "क्विंटल",
    "mandiToday": "आज",
    "calScreenTitle": "फवारणी हवामान, खत गणक व दिनदर्शिका",
    "npkSectionTitle": "संतुलित खत (NPK + झिंक) गोणी गणक",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "पेरणी ते कापणी वैज्ञानिक दिनदर्शिका",
    "schemesScreenTitle": "सरकारी योजना, KCC व पीक विमा",
    "pmfbyBadge72h": "PMFBY: ७२ तासांत नुकसानीची सूचना",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "७२ तासांत दावा कसा करावा",
    "mitraScreenTitle": "किसान ई-मित्र AI व रोग रडार",
    "mitraBotHeading": "किसान ई-मित्र (Bhashini Voice AI)",
    "mitraBotSub": "आपल्या आवाजात शेतीचा कोणताही प्रश्न विचारा",
    "mitraPrompt1": "सोयाबीन मंडी भाव?",
    "mitraPrompt2": "आज फवारणी करावी का?",
    "mitraPrompt3": "३ एकर खत प्रमाण?",
    "mitraPrompt4": "सरकारी योजना व विमा?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "राज्यनिहाय कृषी समस्या व तांत्रिक उपाय",
    "historyScreenTitle": "पीक तपासणी व सल्ला इतिहास",
    "historySearchPlaceholder": "पीक किंवा रोगाचे नाव शोधा...",
    "historyCropAll": "सर्व (All)",
    "historyTotalScansLbl": "एकूण तपासण्या",
    "historyActiveCropsLbl": "सक्रिय पिके",
    "historyAvgAccLbl": "सरासरी अचूकता",
    "historyNewScanBtnText": "+ नवीन पीक स्कॅन करा",
    "loginTitle": "शेतकरी मोबाइल लॉगिन",
    "loginSubtitle": "पासवर्ड शिवाय फक्त १० अंकी मोबाइल नंबर टाका",
    "namePlaceholder": "शेतकऱ्याचे पूर्ण नाव",
    "authBtnGetOtp": "OTP मिळवा",
    "authBtnVerify": "लॉगिन सत्यापित करा",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "लॉगआउट",
    "offlineBanner": "ऑफलाइन मोड - स्कॅन स्थानिक पातळीवर सेव्ह होतील",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "आपली भाषा निवडा / Select Language",
    "viewRxBtn": "प्रिस्क्रिप्शन व किट पहा"
  },
  "te": {
    "langName": "తెలుగు",
    "appName": "కృషి స్వాస్థ్య సహాయక్",
    "home": "హోమ్",
    "cropDoctor": "పంట పరీక్ష",
    "clinic": "అగ్రి క్లినిక్",
    "mandi": "మండీ ధరలు",
    "calendar": "ఎరువులు & వాతావరణం",
    "schemes": "పథకాలు & బీమా",
    "mitra": "ఈ-మిత్ర AI",
    "history": "చరిత్ర",
    "welcomeFarmer": "శుభోదయం,",
    "activeCrop": "సోయాబీన్ (JS 20-34)",
    "tileMandiTitle": "మండీ ధరలు (e-NAM)",
    "tileMandiSub": "సోయాబీన్ ₹5,120/క్వింటాల్ (+MSP)",
    "tileMitraSub": "उज्जैन: 38 खेतों में अलर्ट",
    "quickShop": "అగ్రి క్లినిక్",
    "quickShopSub": "प्रमाणित बीज, समाधान व बही-खाता",
    "viewAll": "అన్నీ చూడండి (View All)",
    "newScan": "+ కొత్త పరీక్ష",
    "camTitle": "పంట ఆకు పరీక్ష",
    "tabPhoto": "ఫోటో",
    "tabVideo": "వీడియో",
    "tabUpload": "గ్యాలరీ",
    "tabSamples": "నమూనాలు",
    "retakeBtn": "మళ్లీ తీయండి (Retake)",
    "proceedBtn": "లక్షణాల విశ్లేషణ ప్రారంభించండి",
    "reticleOptimal": "पत्ती को इस चौखट में रखें",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 फोटो कैप्चर सफल (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "उच्च सटीकता पुष्टि",
    "zincDef": "సోయాబీన్: జింక్ లోపం",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "సలహా వినండి (Voice)",
    "pdfBtn": "ప్రిస్క్రిప్షన్ డౌన్‌లోడ్ (PDF)",
    "farmAreaLabel": "खेत का क्षेत्रफल (Farm Area):",
    "step1Badge": "దశ 1: పోషక పిచికారీ",
    "step1Title": "जिंक सल्फेट (ZnSO4 21% हेप्टाहाइड्रेट) + बुझा हुआ चूना",
    "step1Foliar": "ఎకరానికి 200 లీటర్ల నీటిలో 500 గ్రాముల జింక్ సల్ఫేట్ 21% పిచికారీ చేయండి.",
    "step2Badge": "దశ 2: సేంద్రీయ నేల అభివృద్ధి",
    "step2Title": "जिंक सोल्युबिलाइजिंग बैक्टीरिया (ZSB बायो-फर्टिलाइजर)",
    "step2Bio": "1 కిలో ZSB బ్యాక్టీరియాను సేంద్రీయ ఎరువుతో నేలలో కలపండి.",
    "step3Badge": "దశ 3: రసాయన పురుగుమందు అవసరం లేదు",
    "step3Title": "रासायनिक कीटनाशक की आवश्यकता नहीं (Zero Chemical)",
    "step3Chem": "ఇది స్వచ్ఛమైన సూక్ష్మ పోషక లోపం. రసాయన పురుగుమందు వాడకండి.",
    "gradKitBadge": "B.Sc. (Agri) अधिकृत क्लीनिकल समाधान",
    "gradKitTitle": "🌿 इस रोग/कमी हेतु तैयार डॉक्टर क्योर किट उपलब्ध",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "डॉक्टर किट ऑर्डर करें (Rx-to-Cart)",
    "retakeOther": "अन्य पौधे की जांच करें (Retake)",
    "orderBtn": "अधिकृत कृषि स्नातक क्लिनिक खोलें",
    "clinicTitleText": "अधिकृत कृषि स्नातक क्लिनिक",
    "catSeed": "🌾 प्रमाणित बीज",
    "catMicro": "🧪 कस्टम सूक्ष्म पोषक",
    "catKit": "🩺 डॉक्टर क्योर किट",
    "catBioFert": "🦠 बायो-कल्चर (ZSB)",
    "catBioPest": "🛡️ बायो-फंगीसाइड",
    "mandiScreenTitle": "ప్రత్యక్ష మార్కెట్ ధరలు (e-NAM)",
    "mandiCropAll": "అన్ని పంటలు (All)",
    "mandiQtyLabel": "అమ్మకానికి పంట పరిమాణం:",
    "mandiBestNetPrefix": "ఉత్తమ నికర ఆదాయం:",
    "mandiMspCompare": "सरकारी MSP तुलना",
    "mandiAboveMsp": "ऊपर",
    "mandiBelowMsp": "नीचे",
    "mandiNonMsp": "गैर-MSP फसल",
    "mandiTransportHamali": "भाड़ा + हमाली",
    "mandiNetPayout": "शुद्ध हाथ में राशि",
    "mandiSellNow": "तुरंत बेचें (SELL)",
    "mandiHoldStore": "रोकें / भंडारण (HOLD)",
    "mandiArrival": "आवक",
    "mandiDistance": "दूर",
    "mandiPerQtl": "क्विं",
    "mandiToday": "आज",
    "calScreenTitle": "స్ప్రే వాతావరణం, ఎరువులు & క్యాలెండర్",
    "npkSectionTitle": "संतुलित खाद (NPK + जिंक) बोरी गणक",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "बुवाई से कटाई वैज्ञानिक फसल कैलेंडर",
    "schemesScreenTitle": "ప్రభుత్వ పథకాలు & పంట బీమా",
    "pmfbyBadge72h": "PMFBY: 72 घंटे में नुकसान की सूचना",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "72 घंटे में दावा कैसे करें",
    "mitraScreenTitle": "కిసాన్ ఈ-మిత్ర AI & రడార్",
    "mitraBotHeading": "किसान ई-मित्र (Bhashini Voice AI)",
    "mitraBotSub": "अपनी आवाज में हिंदी या अंग्रेजी में खेती का कोई भी सवाल पूछें",
    "mitraPrompt1": "सोयाबीन मंडी भाव?",
    "mitraPrompt2": "आज स्प्रे करें या नहीं?",
    "mitraPrompt3": "3 एकड़ खाद मात्रा?",
    "mitraPrompt4": "सरकारी योजना व बीमा?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "राज्य-वार कृषि समस्या व तकनीकी समाधान",
    "historyScreenTitle": "పంట పరీక్ష & ప్రిస్క్రిప్షన్ చరిత్ర",
    "historySearchPlaceholder": "फसल या रोग का नाम खोजें (उदा. सोयाबीन, केला, धान)...",
    "historyCropAll": "सभी (All)",
    "historyTotalScansLbl": "कुल जांचें (Scans)",
    "historyActiveCropsLbl": "सक्रिय फसलें (Crops)",
    "historyAvgAccLbl": "औसत सटीकता (Avg Acc)",
    "historyNewScanBtnText": "नई फसल की जांच करें (+ New Scan)",
    "loginTitle": "రైతు మొబైల్ లాగిన్",
    "loginSubtitle": "बिना पासवर्ड केवल 10 अंकों का मोबाइल नंबर डालें",
    "namePlaceholder": "किसान का पूरा नाम (Full Name)",
    "authBtnGetOtp": "OTP प्राप्त करें",
    "authBtnVerify": "लॉगिन सत्यापित करें",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "लॉगआउट",
    "offlineBanner": "ऑफ़लाइन मोड - स्कैन स्थानीय रूप से कतारबद्ध होंगे",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "अपनी भाषा चुनें / Select Language",
    "viewRxBtn": "पर्चा व किट देखें"
  },
  "ta": {
    "langName": "தமிழ்",
    "appName": "வேளாண் சுகாதார உதவியாளர்",
    "home": "முகப்பு",
    "cropDoctor": "பயிர் பரிசோதனை",
    "clinic": "வேளாண் மையம்",
    "mandi": "மண்டி விலை",
    "calendar": "உரம் & வானிலை",
    "schemes": "திட்டங்கள் & காப்பீடு",
    "mitra": "இ-மித்ரா AI",
    "history": "ஆய்வு வரலாறு",
    "welcomeFarmer": "வணக்கம்,",
    "activeCrop": "சோயாபீன் (JS 20-34)",
    "tileMandiTitle": "மண்டி விலை (e-NAM)",
    "tileMandiSub": "சோயாபீன் ₹5,120/குவிண்டால் (+MSP)",
    "tileMitraSub": "उज्जैन: 38 खेतों में अलर्ट",
    "quickShop": "வேளாண் மையம்",
    "quickShopSub": "प्रमाणित बीज, समाधान व बही-खाता",
    "viewAll": "அனைத்தும் பார்க்க (View All)",
    "newScan": "+ புதிய ஆய்வு",
    "camTitle": "பயிர் இலை பரிசோதனை",
    "tabPhoto": "फोटो",
    "tabVideo": "वीडियो",
    "tabUpload": "गैलरी",
    "tabSamples": "नमूने",
    "retakeBtn": "மீண்டும் படம் எடுக்கவும் (Retake)",
    "proceedBtn": "உடலியல் அம்சங்களை ஆய்வு செய்",
    "reticleOptimal": "पत्ती को इस चौखट में रखें",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 फोटो कैप्चर सफल (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "उच्च सटीकता पुष्टि",
    "zincDef": "சோயாபீன்: துத்தநாக (ஜிங்க்) குறைபாடு",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "ஆலோசனை கேட்கவும் (Voice)",
    "pdfBtn": "சீட்டு பதிவிறக்கம் (PDF)",
    "farmAreaLabel": "खेत का क्षेत्रफल (Farm Area):",
    "step1Badge": "படி 1: இலைவழி நுண்ணூட்டச்சத்து தெளிப்பு",
    "step1Title": "जिंक सल्फेट (ZnSO4 21% हेप्टाहाइड्रेट) + बुझा हुआ चूना",
    "step1Foliar": "ஏக்கருக்கு 200 லிட்டர் நீரில் 500 கிராம் ஜிங்க் சல்பேட் 21% தெளிக்கவும்.",
    "step2Badge": "படி 2: உயிரியல் மண் மேலாண்மை",
    "step2Title": "जिंक सोल्युबिलाइजिंग बैक्टीरिया (ZSB बायो-फर्टिलाइजर)",
    "step2Bio": "1 கிலோ ZSB பாக்டீரியாவை மண்புழு உரத்துடன் மண்ணில் இடவும்.",
    "step3Badge": "படி 3: இரசாயன பூச்சிக்கொல்லி தேவையில்லை",
    "step3Title": "रासायनिक कीटनाशक की आवश्यकता नहीं (Zero Chemical)",
    "step3Chem": "இரசாயன பூச்சிக்கொல்லி தேவையில்லை (பூஜ்ஜியம் கெமிக்கல்).",
    "gradKitBadge": "B.Sc. (Agri) अधिकृत क्लीनिकल समाधान",
    "gradKitTitle": "🌿 इस रोग/कमी हेतु तैयार डॉक्टर क्योर किट उपलब्ध",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "डॉक्टर किट ऑर्डर करें (Rx-to-Cart)",
    "retakeOther": "अन्य पौधे की जांच करें (Retake)",
    "orderBtn": "अधिकृत कृषि स्नातक क्लिनिक खोलें",
    "clinicTitleText": "अधिकृत कृषि स्नातक क्लिनिक",
    "catSeed": "🌾 प्रमाणित बीज",
    "catMicro": "🧪 कस्टम सूक्ष्म पोषक",
    "catKit": "🩺 डॉक्टर क्योर किट",
    "catBioFert": "🦠 बायो-कल्चर (ZSB)",
    "catBioPest": "🛡️ बायो-फंगीसाइड",
    "mandiScreenTitle": "நேரலை சந்தை விலை (e-NAM)",
    "mandiCropAll": "அனைத்து பயிர்கள் (All)",
    "mandiQtyLabel": "விற்பனை அளவு:",
    "mandiBestNetPrefix": "சிறந்த நிகர வருமானம்:",
    "mandiMspCompare": "सरकारी MSP तुलना",
    "mandiAboveMsp": "ऊपर",
    "mandiBelowMsp": "नीचे",
    "mandiNonMsp": "गैर-MSP फसल",
    "mandiTransportHamali": "भाड़ा + हमाली",
    "mandiNetPayout": "शुद्ध हाथ में राशि",
    "mandiSellNow": "तुरंत बेचें (SELL)",
    "mandiHoldStore": "रोकें / भंडारण (HOLD)",
    "mandiArrival": "आवक",
    "mandiDistance": "दूर",
    "mandiPerQtl": "क्विं",
    "mandiToday": "आज",
    "calScreenTitle": "தெளிப்பு வானிலை, உர கணக்கீடு & காலண்டர்",
    "npkSectionTitle": "संतुलित खाद (NPK + जिंक) बोरी गणक",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "बुवाई से कटाई वैज्ञानिक फसल कैलेंडर",
    "schemesScreenTitle": "அரசு திட்டங்கள் & பயிர் காப்பீடு",
    "pmfbyBadge72h": "PMFBY: 72 घंटे में नुकसान की सूचना",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "72 घंटे में दावा कैसे करें",
    "mitraScreenTitle": "கிசான் இ-மித்ரா AI & ரேடார்",
    "mitraBotHeading": "किसान ई-मित्र (Bhashini Voice AI)",
    "mitraBotSub": "अपनी आवाज में हिंदी या अंग्रेजी में खेती का कोई भी सवाल पूछें",
    "mitraPrompt1": "सोयाबीन मंडी भाव?",
    "mitraPrompt2": "आज स्प्रे करें या नहीं?",
    "mitraPrompt3": "3 एकड़ खाद मात्रा?",
    "mitraPrompt4": "सरकारी योजना व बीमा?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "राज्य-वार कृषि समस्या व तकनीकी समाधान",
    "historyScreenTitle": "பயிர் ஆய்வு & மருந்துச்சீட்டு வரலாறு",
    "historySearchPlaceholder": "फसल या रोग का नाम खोजें (उदा. सोयाबीन, केला, धान)...",
    "historyCropAll": "सभी (All)",
    "historyTotalScansLbl": "कुल जांचें (Scans)",
    "historyActiveCropsLbl": "सक्रिय फसलें (Crops)",
    "historyAvgAccLbl": "औसत सटीकता (Avg Acc)",
    "historyNewScanBtnText": "नई फसल की जांच करें (+ New Scan)",
    "loginTitle": "விவசாயி மொபைல் உள்நுழைவு",
    "loginSubtitle": "बिना पासवर्ड केवल 10 अंकों का मोबाइल नंबर डालें",
    "namePlaceholder": "किसान का पूरा नाम (Full Name)",
    "authBtnGetOtp": "OTP प्राप्त करें",
    "authBtnVerify": "लॉगिन सत्यापित करें",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "लॉगआउट",
    "offlineBanner": "ऑफ़लाइन मोड - स्कैन स्थानीय रूप से कतारबद्ध होंगे",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "अपनी भाषा चुनें / Select Language",
    "viewRxBtn": "पर्चा व किट देखें"
  },
  "gu": {
    "langName": "ગુજરાતી",
    "appName": "કૃષિ સ્વાસ્થ્ય સહાયક",
    "home": "હોમ",
    "cropDoctor": "પાક તપાસ",
    "clinic": "એગ્રી ક્લિનિક",
    "mandi": "મંડી ભાવ",
    "calendar": "ખાતર અને હવામાન",
    "schemes": "યોજના અને વીમો",
    "mitra": "ઈ-મિત્ર AI",
    "history": "તપાસ ઇતિહાસ",
    "welcomeFarmer": "શુભ દિવસ,",
    "activeCrop": "સોયાબીન (JS 20-34)",
    "tileMandiTitle": "મંડી ભાવ (e-NAM)",
    "tileMandiSub": "સોયાબીન ₹૫,૧૨૦/ક્વિન્ટલ (+MSP)",
    "tileMitraSub": "उज्जैन: 38 खेतों में अलर्ट",
    "quickShop": "કૃષિ કેન્દ્ર",
    "quickShopSub": "प्रमाणित बीज, समाधान व बही-खाता",
    "viewAll": "બધું જુઓ (View All)",
    "newScan": "+ નવી તપાસ",
    "camTitle": "પાકના પાંદડાની તપાસ",
    "tabPhoto": "फोटो",
    "tabVideo": "वीडियो",
    "tabUpload": "गैलरी",
    "tabSamples": "नमूने",
    "retakeBtn": "ફરીથી ફોટો/વિડિઓ લો (Retake)",
    "proceedBtn": "શારીરિક લક્ષણોની તપાસ શરૂ કરો",
    "reticleOptimal": "पत्ती को इस चौखट में रखें",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 फोटो कैप्चर सफल (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "उच्च सटीकता पुष्टि",
    "zincDef": "સોયાબીન: ઝિંકની ઉણપ",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "સલાહ સાંભળો (Voice)",
    "pdfBtn": "પ્રિસ્ક્રિપ્શન ડાઉનલોડ (PDF)",
    "farmAreaLabel": "खेत का क्षेत्रफल (Farm Area):",
    "step1Badge": "તબક્કો ૧: સૂક્ષ્મ પોષકતત્વ છંટકાવ",
    "step1Title": "जिंक सल्फेट (ZnSO4 21% हेप्टाहाइड्रेट) + बुझा हुआ चूना",
    "step1Foliar": "પ્રતિ એકર ૨૦૦ લિટર પાણીમાં ૫૦૦ ગ્રામ ઝિંક સલ્ફેટ ૨૧% છાંટો.",
    "step2Badge": "તબક્કો ૨: જૈવિક સુધારો",
    "step2Title": "जिंक सोल्युबिलाइजिंग बैक्टीरिया (ZSB बायो-फर्टिलाइजर)",
    "step2Bio": "૧ કિલો ZSB બેક્ટેરિયા છાણીયા ખાતર સાથે જમીનમાં આપો.",
    "step3Badge": "તબક્કો ૩: રાસાયણિક જંતુનાશકની જરૂર નથી",
    "step3Title": "रासायनिक कीटनाशक की आवश्यकता नहीं (Zero Chemical)",
    "step3Chem": "રાસાયણિક જંતુનાશકની જરૂર નથી (ઝીરો કેમિકલ).",
    "gradKitBadge": "B.Sc. (Agri) अधिकृत क्लीनिकल समाधान",
    "gradKitTitle": "🌿 इस रोग/कमी हेतु तैयार डॉक्टर क्योर किट उपलब्ध",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "डॉक्टर किट ऑर्डर करें (Rx-to-Cart)",
    "retakeOther": "अन्य पौधे की जांच करें (Retake)",
    "orderBtn": "अधिकृत कृषि स्नातक क्लिनिक खोलें",
    "clinicTitleText": "अधिकृत कृषि स्नातक क्लिनिक",
    "catSeed": "🌾 प्रमाणित बीज",
    "catMicro": "🧪 कस्टम सूक्ष्म पोषक",
    "catKit": "🩺 डॉक्टर क्योर किट",
    "catBioFert": "🦠 बायो-कल्चर (ZSB)",
    "catBioPest": "🛡️ बायो-फंगीसाइड",
    "mandiScreenTitle": "લાઈવ મંડી ભાવ (e-NAM)",
    "mandiCropAll": "બધા પાક (All)",
    "mandiQtyLabel": "વેચાણ માટે પાક જથ્થો:",
    "mandiBestNetPrefix": "શ્રેષ્ઠ ચોખ્ખી આવક:",
    "mandiMspCompare": "सरकारी MSP तुलना",
    "mandiAboveMsp": "ऊपर",
    "mandiBelowMsp": "नीचे",
    "mandiNonMsp": "गैर-MSP फसल",
    "mandiTransportHamali": "भाड़ा + हमाली",
    "mandiNetPayout": "शुद्ध हाथ में राशि",
    "mandiSellNow": "तुरंत बेचें (SELL)",
    "mandiHoldStore": "रोकें / भंडारण (HOLD)",
    "mandiArrival": "आवक",
    "mandiDistance": "दूर",
    "mandiPerQtl": "क्विं",
    "mandiToday": "आज",
    "calScreenTitle": "છંટકાવ હવામાન, ખાતર ગણક અને કેલેન્ડર",
    "npkSectionTitle": "संतुलित खाद (NPK + जिंक) बोरी गणक",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "बुवाई से कटाई वैज्ञानिक फसल कैलेंडर",
    "schemesScreenTitle": "સરકારી યોજનાઓ અને પાક વીમો",
    "pmfbyBadge72h": "PMFBY: 72 घंटे में नुकसान की सूचना",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "72 घंटे में दावा कैसे करें",
    "mitraScreenTitle": "કિસાન ઈ-મિત્ર AI અને રડાર",
    "mitraBotHeading": "किसान ई-मित्र (Bhashini Voice AI)",
    "mitraBotSub": "अपनी आवाज में हिंदी या अंग्रेजी में खेती का कोई भी सवाल पूछें",
    "mitraPrompt1": "सोयाबीन मंडी भाव?",
    "mitraPrompt2": "आज स्प्रे करें या नहीं?",
    "mitraPrompt3": "3 एकड़ खाद मात्रा?",
    "mitraPrompt4": "सरकारी योजना व बीमा?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "राज्य-वार कृषि समस्या व तकनीकी समाधान",
    "historyScreenTitle": "પાક તપાસ અને પ્રિસ્ક્રિપ્શન ઇતિહાસ",
    "historySearchPlaceholder": "फसल या रोग का नाम खोजें (उदा. सोयाबीन, केला, धान)...",
    "historyCropAll": "सभी (All)",
    "historyTotalScansLbl": "कुल जांचें (Scans)",
    "historyActiveCropsLbl": "सक्रिय फसलें (Crops)",
    "historyAvgAccLbl": "औसत सटीकता (Avg Acc)",
    "historyNewScanBtnText": "नई फसल की जांच करें (+ New Scan)",
    "loginTitle": "ખેડૂત મોબાઇલ લૉગિન",
    "loginSubtitle": "बिना पासवर्ड केवल 10 अंकों का मोबाइल नंबर डालें",
    "namePlaceholder": "किसान का पूरा नाम (Full Name)",
    "authBtnGetOtp": "OTP प्राप्त करें",
    "authBtnVerify": "लॉगिन सत्यापित करें",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "लॉगआउट",
    "offlineBanner": "ऑफ़लाइन मोड - स्कैन स्थानीय रूप से कतारबद्ध होंगे",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "अपनी भाषा चुनें / Select Language",
    "viewRxBtn": "पर्चा व किट देखें"
  },
  "bn": {
    "langName": "বাংলা",
    "appName": "কৃষি স্বাস্থ্য সহায়ক",
    "home": "হোম",
    "cropDoctor": "ফসল পরীক্ষা",
    "clinic": "এগ্রি ক্লিনিক",
    "mandi": "মান্ডি দর",
    "calendar": "সার ও আবহাওয়া",
    "schemes": "সরকারি প্রকল্প ও বীমা",
    "mitra": "ই-মিত্র AI",
    "history": "পরীক্ষার ইতিহাস",
    "welcomeFarmer": "নমস্কার,",
    "activeCrop": "সয়াবিন (JS 20-34)",
    "tileMandiTitle": "মান্ডি দর (e-NAM)",
    "tileMandiSub": "সয়াবিন ₹৫,১২০/কুইন্টাল (+MSP)",
    "tileMitraSub": "उज्जैन: 38 खेतों में अलर्ट",
    "quickShop": "কৃষি কেন্দ্র",
    "quickShopSub": "प्रमाणित बीज, समाधान व बही-खाता",
    "viewAll": "সব দেখুন (View All)",
    "newScan": "+ নতুন পরীক্ষা",
    "camTitle": "ফসলের পাতা পরীক্ষা",
    "tabPhoto": "फोटो",
    "tabVideo": "वीडियो",
    "tabUpload": "गैलरी",
    "tabSamples": "नमूने",
    "retakeBtn": "আবার ছবি/ভিডিও তুলুন (Retake)",
    "proceedBtn": "শারীরবৃত্তীয় বৈশিষ্ট্য বিশ্লেষণ শুরু করুন",
    "reticleOptimal": "पत्ती को इस चौखट में रखें",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 फोटो कैप्चर सफल (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "उच्च सटीकता पुष्टि",
    "zincDef": "সয়াবিন: জিঙ্কের ঘাটতি",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "পরামর্শ শুনুন (Voice)",
    "pdfBtn": "প্রেসক্রিপশন ডাউনলোড (PDF)",
    "farmAreaLabel": "खेत का क्षेत्रफल (Farm Area):",
    "step1Badge": "ধাপ ১: অণুপুষ্টি স্প্রে",
    "step1Title": "जिंक सल्फेट (ZnSO4 21% हेप्टाहाइड्रेट) + बुझा हुआ चूना",
    "step1Foliar": "প্রতি একরে ২০০ লিটার জলে ৫০০ গ্রাম জিঙ্ক সালফেট ২১% স্প্রে করুন।",
    "step2Badge": "ধাপ ২: জৈব মাটি উন্নয়ন",
    "step2Title": "जिंक सोल्युबिलाइजिंग बैक्टीरिया (ZSB बायो-फर्टिलाइजर)",
    "step2Bio": "১ কেজি ZSB ব্যাকটেরিয়া জৈব সারের সাথে মাটিতে প্রয়োগ করুন।",
    "step3Badge": "ধাপ ৩: রাসায়নিক কীটনাশক অপ্রয়োজনীয়",
    "step3Title": "रासायनिक कीटनाशक की आवश्यकता नहीं (Zero Chemical)",
    "step3Chem": "রাসায়নিক কীটনাশকের প্রয়োজন নেই (জিরো কেমিক্যাল)।",
    "gradKitBadge": "B.Sc. (Agri) अधिकृत क्लीनिकल समाधान",
    "gradKitTitle": "🌿 इस रोग/कमी हेतु तैयार डॉक्टर क्योर किट उपलब्ध",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "डॉक्टर किट ऑर्डर करें (Rx-to-Cart)",
    "retakeOther": "अन्य पौधे की जांच करें (Retake)",
    "orderBtn": "अधिकृत कृषि स्नातक क्लिनिक खोलें",
    "clinicTitleText": "अधिकृत कृषि स्नातक क्लिनिक",
    "catSeed": "🌾 प्रमाणित बीज",
    "catMicro": "🧪 कस्टम सूक्ष्म पोषक",
    "catKit": "🩺 डॉक्टर क्योर किट",
    "catBioFert": "🦠 बायो-कल्चर (ZSB)",
    "catBioPest": "🛡️ बायो-फंगीसाइड",
    "mandiScreenTitle": "লাইভ মান্ডি দর (e-NAM)",
    "mandiCropAll": "সব ফসল (All)",
    "mandiQtyLabel": "বিক্রির জন্য ফসলের পরিমাণ:",
    "mandiBestNetPrefix": "সর্বোত্তম নেট উপার্জন:",
    "mandiMspCompare": "सरकारी MSP तुलना",
    "mandiAboveMsp": "ऊपर",
    "mandiBelowMsp": "नीचे",
    "mandiNonMsp": "गैर-MSP फसल",
    "mandiTransportHamali": "भाड़ा + हमाली",
    "mandiNetPayout": "शुद्ध हाथ में राशि",
    "mandiSellNow": "तुरंत बेचें (SELL)",
    "mandiHoldStore": "रोकें / भंडारण (HOLD)",
    "mandiArrival": "आवक",
    "mandiDistance": "दूर",
    "mandiPerQtl": "क्विं",
    "mandiToday": "आज",
    "calScreenTitle": "স্প্রে আবহাওয়া, সার গণক ও ক্যালেন্ডার",
    "npkSectionTitle": "संतुलित खाद (NPK + जिंक) बोरी गणक",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "बुवाई से कटाई वैज्ञानिक फसल कैलेंडर",
    "schemesScreenTitle": "সরকারি প্রকল্প ও ফসল বীমা",
    "pmfbyBadge72h": "PMFBY: 72 घंटे में नुकसान की सूचना",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "72 घंटे में दावा कैसे करें",
    "mitraScreenTitle": "কিষাণ ই-মিত্র AI ও রাডার",
    "mitraBotHeading": "किसान ई-मित्र (Bhashini Voice AI)",
    "mitraBotSub": "अपनी आवाज में हिंदी या अंग्रेजी में खेती का कोई भी सवाल पूछें",
    "mitraPrompt1": "सोयाबीन मंडी भाव?",
    "mitraPrompt2": "आज स्प्रे करें या नहीं?",
    "mitraPrompt3": "3 एकड़ खाद मात्रा?",
    "mitraPrompt4": "सरकारी योजना व बीमा?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "राज्य-वार कृषि समस्या व तकनीकी समाधान",
    "historyScreenTitle": "ফসল পরীক্ষা ও প্রেসক্রিপশন ইতিহাস",
    "historySearchPlaceholder": "फसल या रोग का नाम खोजें (उदा. सोयाबीन, केला, धान)...",
    "historyCropAll": "सभी (All)",
    "historyTotalScansLbl": "कुल जांचें (Scans)",
    "historyActiveCropsLbl": "सक्रिय फसलें (Crops)",
    "historyAvgAccLbl": "औसत सटीकता (Avg Acc)",
    "historyNewScanBtnText": "नई फसल की जांच करें (+ New Scan)",
    "loginTitle": "কৃষক মোবাইল লগইন",
    "loginSubtitle": "बिना पासवर्ड केवल 10 अंकों का मोबाइल नंबर डालें",
    "namePlaceholder": "किसान का पूरा नाम (Full Name)",
    "authBtnGetOtp": "OTP प्राप्त करें",
    "authBtnVerify": "लॉगिन सत्यापित करें",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "लॉगआउट",
    "offlineBanner": "ऑफ़लाइन मोड - स्कैन स्थानीय रूप से कतारबद्ध होंगे",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "अपनी भाषा चुनें / Select Language",
    "viewRxBtn": "पर्चा व किट देखें"
  },
  "kn": {
    "langName": "ಕನ್ನಡ",
    "appName": "ಕೃಷಿ ಸ್ವಾಸ್ಥ್ಯ ಸಹಾಯಕ",
    "home": "ಮುಖಪುಟ",
    "cropDoctor": "ಬೆಳೆ ಪರೀಕ್ಷೆ",
    "clinic": "ಅಗ್ರೋ ಕ್ಲಿನಿಕ್",
    "mandi": "ಮಾರುಕಟ್ಟೆ ದರ",
    "calendar": "ಗೊಬ್ಬರ ಮತ್ತು ಹವಾಮಾನ",
    "schemes": "ಯೋಜನೆಗಳು ಮತ್ತು ವಿಮೆ",
    "mitra": "ಇ-ಮಿತ್ರ AI",
    "history": "ತಪಾಸಣೆ ಇತಿಹಾಸ",
    "welcomeFarmer": "ನಮಸ್ಕಾರ,",
    "activeCrop": "ಸೋಯಾಬೀನ್ (JS 20-34)",
    "tileMandiTitle": "ಮಾರುಕಟ್ಟೆ ದರ (e-NAM)",
    "tileMandiSub": "ಸೋಯಾಬೀನ್ ₹5,120/ಕ್ವಿಂಟಾಲ್ (+MSP)",
    "tileMitraSub": "उज्जैन: 38 खेतों में अलर्ट",
    "quickShop": "ಕೃಷಿ ಸೇವಾ ಕೇಂದ್ರ",
    "quickShopSub": "प्रमाणित बीज, समाधान व बही-खाता",
    "viewAll": "ಎಲ್ಲವನ್ನೂ ವೀಕ್ಷಿಸಿ (View All)",
    "newScan": "+ ಹೊಸ ತಪಾಸಣೆ",
    "camTitle": "ಬೆಳೆ ಎಲೆ ತಪಾಸಣೆ",
    "tabPhoto": "फोटो",
    "tabVideo": "वीडियो",
    "tabUpload": "गैलरी",
    "tabSamples": "नमूने",
    "retakeBtn": "ಮತ್ತೆ ಫೋಟೋ/ವೀಡಿಯೊ ತೆಗೆಯಿರಿ (Retake)",
    "proceedBtn": "ಶಾರೀರಿಕ ಲಕ್ಷಣಗಳ ವಿಶ್ಲೇಷಣೆ ಪ್ರಾರಂಭಿಸಿ",
    "reticleOptimal": "पत्ती को इस चौखट में रखें",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 फोटो कैप्चर सफल (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "उच्च सटीकता पुष्टि",
    "zincDef": "ಸೋಯಾಬೀನ್: ಸತುವಿನ (ಜಿಂಕ್) ಕೊರತೆ",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "ಸಲಹೆ ಆಲಿಸಿ (Voice)",
    "pdfBtn": "ಪ್ರಿಸ್ಕ್ರಿಪ್ಷನ್ ಡೌನ್‌ಲೋಡ್ (PDF)",
    "farmAreaLabel": "खेत का क्षेत्रफल (Farm Area):",
    "step1Badge": "ಹಂತ 1: ಸೂಕ್ಷ್ಮ ಪೋಷಕಾಂಶ ಸಿಂಪರಣೆ",
    "step1Title": "जिंक सल्फेट (ZnSO4 21% हेप्टाहाइड्रेट) + बुझा हुआ चूना",
    "step1Foliar": "ಪ್ರತಿ ಎಕರೆಗೆ 200 ಲೀಟರ್ ನೀರಿಗೆ 500 ಗ್ರಾಂ ಜಿಂಕ್ ಸಲ್ಫೇಟ್ 21% ಸಿಂಪಡಿಸಿ.",
    "step2Badge": "ಹಂತ 2: ಜೈವಿಕ ಮಣ್ಣು ಅಭಿವೃದ್ಧಿ",
    "step2Title": "जिंक सोल्युबिलाइजिंग बैक्टीरिया (ZSB बायो-फर्टिलाइजर)",
    "step2Bio": "1 ಕೆಜಿ ZSB ಬ್ಯಾಕ್ಟೀರಿಯಾವನ್ನು ಸಾವಯವ ಗೊಬ್ಬರದೊಂದಿಗೆ ಮಣ್ಣಿಗೆ ಸೇರಿಸಿ.",
    "step3Badge": "ಹಂತ 3: ರಾಸಾಯನಿಕ ಕೀಟನಾಶಕ ಅಗತ್ಯವಿಲ್ಲ",
    "step3Title": "रासायनिक कीटनाशक की आवश्यकता नहीं (Zero Chemical)",
    "step3Chem": "ರಾಸಾಯನಿಕ ಕೀಟನಾಶಕಗಳ ಅಗತ್ಯವಿಲ್ಲ (ಶೂನ್ಯ ರಾಸಾಯನಿಕ).",
    "gradKitBadge": "B.Sc. (Agri) अधिकृत क्लीनिकल समाधान",
    "gradKitTitle": "🌿 इस रोग/कमी हेतु तैयार डॉक्टर क्योर किट उपलब्ध",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "डॉक्टर किट ऑर्डर करें (Rx-to-Cart)",
    "retakeOther": "अन्य पौधे की जांच करें (Retake)",
    "orderBtn": "अधिकृत कृषि स्नातक क्लिनिक खोलें",
    "clinicTitleText": "अधिकृत कृषि स्नातक क्लिनिक",
    "catSeed": "🌾 प्रमाणित बीज",
    "catMicro": "🧪 कस्टम सूक्ष्म पोषक",
    "catKit": "🩺 डॉक्टर क्योर किट",
    "catBioFert": "🦠 बायो-कल्चर (ZSB)",
    "catBioPest": "🛡️ बायो-फंगीसाइड",
    "mandiScreenTitle": "ಲೈವ್ ಮಾರುಕಟ್ಟೆ ದರ (e-NAM)",
    "mandiCropAll": "ಎಲ್ಲಾ ಬೆಳೆಗಳು (All)",
    "mandiQtyLabel": "ಮಾರಾಟದ ಬೆಳೆ ಪ್ರಮಾಣ:",
    "mandiBestNetPrefix": "ಅತ್ಯುತ್ತಮ ನಿವ್ವಳ ಆದಾಯ:",
    "mandiMspCompare": "सरकारी MSP तुलना",
    "mandiAboveMsp": "ऊपर",
    "mandiBelowMsp": "नीचे",
    "mandiNonMsp": "गैर-MSP फसल",
    "mandiTransportHamali": "भाड़ा + हमाली",
    "mandiNetPayout": "शुद्ध हाथ में राशि",
    "mandiSellNow": "तुरंत बेचें (SELL)",
    "mandiHoldStore": "रोकें / भंडारण (HOLD)",
    "mandiArrival": "आवक",
    "mandiDistance": "दूर",
    "mandiPerQtl": "क्विं",
    "mandiToday": "आज",
    "calScreenTitle": "ಸಿಂಪರಣೆ ಹವಾಮಾನ, ಗೊಬ್ಬರ ಗಣಕ & ಕ್ಯಾಲೆಂಡರ್",
    "npkSectionTitle": "संतुलित खाद (NPK + जिंक) बोरी गणक",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "बुवाई से कटाई वैज्ञानिक फसल कैलेंडर",
    "schemesScreenTitle": "ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು & ಬೆಳೆ ವಿಮೆ",
    "pmfbyBadge72h": "PMFBY: 72 घंटे में नुकसान की सूचना",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "72 घंटे में दावा कैसे करें",
    "mitraScreenTitle": "ಕಿಸಾನ್ ಇ-ಮಿತ್ರ AI & ರೇಡಾರ್",
    "mitraBotHeading": "किसान ई-मित्र (Bhashini Voice AI)",
    "mitraBotSub": "अपनी आवाज में हिंदी या अंग्रेजी में खेती का कोई भी सवाल पूछें",
    "mitraPrompt1": "सोयाबीन मंडी भाव?",
    "mitraPrompt2": "आज स्प्रे करें या नहीं?",
    "mitraPrompt3": "3 एकड़ खाद मात्रा?",
    "mitraPrompt4": "सरकारी योजना व बीमा?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "राज्य-वार कृषि समस्या व तकनीकी समाधान",
    "historyScreenTitle": "ಬೆಳೆ ತಪಾಸಣೆ ಮತ್ತು ಪ್ರಿಸ್ಕ್ರಿಪ್ಷನ್ ಇತಿಹಾಸ",
    "historySearchPlaceholder": "फसल या रोग का नाम खोजें (उदा. सोयाबीन, केला, धान)...",
    "historyCropAll": "सभी (All)",
    "historyTotalScansLbl": "कुल जांचें (Scans)",
    "historyActiveCropsLbl": "सक्रिय फसलें (Crops)",
    "historyAvgAccLbl": "औसत सटीकता (Avg Acc)",
    "historyNewScanBtnText": "नई फसल की जांच करें (+ New Scan)",
    "loginTitle": "ರೈತರ ಮೊಬೈಲ್ ಲಾಗಿನ್",
    "loginSubtitle": "बिना पासवर्ड केवल 10 अंकों का मोबाइल नंबर डालें",
    "namePlaceholder": "किसान का पूरा नाम (Full Name)",
    "authBtnGetOtp": "OTP प्राप्त करें",
    "authBtnVerify": "लॉगिन सत्यापित करें",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "लॉगआउट",
    "offlineBanner": "ऑफ़लाइन मोड - स्कैन स्थानीय रूप से कतारबद्ध होंगे",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "अपनी भाषा चुनें / Select Language",
    "viewRxBtn": "पर्चा व किट देखें"
  },
  "ml": {
    "langName": "മലയാളം",
    "appName": "കൃഷി സ്വാസ്ഥ്യ സഹായക്",
    "home": "ഹോം",
    "cropDoctor": "വിള പരിശോധന",
    "clinic": "അഗ്രി ക്ലിനിക്ക്",
    "mandi": "വിപണി വില",
    "calendar": "വളവും കാലാവസ്ഥയും",
    "schemes": "പദ്ധതികളും ഇൻഷുറൻസും",
    "mitra": "ഇ-മിത്ര AI",
    "history": "പരിശോധനാ ചരിത്രം",
    "welcomeFarmer": "നമസ്കാരം,",
    "activeCrop": "സോയാബീൻ (JS 20-34)",
    "tileMandiTitle": "വിപണി വില (e-NAM)",
    "tileMandiSub": "സോയാബീൻ ₹5,120/ക്വിന്റൽ (+MSP)",
    "tileMitraSub": "उज्जैन: 38 खेतों में अलर्ट",
    "quickShop": "അഗ്രി ക്ലിനിക്ക്",
    "quickShopSub": "प्रमाणित बीज, समाधान व बही-खाता",
    "viewAll": "എല്ലാം കാണുക (View All)",
    "newScan": "+ പുതിയ പരിശോധന",
    "camTitle": "വിള ഇല പരിശോധന",
    "tabPhoto": "फोटो",
    "tabVideo": "वीडियो",
    "tabUpload": "गैलरी",
    "tabSamples": "नमूने",
    "retakeBtn": "വീണ്ടും ഫോട്ടോ/വീഡിയോ എടുക്കുക (Retake)",
    "proceedBtn": "ശാരീരിക സവിശേഷതകളുടെ വിശകലനം ആരംഭിക്കുക",
    "reticleOptimal": "पत्ती को इस चौखट में रखें",
    "lightLabel": "प्रकाश:",
    "blurLabel": "फोकस:",
    "captureCaption": "रोग एवं पोषण जांच के लिए फोटो खींचें या वीडियो लें",
    "mediaReadyBadge": "📸 फोटो कैप्चर सफल (1920x1080)",
    "stage1Title": "1. फोटो पढ़ना",
    "stage1Desc": "आपकी फोटो/वीडियो खोली जा रही है।",
    "stage2Title": "2. रंग व धब्बे मापना",
    "stage2Desc": "फोन पर पत्ती का रंग, पीलापन व धब्बे मापे जाते हैं।",
    "stage3Title": "3. AI फोटो देखता है",
    "stage3Desc": "फोटो इंटरनेट से AI को भेजी जाती है।",
    "stage4Title": "4. संभावित कारण व सलाह",
    "stage4Desc": "संभावित कारण व बचाव के कदम।",
    "rxHighConf": "उच्च सटीकता पुष्टि",
    "zincDef": "സോയാബീൻ: സിങ്ക് കുറവ്",
    "zincScientific": "Zinc Deficiency (Interveinal Chlorosis) • JS 20-34",
    "voiceBtn": "ഉപദേശം കേൾക്കുക (Voice)",
    "pdfBtn": "കുറിപ്പ് ഡൗൺലോഡ് (PDF)",
    "farmAreaLabel": "खेत का क्षेत्रफल (Farm Area):",
    "step1Badge": "ഘട്ടം 1: സൂക്ഷ്മ മൂലക ഇല തളിക്കൽ",
    "step1Title": "जिंक सल्फेट (ZnSO4 21% हेप्टाहाइड्रेट) + बुझा हुआ चूना",
    "step1Foliar": "ഏക്കറിന് 200 ലിറ്റർ വെള്ളത്തിൽ 500 ഗ്രാം സിങ്ക് സൾഫേറ്റ് 21% തളിക്കുക.",
    "step2Badge": "ഘട്ടം 2: ജൈവ മണ്ണ് പരിപാലനം",
    "step2Title": "जिंक सोल्युबिलाइजिंग बैक्टीरिया (ZSB बायो-फर्टिलाइजर)",
    "step2Bio": "1 കിലോ ZSB ബാക്ടീരിയ ചാണകപ്പൊടിയുമായി ചേർത്ത് മണ്ണിൽ ചേർക്കുക.",
    "step3Badge": "ഘട്ടം 3: രാസ കീടനാശിനി ആവശ്യമില്ല",
    "step3Title": "रासायनिक कीटनाशक की आवश्यकता नहीं (Zero Chemical)",
    "step3Chem": "രാസ കീടനാശിനികൾ ആവശ്യമില്ല (സീറോ കെമിക്കൽ).",
    "gradKitBadge": "B.Sc. (Agri) अधिकृत क्लीनिकल समाधान",
    "gradKitTitle": "🌿 इस रोग/कमी हेतु तैयार डॉक्टर क्योर किट उपलब्ध",
    "gradKitDesc": "चिलेटेड पोषण + जैविक रक्षक + अनुमोदित अणु (डिजिटल पर्चा आधारित 1-क्लिक डिलीवरी / पे-आफ्टर-हार्वेस्ट क्रेडिट)",
    "gradKitOrderBtn": "डॉक्टर किट ऑर्डर करें (Rx-to-Cart)",
    "retakeOther": "अन्य पौधे की जांच करें (Retake)",
    "orderBtn": "अधिकृत कृषि स्नातक क्लिनिक खोलें",
    "clinicTitleText": "अधिकृत कृषि स्नातक क्लिनिक",
    "catSeed": "🌾 प्रमाणित बीज",
    "catMicro": "🧪 कस्टम सूक्ष्म पोषक",
    "catKit": "🩺 डॉक्टर क्योर किट",
    "catBioFert": "🦠 बायो-कल्चर (ZSB)",
    "catBioPest": "🛡️ बायो-फंगीसाइड",
    "mandiScreenTitle": "തത്സമയ വിപണി വില (e-NAM)",
    "mandiCropAll": "എല്ലാ വിളകളും (All)",
    "mandiQtyLabel": "വിൽക്കാനുള്ള വിളയുടെ അളവ്:",
    "mandiBestNetPrefix": "ഏറ്റവും മികച്ച വരുമാനം:",
    "mandiMspCompare": "सरकारी MSP तुलना",
    "mandiAboveMsp": "ऊपर",
    "mandiBelowMsp": "नीचे",
    "mandiNonMsp": "गैर-MSP फसल",
    "mandiTransportHamali": "भाड़ा + हमाली",
    "mandiNetPayout": "शुद्ध हाथ में राशि",
    "mandiSellNow": "तुरंत बेचें (SELL)",
    "mandiHoldStore": "रोकें / भंडारण (HOLD)",
    "mandiArrival": "आवक",
    "mandiDistance": "दूर",
    "mandiPerQtl": "क्विं",
    "mandiToday": "आज",
    "calScreenTitle": "തളിക്കൽ കാലാവസ്ഥ, വളം കണക്കുകൂട്ടൽ & കലണ്ടർ",
    "npkSectionTitle": "संतुलित खाद (NPK + जिंक) बोरी गणक",
    "npkAcreLabel": "रकबा:",
    "cropCalTitle": "बुवाई से कटाई वैज्ञानिक फसल कैलेंडर",
    "schemesScreenTitle": "സർക്കാർ പദ്ധതികളും വിള ഇൻഷുറൻസും",
    "pmfbyBadge72h": "PMFBY: 72 घंटे में नुकसान की सूचना",
    "pmfbyBadgeAi": "AI रिपोर्ट संलग्न",
    "pmfbyClaimDesc": "अतिवृष्टि, ओलावृष्टि या महामारी रोग से फसल खराब होने पर 72 घंटे के भीतर किसान रक्षक हेल्पलाइन 14447, PMFBY ऐप या अपने बैंक को सूचना दें। नुकसान की फोटो साथ रखें।",
    "btnSubmitClaimText": "72 घंटे में दावा कैसे करें",
    "mitraScreenTitle": "കിസാൻ ഇ-മിത്ര AI & റഡാർ",
    "mitraBotHeading": "किसान ई-मित्र (Bhashini Voice AI)",
    "mitraBotSub": "अपनी आवाज में हिंदी या अंग्रेजी में खेती का कोई भी सवाल पूछें",
    "mitraPrompt1": "सोयाबीन मंडी भाव?",
    "mitraPrompt2": "आज स्प्रे करें या नहीं?",
    "mitraPrompt3": "3 एकड़ खाद मात्रा?",
    "mitraPrompt4": "सरकारी योजना व बीमा?",
    "mitraAnsTag": "किसान ई-मित्र उत्तर:",
    "stateMatrixScreenTitle": "राज्य-वार कृषि समस्या व तकनीकी समाधान",
    "historyScreenTitle": "വിള പരിശോധന & കുറിപ്പ് ചരിത്രം",
    "historySearchPlaceholder": "फसल या रोग का नाम खोजें (उदा. सोयाबीन, केला, धान)...",
    "historyCropAll": "सभी (All)",
    "historyTotalScansLbl": "कुल जांचें (Scans)",
    "historyActiveCropsLbl": "सक्रिय फसलें (Crops)",
    "historyAvgAccLbl": "औसत सटीकता (Avg Acc)",
    "historyNewScanBtnText": "नई फसल की जांच करें (+ New Scan)",
    "loginTitle": "കർഷക മൊബൈൽ ലോഗിൻ",
    "loginSubtitle": "बिना पासवर्ड केवल 10 अंकों का मोबाइल नंबर डालें",
    "namePlaceholder": "किसान का पूरा नाम (Full Name)",
    "authBtnGetOtp": "OTP प्राप्त करें",
    "authBtnVerify": "लॉगिन सत्यापित करें",
    "authBannerDesc": "फसल डॉक्टर, पोषण पर्चा, मृदा कार्ड व क्लिनिक प्रो का उपयोग करने के लिए कृपया पहले लॉगिन करें।",
    "logout": "लॉगआउट",
    "offlineBanner": "ऑफ़लाइन मोड - स्कैन स्थानीय रूप से कतारबद्ध होंगे",
    "pwaCardSub": "ऑफ़लाइन खेत में बिना इंटरनेट काम करता है",
    "pwaCardBtn": "इंस्टॉल",
    "langModalTitle": "अपनी भाषा चुनें / Select Language",
    "viewRxBtn": "पर्चा व किट देखें"
  }
};

// Multilingual Translation Helper with Fallback
function t(key, fallback = '') {
  const langObj = localizations[currentLanguage] || localizations.hi;
  if (langObj && langObj[key] !== undefined && langObj[key] !== null) return langObj[key];
  if (localizations.hi && localizations.hi[key] !== undefined) return localizations.hi[key];
  return fallback;
}

// Multilingual Voice Code Mapping for Web Speech API (TTS & STT)
const LANG_VOICE_MAP = {
  hi: 'hi-IN',
  en: 'en-IN',
  pa: 'pa-IN',
  mr: 'mr-IN',
  te: 'te-IN',
  ta: 'ta-IN',
  gu: 'gu-IN',
  bn: 'bn-IN',
  kn: 'kn-IN',
  ml: 'ml-IN'
};

// Sample reference leaves for instant preview & testing.
// Images are drawn on-device by the leaf-vision engine (synthesizeTestLeaf), so each
// sample really shows its labelled symptom, works offline, and never depends on a
// third-party photo host. They are clearly marked as simulated samples in the UI.
const sampleCrops = [
  { crop: 'WHEAT', name: 'गेहूँ (Wheat HD-2967)', kind: 'rust', disorder: 'पीला/भूरा रतुआ (Rust) — नमूना' },
  { crop: 'BANANA', name: 'केला (Banana Grand Naine / G9)', kind: 'leafspot', disorder: 'सिगाटोका पर्ण धब्बा (Leaf Spot) — नमूना' },
  { crop: 'SOYBEAN', name: 'सोयाबीन (Soybean JS 20-34)', kind: 'interveinal', disorder: 'जिंक/आयरन कमी (शिराओं के बीच पीलापन) — नमूना' },
  { crop: 'PADDY', name: 'धान (Paddy - PB 1121)', kind: 'uniform', disorder: 'नाइट्रोजन कमी (पूरी पत्ती पीली) — नमूना' },
  { crop: 'COTTON', name: 'कपास (Bt Cotton RCH-2)', kind: 'purple', disorder: 'लाल पत्ती (मैग्नीशियम/फॉस्फोरस) — नमूना' },
  { crop: 'TOMATO', name: 'टमाटर (Tomato)', kind: 'powdery', disorder: 'चूर्णिल आसिता (Powdery Mildew) — नमूना' },
  { crop: 'CHILLI', name: 'मिर्च (Chilli G4)', kind: 'mosaic', disorder: 'मोज़ेक / वायरस जैसे लक्षण — नमूना' },
  { crop: 'POTATO', name: 'आलू (Potato Kufri)', kind: 'marginal', disorder: 'पोटाश कमी (किनारा झुलसना) — नमूना' }
];

const _sampleLeafCache = {};
function getSampleLeafImage(sample) {
  if (!sample) return 'icons/icon-192.png';
  if (_sampleLeafCache[sample.kind]) return _sampleLeafCache[sample.kind];
  try {
    const engine = window.KrishiLeafVision;
    const img = engine.synthesizeTestLeaf(sample.kind, 480);
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    c.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
    _sampleLeafCache[sample.kind] = c.toDataURL('image/jpeg', 0.92);
  } catch (e) {
    _sampleLeafCache[sample.kind] = 'icons/icon-192.png';
  }
  return _sampleLeafCache[sample.kind];
}

let sampleCropIndex = 0;
let currentMediaMode = 'photo'; // 'photo', 'video', 'upload', 'samples'
let viewHistory = ['viewHome'];

// ==========================================
// 1. PWA Service Worker & Lifecycle Registration
// ==========================================
function initPWA() {
  if ('serviceWorker' in navigator) {
    // A new version took over: reload once, but never while the farmer is typing or scanning
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    const reloadWhenIdle = () => {
      if (reloading) return;
      const el = document.activeElement;
      const typing = Array.from(document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea')).some(x => x.offsetParent && x.value && x.value !== x.defaultValue) || (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
      const busy = ['viewCamera', 'viewProcessing', 'viewRecommendation', 'viewQuestionnaire'].includes(document.querySelector('.screen-view.active')?.id);
      if (typing || busy) { setTimeout(reloadWhenIdle, 15000); return; }
      reloading = true;
      location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) reloadWhenIdle(); });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => {
          console.log('[AgriScan PWA] Service Worker registered. Scope:', reg.scope);
          // Look for a new version whenever the app is reopened, and every 30 minutes
          document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
          setInterval(() => reg.update().catch(() => {}), 30 * 60000);
          const swStatus = document.getElementById('swStatusText');
          if (swStatus) {
            swStatus.innerHTML = '<i class="fa-solid fa-circle-check text-green"></i> Active & Controlling';
          }
          logToConsole('PWA Service Worker Registered', {
            scope: reg.scope,
            activeWorker: reg.active ? 'v2026.08-ONLINE' : 'Installing',
            backgroundSync: 'sync' in reg ? 'Supported' : 'Fallback'
          });
        })
        .catch((err) => {
          console.warn('[AgriScan PWA] Service Worker registration:', err);
          const swStatus = document.getElementById('swStatusText');
          if (swStatus) {
            swStatus.innerHTML = '<i class="fa-solid fa-circle-info text-green"></i> Mock PWA Cache Active';
          }
        });
    });

    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'SYNC_COMPLETE') {
        syncOfflineDiagnoses();
      }
    });
  }

  // Install/APK strip: Home screen only, never inside the installed app, gone once dismissed
  updateInstallStripVisibility();

  // Handle PWA 'beforeinstallprompt' Event
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallStripVisibility();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    const inAppPrompt = document.getElementById('inAppPwaPrompt');
    if (inAppPrompt) inAppPrompt.style.display = 'none';
    alert('🎉 मृदक (Mridak) ऐप सफलतापूर्वक आपके फोन में इंस्टॉल हो गया है!');
  });

  window.addEventListener('online', () => {
    if (!isSimulatedOffline) {
      handleNetworkChange(true);
    }
  });

  window.addEventListener('offline', () => {
    handleNetworkChange(false);
  });
}

// ---------------------------------------------------------------------------
// One-row header: each screen's in-page sub-header (Home pill + title + one
// action) is folded into the sticky top header so content starts higher.
//   • title   → header title
//   • "speak…" action → header Listen button reads that screen's own summary
//   • any other action (help / retake / related screen) → one header icon
// The sub-header row itself is hidden. Home stays in the bottom navigation.
// ---------------------------------------------------------------------------
let headerViewListenEl = null;

function syncHeaderForView(viewId) {
  const view = viewId ? document.getElementById(viewId) : document.querySelector('.screen-view.active');
  const titleEl = document.getElementById('screenTitle');
  const slot = document.getElementById('hdrViewAction');
  if (!view || !titleEl) return;
  if (!titleEl.dataset.appName) titleEl.dataset.appName = titleEl.innerText;
  const appName = (typeof gp === 'function' && gp('appName')) || titleEl.dataset.appName;

  // Sub-headers inside the visible part of the view (auth screen has two boxes)
  const sub = [...view.querySelectorAll('.view-sub-header')].find((el) => el.offsetParent !== null || !el.closest('.hidden'));
  headerViewListenEl = null;
  if (slot) { slot.innerHTML = ''; slot.classList.add('hidden'); }

  if (!sub || view.id === 'viewHome') {
    titleEl.innerText = appName;
    return;
  }
  sub.classList.add('merged-into-header');
  const t = sub.querySelector('.sub-header-title');
  titleEl.innerText = (t && t.innerText.trim()) || appName;
  titleEl.title = titleEl.innerText;

  sub.querySelectorAll('button').forEach((btn) => {
    if (btn.classList.contains('btn-back-pill')) return;
    const onclick = btn.getAttribute('onclick') || '';
    if (/speak|readCurrentScreenAloud/i.test(onclick)) { headerViewListenEl = btn; return; }
    if (!slot) return;
    const icon = btn.querySelector('i');
    const label = (btn.getAttribute('title') || btn.innerText || '').trim();
    const proxy = document.createElement('button');
    proxy.type = 'button';
    proxy.className = 'hdr-icon-btn';
    proxy.title = label;
    proxy.setAttribute('aria-label', label);
    proxy.innerHTML = icon ? icon.outerHTML : '<i class="fa-solid fa-ellipsis"></i>';
    proxy.addEventListener('click', () => btn.click());
    slot.appendChild(proxy);
    slot.classList.remove('hidden');
  });
}

// Results from a built-in sample leaf must never look like the farmer's own crop
function markSampleScanResult() {
  const view = document.getElementById('viewRecommendation');
  if (!view) return;
  let note = document.getElementById('sampleScanNotice');
  if (lastScanSource !== 'sample') { if (note) note.remove(); return; }
  if (!note) {
    note = document.createElement('div');
    note.id = 'sampleScanNotice';
    note.setAttribute('role', 'status');
    note.style.cssText = 'margin:8px 12px;padding:10px 12px;border-radius:10px;background:#fef3c7;border:1px solid #fcd34d;color:#78350f;font-size:var(--t-s);font-weight:600;';
    view.insertBefore(note, view.firstChild);
  }
  note.innerHTML = currentLanguage === 'en'
    ? '<i class="fa-solid fa-flask"></i> This is a demo on a SAMPLE leaf, not your crop. Photograph your own leaf for real advice.'
    : '<i class="fa-solid fa-flask"></i> यह नमूना पत्ती की डेमो जांच है, आपकी फसल की नहीं। सही सलाह के लिए अपनी पत्ती की फोटो लें।';
}

function headerListen() {
  if (headerViewListenEl) headerViewListenEl.click();
  else if (typeof window.readCurrentScreenAloud === 'function') window.readCurrentScreenAloud();
}

const INSTALL_STRIP_DISMISSED_KEY = 'mridak_install_strip_dismissed_v1';

function updateInstallStripVisibility(viewId) {
  const strip = document.getElementById('inAppPwaPrompt');
  if (!strip) return;
  const active = viewId || (document.querySelector('.screen-view.active') || {}).id || 'viewHome';
  const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  let dismissed = false;
  try { dismissed = localStorage.getItem(INSTALL_STRIP_DISMISSED_KEY) === '1'; } catch (e) {}
  strip.style.display = (!isStandalone && !window.AndroidBridge && !dismissed && active === 'viewHome') ? 'flex' : 'none';
}

function dismissInstallStrip() {
  try { localStorage.setItem(INSTALL_STRIP_DISMISSED_KEY, '1'); } catch (e) {}
  updateInstallStripVisibility();
}

function triggerPwaInstallPrompt() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === 'accepted') {
        console.log('[AgriScan PWA] User accepted the install prompt');
      }
      deferredInstallPrompt = null;
      const inAppPrompt = document.getElementById('inAppPwaPrompt');
      if (inAppPrompt) inAppPrompt.style.display = 'none';
    });
  } else {
    alert('📲 मृदक (Mridak) ऐप: सीधे Android APK डाउनलोड करने हेतु "APK" दबाएं, या ब्राउज़र मेनू से "Add to Home Screen" चुनें।');
  }
}

function handleNetworkChange(isOnline) {
  const netBadge = document.getElementById('phoneNetworkStatus');
  const offlineBanner = document.getElementById('offlineNoticeBanner');

  if (isOnline) {
    if (netBadge) {
      netBadge.className = 'network-badge online';
      netBadge.innerHTML = '<i class="fa-solid fa-signal"></i> 4G';
    }
    if (offlineBanner) offlineBanner.classList.add('hidden');
    logToConsole('Network Status: ONLINE', { connection: '4G LTE', autoSync: 'Triggered' });
    syncOfflineDiagnoses();
  } else {
    if (netBadge) {
      netBadge.className = 'network-badge offline';
      netBadge.innerHTML = '<i class="fa-solid fa-plane-slash"></i> Offline';
    }
    if (offlineBanner) offlineBanner.classList.remove('hidden');
    logToConsole('Network Status: OFFLINE (PWA Edge Fallback Active)', {
      mode: 'Local INT8 TFLite Diagnostic Inference',
      caching: 'CacheStorage Active',
      syncQueue: 'IndexedDB agriscan_offline_queue'
    });
  }
}

// ==========================================
// 3. Application Lifecycle Initialization
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  if (typeof window.hydrate22Localizations === 'function') {
    window.hydrate22Localizations();
  }
  initPWA();
  renderSampleJsonLog();

  // A language saved before guest mode existed was picked by the farmer: keep it as their choice
  try {
    if (!localStorage.getItem('mridak_lang_v2')) {
      if (localStorage.getItem('agriscan_language')) localStorage.setItem('mridak_lang_chosen', '1');
      localStorage.setItem('mridak_lang_v2', '1');
    }
  } catch (e) {}
  // First open: the phone's own language if we support it (location refines it later, guest-mode.js)
  let savedLang = localStorage.getItem('agriscan_language') ||
    (window.KrishiGuest && window.KrishiGuest.languageFromPhone()) || languageFromAddress() || 'hi';
  // A language that is no longer offered (e.g. Urdu, Santali) falls back to Hindi
  if (window.KRISHI_SUPPORTED_LANGUAGES && !window.KRISHI_SUPPORTED_LANGUAGES.some(x => x.code === savedLang)) {
    savedLang = 'hi';
    try { localStorage.setItem('agriscan_language', 'hi'); } catch (e) {}
  }
  currentLanguage = savedLang;
  window.currentLanguage = savedLang;

  if (window.KRISHI_FONT_SCALE && window.KRISHI_FONT_SCALE !== 1) {
    document.documentElement.style.fontSize = `${Math.round(window.KRISHI_FONT_SCALE * 100)}%`;
  }

  if (typeof window.render22LanguageGrid === 'function') {
    window.render22LanguageGrid();
  }
  if (window.KrishiGoogleCloud) {
    window.KrishiGoogleCloud.init();
    window.KrishiGoogleCloud.hydrateSavedFarmProfile();
  }

  applyLanguageStrings(savedLang);
  if (window.KrishiI18n) window.KrishiI18n.apply(savedLang);
  if (typeof window.renderSelfReliantGuidanceHub === 'function') {
    window.renderSelfReliantGuidanceHub();
  }
  loadDiagnosisHistory();

  // Login is optional: everyone starts on Home (guest-mode.js offers a free account, never forces it).
  // PWA deep-link shortcuts: #scan, #diy, #mitra, #mandi, #modern (planner; the /modern-farming pages link to it), #feedback, #question (the About page links to the last two)
  {
    const hash = (window.location.hash || '').toLowerCase();
    // First history entry = Home with a clean URL, so Back from a deep link lands on Home and a reload doesn't jump
    try { window.history.replaceState({ mridakView: 'viewHome' }, '', window.location.pathname + window.location.search); } catch (e) {}
    if (hash === '#scan') switchView('viewCamera');
    else if (hash === '#diy') switchView('viewClinic');
    else if (hash === '#mitra') openEcosystemView('viewMitra', document.getElementById('navMitra'));
    else if (hash === '#mandi') openEcosystemView('viewMandi', document.getElementById('navMandi'));
    else if (hash === '#modern') switchView('viewModern');
    else if (hash === '#soil-gap') switchView('viewSoilGap');
    else if (/^#fpo(=|$)/.test(hash) && window.KrishiFpo) { switchView('viewHome', false); window.KrishiFpo.openCode(hash.slice(5)); } // invite link of an FPO
    else if ((hash === '#feedback' || hash === '#question') && window.KrishiFeedback) { switchView('viewHome', false); window.KrishiFeedback.open(hash.slice(1)); }
    else switchView('viewHome', false);
  }
});

// ==========================================
// 4. Navigation & Screen View Controller (Mobile+DOB Auth-Gated)
// ==========================================
function isUserLoggedIn() {
  if (window.KrishiGoogleCloud && typeof window.KrishiGoogleCloud.isCustomerLoggedIn === 'function') {
    return window.KrishiGoogleCloud.isCustomerLoggedIn();
  }
  return authToken !== null && currentUser !== null;
}

// Login is optional (guest mode): no screen needs an account any more. Kept as a list so a
// future account-only feature can be added here.
const LOGIN_REQUIRED_VIEWS = [];

function getProtectedViewName(viewId) {
  switch (viewId) {
    case 'viewCamera':
    case 'viewProcessing':
      return 'क्रॉप डॉक्टर (Crop Doctor / Scanner)';
    case 'viewRecommendation':
      return 'पोषण पर्चा (Rx Nutrition Chart)';
    case 'viewFarm':
      return 'मृदा कार्ड एवं खेत (Soil / Farm Profile)';
    case 'viewClinic':
      return 'क्लिनिक प्रो (Agri Clinic Pro)';
    default:
      return 'यह सुरक्षित सेवा (Protected Feature)';
  }
}

function showAuthRequiredNotice(targetViewId) {
  const banner = document.getElementById('authRequiredBanner');
  const bannerDesc = document.getElementById('authBannerDesc');
  if (banner) {
    banner.classList.remove('hidden');
    if (bannerDesc) {
      const featureName = getProtectedViewName(targetViewId);
      bannerDesc.innerText = `🔒 ${featureName} का उपयोग करने के लिए कृपया पहले अपने 10-अंकों के मोबाइल नंबर से लॉगिन करें।`;
    }
  }
}

function hideAuthRequiredNotice() {
  const banner = document.getElementById('authRequiredBanner');
  if (banner) banner.classList.add('hidden');
}

function switchView(viewId, pushHistory = true) {
  if (viewId === 'viewAuth' && window.KrishiAuth && window.KrishiAuth.warmUp) window.KrishiAuth.warmUp();
  // Auth Gating Check
  if (LOGIN_REQUIRED_VIEWS.includes(viewId) && !isUserLoggedIn()) {
    pendingProtectedView = viewId;
    showAuthRequiredNotice(viewId);
    logToConsole('AUTH_GATEKEEPER: Protected Route Access Blocked -> Redirecting to Login', {
      attemptedView: viewId,
      feature: getProtectedViewName(viewId),
      isLoggedIn: false,
      timestamp: new Date().toISOString()
    });
    viewId = 'viewAuth';
  } else if (viewId === 'viewAuth' && isUserLoggedIn()) {
    hideAuthRequiredNotice();
  }

  if (window.KrishiGoogleCloud && typeof window.KrishiGoogleCloud.syncAuthGateUi === 'function') {
    window.KrishiGoogleCloud.syncAuthGateUi();
  }

  if (pushHistory && (viewHistory.length === 0 || viewHistory[viewHistory.length - 1] !== viewId)) {
    const leaving = viewHistory[viewHistory.length - 1];
    viewHistory.push(viewId);
    // Real browser history, so the phone's Back button moves between screens instead of leaving the app.
    // The "processing" screen is transient: replace it so Back never returns to a finished spinner.
    try {
      const url = window.location.pathname + window.location.search;
      const st = { mridakView: viewId };
      if (leaving === 'viewProcessing') window.history.replaceState(st, '', url);
      else window.history.pushState(st, '', url);
    } catch (e) {}
  }
  updateInstallStripVisibility(viewId);

  // Camera stream lifecycle management
  if (viewId === 'viewCamera') {
    if (captureUsed) { captureUsed = false; currentUploadedFile = null; currentUploadedFileName = null; resetMediaCapture(); } // an analysed photo is not a new one
    startLiveCameraStream(currentFacingMode);
  } else {
    stopLiveCameraStream();
  }

  // Deactivate all screen views
  document.querySelectorAll('.screen-view').forEach(v => v.classList.remove('active'));
  
  const target = document.getElementById(viewId);
  if (target) {
    target.classList.add('active');
    const viewport = document.getElementById('phoneViewport') || document.querySelector('.phone-screen');
    if (viewport) viewport.scrollTop = 0;
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    } catch (e) {}
  }

  syncHeaderForView(viewId);
  if (window.KrishiModes) window.KrishiModes.onView(viewId); // this screen's colour mode
  document.body.setAttribute('data-view', viewId); // lets CSS hide screen-specific chrome
  if (viewId === 'viewRecommendation') { markSampleScanResult(); paintStateRuleNote(); if (window.KrishiB2C) window.KrishiB2C.resetHelpful(); }

  // Update top header Back & Home icons
  const phoneBackBtn = document.getElementById('phoneBackBtn');
  const phoneHomeBtn = document.getElementById('phoneHomeBtn');
  if (phoneBackBtn && phoneHomeBtn) {
    if (viewId === 'viewHome' || viewId === 'viewAuth') {
      phoneBackBtn.classList.add('hidden');
      phoneHomeBtn.classList.add('hidden');
    } else {
      phoneBackBtn.classList.remove('hidden');
      phoneHomeBtn.classList.remove('hidden');
    }
  }

  // Update bottom navigation bar items
  document.querySelectorAll('.phone-bottom-nav .nav-item').forEach(b => b.classList.remove('active'));
  if (viewId === 'viewHome') {
    const navHome = document.getElementById('navHome');
    if (navHome) navHome.classList.add('active');
    loadDiagnosisHistory();
    if (window.KrishiPersona) window.KrishiPersona.renderHome();
  } else if (viewId === 'viewSearchHistory') {
    renderSearchHistoryScreen();
  } else if (viewId === 'viewCamera' || viewId === 'viewProcessing' || viewId === 'viewQuestionnaire') {
    const navCamera = document.getElementById('navCamera');
    if (navCamera) navCamera.classList.add('active');
  } else if (viewId === 'viewRecommendation') {
    const navRx = document.getElementById('navRx');
    if (navRx) navRx.classList.add('active');
  } else if (viewId === 'viewFarm') {
    if (window.KrishiSoilCard) window.KrishiSoilCard.render();
  } else if (viewId === 'viewClinic') {
    const navClinic = document.getElementById('navClinic');
    if (navClinic) navClinic.classList.add('active');
    if (typeof window.renderSelfReliantGuidanceHub === 'function') {
      window.renderSelfReliantGuidanceHub();
    }
  } else if (viewId === 'viewMandi') {
    const navMandi = document.getElementById('navMandi');
    if (navMandi) navMandi.classList.add('active');
    loadMandiIntelligence();
  } else if (viewId === 'viewCalendar') {
    const navCalendar = document.getElementById('navCalendar');
    if (navCalendar) navCalendar.classList.add('active');
    loadSprayWeatherAndCalendar();
  } else if (viewId === 'viewSoilGap') {
    if (window.KrishiSoilGap) window.KrishiSoilGap.render();
  } else if (viewId === 'viewModern') {
    const navModern = document.getElementById('navModern');
    if (navModern) navModern.classList.add('active');
    if (window.KrishiModern) window.KrishiModern.open();
  } else if (viewId === 'viewSchemes') {
    const navSchemes = document.getElementById('navSchemes');
    if (navSchemes) navSchemes.classList.add('active');
    loadGovernmentSchemes();
  } else if (viewId === 'viewMitra') {
    const navMitra = document.getElementById('navMitra');
    if (navMitra) navMitra.classList.add('active');
  } else if (viewId === 'viewDiary') {
    document.getElementById('navMyFarm')?.classList.add('active');
    openDiaryTab();
  } else if (viewId === 'viewStateMatrix') {
    if (window.KrishiStateGuide) window.KrishiStateGuide.render();
  } else if (viewId === 'viewCropFit') {
    if (window.KrishiAreaIntel) window.KrishiAreaIntel.renderCropFit();
  } else if (viewId === 'viewSoilAtlas') {
    if (window.KrishiAreaIntel) window.KrishiAreaIntel.renderSoilAtlas();
  } else if (viewId === 'viewFertGuide') {
    if (window.KrishiFertGuide) window.KrishiFertGuide.render();
    if (window.KrishiPersona) window.KrishiPersona.mountFert();
  } else if (viewId === 'viewFeedback') {
    if (window.KrishiFeedback) window.KrishiFeedback.render();
  } else if (viewId === 'viewFarmTech') {
    if (window.KrishiFarmTech) window.KrishiFarmTech.render();
  } else if (viewId === 'viewAlerts') {
    if (window.KrishiAlerts) window.KrishiAlerts.render();
    if (window.KrishiOutbreaks) window.KrishiOutbreaks.renderRadar();
  } else if (viewId === 'viewAgriNews') {
    if (window.KrishiAgriNews) window.KrishiAgriNews.render();
  }
}

// मेरी खेती: 'sum' | 'cost' | 'yield' (my-farm.js), 'spray' (spray-diary.js) or 'fpo' (fpo.js)
let diaryTab = 'sum';
function openDiaryTab(tab) {
  if (tab) diaryTab = tab;
  if (!document.querySelector('#viewDiary.active')) return switchView('viewDiary');
  document.querySelectorAll('#viewDiary [data-diary]').forEach((b) => { const on = b.dataset.diary === diaryTab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
  document.getElementById('sprayDiaryRoot').hidden = diaryTab !== 'spray';
  if (window.KrishiMyFarm) window.KrishiMyFarm.setTab(diaryTab);
  if (diaryTab === 'spray' && window.KrishiSprayDiary) window.KrishiSprayDiary.render();
}

function switchNav(viewId, btnElement) {
  document.querySelectorAll('.phone-bottom-nav .nav-item').forEach(b => b.classList.remove('active'));
  if (btnElement) btnElement.classList.add('active');
  switchView(viewId);
}

function navigateToHome() {
  switchView('viewHome');
}

window.addEventListener('popstate', (ev) => {
  const langModal = document.getElementById('phoneLangModal');
  if (langModal && !langModal.classList.contains('hidden')) { hidePhoneLangModal(true); return; } // Back closes the language list only
  if (document.getElementById('dealerCard') && window.KrishiVarieties) { window.KrishiVarieties.close(true); return; } // Back closes the card only
  if (window.location.hash && !ev.state) return; // in-page anchors
  const target = (ev.state && ev.state.mridakView) || 'viewHome';
  const at = viewHistory.lastIndexOf(target);
  viewHistory = at >= 0 ? viewHistory.slice(0, at + 1) : ['viewHome'].concat(target === 'viewHome' ? [] : [target]);
  switchView(target, false);
});

function goBackOrHome() {
  if (viewHistory.length > 1 && window.history.state && window.history.state.mridakView) {
    window.history.back(); // popstate (above) shows the previous screen
    return;
  }
  if (viewHistory.length > 1) {
    viewHistory.pop(); // Pop current view
    const prevView = viewHistory[viewHistory.length - 1];
    switchView(prevView, false);
  } else {
    switchView('viewHome');
  }
}

// ==========================================
// 5. In-Phone Language Modal & Dynamic Localization
// ==========================================
function togglePhoneLangModal() {
  const modal = document.getElementById('phoneLangModal');
  if (!modal) return;
  if (!modal.classList.contains('hidden')) { hidePhoneLangModal(); return; }
  modal.classList.remove('hidden');
  // A history step, so the phone's Back button closes the list instead of leaving the screen
  try { if (!(window.history.state && window.history.state.overlay)) window.history.pushState({ mridakView: document.body.getAttribute('data-view') || 'viewHome', overlay: 'lang' }, ''); } catch (e) {}
}
// byBack = the Back button already removed the history step
function hidePhoneLangModal(byBack) {
  const modal = document.getElementById('phoneLangModal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  if (byBack !== true && window.history.state && window.history.state.overlay === 'lang') { try { window.history.back(); } catch (e) {} }
}

function closePhoneLangModal(event) {
  if (event && event.target && event.target.closest('.phone-lang-sheet') && !event.target.closest('.btn-sheet-close')) {
    return;
  }
  hidePhoneLangModal();
}

// byUser === false: chosen automatically (phone / location); anything else is the farmer's own choice
function selectPhoneLanguage(langCode, byUser) {
  if (byUser !== false) { try { localStorage.setItem('mridak_lang_chosen', '1'); } catch (e) {} }
  if (window.KRISHI_SUPPORTED_LANGUAGES && !window.KRISHI_SUPPORTED_LANGUAGES.some(x => x.code === langCode)) langCode = 'hi';
  currentLanguage = langCode;
  window.currentLanguage = langCode;
  try {
    localStorage.setItem('agriscan_language', langCode);
  } catch (e) {}
  
  // Highlight active button in language modal
  document.querySelectorAll('.lang-option').forEach(btn => btn.classList.remove('active'));
  const targetOption = document.querySelector(`.lang-option[onclick*="'${langCode}'"]`);
  if (targetOption) targetOption.classList.add('active');

  // Apply localized strings across all screens
  applyLanguageStrings(langCode);

  // Re-render active view dynamic components
  reRenderActiveScreen();

  // Translate everything else on screen (and anything rendered later) from the language pack
  if (window.KrishiI18n) window.KrishiI18n.apply(langCode);

  // Close modal
  hidePhoneLangModal();

  logToConsole('Language Changed', {
    selectedLanguage: langCode,
    name: localizations[langCode]?.langName || langCode,
    dpdpLocaleUpdated: true
  });
}

function setText(id, text) {
  if (text === undefined || text === null) return;
  const el = document.getElementById(id);
  if (el) el.innerText = text;
}

function setPlaceholder(id, ph) {
  if (!ph) return;
  const el = document.getElementById(id);
  if (el) el.placeholder = ph;
}

function reRenderActiveScreen() {
  const currentView = viewHistory[viewHistory.length - 1] || 'viewHome';

  if (currentView === 'viewMandi' || currentView === 'viewMandiBhav') {
    if (lastMandiPayload) {
      renderMandiCards(lastMandiPayload.mandis || lastMandiPayload.nearbyMandiPrices || [], lastMandiPayload.bestMandiRecommendation);
    } else {
      loadMandiIntelligence();
    }
  } else if (currentView === 'viewCalendar' || currentView === 'viewWeatherCalendar') {
    if (lastSprayPayload) renderSprayAdvisory(lastSprayPayload);
    if (lastCalendarPayload) refreshCropCalendarAndNpk();
  } else if (currentView === 'viewSchemes' || currentView === 'viewGovtSchemes') {
    if (lastSchemesPayload) renderGovernmentSchemes(lastSchemesPayload);
  } else if (currentView === 'viewStateMatrix') {
    if (window.KrishiStateGuide) window.KrishiStateGuide.render();
  } else if (currentView === 'viewClinic' || currentView === 'viewAgriClinic') {
    loadClinicProducts(currentClinicProductCategory);
  } else if (currentView === 'viewSearchHistory') {
    renderSearchHistoryScreen();
  } else if (currentView === 'viewRecommendation') {
    if (activeDiagnosisReport) {
      renderDynamicRecommendation(activeDiagnosisReport);
    }
  }
  if (typeof window.renderSelfReliantGuidanceHub === 'function') {
    window.renderSelfReliantGuidanceHub();
  }
  if (typeof window.render22LanguageGrid === 'function') {
    window.render22LanguageGrid();
  }
  // Always re-render recent diagnoses list on home & translate dynamic cards
  renderRecentDiagnosesList();
}

function applyLanguageStrings(langCode) {
  const l = localizations[langCode] || localizations.hi;
  currentLanguage = langCode;
  window.currentLanguage = langCode;

  // 22-Language RTL, Accessibility & Non-Commercial Guidance Bindings
  if (typeof window.hydrate22Localizations === 'function') {
    window.hydrate22Localizations();
  }
  const langMeta = (window.KRISHI_SUPPORTED_LANGUAGES || []).find(x => x.code === langCode);
  document.documentElement.lang = langCode;
  syncLanguageAddress(langCode);
  syncGuideLinks(langCode);
  if (window.mridakLoadScriptFont) window.mridakLoadScriptFont(langCode);
  document.documentElement.dir = (langMeta && langMeta.rtl) ? 'rtl' : 'ltr';

  // Header & App Brand
  setText('phoneCurrentLangText', (langMeta && langMeta.native) || l.langName);
  setText('screenTitle', l.appName);
  syncHeaderForView();
  setText('offlineBannerText', l.offlineBanner);
  setText('langSheetTitle', l.langModalTitle);
  setText('pwaCardSub', l.pwaCardSub);
  setText('pwaCardBtn', l.pwaCardBtn);

  // Bottom Navigation (6 Core Tabs)

  // Screen 1: Auth & Consent View
  setText('authHeadingText', l.loginTitle);
  setText('authSubText', l.loginSubtitle);
  setPlaceholder('nameInput', l.namePlaceholder);
  const authBtnText = document.getElementById('authBtnText');
  if (authBtnText) {
    const isOtpStep = !document.getElementById('otpBox')?.classList.contains('hidden');
    authBtnText.innerText = isOtpStep ? (l.authBtnVerify || 'लॉगिन सत्यापित करें') : (l.authBtnGetOtp || 'OTP प्राप्त करें');
  }

  // Screen 2: Home Screen
  setText('homeGreetingSub', l.welcomeFarmer);
  // Weather line is live data (weather-live.js) — re-render it in the new language
  if (window.KrishiWeather) window.KrishiWeather.render(window.KRISHI_LIVE_WEATHER || null);
  setText('homeViewAllHistoryBtn', l.viewAll);
  setText('homeNewScanBtn', l.newScan);

  // Screen 3: Camera & Viewfinder Screen
  setText('camHomeBtnText', l.home);
  setText('camTitleText', l.camTitle);
  setText('tabLabelPhoto', l.tabPhoto);
  setText('tabLabelVideo', l.tabVideo);
  setText('reticleText', l.reticleOptimal);
  setText('btnUploadLabel', l.tabUpload);
  setText('btnVideoLabel', l.tabSamples);
  setText('btnRetakeText', l.retakeBtn);
  setText('btnAnalyzeText', l.proceedBtn);

  // Screen 4: 4-Stage Physiological Pipeline
  setText('stage1Desc', l.stage1Desc);
  setText('stage2Desc', l.stage2Desc);
  setText('stage3Desc', l.stage3Desc);
  setText('stage4Desc', l.stage4Desc);

  // Screen 5: Confirmation Questionnaire

  // Screen 6: Prescription & Recommendation
  setText('rxHomeBtnText', l.home);
  setText('rxRetakeBtnText', l.retakeOther);
  setText('rxHighConfText', l.rxHighConf);
  setText('calcAreaLabel', l.farmAreaLabel);
  setText('step1Title', l.step1Title);
  setText('step2Title', l.step2Title);
  setText('step3Title', l.step3Title);
  setText('rxBottomRetakeText', l.retakeOther);
  setText('ttsBtnText', l.voiceBtn);
  setText('pdfBtnText', l.pdfBtn);

  if (activeDiagnosisReport) {
    renderDynamicRecommendation(activeDiagnosisReport);
  } else {
    setText('rxDiseaseTitle', l.zincDef);
    setText('rxScientificName', l.zincScientific);
    setText('step1ActionText', l.step1Foliar);
    setText('step2ActionText', l.step2Bio);
    setText('step3ActionText', l.step3Chem);
  }

  // Screen 8: Self-Reliant Farming & Input Purity Hub (Non-Commercial)
  setText('clinicHomeBtnText', l.home);

  // Screen 9: Soil Health Passport
  setText('farmHomeBtnText', l.home);

  // Screen 10: Mandi Bhav
  setText('mandiHomeBtnText', l.home);
  setText('mandiScreenTitle', mandiTitleText());
  setText('mandiCropAllBtn', l.mandiCropAll);
  setText('mandiQtyLabel', l.mandiQtyLabel);

  // Screen 11: Weather, Calendar & NPK
  setText('calHomeBtnText', l.home);
  setText('calScreenTitle', l.calScreenTitle);
  setText('npkSectionTitleText', l.npkSectionTitle);
  setText('cropCalTitleText', l.cropCalTitle);

  // Screen 12: Govt Schemes & PMFBY
  setText('schemesHomeBtnText', l.home);
  setText('schemesScreenTitle', l.schemesScreenTitle);
  setText('pmfbyBadge72h', l.pmfbyBadge72h);
  setText('pmfbyBadgeAi', l.pmfbyBadgeAi);
  setText('pmfbyClaimDesc', l.pmfbyClaimDesc);
  setText('btnSubmitClaimText', l.btnSubmitClaimText);

  // Screen 13: Kisan e-Mitra AI & Radar
  setText('mitraHomeBtnText', l.home);
  setText('mitraChip1Text', l.mitraPrompt1);
  setText('mitraChip2Text', l.mitraPrompt2);
  setText('mitraChip3Text', l.mitraPrompt3);
  setText('mitraChip4Text', l.mitraPrompt4);
  setText('mitraAnsTagText', l.mitraAnsTag);

  // Screen 14: State Challenges Matrix
  setText('stateMatrixHomeBtnText', l.home);

  // Screen 15: Search & Diagnosis History
  setText('historyHomeBtnText', l.home);
  setText('historyScreenTitle', l.historyScreenTitle);
  setPlaceholder('historySearchInput', l.historySearchPlaceholder);
  setText('histChipAll', l.historyCropAll);
  setText('historyTotalScansLbl', l.historyTotalScansLbl);
  setText('historyActiveCropsLbl', l.historyActiveCropsLbl);
  setText('historyNewScanBtnText', l.historyNewScanBtnText);

  // Final Zero-Selling B2C 22-Language Overrides (applied last so legacy commercial labels never win)
  if (typeof gp === 'function') {
    setText('screenTitle', gp('appName'));
    syncHeaderForView();
    setText('headerListenBtnText', gp('listenBtn'));
    setText('floatingVoiceLabel', gp('speakAskBtn'));
    setText('tabClimateRescueText', gp('tabClimateRescue'));
    setText('btnClinicTabProductsText', gp('tabDiyBio'));
    setText('btnClinicTabRxText', gp('tabPurityTest'));
    setText('btnClinicTabConsultText', gp('tabFreeHelpline'));
    setText('clinicScreenTitle', gp('guideTitle'));
    setText('authHeadingText', gp('profileScreenTitle'));
    setText('authSubText', gp('profileScreenSub'));
    setText('authBtnText', gp('saveProfileBtn'));
    setText('gradKitBadgeText', gp('rxNoSellBadge'));
    setText('gradKitTitleText', gp('rxDiyCtaTitle'));
    setText('gradKitDescText', gp('rxDiyCtaDesc'));
    setText('gradKitOrderBtnText', gp('rxDiyCtaBtn'));
    setText('rxOrderBtnText', gp('rxFreeKvkBtn'));
    const unitKey = (window.KRISHI_UNIT_FACTORS && window.KRISHI_UNIT_FACTORS[window.KRISHI_LAND_UNIT || 'ACRE'])?.key || 'unitAcre';
    setText('landUnitBtnLabel', gp(unitKey));
  }
  if (window.KrishiGoogleCloud && typeof window.KrishiGoogleCloud.hydrateSavedFarmProfile === 'function') {
    window.KrishiGoogleCloud.hydrateSavedFarmProfile();
  }
}

// ==========================================
// 6. REAL CAMERA HARDWARE & VIDEO RECORDING
// ==========================================
let cameraStartSeq = 0; // the latest request wins; a stream that arrives late is closed
async function startLiveCameraStream(facingMode = 'environment') {
  const liveVideo = document.getElementById('liveCameraFeed');
  const leafImg = document.getElementById('leafPreviewImg');
  const leafVideo = document.getElementById('leafPreviewVideo');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    console.warn('[AgriScan Camera] getUserMedia is not supported in this browser.');
    showCameraUnavailableFallback(liveVideo, leafImg);
    return;
  }

  // Stop any existing stream
  stopLiveCameraStream();
  const mySeq = cameraStartSeq;

  const constraints = {
    audio: currentMediaMode === 'video',
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1920 },
      height: { ideal: 1080 }
    }
  };

  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    if (mySeq !== cameraStartSeq) { stream.getTracks().forEach((t) => t.stop()); return; }
    liveCameraStream = stream;
    if (liveVideo) {
      liveVideo.srcObject = liveCameraStream;
      liveVideo.classList.remove('hidden');
      liveVideo.play().catch(() => {});
    }

    if (leafImg) leafImg.classList.add('hidden');
    if (leafVideo) leafVideo.classList.add('hidden');

    logToConsole('Camera Hardware Initialized', {
      facingMode,
      activeTracks: liveCameraStream.getVideoTracks().map(t => t.label),
      resolution: '1080p Stream Connected'
    });
  } catch (err) {
    if (mySeq !== cameraStartSeq) return;
    console.warn('[AgriScan Camera] Access denied or camera unavailable:', err.message);
    showCameraUnavailableFallback(liveVideo, leafImg);
  }
}

// Camera blocked / missing: say so plainly, point to Gallery upload, and show a
// clearly-labelled simulated sample leaf (never an unrelated stock photo).
function showCameraUnavailableFallback(liveVideo, leafImg) {
  if (liveVideo) liveVideo.classList.add('hidden');
  // Show the farmer's own crop when we have a sample for it (a wheat rust leaf for cotton confused testers)
  const own = sampleCrops.findIndex((x) => x.crop === String(typeof currentCrop !== 'undefined' ? currentCrop : '').toUpperCase());
  if (own >= 0) sampleCropIndex = own;
  const sample = sampleCrops[sampleCropIndex];
  if (leafImg) {
    leafImg.src = getSampleLeafImage(sample);
    leafImg.classList.remove('hidden');
  }
  currentUploadedFileName = null;
  currentMediaSource = null; // shown for orientation only — not something to diagnose
  const caption = document.getElementById('captureCaptionText');
  if (caption) {
    caption.innerText = currentLanguage === 'en'
      ? `Camera unavailable — use "Gallery" to upload your leaf photo. Showing sample: ${sample.name} — ${sample.disorder}`
      : `कैमरा उपलब्ध नहीं — अपनी पत्ती की फोटो "गैलरी" से चुनें। अभी नमूना दिख रहा है: ${sample.name} — ${sample.disorder}`;
  }
}

function stopLiveCameraStream() {
  cameraStartSeq++;
  if (liveCameraStream) {
    liveCameraStream.getTracks().forEach(track => track.stop());
    liveCameraStream = null;
  }
  if (liveFrameAnalysisInterval) {
    clearInterval(liveFrameAnalysisInterval);
    liveFrameAnalysisInterval = null;
  }
}

function openCameraView(mode = 'photo') {
  switchView('viewCamera');
  switchCameraMode(mode);
}

function switchCameraMode(mode) {
  currentMediaMode = mode;
  
  // Highlight tab
  document.querySelectorAll('.media-mode-tabs .mode-tab').forEach(t => t.classList.remove('active'));
  const targetTab = document.getElementById(`tabMode${mode.charAt(0).toUpperCase() + mode.slice(1)}`);
  if (targetTab) targetTab.classList.add('active');

  const shutterIcon = document.getElementById('shutterIcon');
  const captureCaption = document.getElementById('captureCaptionText');

  resetMediaCapture();

  if (mode === 'video') {
    if (shutterIcon) shutterIcon.className = 'fa-solid fa-video';
    if (captureCaption) captureCaption.innerText = 'पौधे की पत्ती का 360° वीडियो रिकॉर्ड करने के लिए बटन दबाएं';
  } else if (mode === 'upload') {
    triggerGalleryUpload();
  } else if (mode === 'samples') {
    toggleSampleCropsBar();
  } else {
    if (shutterIcon) shutterIcon.className = 'fa-solid fa-camera';
    if (captureCaption) captureCaption.innerText = 'रोग एवं पोषण जांच के लिए पत्ती का फोटो खींचें';
  }
}

function onMainShutterClick() {
  if (currentMediaMode === 'video') {
    handleVideoShutterClick();
  } else {
    handlePhotoCapture();
  }
}

// 6a. Capture Real Photo Snapshot
// Where the image being diagnosed came from. Analysis refuses to run while this is
// null, so a placeholder (app icon / camera-unavailable sample) is never diagnosed.
//   'camera' | 'gallery' | 'video' | 'sample' (farmer tapped "Samples")
let currentMediaSource = null;
let lastScanSource = null;
let captureUsed = false; // this photo has been sent for a check
let scanRun = 0;

function scanToast(msg) {
  if (window.KrishiB2C && typeof window.KrishiB2C.showToast === 'function') window.KrishiB2C.showToast(msg);
  else alert(msg);
}

function handlePhotoCapture() {
  if (currentMediaSource !== 'sample') restoreOwnCrop();
  const liveVideo = document.getElementById('liveCameraFeed');
  const leafImg = document.getElementById('leafPreviewImg');
  const canvas = document.getElementById('cameraCanvas');
  const viewfinder = document.querySelector('.viewfinder-wrapper');

  // Flash animation
  if (viewfinder) {
    viewfinder.classList.add('flash-effect');
    setTimeout(() => viewfinder.classList.remove('flash-effect'), 250);
  }

  // Draw snapshot from video feed onto canvas
  if (liveVideo && !liveVideo.classList.contains('hidden') && liveVideo.videoWidth > 0) {
    canvas.width = liveVideo.videoWidth;
    canvas.height = liveVideo.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(liveVideo, 0, 0, canvas.width, canvas.height);
    
    // Save image to preview (camera capture supersedes any earlier gallery pick)
    currentUploadedFile = null;
    currentUploadedFileName = null;
    if (window.KrishiDiagnosisPipeline) window.KrishiDiagnosisPipeline.clearCapturedFrames();
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    if (leafImg) {
      leafImg.src = dataUrl;
      leafImg.classList.remove('hidden');
    }
    liveVideo.classList.add('hidden');
    currentMediaSource = 'camera';
  } else if (currentMediaSource === 'sample' || currentMediaSource === 'gallery') {
    // A sample the farmer chose, or a gallery photo, is already in the frame — just confirm it
    if (leafImg) leafImg.classList.remove('hidden');
  } else {
    // Camera not ready / blocked: nothing was captured — don't pretend it was
    scanToast(currentLanguage === 'en'
      ? 'Camera is not ready. Allow camera access and tap again, or pick a leaf photo from Gallery.'
      : 'कैमरा तैयार नहीं है। कैमरा की अनुमति दें और फिर दबाएं, या "गैलरी" से पत्ती की फोटो चुनें।');
    return;
  }

  // Switch UI to Preview / Retake mode
  showCapturePreviewControls('photo');
}

// 6b. Real Video Recording Handler
function handleVideoShutterClick() {
  if (!isRecordingVideo) {
    startRealVideoRecording();
  } else {
    stopRealVideoRecording();
  }
}

function startRealVideoRecording() {
  const liveVideo = document.getElementById('liveCameraFeed');
  const recIndicator = document.getElementById('videoRecordingIndicator');
  const shutterIcon = document.getElementById('shutterIcon');
  const captureCaption = document.getElementById('captureCaptionText');

  if (!liveVideo || liveVideo.classList.contains('hidden') || !(liveVideo.videoWidth > 0)) {
    scanToast(currentLanguage === 'en'
      ? 'Camera is not ready for video. Allow camera access, or pick a video from Gallery.'
      : 'वीडियो के लिए कैमरा तैयार नहीं है। कैमरा की अनुमति दें या "गैलरी" से वीडियो चुनें।');
    return;
  }
  isRecordingVideo = true;
  recordedVideoChunks = [];
  currentMediaSource = 'video';

  if (recIndicator) recIndicator.classList.remove('hidden');
  if (shutterIcon) shutterIcon.className = 'fa-solid fa-square text-red';
  if (captureCaption) captureCaption.innerText = 'रिकॉर्डिंग रोकने के लिए पुनः दबाएं (अधिकतम 8 सेकंड)';

  videoSecondsRecorded = 0;
  updateVideoTimerDisplay();

  videoTimerInterval = setInterval(() => {
    videoSecondsRecorded++;
    updateVideoTimerDisplay();
    if (videoSecondsRecorded >= 8) {
      stopRealVideoRecording();
    }
  }, 1000);

  currentUploadedFile = null;
  currentUploadedFileName = null;
  if (window.KrishiDiagnosisPipeline) {
    window.KrishiDiagnosisPipeline.clearCapturedFrames();
    window.KrishiDiagnosisPipeline.startLiveFrameGrab(liveVideo);
  }

  mediaRecorder = null;
  if (liveCameraStream && window.MediaRecorder) {
    try {
      mediaRecorder = new MediaRecorder(liveCameraStream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedVideoChunks.push(e.data);
        }
      };
      mediaRecorder.onstop = () => {
        // Use the recorder's real container (WebM on Android Chrome, MP4 on Safari)
        const videoBlob = new Blob(recordedVideoChunks, { type: (mediaRecorder && mediaRecorder.mimeType) || 'video/webm' });
        window.__krishiLastVideoBlob = videoBlob;
        const videoUrl = URL.createObjectURL(videoBlob);
        const leafVideo = document.getElementById('leafPreviewVideo');
        if (leafVideo) {
          leafVideo.src = videoUrl;
          leafVideo.classList.remove('hidden');
          leafVideo.play().catch(() => {});
        }
        if (liveVideo) liveVideo.classList.add('hidden');
      };
      mediaRecorder.start();
    } catch (err) {
      console.warn('[AgriScan Video] MediaRecorder error:', err);
    }
  }
}

function stopRealVideoRecording() {
  isRecordingVideo = false;
  clearInterval(videoTimerInterval);

  const recIndicator = document.getElementById('videoRecordingIndicator');
  const shutterIcon = document.getElementById('shutterIcon');
  if (recIndicator) recIndicator.classList.add('hidden');
  if (shutterIcon) shutterIcon.className = 'fa-solid fa-video';

  if (window.KrishiDiagnosisPipeline) window.KrishiDiagnosisPipeline.stopLiveFrameGrab();

  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  } else {
    // No MediaRecorder on this phone: frames were grabbed live from the camera,
    // so analysis still works. Show the latest real frame as the preview.
    const liveVideo = document.getElementById('liveCameraFeed');
    const leafImg = document.getElementById('leafPreviewImg');
    try {
      if (liveVideo && liveVideo.videoWidth && leafImg) {
        const c = document.createElement('canvas');
        c.width = liveVideo.videoWidth; c.height = liveVideo.videoHeight;
        c.getContext('2d').drawImage(liveVideo, 0, 0);
        leafImg.src = c.toDataURL('image/jpeg', 0.9);
        leafImg.classList.remove('hidden');
      }
    } catch (e) {}
    if (liveVideo) liveVideo.classList.add('hidden');
  }

  showCapturePreviewControls('video');
}

function updateVideoTimerDisplay() {
  const timerText = document.getElementById('recTimerText');
  if (timerText) {
    timerText.innerText = `00:0${videoSecondsRecorded} (रिकॉर्डिंग जारी...)`;
  }
}

function showCapturePreviewControls(mode) {
  const initialControls = document.getElementById('captureInitialControls');
  const previewControls = document.getElementById('capturePreviewControls');
  const mediaReadyBadge = document.getElementById('mediaReadyBadge');

  if (initialControls) initialControls.classList.add('hidden');
  if (previewControls) previewControls.classList.remove('hidden');

  if (mediaReadyBadge) {
    if (mode === 'video') {
      mediaReadyBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> 🎥 पत्ती वीडियो तैयार — कई फ्रेम जांचे जाएंगे';
    } else {
      mediaReadyBadge.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> 📸 फोटो की गुणवत्ता जांची जा रही है...';
    }
  }

  // Real quick quality gate so the farmer can retake a bad photo before analysis
  if (mode !== 'video' && window.KrishiDiagnosisPipeline && mediaReadyBadge) {
    window.KrishiDiagnosisPipeline.previewQualityCheck(mode).then(q => {
      if (!q) return;
      const issueHi = { BLURRY: 'धुंधली', TOO_DARK: 'अंधेरा', OVEREXPOSED: 'बहुत तेज रोशनी', GLARE: 'चमक अधिक', NO_LEAF_DETECTED: 'पत्ती नहीं दिखी' };
      if (q.issues.length) {
        mediaReadyBadge.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color:#f59e0b;"></i> फोटो: ${q.issues.map(i => issueHi[i] || i).join(', ')} — दोबारा लेना बेहतर`;
      } else {
        mediaReadyBadge.innerHTML = `<i class="fa-solid fa-circle-check"></i> 📸 फोटो स्पष्ट • पत्ती ${(q.leafCoverage * 100).toFixed(0)}% भाग में — जांच हेतु तैयार`;
      }
      logToConsole('Capture quality (on-device)', q);
    });
  }
}

function resetMediaCapture() {
  const initialControls = document.getElementById('captureInitialControls');
  const previewControls = document.getElementById('capturePreviewControls');
  const liveVideo = document.getElementById('liveCameraFeed');
  const leafImg = document.getElementById('leafPreviewImg');
  const leafVideo = document.getElementById('leafPreviewVideo');
  const recIndicator = document.getElementById('videoRecordingIndicator');

  if (initialControls) initialControls.classList.remove('hidden');
  if (previewControls) previewControls.classList.add('hidden');
  if (recIndicator) recIndicator.classList.add('hidden');
  currentMediaSource = null;
  if (window.KrishiDiagnosisPipeline) {
    window.KrishiDiagnosisPipeline.stopLiveFrameGrab();
    window.KrishiDiagnosisPipeline.clearCapturedFrames();
  }

  if (leafVideo) {
    leafVideo.pause();
    leafVideo.classList.add('hidden');
  }

  // Resume camera stream
  if (liveCameraStream) {
    if (liveVideo) liveVideo.classList.remove('hidden');
    if (leafImg) leafImg.classList.add('hidden');
  } else {
    startLiveCameraStream(currentFacingMode);
  }
}

function retakePhotoFromInnerScreen() {
  resetMediaCapture();
  switchView('viewCamera');
}

function triggerGalleryUpload() {
  const galleryInput = document.getElementById('mediaGalleryInput');
  if (galleryInput) galleryInput.click();
}

let currentUploadedFile = null;
let currentUploadedFileName = null;
let activeDiagnosisReport = null;

function handleMediaFileSelected(event, mode) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  stopLiveCameraStream(); // a camera still starting (or failing) must not replace the chosen photo

  currentUploadedFile = file;
  currentUploadedFileName = file.name;
  currentMediaSource = 'gallery';
  if (window.KrishiDiagnosisPipeline) window.KrishiDiagnosisPipeline.clearCapturedFrames();

  // Videos: stream via object URL instead of loading the whole file into memory as base64
  if (file.type.startsWith('video/')) {
    const previewImg = document.getElementById('leafPreviewImg');
    const previewVideo = document.getElementById('leafPreviewVideo');
    const liveVideo = document.getElementById('liveCameraFeed');
    if (liveVideo) liveVideo.classList.add('hidden');
    currentMediaMode = 'video';
    if (previewImg) previewImg.classList.add('hidden');
    if (previewVideo) {
      previewVideo.classList.remove('hidden');
      previewVideo.src = URL.createObjectURL(file);
      previewVideo.play().catch(() => {});
    }
    showCapturePreviewControls('video');
    return;
  }

  // The crop stays the one the farmer chose: a file name ("price_list.png") says nothing about the plant
  restoreOwnCrop();

  const reader = new FileReader();
  reader.onload = (e) => {
    const previewImg = document.getElementById('leafPreviewImg');
    const previewVideo = document.getElementById('leafPreviewVideo');
    const liveVideo = document.getElementById('liveCameraFeed');

    if (liveVideo) liveVideo.classList.add('hidden');

    if (file.type.startsWith('video/')) {
      currentMediaMode = 'video';
      if (previewImg) previewImg.classList.add('hidden');
      if (previewVideo) {
        previewVideo.classList.remove('hidden');
        previewVideo.src = e.target.result;
        previewVideo.play().catch(() => {});
      }
      showCapturePreviewControls('video');
    } else {
      currentMediaMode = 'photo';
      if (previewVideo) {
        previewVideo.pause();
        previewVideo.classList.add('hidden');
      }
      if (previewImg) {
        previewImg.classList.remove('hidden');
        previewImg.src = e.target.result;
      }
      showCapturePreviewControls('photo');
    }
  };
  reader.readAsDataURL(file);
}

// Looking at a sample must not change the crop for the farmer's own next photo
let cropBeforeSample = null;
function restoreOwnCrop() {
  if (cropBeforeSample && cropBeforeSample !== currentCrop) selectCrop(cropBeforeSample);
  cropBeforeSample = null;
}

function toggleSampleCropsBar() {
  if (!cropBeforeSample) cropBeforeSample = currentCrop;
  sampleCropIndex = (sampleCropIndex + 1) % sampleCrops.length;
  const sample = sampleCrops[sampleCropIndex];
  
  const leafImg = document.getElementById('leafPreviewImg');
  const liveVideo = document.getElementById('liveCameraFeed');
  if (liveVideo) liveVideo.classList.add('hidden');
  if (leafImg) {
    leafImg.src = getSampleLeafImage(sample);
    leafImg.classList.remove('hidden');
  }
  
  currentUploadedFile = null; // a photo chosen earlier must not be analysed instead of the sample
  currentUploadedFileName = `${sample.crop.toLowerCase()}_leaf_sample.jpg`;
  currentMediaSource = 'sample';
  selectCrop(sample.crop);
  
  const captureCaption = document.getElementById('captureCaptionText');
  if (captureCaption) {
    captureCaption.innerText = `नमूना: ${sample.name} — ${sample.disorder}`;
  }
}

function selectCrop(cropCode, element) {
  currentCrop = cropCode;
  
  // Highlight crop chip
  document.querySelectorAll('.crop-bar .crop-chip').forEach(c => c.classList.remove('active'));
  if (element) {
    element.classList.add('active');
  } else {
    const chip = document.querySelector(`.crop-chip[onclick*="'${cropCode}'"]`);
    if (chip) chip.classList.add('active');
  }

  const procCropName = document.getElementById('procCropName');
  if (procCropName) {
    const found = sampleCrops.find(s => s.crop === cropCode);
    procCropName.innerText = found ? found.name : cropCode;
  }
}

function flipCameraSimulation() {
  currentFacingMode = currentFacingMode === 'environment' ? 'user' : 'environment';
  startLiveCameraStream(currentFacingMode);
}

// ==========================================
// 7. 4-Stage Plant & Crop Physiological Processing Pipeline
// Flow: Data Uploaded -> Signal Processing -> Feature Analysis -> Predicting
// ==========================================
async function startPhysiologicalAnalysis() {
  if (!currentMediaSource) {
    scanToast(currentLanguage === 'en'
      ? 'Take a photo or video of the leaf first, or choose one from Gallery.'
      : 'पहले पत्ती की फोटो या वीडियो लें, या "गैलरी" से चुनें — बिना फोटो के जांच नहीं हो सकती।');
    if (typeof resetMediaCapture === 'function') resetMediaCapture();
    switchView('viewCamera');
    return;
  }
  lastScanSource = currentMediaSource;
  // Everything that belongs to this photo is noted now: the farmer may open another photo or crop before the answer comes
  const myRun = ++scanRun;
  const scan = { crop: currentCrop, source: currentMediaSource, photo: historyThumb(document.getElementById('leafPreviewImg'), 900), thumb: historyThumb(document.getElementById('leafPreviewImg')) };
  captureUsed = true;
  switchView('viewProcessing');

  const progressBar = document.getElementById('procProgressBar');
  const pctText = document.getElementById('procPctText');
  const stepLabel = document.getElementById('procStepLabel');
  const logStream = document.getElementById('spectralLogStream');
  const stages = ['stage1Box', 'stage2Box', 'stage3Box', 'stage4Box'].map(id => document.getElementById(id));
  stages.forEach(s => { if (s) s.className = 'stepper-stage pending'; });
  if (stages[0]) stages[0].className = 'stepper-stage active';

  const t0 = performance.now();
  const stamp = () => `${((performance.now() - t0) / 1000).toFixed(1)}s`;
  const log = (color, html) => {
    if (!logStream) return;
    logStream.innerHTML += `<div><span style="color:${color};">[${stamp()}]</span> ${html}</div>`;
    logStream.scrollTop = logStream.scrollHeight;
  };
  if (logStream) logStream.innerHTML = '';
  if (progressBar) progressBar.style.width = '10%';
  if (pctText) pctText.innerText = '10%';
  if (stepLabel) stepLabel.innerText = '1. फोटो/वीडियो पढ़ा जा रहा है...';
  log('#22c55e', `📡 फोटो जांच प्रारंभ (${currentCrop}) • ${currentMediaMode === 'video' ? 'वीडियो' : 'फोटो'}`);

  const pct = { 1: 30, 2: 60, 3: 85, 4: 100 };
  const onStage = (n, label, detail) => {
    if (myRun !== scanRun) return;
    stages.forEach((s, i) => { if (s) s.className = 'stepper-stage ' + (i < n - 1 ? 'completed' : i === n - 1 ? 'active' : 'pending'); });
    if (progressBar) progressBar.style.width = pct[n] + '%';
    if (pctText) pctText.innerText = pct[n] + '%';
    if (stepLabel) stepLabel.innerText = `${n}. ${label}`;
    if (n === 2 && detail && detail.tissue) {
      const t = detail.tissue, q = detail.quality;
      log('#38bdf8', `🔬 पत्ती क्षेत्र ${(q.leafCoverage * 100).toFixed(0)}% • हरा ${(t.greenRatio * 100).toFixed(1)}% • पीला ${(t.chlorosisRatio * 100).toFixed(1)}% • सूखा ${(t.necrosisRatio * 100).toFixed(1)}%`);
      log('#38bdf8', `📊 धब्बे: ${detail.lesions.count} • रतुआ दाने: ${detail.lesions.rustPustuleCount} • स्पष्टता ${(q.blurScore * 100).toFixed(0)}%${q.issues.length ? ' • ⚠️ ' + q.issues.join(', ') : ''}`);
    } else if (n === 4 && detail) {
      log(detail.ok ? '#22c55e' : '#94a3b8', detail.ok ? '✅ AI ने फोटो जांच ली' : `📴 AI उपलब्ध नहीं (${detail.reason}) — केवल रंग-आधारित अनुमान`);
    } else {
      log('#22c55e', label);
    }
  };

  // Real humidity only (Open-Meteo via weather-live.js); null when unknown
  let humidity = (window.KRISHI_LIVE_WEATHER && typeof window.KRISHI_LIVE_WEATHER.humidity === 'number')
    ? window.KRISHI_LIVE_WEATHER.humidity : null;

  const savedProfile = (() => { try { return JSON.parse(localStorage.getItem('krishi_farmer_profile_v2') || 'null'); } catch (e) { return null; } })();

  const result = window.KrishiDiagnosisPipeline
    ? await window.KrishiDiagnosisPipeline.run({
        mode: currentMediaMode === 'video' ? 'video' : 'photo',
        crop: scan.crop,
        acres: currentAcreage,
        state: savedProfile?.state,
        district: savedProfile?.district,
        humidity,
        fileName: currentUploadedFileName || undefined,
        offline: isSimulatedOffline
      }, onStage)
    : null;

  if (!result) {
    log('#ef4444', '⚠️ AI मॉड्यूल लोड नहीं हुआ — कृपया ऐप रीफ़्रेश करें');
    return;
  }

  result.scan = scan;
  // A newer check was started, or the farmer went to another screen: keep the answer in the history, do not jump to it
  if (myRun !== scanRun || !document.querySelector('#viewProcessing.active')) {
    if (scan.source === 'sample' || result.source === 'SAFE_FALLBACK') return;
    persistDiagnosisResult(result, buildReportFromResult(result));
    queueScanForAi(result);
    scanToast(window.KrishiI18n ? window.KrishiI18n.t('पिछली फोटो की जाँच हो गई। नतीजा इतिहास में देखें।') : 'पिछली फोटो की जाँच हो गई। नतीजा इतिहास में देखें।');
    return;
  }
  stages.forEach(s => { if (s) s.className = 'stepper-stage completed'; });
  currentDiagnosisData = result.server || { diagnosisId: null };
  window.lastDiagnosisResult = result;

  renderDynamicRecommendation(result);
  try { if (window.KrishiOutbreaks) window.KrishiOutbreaks.noteOnResult(result); } catch (e) {}
  try { if (window.KrishiSprayDiary) window.KrishiSprayDiary.offerFromResult(result); } catch (e) {}
  persistDiagnosisResult(result, activeDiagnosisReport);
  if (queueScanForAi(result)) { const box = document.getElementById('rxEvidenceCard'); if (box) box.insertAdjacentHTML('afterbegin', '<p class="rx-ev-later"><i class="fa-solid fa-clock-rotate-left"></i> <span>फोटो फ़ोन में रखी है। इंटरनेट आते ही AI इसे अपने आप जाँचेगा और नतीजा इतिहास में बदल देगा।</span></p>'); }
  switchView('viewRecommendation');

  logToConsole('AI Diagnosis Completed', {
    crop: scan.crop,
    code: result.local.code,
    confidence: result.local.confidence,
    source: result.source,
    serverStatus: result.serverStatus,
    elapsedMs: result.elapsedMs
  });
}

function buildCropPrescriptionReport(cropCode, acreageVal) {
  const acres = Math.max(0.5, Number(acreageVal || currentAcreage || 2.0));
  const c = String(cropCode || currentCrop || 'WHEAT').toUpperCase();

  if (c === 'WHEAT') {
    return {
      crop: 'गेहूँ (Wheat HD-2967 / शरबती)',
      diseaseTitle: 'गेहूँ: जिंक व नाइट्रोजन कमी एवं पीला रतुआ सुरक्षा',
      scientificName: 'Micronutrient Chlorosis & Puccinia striiformis • Triticum aestivum',
      confidence: '',
      step1: {
        title: 'चरण 1: जिंक सल्फेट 21% + यूरिया पर्णीय पोषण',
        action: 'जिंक सल्फेट 1 किग्रा + यूरिया 2 किग्रा प्रति 200 लीटर पानी प्रति एकड़ सुबह धूप निकलने पर छिड़कें; दूधिया अवस्था में हीटवेव से बचाव हेतु 0-52-34 (1 kg/एकड़) स्प्रे करें।',
        dose: `${(acres * 1.0).toFixed(1)} kg ZnSO4 / ${Math.round(acres * 200)}L पानी`
      },
      step2: {
        title: 'चरण 2: घरेलू जीवामृत एवं PSB/ZSB मृदा उपचार',
        action: 'पहली सिंचाई (CRI अवस्था - 21 दिन) के साथ 200 लीटर छना हुआ जीवामृत या 1 किग्रा ZSB जैव-कल्चर प्रति एकड़ दें।',
        dose: `${(acres * 1.0).toFixed(1)} किग्रा ZSB / जीवामृत`
      },
      step3: {
        title: 'चरण 3: रसायन हस्तक्षेप (केवल रतुआ दिखने पर)',
        action: 'केवल पीला/भूरा रतुआ (Rust पाउडर) दिखने पर ही प्रोपिकोनाजोल 25% EC @ 1 मिली/लीटर प्रयोग करें; सामान्य पीलापन में कीटनाशक कदापि न डालें।',
        tag: ''
      }
    };
  }
  if (c === 'POTATO') {
    return {
      crop: 'आलू (Potato Kufri Jyoti / 3797)',
      diseaseTitle: 'आलू: पछेती झुलसा (Late Blight) बचाव व पोटाश पोषण',
      scientificName: 'Phytophthora infestans Prevention & K-Boron Nutrition',
      confidence: '',
      step1: {
        title: 'चरण 1: कंद भराव एवं झुलसा रोधी पर्णीय पोषण',
        action: 'सल्फेट ऑफ पोटाश (0-0-50) @ 5 ग्राम/लीटर + बोरॉन 20% @ 1 ग्राम/लीटर छिड़कें — कंद का आकार व चमक बढ़ती है और पाला सहने की शक्ति मिलती है।',
        dose: `${(acres * 1.0).toFixed(1)} kg SOP / ${Math.round(acres * 200)}L पानी`
      },
      step2: {
        title: 'चरण 2: ट्राइकोडर्मा विरिडी एवं मिट्टी चढ़ाना (Earthing-up)',
        action: 'ट्राइकोडर्मा विरिडी 2 किग्रा/एकड़ गोबर खाद में मिलाकर जड़ों के पास दें व कंदों को धूप से ढककर रखें।',
        dose: `${(acres * 2.0).toFixed(1)} किग्रा Trichoderma`
      },
      step3: {
        title: 'चरण 3: कोहरे में झुलसा सुरक्षा (आवश्यकता आधारित)',
        action: 'लगातार घना कोहरा व नमी (>85%) रहने पर ही सुरक्षात्मक मैनकोजेब 75% WP @ 2g/L का प्रयोग करें।',
        tag: ''
      }
    };
  }
  if (c === 'SUGARCANE') {
    return {
      crop: 'गन्ना (Sugarcane Co-0238 / CoLk-14201)',
      diseaseTitle: 'गन्ना: लौह-जिंक पीलापन एवं लाल सड़न (Red Rot) बचाव',
      scientificName: 'Iron-Zinc Ratoon Chlorosis & Colletotrichum falcatum Shield',
      confidence: '',
      step1: {
        title: 'चरण 1: फेरस सल्फेट + जिंक सल्फेट पर्णीय छिड़काव',
        action: 'पेड़ी गन्ने में सफेद-पीली पत्तियों हेतु फेरस सल्फेट 5g/L + जिंक सल्फेट 2.5g/L + नींबू रस/सिट्रिक एसिड 0.5g/L का छिड़काव करें।',
        dose: `${(acres * 1.5).toFixed(1)} kg सूक्ष्म मिश्रण / ${Math.round(acres * 300)}L पानी`
      },
      step2: {
        title: 'चरण 2: ट्राइकोडर्मा संस्कृति एवं सूखी पत्ती मल्चिंग',
        action: 'लाल सड़न रोकने हेतु 2.5 किग्रा ट्राइकोडर्मा विरिडी 100 किग्रा सड़ी गोबर खाद के साथ जड़ों में दें।',
        dose: `${(acres * 2.5).toFixed(1)} किग्रा Trichoderma`
      },
      step3: {
        title: 'चरण 3: तना छेदक जैविक कार्ड (Zero Harsh Chemical)',
        action: 'चोटी बेधक/अंकुर बेधक हेतु ट्राइकोग्रामा किलोनिस परजीवी कार्ड लगाएं; अनावश्यक जहरीले दानेदार रसायनों से बचें।',
        tag: ''
      }
    };
  }
  if (c === 'MAIZE') {
    return {
      crop: 'मक्का (Maize Hybrid Yellow)',
      diseaseTitle: 'मक्का: जिंक कमी (सफेद कली) एवं फॉल आर्मीवर्म बचाव',
      scientificName: 'Maize White Bud (Zn Deficiency) & Spodoptera frugiperda IPM',
      confidence: '',
      step1: {
        title: 'चरण 1: जिंक सल्फेट 21% + चूना पानी स्प्रे',
        action: 'ऊपरी पत्तियों में सफेद धारियां दिखने पर जिंक सल्फेट 500g + बुझा चूना 250g प्रति 200L पानी छिड़कें।',
        dose: `${Math.round(acres * 500)}g ZnSO4 / ${Math.round(acres * 200)}L पानी`
      },
      step2: {
        title: 'चरण 2: पोंगली में नीमास्त्र / मेटाराइजियम जैव उपचार',
        action: 'फॉल आर्मीवर्म दिखने पर नीम तेल (1500 ppm @ 3ml/L) या मेटाराइजियम 5g/L सीधे मक्के की पोंगली (Whorl) में डालें व 8 फेरोमोन ट्रैप लगाएं।',
        dose: `${(acres * 1.0).toFixed(1)} किग्रा बायो-कवच`
      },
      step3: {
        title: 'चरण 3: रासायनिक कीटनाशक आवश्यकता आधारित',
        action: 'प्रारंभिक अवस्था में नीम व जैव-एजेंट 85% प्रभावी हैं — महंगे रसायन पर खर्च बचाएं।',
        tag: ''
      }
    };
  }
  if (c === 'TOMATO' || c === 'CHILLI') {
    const isChilli = c === 'CHILLI';
    return {
      crop: isChilli ? 'लाल मिर्च (Chilli Teja Hybrid)' : 'टमाटर (Tomato Hybrid)',
      diseaseTitle: isChilli ? 'मिर्च: पत्ती मरोड़ (Leaf Curl) व बोरॉन कमी' : 'टमाटर: कैल्शियम-बोरॉन कमी व अगेती झुलसा बचाव',
      scientificName: isChilli ? 'Thrips/Mite Curl Complex & Boron Deficiency' : 'Blossom-End Rot (Ca-B) & Alternaria Shield',
      confidence: '',
      step1: {
        title: 'चरण 1: कैल्शियम नाइट्रेट + बोरॉन पर्णीय पोषण',
        action: 'फूल झड़ना व फल फटना रोकने हेतु कैल्शियम नाइट्रेट 3g/L + बोरॉन (20%) 1g/L का सुबह छिड़काव करें।',
        dose: `${Math.round(acres * 600)}g Ca + ${Math.round(acres * 200)}g बोरॉन`
      },
      step2: {
        title: 'चरण 2: नीले/पीले चिपचिपे ट्रैप + नीमास्त्र स्प्रे',
        action: 'रसचूसक थ्रिप्स व सफेद मक्खी रोकने हेतु 15-20 पीले/नीले चिपचिपे ट्रैप/एकड़ लगाएं और शाम को नीमास्त्र या नीम तेल (3ml/L) छिड़कें।',
        dose: `${Math.round(acres * 16)} चिपचिपे ट्रैप`
      },
      step3: {
        title: 'चरण 3: निर्यात सुरक्षित MRL प्रोटोकॉल',
        action: 'सब्जी व मिर्च तुड़ाई के करीब तेज रासायनिक कीटनाशक बिल्कुल न छिड़कें; ब्यूवेरिया बेसियाना 5g/L का प्रयोग करें।',
        tag: ''
      }
    };
  }
  if (c === 'BANANA') {
    return {
      crop: 'केला (Banana Grand Naine / हाजीपुर चिनिया)',
      diseaseTitle: 'केला: सिगाटोका पर्ण धब्बा एवं पोटाश-जिंक पोषण',
      scientificName: 'Sigatoka (Pseudocercospora) & K-Zn Bunch Nutrition',
      confidence: '',
      step1: {
        title: 'चरण 1: घुलनशील पोटाश (0-0-50) + चिलेटेड जिंक',
        action: 'घार की लंबाई व चमक हेतु 0-0-50 @ 5g/L + चिलेटेड जिंक 1g/L का छिड़काव करें और नीचे की सूखी पत्तियां काटकर हटाएं।',
        dose: `${(acres * 1.0).toFixed(1)} kg SOP / ${Math.round(acres * 200)}L पानी`
      },
      step2: {
        title: 'चरण 2: ट्राइकोडर्मा विरिडी एवं बैसिलस सबटिलिस',
        action: 'ट्राइकोडर्मा विरिडी 2.5 किग्रा/एकड़ गोबर खाद के साथ पौधों के तने के पास दें।',
        dose: `${(acres * 2.5).toFixed(1)} किग्रा Trichoderma`
      },
      step3: {
        title: 'चरण 3: फफूंदनाशी (केवल तीव्र संक्रमण पर)',
        action: 'अधिक आर्द्रता में धब्बे बढ़ने पर ही प्रोपिकोनाजोल 25% EC @ 1 मिली/लीटर + खनिज तेल प्रयोग करें।',
        tag: ''
      }
    };
  }
  if (c === 'PADDY') {
    return {
      crop: 'धान (Paddy सांभा मंसूरी / PR-126)',
      diseaseTitle: 'धान: खैरा रोग (जिंक कमी) व शीथ/नेक ब्लास्ट सुरक्षा',
      scientificName: 'Zinc Deficiency (Khaira) & Sheath/Neck Blight Shield',
      confidence: '',
      step1: {
        title: 'चरण 1: जिंक सल्फेट 21% + बुझा चूना पर्णीय छिड़काव',
        action: 'कत्थई धब्बे व खैरा लक्षण दिखने पर यूरिया रोकें और जिंक सल्फेट 1 kg + बुझा चूना 500g प्रति 200L पानी प्रति एकड़ छिड़कें।',
        dose: `${(acres * 1.0).toFixed(1)} kg ZnSO4 / ${Math.round(acres * 200)}L पानी`
      },
      step2: {
        title: 'चरण 2: स्यूडोमोनास फ्लूरोसेंस जैव उपचार',
        action: 'स्यूडोमोनास फ्लूरोसेंस 1 किग्रा/एकड़ 50 किग्रा गोबर खाद के साथ खेत में दें तथा अतिरिक्त खड़ा पानी 3 दिन निकालें।',
        dose: `${(acres * 1.0).toFixed(1)} किग्रा बायो-एजेंट`
      },
      step3: {
        title: 'चरण 3: राज्य MRL सुरक्षित दिशानिर्देश',
        action: 'बासमती/निर्यात धान में प्रतिबंधित रसायनों से बचें; आवश्यकता होने पर ही अनुमोदित फफूंदनाशी प्रयोग करें।',
        tag: ''
      }
    };
  }
  if (c === 'COTTON') {
    return {
      crop: 'कपास (Bt Cotton Hybrid)',
      diseaseTitle: 'कपास: मैग्नीशियम कमी (लाल पत्ती) व गुलाबी सुंडी बचाव',
      scientificName: 'Magnesium Chlorosis (Lal Patti) & Pink Bollworm IPM',
      confidence: '',
      step1: {
        title: 'चरण 1: मैग्नीशियम सल्फेट 1% + 13-0-45 पोषण',
        action: 'पत्तियां लाल पड़ने व पाते झड़ने से रोकने हेतु MgSO4 (10g/L) + पोटेशियम नाइट्रेट 13-0-45 (10g/L) छिड़कें।',
        dose: `${(acres * 2.0).toFixed(1)} kg MgSO4 / ${Math.round(acres * 200)}L पानी`
      },
      step2: {
        title: 'चरण 2: फेरोमोन ट्रैप + नीमास्त्र / नीम तेल',
        action: 'गुलाबी सुंडी निगरानी हेतु 8 फेरोमोन ट्रैप/एकड़ लगाएं और नीम तेल (10000 PPM @ 2ml/L) का छिड़काव करें।',
        dose: `${Math.round(acres * 8)} फेरोमोन ट्रैप`
      },
      step3: {
        title: 'चरण 3: रासायनिक कीटनाशक आवश्यकता आधारित',
        action: 'सिंथेटिक पायरेथ्रॉइड के अंधाधुंध मिश्रण से सफेद मक्खी बढ़ती है — केवल ETL पार होने पर ही अनुशंसित अणु चुनें।',
        tag: ''
      }
    };
  }

  return {
    crop: 'सोयाबीन (Soybean JS 20-34)',
    diseaseTitle: 'सोयाबीन: जिंक (जस्ता) की कमी',
    scientificName: 'Zinc Deficiency (Interveinal Chlorosis) • JS 20-34',
    confidence: '',
    step1: {
      title: 'चरण 1: सूक्ष्म पोषक तत्व पर्णीय छिड़काव (Foliar Mineral)',
      action: 'जिंक सल्फेट 500 ग्राम + 250 ग्राम बुझा हुआ चूना (या चिलेटेड जिंक 1g/L) प्रति 200 लीटर पानी प्रति एकड़ छिड़कें।',
      dose: `${Math.round(acres * 500)}g / ${Math.round(acres * 200)}L पानी`
    },
    step2: {
      title: 'चरण 2: जैविक एवं मृदा सुधार (Soil Biology)',
      action: '1 किग्रा ZSB प्रति एकड़ 50 किग्रा सड़ी गोबर खाद (FYM) या 200L जीवामृत के साथ मृदा में दें।',
      dose: `${(acres * 1.0).toFixed(1)} किग्रा ZSB`
    },
    step3: {
      title: 'चरण 3: रासायनिक कीटनाशक हस्तक्षेप (Zero Chemical)',
      action: 'यह एक शुद्ध सूक्ष्म पोषक तत्व विकार है। अनावश्यक कीटनाशक रसायनों के प्रयोग से बचें।',
      tag: ''
    }
  };
}

window.syncDefaultPrescriptionCard = function(ctx) {
  // A crop guide must not sit on the result screen looking like a diagnosis
  if (window.lastDiagnosisResult) return;
  const report = buildCropPrescriptionReport(ctx.crop, ctx.areaAcres);
  report._autoSynced = true;
  activeDiagnosisReport = report;
  window.activeDiagnosisReport = report;
  const setT = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setT('rxDiseaseTitle', report.diseaseTitle);
  setT('rxScientificName', report.scientificName);
  setT('step1Title', report.step1.title);
  setT('step1ActionText', report.step1.action);
  setT('step1Dose', report.step1.dose);
  setT('step2Title', report.step2.title);
  setT('step2ActionText', report.step2.action);
  setT('step2Dose', report.step2.dose);
  setT('step3Title', report.step3.title);
  setT('step3ActionText', report.step3.action);
  const tagEl = document.getElementById('step3ComplianceTag');
  if (tagEl) tagEl.innerHTML = report.step3.tag;
  updateAcreage(ctx.areaAcres);
};

// ---------------------------------------------------------------- photos taken without internet
// The photo waits on the phone (at most 5, for 7 days). When internet is back the AI checks it and the
// saved result is replaced.
const OFFLINE_QUEUE_KEY = 'mridak_offline_scans_v2';
let isSyncingScans = false;
function readScanQueue() {
  try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]').filter((x) => x && x.req && Date.now() - new Date(x.at) < 7 * 86400000); } catch (e) { return []; }
}
function writeScanQueue(list) {
  for (list = list.slice(-5); ; list = list.slice(1)) {
    try { if (list.length) localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(list)); else localStorage.removeItem(OFFLINE_QUEUE_KEY); return list; } catch (e) { if (!list.length) return list; }
  }
}
function queueScanForAi(result) {
  if (!result || !result.retry || !result.historyId) return false;
  const item = { id: result.historyId, crop: result.crop, at: result.createdAt, req: result.retry.req, quality: result.retry.quality, tries: 0 };
  const saved = writeScanQueue(readScanQueue().filter((x) => x.id !== item.id).concat(item)).some((x) => x.id === item.id);
  if (saved && 'serviceWorker' in navigator) navigator.serviceWorker.ready.then((reg) => reg.sync && reg.sync.register('krishi-diagnosis-sync')).catch(() => {});
  return saved;
}
async function syncOfflineDiagnoses() {
  if (isSyncingScans || !navigator.onLine || isSimulatedOffline || !window.KrishiDiagnosisPipeline || !readScanQueue().length) return;
  isSyncingScans = true;
  let done = 0;
  try {
    for (const item of readScanQueue()) {
      const entry = allDiagnosisHistory.find((h) => h.id === item.id);
      const out = entry ? await window.KrishiDiagnosisPipeline.recheck(item) : { ok: false, gone: true }; // the farmer deleted the result
      if (!out.ok && !out.gone) {
        if (/^(OFFLINE|NETWORK|TIMEOUT|TOO_MANY)$/.test(out.reason)) break; // try again next time
        item.tries = (item.tries || 0) + 1;
        if (item.tries < 3) { writeScanQueue(readScanQueue().map((x) => (x.id === item.id ? item : x))); continue; }
      }
      writeScanQueue(readScanQueue().filter((x) => x.id !== item.id));
      if (!out.ok) continue;
      const report = buildReportFromResult(out.result);
      Object.assign(entry, { diseaseTitle: report.diseaseTitle, scientificName: report.scientificName || '', confidence: report.confidence, accuracyPct: report.confidencePct,
        symptoms: (out.result.local.seenHi || '').slice(0, 110), report: Object.assign({}, report, { _result: undefined, saved: true }) });
      saveHistoryToPhone();
      done++;
      const open = window.lastDiagnosisResult;
      if (open && open.historyId === item.id && document.querySelector('#viewRecommendation.active')) { out.result.scan = open.scan; window.lastDiagnosisResult = out.result; renderDynamicRecommendation(out.result); }
    }
  } finally { isSyncingScans = false; }
  if (!done) return;
  if (window.KrishiBackup) window.KrishiBackup.touch();
  renderRecentDiagnosesList(); renderSearchHistoryScreen();
  if (window.KrishiB2C) window.KrishiB2C.showToast('✅ ' + (window.KrishiI18n ? window.KrishiI18n.t('बिना इंटरनेट ली गई फोटो की AI जाँच हो गई। नतीजा इतिहास में देखें।') : 'बिना इंटरनेट ली गई फोटो की AI जाँच हो गई। नतीजा इतिहास में देखें।'));
  if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent('ai_diagnosis_offline_synced', { synced_count: done });
}
window.addEventListener('online', () => setTimeout(syncOfflineDiagnoses, 1500));

if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'KRISHI_SYNC_DIAGNOSES') syncOfflineDiagnoses();
  });
}
document.addEventListener('DOMContentLoaded', () => { try { localStorage.removeItem('krishi_offline_diagnosis_queue_v1'); } catch (e) {} setTimeout(syncOfflineDiagnoses, 6000); });

const CROP_LABEL_HI = {
  SOYBEAN: 'सोयाबीन', PADDY: 'धान', WHEAT: 'गेहूँ', COTTON: 'कपास', BANANA: 'केला', TOMATO: 'टमाटर', CHILLI: 'मिर्च',
  MAIZE: 'मक्का', POTATO: 'आलू', SUGARCANE: 'गन्ना', CHICKPEA: 'चना', MUSTARD: 'सरसों', GROUNDNUT: 'मूँगफली', ONION: 'प्याज'
};

function formatStepDose(dose, acres) {
  if (!dose) return 'आवश्यकता अनुसार';
  const a = Math.max(0.1, Number(acres) || 1);
  const qty = Math.round(dose.qtyPerAcre * a * 10) / 10;
  if (dose.waterPerAcre) {
    const water = Math.round(dose.waterPerAcre * a);
    return `${qty} ${dose.unit} / ${water}L पानी (~${Math.ceil(water / 15)} पंप)`;
  }
  return `${qty} ${dose.unit}`;
}

function stripStepPrefix(t) {
  return String(t || '').replace(/^\s*चरण\s*[0-9१-९]+\s*[:：.-]\s*/, '');
}

// Builds the screen model from a pipeline result (pure: no saving / side effects)
function buildReportFromResult(result) {
  const L = result.local;
  const sol = L.solution || {};
  const cropHi = CROP_LABEL_HI[result.crop] || result.crop || 'फसल';
  const pctConf = Math.round((L.confidence || 0) * 100);
  const sourceHi = result.source === 'VISION_AI' ? 'AI फोटो जांच'
    : result.source === 'COLOUR_ESTIMATE' ? 'रंग-आधारित मोटा अनुमान (AI नहीं)' : 'सामान्य सलाह';
  const s1 = sol.step1 || {}, s2 = sol.step2 || {}, s3 = sol.step3 || {};
  return {
    _result: result,
    crop: cropHi,
    code: L.code,
    // KB names like "केला: सिगाटोका…" already carry the crop — don't print it twice
    diseaseTitle: String(L.nameHi || '').startsWith(cropHi) ? L.nameHi : `${cropHi}: ${L.nameHi}`,
    scientificName: `${L.nameEn || ''} • ${sourceHi}`,
    confidence: result.source === 'VISION_AI' ? `AI ${pctConf}%` : 'मोटा अनुमान',
    confidencePct: pctConf,
    // The badge above each card already says "चरण N" — drop it from the title
    step1: { title: stripStepPrefix(s1.titleHi), action: s1.actionHi || '', dose: formatStepDose(s1.dose, currentAcreage), doseSpec: s1.dose || null },
    step2: { title: stripStepPrefix(s2.titleHi), action: s2.actionHi || '', dose: formatStepDose(s2.dose, currentAcreage), doseSpec: s2.dose || null },
    step3: {
      title: stripStepPrefix(s3.titleHi),
      action: s3.actionHi || '',
      doseSpec: s3.dose || null,
      tag: s3.isRecommended
        ? '<i class="fa-solid fa-triangle-exclamation" style="color:#f59e0b;"></i> छिड़काव से पहले लेबल, राज्य प्रतिबंध व KVK की सलाह जांचें'
        : '<i class="fa-solid fa-circle-check text-green"></i> रसायन की आवश्यकता नहीं (पोषण-प्रथम)'
    }
  };
}

// Dynamically Render Recommendation View from the REAL diagnosis result
function renderStaticPrescription(report) {
  activeDiagnosisReport = report;
  window.activeDiagnosisReport = report;
  setText('rxDiseaseTitle', report.diseaseTitle);
  setText('rxScientificName', report.scientificName);
  setText('step1Title', report.step1.title);
  setText('step1ActionText', report.step1.action);
  setText('step1Dose', report.step1.dose);
  setText('step2Title', report.step2.title);
  setText('step2ActionText', report.step2.action);
  setText('step2Dose', report.step2.dose);
  setText('step3Title', report.step3.title);
  setText('step3ActionText', report.step3.action);
  const tag = document.getElementById('step3ComplianceTag');
  if (tag) tag.innerHTML = /CIB/.test(report.step3.tag || '') ? '' : (report.step3.tag || ''); // old saved scans carry the removed badge
  const gc = document.getElementById('rxConfidencePill');
  if (gc) { gc.className = 'confidence-pill-amber'; gc.textContent = report.confidence || 'सामान्य फसल मार्गदर्शिका — स्कैन नहीं'; }
  const gs = document.getElementById('rxSourcePill');
  if (gs) gs.textContent = report.confidence ? 'पुरानी जांच' : 'सामान्य जानकारी';
  ['rxEvidenceCard', 'rxAdaptiveQuestions'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.add('hidden'); });
}

function renderDynamicRecommendation(input) {
  // Crop-profile default card (no scan yet, or language re-render of it): show it as-is
  if (input && !input.__pipeline && !input._result && input.step1 && input.diseaseTitle) {
    renderStaticPrescription(input);
    return;
  }
  const result = input && input.__pipeline ? input : (input && input._result) || window.lastDiagnosisResult;
  if (!result) {
    renderStaticPrescription(buildCropPrescriptionReport(currentCrop, currentAcreage));
    return;
  }
  const report = buildReportFromResult(result);
  activeDiagnosisReport = report;
  window.activeDiagnosisReport = report;
  const L = result.local;

  setText('rxDiseaseTitle', report.diseaseTitle);
  setText('rxScientificName', report.scientificName);
  setText('step1Title', report.step1.title);
  setText('step1ActionText', report.step1.action);
  setText('step1Dose', report.step1.dose);
  setText('step2Title', report.step2.title);
  setText('step2ActionText', report.step2.action);
  setText('step2Dose', report.step2.dose);
  setText('step3Title', report.step3.title);
  setText('step3ActionText', report.step3.action);
  const tag = document.getElementById('step3ComplianceTag');
  if (tag) tag.innerHTML = report.step3.tag;

  const confPill = document.getElementById('rxConfidencePill');
  if (confPill) {
    const band = L.confidenceBand;
    confPill.className = band === 'HIGH' ? 'confidence-pill-green' : band === 'MEDIUM' ? 'confidence-pill-amber' : 'confidence-pill-red';
    const bandHi = band === 'HIGH' ? 'उच्च विश्वास' : band === 'MEDIUM' ? 'मध्यम विश्वास — पुष्टि करें' : 'कम विश्वास — दोबारा जांचें';
    confPill.innerHTML = `<i class="fa-solid ${band === 'HIGH' ? 'fa-circle-check' : 'fa-circle-question'}"></i> ${report.confidencePct}% ${bandHi}`;
  }
  const srcPill = document.getElementById('rxSourcePill');
  if (srcPill) {
    srcPill.innerHTML = result.source === 'VISION_AI'
      ? '<i class="fa-solid fa-eye"></i> AI फोटो जांच'
      : result.source === 'COLOUR_ESTIMATE' ? '<i class="fa-solid fa-palette"></i> रंग-आधारित अनुमान — AI नहीं' : '<i class="fa-solid fa-life-ring"></i> सामान्य सलाह';
  }

  renderDiagnosisEvidence(result);
  renderAdaptiveQuestions(result);
  updateAcreage(currentAcreage);
}

function renderDiagnosisEvidence(result) {
  const box = document.getElementById('rxEvidenceCard');
  if (!box) return;
  const L = result.local;
  const q = L.quality || {};
  const issueHi = { BLURRY: 'फोटो धुंधली है', TOO_DARK: 'रोशनी कम है', OVEREXPOSED: 'रोशनी बहुत तेज है', GLARE: 'चमक (glare) अधिक', NO_LEAF_DETECTED: 'पत्ती पहचान में नहीं आई', READ_FAILED: 'फोटो पढ़ी नहीं जा सकी' };
  const issues = (q.issues || []).map(i => issueHi[i] || i);
  const evidence = (L.evidence || []).map(e => `<li><span>${e.labelHi}</span><strong>${e.value}</strong></li>`).join('');
  const diffs = (L.differentials || []).map(d => `<span class="rx-diff-chip">${d.nameHi} <small>${Math.round(d.score * 100)}</small></span>`).join('');
  const frames = result.frames ? `<p class="rx-ev-meta"><i class="fa-solid fa-film"></i> वीडियो: ${result.frames.analysed} फ्रेम जांचे, ${result.frames.used} सबसे स्पष्ट फ्रेम उपयोग</p>` : '';
  // Farmer-facing warnings stay visible; the technical measurements are tucked away.
  const noAi = result.source === 'VISION_AI' ? '' : `<p class="rx-ev-warn"><i class="fa-solid fa-circle-info"></i> ${result.serverStatus === 'TOO_MANY' ? 'आज की जांच सीमा पूरी हो गई।' : result.serverStatus === 'OFFLINE' || result.serverStatus === 'NETWORK' ? 'इंटरनेट नहीं मिला।' : 'AI जांच अभी उपलब्ध नहीं है।'} यह केवल पत्ती के रंग व धब्बों से लगाया मोटा अनुमान है — इसके आधार पर दवा न खरीदें, बाद में दोबारा जांचें या KVK से पूछें।</p>`;
  box.innerHTML = `
    ${noAi}
    ${issues.length ? `<p class="rx-ev-warn"><i class="fa-solid fa-camera-rotate"></i> ${issues.join(' • ')} — बेहतर परिणाम हेतु सादे कागज/आसमान के सामने, दिन की रोशनी में दोबारा फोटो लें।</p>` : ''}
    ${L.solution && L.solution.escalateHi ? `<p class="rx-ev-escalate"><i class="fa-solid fa-user-doctor"></i> ${L.solution.escalateHi}</p>` : ''}
    <details class="rx-ev-details">
      <summary><i class="fa-solid fa-microscope"></i> फोटो में क्या दिखा (विवरण)</summary>
      <p class="rx-ev-seen">${L.seenHi || ''}</p>
      ${evidence ? `<ul class="rx-ev-list">${evidence}</ul>` : ''}
      ${frames}
      ${diffs ? `<div class="rx-ev-diffs"><small>अन्य संभावनाएं:</small> ${diffs}</div>` : ''}
      <p class="rx-ev-meta">इंजन ${L.engineVersion || ''}${result.elapsedMs ? ' • ' + (result.elapsedMs / 1000).toFixed(1) + 's' : ''}${result.pipelineError ? ' • ' + result.pipelineError : ''}</p>
    </details>`;
  box.classList.remove('hidden');
}

function renderAdaptiveQuestions(result) {
  const box = document.getElementById('rxAdaptiveQuestions');
  if (!box) return;
  const L = result.local;
  if (!L.needsAdaptiveQuestions || !result.features || !(L.adaptiveQuestions || []).length) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  const q = L.adaptiveQuestions[0];
  box.innerHTML = `
    <h5><i class="fa-solid fa-clipboard-question"></i> सटीक निदान हेतु 1 सवाल</h5>
    <p>${q.textHi}</p>
    <div class="rx-aq-options">
      ${q.options.map(o => `<button type="button" class="acc-pill-btn" onclick="answerDiagnosisQuestion('${q.id}','${o.value}')">${o.labelHi}</button>`).join('')}
    </div>`;
  box.classList.remove('hidden');
}

// Re-score the SAME photo with the farmer's answer — no re-capture needed
function answerDiagnosisQuestion(questionId, value) {
  const result = window.lastDiagnosisResult;
  if (!result || !result.features || !window.KrishiLeafVision) return;
  const ctx = Object.assign({}, result.answers || {}, { [questionId]: value });
  const savedProfile = (() => { try { return JSON.parse(localStorage.getItem('krishi_farmer_profile_v2') || 'null'); } catch (e) { return null; } })();
  const prior = window.KrishiAreaIntel && window.KrishiAreaIntel.getSoilDeficiencyPrior ? window.KrishiAreaIntel.getSoilDeficiencyPrior() : {};
  const local = window.KrishiDiagnosisPipeline.colourAdvice(window.KrishiLeafVision.diagnose(result.features, { crop: result.crop, leafAge: ctx.leafAge || null, areaPrior: prior, state: savedProfile?.state }));
  local.needsAdaptiveQuestions = false;
  const updated = Object.assign({}, result, { local, answers: ctx });
  window.lastDiagnosisResult = updated;
  renderDynamicRecommendation(updated);
  persistDiagnosisResult(updated, activeDiagnosisReport, true);
  if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent('ai_diagnosis_question_answered', { question: questionId, answer: value, result_code: local.code });
}

// Save to history & activity log ONCE per diagnosis (not on every re-render / language switch)
function persistDiagnosisResult(result, report, isUpdate = false) {
  const scan = (result && result.scan) || { crop: currentCrop, source: lastScanSource, thumb: historyThumb(document.getElementById('leafPreviewImg')) };
  if (scan.source === 'sample') return; // demo scans on sample leaves are not the farmer's history
  if (!result || !report) return;
  const L = result.local;
  const ctx = typeof window.getFarmerContext === 'function' ? window.getFarmerContext() : { stateLabelHi: 'भारत', hubDistrictHi: 'क्षेत्र' };
  if (currentUser) {
    // Record what was scanned, but never overwrite the farmer's crop code (the scan's
    // display name like "केला" would break mandi, chat and weather context).
    currentUser.lastScannedCrop = report.crop;
    currentUser.healthStatus = report.confidence + ' - ' + report.diseaseTitle;
    currentUser.deficiencies = report.diseaseTitle;
    currentUser.suggestions = `${report.step1.action} | ${report.step2.action}`;
  }
  const id = result.historyId || `diag-${Date.now()}`;
  result.historyId = id;
  const entry = {
    id,
    cropSpecies: scan.crop || ctx.crop || 'WHEAT',
    cropName: report.crop || scan.crop,
    diseaseTitle: report.diseaseTitle || 'फसल जांच',
    scientificName: report.scientificName || '',
    confidence: report.confidence,
    accuracyPct: report.confidencePct,
    imageUrl: scan.thumb || '',
    date: result.createdAt || new Date().toISOString(),
    symptoms: (L.seenHi || '').slice(0, 110),
    report: Object.assign({}, report, { _result: undefined, saved: true })
  };
  if (isUpdate && Array.isArray(allDiagnosisHistory)) {
    const idx = allDiagnosisHistory.findIndex(h => h.id === id);
    if (idx >= 0) { allDiagnosisHistory[idx] = Object.assign(allDiagnosisHistory[idx], entry); saveHistoryToPhone(); if (window.KrishiBackup) window.KrishiBackup.touch(); renderRecentDiagnosesList(); return; }
  }
  saveDiagnosisToHistory(entry);
}

// Acreage Slider Calculation
function updateAcreage(val) {
  currentAcreage = parseFloat(val) || 1;
  const acreageValLabel = document.getElementById('acreageValue');
  if (acreageValLabel) acreageValLabel.innerText = (typeof window.formatLandArea === 'function') ? window.formatLandArea(currentAcreage) : `${currentAcreage.toFixed(1)} एकड़`;

  const calcSum = document.getElementById('calcSummary');
  const report = activeDiagnosisReport;
  if (!report || !report.step1) return;

  // Crop-profile default card (before any scan): recompute its own per-crop doses
  if (!report._result && !report.saved && !(report.step1 && report.step1.doseSpec)) {
    const rep = buildCropPrescriptionReport(currentCrop, currentAcreage);
    setText('step1Dose', rep.step1.dose);
    setText('step2Dose', rep.step2.dose);
    if (calcSum) calcSum.innerHTML = `चरण 1: <strong>${rep.step1.dose}</strong> | चरण 2: <strong>${rep.step2.dose}</strong>`;
    return;
  }

  setText('step1Dose', formatStepDose(report.step1.doseSpec, currentAcreage));
  setText('step2Dose', formatStepDose(report.step2.doseSpec, currentAcreage));
  report.step1.dose = formatStepDose(report.step1.doseSpec, currentAcreage);
  report.step2.dose = formatStepDose(report.step2.doseSpec, currentAcreage);

  if (calcSum) {
    const spec = report.step1.doseSpec || report.step3.doseSpec;
    if (spec && spec.waterPerAcre) {
      const water = Math.round(spec.waterPerAcre * currentAcreage);
      const qty = Math.round(spec.qtyPerAcre * currentAcreage * 10) / 10;
      calcSum.innerHTML = `कुल पानी: <strong>${water} लीटर</strong> (~${Math.ceil(water / 15)} पंप × 15L) | कुल ${spec.unit}: <strong>${qty}</strong>`;
    } else if (spec) {
      calcSum.innerHTML = `कुल मात्रा: <strong>${formatStepDose(spec, currentAcreage)}</strong>`;
    } else {
      // step 3 may say "ask the KVK first": that is not the same as "no spray needed"
      calcSum.innerHTML = report.step3 && /पूछें/.test(report.step3.title || '') ? 'दवा और उसकी मात्रा KVK से पूछकर तय करें' : 'इस निदान में छिड़काव की आवश्यकता नहीं';
    }
  }
}

// Punjab stops some insecticides on basmati every year: shown only to Punjab's paddy farmers
function paintStateRuleNote() {
  const el = document.getElementById('rxStateNote');
  if (!el) return;
  const ctx = window.getFarmerContext ? window.getFarmerContext() : {};
  el.hidden = !(ctx.exactState === 'Punjab' && /^(PADDY|BASMATI)/.test(String(currentCrop || '')));
}

// Multilingual TTS Voice Assistant (Web Speech API)
function toggleAudioSpeech() {
  const btn = document.getElementById('ttsBtn');
  if (isSpeaking) {
    window.speechSynthesis.cancel();
    isSpeaking = false;
    const l = localizations[currentLanguage] || localizations.hi;
    if (btn) btn.innerHTML = `<i class="fa-solid fa-volume-high"></i> <span id="ttsBtnText">${l.voiceBtn || 'सलाह सुनें (Voice)'}</span>`;
  } else {
    const l = localizations[currentLanguage] || localizations.hi;
    const report = activeDiagnosisReport || {
      diseaseTitle: l.zincDef || 'फसल पोषण विकार',
      step1: { action: l.step1Foliar || '' },
      step2: { action: l.step2Bio || '' },
      step3: { action: l.step3Chem || '' }
    };

    const textToSpeak = `${report.diseaseTitle}. ${report.step1 ? report.step1.action : ''} ${report.step2 ? report.step2.action : ''} ${report.step3 ? report.step3.action : ''}`;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    
    const langMap = {
      hi: 'hi-IN',
      en: 'en-IN',
      ml: 'ml-IN',
      ta: 'ta-IN',
      te: 'te-IN',
      mr: 'mr-IN',
      pa: 'pa-IN',
      gu: 'gu-IN',
      bn: 'bn-IN',
      kn: 'kn-IN'
    };
    
    utterance.lang = langMap[currentLanguage] || 'hi-IN';
    utterance.rate = 0.9;
    
    utterance.onend = () => {
      isSpeaking = false;
      if (btn) btn.innerHTML = `<i class="fa-solid fa-volume-high"></i> <span id="ttsBtnText">${l.voiceBtn || 'सलाह सुनें (Voice)'}</span>`;
    };

    window.speechSynthesis.speak(utterance);
    isSpeaking = true;
    if (btn) btn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i> <span>Stop</span>';
  }
}

// The slip is made on the phone from what is on the screen, in the farmer's language (file-save.js)
async function downloadPrescriptionPdf() {
  const txt = (id) => ((document.getElementById(id) || {}).innerText || '').trim();
  const T = window.KrishiI18n ? window.KrishiI18n.t : (x) => x;
  const title = txt('rxDiseaseTitle');
  if (!title) return;
  const ctx = window.getFarmerContext ? window.getFarmerContext() : {};
  const place = currentLanguage === 'en' ? ctx.placeEn : ctx.placeHi;
  // The photo that belongs to the advice on the screen, not the one last opened in the camera
  const rep = activeDiagnosisReport || {}, kept = rep.saved ? allDiagnosisHistory.find((h) => h.report === rep) : null, scan = (rep._result || {}).scan;
  const src = kept ? kept.imageUrl : scan && scan.source !== 'sample' ? scan.photo : '';
  let img = null;
  if (/^data:image\//.test(src || '')) { img = new Image(); img.src = src; try { await img.decode(); } catch (e) { img = null; } }
  const day = new Date().toLocaleDateString(window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  const blocks = [
    { t: 'h1', s: `${T('मृदक')} — ${T('फसल सलाह पर्चा')}` },
    { t: 'small', s: [day, ctx.farmSet ? place : '', txt('acreageValue')].filter(Boolean).join(' • ') },
    { t: 'line' }, { t: 'h2', s: title }, { t: 'small', s: [txt('rxScientificName'), txt('rxConfidencePill')].filter(Boolean).join(' • ') }
  ];
  if (img) blocks.push({ t: 'img', el: img });
  [1, 2, 3].forEach((n) => {
    const h = txt(`step${n}Title`), body = txt(`step${n}ActionText`), dose = txt(`step${n}Dose`);
    if (h || body) blocks.push({ t: 'h2', s: h }, { t: 'p', s: body }, { t: 'small', s: dose ? `${T('खुराक')}: ${dose}` : '' });
  });
  blocks.push({ t: 'line' }, { t: 'small', s: T('यह फोटो से मिली सामान्य सलाह है, प्रयोगशाला की जाँच नहीं। दवा खरीदने से पहले नज़दीकी KVK या किसान कॉल सेंटर 1800-180-1551 से पूछें।') }, { t: 'small', s: 'mridak.com' });
  try {
    const how = window.KrishiFiles.save(`mridak-parcha-${new Date().toISOString().slice(0, 10)}.pdf`, 'application/pdf', window.KrishiFiles.makePdf(blocks));
    if (how === 'unsupported') { scanToast(T('PDF के लिए ऐप अपडेट करें। अभी सलाह लिखकर भेज सकते हैं।')); window.KrishiB2C.shareGuidanceCard('rx'); }
    else if (how === 'download') scanToast(T('पर्चा डाउनलोड हो गया।'));
    if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent('prescription_pdf', { how });
  } catch (e) { console.warn('[pdf]', e); scanToast(T('पर्चा नहीं बन सका। फिर कोशिश करें।')); }
}

function logToConsole(title, data) {
  const pre = document.getElementById('jsonLog');
  if (pre) {
    pre.innerText = `// ${new Date().toLocaleTimeString()} - ${title}\n` + JSON.stringify(data, null, 2);
  }
}

function renderSampleJsonLog() {
  logToConsole('INIT: Krishi Swasthya Sahayak PWA Ecosystem Active', {
    gateway: 'http://localhost:8080/v1',
    pwaCapabilities: {
      serviceWorker: 'sw.js (agriscan-pwa-v2026.08)',
      offlineCache: 'Pre-cached App Shell & Offline TFLite Rules',
      backgroundSync: 'sync-offline-diagnoses'
    },
    cibrcRev: '2026.07-CIBRC-REV3',
    dpdpCompliant: true,
    ruleEngine: 'crop-disease-rules.json',
    activeCrops: ['SOYBEAN', 'PADDY', 'COTTON', 'TOMATO', 'CHILLI']
  });
}

// ============================================================================
// 11. INDIAN FARMER ECOSYSTEM MODULES (Mandi, Weather/NPK, Schemes, e-Mitra)
// ============================================================================

let currentMandiCropFilter = 'ALL';
let mandiCropFilterTouched = false; // until the farmer taps a chip, open on their own crop
let currentMandiLotQuintals = 25;
let lastMandiPayload = null;
let lastSprayPayload = null;
let lastCalendarPayload = null;
let lastSchemesPayload = null;
let lastMitraSpokenText = '';

function openEcosystemView(viewId, navBtn) {
  switchView(viewId);
}

// "खाद की बोरियाँ गिनें" must land on the calculator, not on the calendar above it
function openFertilizerCalculator() {
  switchView('viewCalendar');
  const toCalc = () => {
    const el = document.getElementById('npkSectionTitleText');
    const box = el && (el.closest('.eco-section-card') || el);
    if (!box) return;
    const head = document.querySelector('.phone-header, header');
    const headH = head && getComputedStyle(head).position.match(/fixed|sticky/) ? head.getBoundingClientRect().height : 0;
    const top = box.getBoundingClientRect().top - headH - 8;
    // instant: a smooth scroll is slow on cheap phones and the screen may redraw under it
    if (Math.abs(top) > 40) window.scrollTo({ top: window.scrollY + top, behavior: 'instant' });
  };
  // the screen draws in steps; check again once it has settled
  setTimeout(toCalc, 350); setTimeout(toCalc, 1200);
}

// ----------------------------------------------------------------------------
// MODULE 1: Live e-NAM / APMC Mandi Intelligence & Net Profit Calculator
// ----------------------------------------------------------------------------
function filterMandiByCrop(cropKey, chipBtn) {
  currentMandiCropFilter = cropKey;
  mandiCropFilterTouched = true;
  const bar = document.getElementById('mandiCropBar');
  if (bar) {
    bar.querySelectorAll('.crop-chip').forEach(btn => btn.classList.remove('active'));
  }
  if (chipBtn) chipBtn.classList.add('active');
  loadMandiIntelligence();
}

function updateMandiLotQuantity(val) {
  currentMandiLotQuintals = parseFloat(val) || 25;
  const lbl = document.getElementById('mandiQtyValue');
  if (lbl) {
    lbl.innerText = currentLanguage === 'en' ? `${currentMandiLotQuintals} Quintals` : `${currentMandiLotQuintals} क्विंटल`;
  }
  loadMandiIntelligence();
}

// Localised "Mandi prices" title without the word "live" (reuses the home-tile string)
function mandiTitleText() {
  const raw = (typeof t === 'function' && t('tileMandiTitle', 'मंडी भाव')) || 'मंडी भाव';
  return String(raw).replace(/\s*\(e-NAM\)\s*/i, '').trim() || 'मंडी भाव';
}

let lastMandiDaily = null; // today's Agmarknet data for the farmer (used by Listen / chat)

async function loadMandiIntelligence() {
  const listEl = document.getElementById('mandiCardsList');
  if (!listEl) return;

  const ctx = typeof window.getFarmerContext === 'function'
    ? window.getFarmerContext()
    : { state: 'Madhya Pradesh', stateLabelHi: 'मध्य प्रदेश', hubDistrictHi: 'इंदौर / उज्जैन', crop: 'SOYBEAN' };

  setText('mandiScreenTitle', mandiTitleText());
  if (typeof syncHeaderForView === 'function' && document.getElementById('viewMandi')?.classList.contains('active')) syncHeaderForView('viewMandi');

  // Open on the farmer's own crop (if there is a chip for it) until they choose another
  if (!mandiCropFilterTouched && ctx.crop) {
    const chip = document.querySelector(`#mandiCropBar .crop-chip[onclick*="'${ctx.crop}'"]`);
    if (chip) {
      currentMandiCropFilter = ctx.crop;
      document.querySelectorAll('#mandiCropBar .crop-chip').forEach((b) => b.classList.toggle('active', b === chip));
    }
  }

  const stateNameEl = document.getElementById('mandiStateNameText');
  if (stateNameEl) {
    stateNameEl.innerText = currentLanguage === 'en'
      ? (ctx.placeEn || ctx.stateLabelEn)
      : (ctx.placeHi || ctx.stateLabelHi);
  }

  try {
    const res = await fetch(`${API_BASE}/market/mandi-prices?state=${encodeURIComponent(ctx.state)}&crop=${encodeURIComponent(currentMandiCropFilter)}&quantityQtl=${currentMandiLotQuintals}`);
    if (!res.ok) throw new Error('Mandi API error');
    const data = await res.json();
    lastMandiPayload = data;
    setMandiDataFreshness(true);
    renderMandiCards(data.mandis || data.records || [], data.bestMandiRecommendation || data.bestRealizationMandi);
    updateJsonConsole(data);
  } catch (err) {
    lastMandiPayload = null;
    // Today's Agmarknet prices (GitHub daily file → copy bundled with the site)
    const daily = window.KrishiMandiDaily ? await window.KrishiMandiDaily.loadForContext(ctx) : null;
    lastMandiDaily = daily;
    setMandiDataFreshness(false); // creates the note box; render() rewrites or hides it
    if (daily && window.KrishiMandiDaily.render(daily, {
      crop: currentMandiCropFilter, farmerCrop: ctx.crop, lotQtl: currentMandiLotQuintals, district: ctx.district
    })) {
      return;
    }
    // No real data: never show sample/guessed prices — say so and point to official sources
    if (window.KrishiMandiDaily) window.KrishiMandiDaily.renderUnavailable({ crop: currentMandiCropFilter });
  }
}

// Never let offline reference rates pass as "live" prices.
function setMandiDataFreshness(isLive) {
  const listEl = document.getElementById('mandiCardsList');
  if (!listEl || !listEl.parentNode) return;
  let note = document.getElementById('mandiFreshnessNote');
  if (!note) {
    note = document.createElement('div');
    note.id = 'mandiFreshnessNote';
    note.setAttribute('role', 'status');
    note.style.cssText = 'margin:8px 0;padding:8px 12px;border-radius:10px;font-size:var(--t-s);line-height:1.4;background:#fef3c7;color:#78350f;border:1px solid #fcd34d;';
    listEl.parentNode.insertBefore(note, listEl);
  }
  if (isLive) {
    note.style.display = 'none';
    return;
  }
  note.style.display = '';
  note.innerHTML = currentLanguage === 'en'
    ? '<i class="fa-solid fa-circle-info"></i> Live prices are unavailable right now. These are <strong>reference rates</strong>, not today\'s price — check e-NAM / Agmarknet before selling.'
    : '<i class="fa-solid fa-circle-info"></i> लाइव भाव अभी उपलब्ध नहीं हैं। नीचे <strong>संदर्भ भाव</strong> हैं, आज का भाव नहीं — बेचने से पहले e-NAM / एगमार्कनेट पर जांचें।';
}

function renderMandiCards(records, bestMandi) {
  const listEl = document.getElementById('mandiCardsList');
  const bestBanner = document.getElementById('mandiBestNetBanner');
  if (!listEl) return;

  if (bestMandi && bestBanner) {
    const netVal = bestMandi.netRealizationInr ?? bestMandi.netRealizationForLotInr ?? 0;
    const mName = bestMandi.mandiName || bestMandi.mandiNameHi || bestMandi.mandi_name;
    const prefix = t('mandiBestNetPrefix', 'सर्वोत्तम शुद्ध प्राप्ति:');
    const suffix = currentLanguage === 'en' ? '(after transport & hamali)' : '(भाड़ा व हमाली घटाकर)';
    bestBanner.innerHTML = `${prefix} <strong>${mName} — ₹${Number(netVal).toLocaleString('en-IN')}</strong> ${suffix}`;
  }

  if (!records.length) {
    listEl.innerHTML = `<div class="eco-section-card"><p>${currentLanguage === 'en' ? 'No Mandi data available for this crop.' : 'इस फसल हेतु मंडी डेटा उपलब्ध नहीं है।'}</p></div>`;
    return;
  }

  listEl.innerHTML = records.map(r => {
    const modalPrice = r.modal_price_qtl ?? r.modalPriceInr ?? 0;
    const mspPrice = r.msp_price_qtl ?? r.mspInr ?? 0;
    const mspDiff = r.mspDiffInr ?? r.priceVsMspDiff ?? (modalPrice - mspPrice);
    const isAboveMsp = mspDiff >= 0;
    const rawSignal = r.sell_hold_signal || r.sellHoldSignal || 'STRONG_SELL';
    const isSell = rawSignal === 'STRONG_SELL' || rawSignal === 'SELL_NOW' || rawSignal === 'SELL_AT_MSP';
    const signalClass = isSell ? 'sell' : 'hold';
    const signalLabel = isSell ? t('mandiSellNow', 'तुरंत बेचें (SELL)') : t('mandiHoldStore', 'रोकें / भंडारण (HOLD)');
    const change24h = r.price_change_24h ?? r.trendChangeInr ?? 0;
    const trendIcon = change24h > 0 ? 'fa-arrow-trend-up text-green' : (change24h < 0 ? 'fa-arrow-trend-down text-red' : 'fa-minus');
    const transportCost = r.lotCalculation?.transportAndHamaliInr ?? r.transportCostInr ?? 0;
    const netRealization = r.lotCalculation?.netRealizationInr ?? r.netRealizationForLotInr ?? 0;
    const mandiTitle = r.mandi_name || r.mandiNameHi || r.mandiName;
    const cropLabel = currentLanguage === 'en' ? (r.crop_name_en || r.crop_name_hi || r.cropNameHi) : (r.crop_name_hi || r.cropNameHi);
    const distKm = r.distance_km ?? r.distanceKm ?? 15;
    const arrivalMt = r.arrival_tonnes ?? r.arrivalTonnes ?? 850;
    const adviceText = currentLanguage === 'en' ? (r.advisory_en || r.advisory_hi || r.sellHoldAdviceHi) : (r.advisory_hi || r.sellHoldAdviceHi);
    const mspCompareTitle = t('mandiMspCompare', 'सरकारी MSP तुलना');
    const mspDiffText = mspPrice > 0 ? (isAboveMsp ? `+₹${mspDiff} ${t('mandiAboveMsp', 'ऊपर')}` : `₹${mspDiff} ${t('mandiBelowMsp', 'नीचे')}`) : t('mandiNonMsp', 'गैर-MSP फसल');
    const transportLabel = `${t('mandiTransportHamali', 'भाड़ा + हमाली')} (${currentMandiLotQuintals} ${t('mandiPerQtl', 'क्विं')})`;
    const netPayoutLabel = t('mandiNetPayout', 'शुद्ध हाथ में राशि');
    const perQtlLabel = t('mandiPerQtl', 'क्विं');
    const todayLabel = t('mandiToday', 'आज');
    const distLabel = t('mandiDistance', 'दूर');
    const arrivalLabel = t('mandiArrival', 'आवक');

    return `
      <div class="mandi-item-card">
        <div class="mandi-top-row">
          <div>
            <div class="mandi-title">${mandiTitle}</div>
            <div class="mandi-sub"><i class="fa-solid fa-wheat-awn"></i> ${cropLabel} • <i class="fa-solid fa-location-dot"></i> ${distKm} km ${distLabel} • ${arrivalLabel}: ${arrivalMt} MT</div>
          </div>
          <div>
            <div class="mandi-price-val">₹${Number(modalPrice).toLocaleString('en-IN')}<small>/${perQtlLabel}</small></div>
            <div class="mandi-msp-tag"><i class="fa-solid ${trendIcon}"></i> ${change24h >= 0 ? '+' : ''}₹${change24h} ${todayLabel}</div>
          </div>
        </div>
        <div class="mandi-metrics-row">
          <div class="mandi-metric-box">
            <span>${mspCompareTitle}</span>
            <strong class="${isAboveMsp ? 'text-green' : 'text-red'}">${mspDiffText}</strong>
          </div>
          <div class="mandi-metric-box">
            <span>${transportLabel}</span>
            <strong>-₹${Number(transportCost).toLocaleString('en-IN')}</strong>
          </div>
          <div class="mandi-metric-box">
            <span>${netPayoutLabel}</span>
            <strong class="text-green">₹${Number(netRealization).toLocaleString('en-IN')}</strong>
          </div>
        </div>
        <div class="mandi-signal-banner ${signalClass}" data-translatable="true">
          <i class="fa-solid ${isSell ? 'fa-circle-check' : 'fa-clock'}"></i>
          <div><strong>${signalLabel}:</strong> ${adviceText}</div>
        </div>
      </div>
    `;
  }).join('');
}

function speakMandiSummary() {
  const best = lastMandiPayload?.bestMandiRecommendation || lastMandiPayload?.bestRealizationMandi;
  if (!best) {
    const ctx = typeof window.getFarmerContext === 'function' ? window.getFarmerContext() : { crop: 'WHEAT', cropLabelHi: 'फसल' };
    const crop = currentMandiCropFilter !== 'ALL' ? currentMandiCropFilter : ctx.crop;
    const d = lastMandiDaily && window.KrishiMandiDaily ? window.KrishiMandiDaily.bestFor(lastMandiDaily, crop, ctx.district) : null;
    speakHindiText(d
      ? `${d.market} मंडी में ${window.KrishiMandiDaily.cropLabel(crop)} का मॉडल भाव ${d.modalInrPerQtl} रुपये प्रति क्विंटल है, ${window.KrishiMandiDaily.fmtDate(d.arrivalDate)} की आवक। भाड़ा अलग से जोड़ें।`
      : 'आज के मंडी भाव अभी उपलब्ध नहीं हैं। बेचने से पहले ई-नाम या एगमार्कनेट पर भाव देखें, या किसान कॉल सेंटर 1800 180 1551 पर कॉल करें।');
    return;
  }
  speakHindiText(best.summaryHi || `${best.mandiName} में मॉडल भाव ${best.modalPriceQtl} रुपये प्रति क्विंटल है।`);
}

// ----------------------------------------------------------------------------
// MODULE 2 & 3: Spray Weather Window, NPK Bag Calculator & Crop Calendar
// ----------------------------------------------------------------------------
// Sliders must be able to hold the farmer's real area (they used to stop at 10/15 acres
// while the label showed the true figure, so a 40-acre farmer got the dose for 15)
function fitAcreSlider(id, acres) {
  const el = document.getElementById(id);
  const a = Number(acres);
  if (!el || !(a > 0)) return;
  if (!el.dataset.baseMax) { el.dataset.baseMax = el.max; el.dataset.baseMin = el.min; }
  el.max = String(Math.max(Number(el.dataset.baseMax), Math.ceil(a)));
  el.min = String(Math.min(Number(el.dataset.baseMin), a));
  el.step = '0.1';
  el.value = String(a);
}
window.fitAcreSlider = fitAcreSlider;

async function loadSprayWeatherAndCalendar() {
  if (typeof window.getFarmerContext === 'function') {
    const ctx = window.getFarmerContext();
    const cropSel = document.getElementById('npkCropSelect');
    if (cropSel && !cropSel.dataset.userChanged) cropSel.value = ctx.crop;
    const acreSlider = document.getElementById('npkAcreSlider');
    if (acreSlider && !acreSlider.dataset.userChanged) {
      fitAcreSlider('npkAcreSlider', ctx.areaAcres);
      const disp = document.getElementById('npkAcreDisplay');
      if (disp) disp.innerText = typeof window.formatLandArea === 'function' ? window.formatLandArea(ctx.areaAcres) : `${ctx.areaAcres} एकड़`;
    }
  }
  await Promise.all([fetchSprayAdvisory(), refreshCropCalendarAndNpk()]);
}

async function fetchSprayAdvisory() {
  const ctx = typeof window.getFarmerContext === 'function'
    ? window.getFarmerContext()
    : { stateLabelHi: 'आपका क्षेत्र' };
  // Real forecast only (Open-Meteo via weather-live.js) — no simulated weather
  const w = window.KrishiWeather ? await window.KrishiWeather.refresh(false).catch(() => null) || window.KRISHI_LIVE_WEATHER : null;
  if (!w) {
    lastSprayPayload = null;
    renderSprayAdvisory({ unavailable: true });
    return;
  }
  const verdict = window.KrishiWeather.sprayVerdict(w);
  const isEn = currentLanguage === 'en';
  const data = {
    sprayAdvisory: {
      sprayStatus: verdict.ok ? 'OPTIMAL_SPRAY_WINDOW' : 'AVOID_SPRAY',
      statusBadgeHi: verdict.text,
      reasonHi: isEn
        ? `${w.place}: ${w.temp}°C, humidity ${w.humidity}%, wind ${w.wind} km/h, rain chance (6 h) ${w.rain6h ?? '—'}%.`
        : `${w.place}: ${w.temp}°C, नमी ${w.humidity}%, हवा ${w.wind} km/h, बारिश की संभावना (6 घंटे) ${w.rain6h ?? '—'}%।`
    },
    hourlySpraySlots: window.KrishiWeather.spraySlots(w)
  };
  lastSprayPayload = data;
  renderSprayAdvisory(data);
}

function renderSprayAdvisory(data) {
  const pill = document.getElementById('sprayStatusPill');
  const reason = document.getElementById('sprayReasonText');
  const slotsGrid = document.getElementById('hourlySpraySlotsGrid');
  const homeBannerText = document.getElementById('homeSprayBannerText');

  if (data.unavailable) {
    if (pill) { pill.innerHTML = '<i class="fa-solid fa-cloud"></i> ' + (currentLanguage === 'en' ? 'Live weather unavailable' : 'लाइव मौसम अभी उपलब्ध नहीं'); pill.className = 'badge-72h'; }
    if (reason) reason.innerText = currentLanguage === 'en' ? 'Check IMD / Meghdoot before spraying.' : 'स्प्रे से पहले मेघदूत / IMD पर मौसम देखें।';
    if (slotsGrid) slotsGrid.innerHTML = '';
    return;
  }
  const adv = data.sprayAdvisory || data;
  const statusHi = adv.statusBadgeHi || adv.sprayStatusHi || '';
  const reasonHi = adv.reasonHi || adv.sprayReasonHi || '';
  const isOptimal = adv.sprayStatus === 'OPTIMAL_SPRAY_WINDOW' || adv.sprayStatus === 'IDEAL_SPRAY_WINDOW';

  if (pill) {
    pill.innerHTML = `<i class="fa-solid fa-spray-can-sparkles"></i> ${statusHi}`;
    pill.className = isOptimal ? 'eco-badge-green' : 'badge-72h';
  }
  if (reason) {
    reason.innerText = reasonHi;
  }
  if (homeBannerText) {
    homeBannerText.innerHTML = statusHi;
  }
  const slots = data.hourlySpraySlots || data.hourlyForecast || [];
  if (slotsGrid && Array.isArray(slots)) {
    slotsGrid.innerHTML = slots.map(slot => {
      const isGood = slot.status === 'SAFE' || slot.sprayRecommended === true;
      const isCaution = slot.status === 'CAUTION';
      const timeLbl = slot.timeSlot || slot.timeLabel;
      const rainPct = slot.rainProbPct ?? slot.rainProbPercent ?? 10;
      const tagHi = slot.labelHi || slot.statusLabelHi;
      return `
        <div class="spray-slot-pill ${isGood ? 'good' : isCaution ? 'caution' : 'bad'}">
          <span class="slot-time">${timeLbl}</span>
          <span class="slot-meta">💨 ${slot.windKmh} km/h • 🌧️ ${rainPct}%</span>
          <span class="slot-tag">${tagHi}</span>
        </div>
      `;
    }).join('');
  }
}

function onNpkAcreInput(val) {
  const slider = document.getElementById('npkAcreSlider');
  if (slider) slider.dataset.userChanged = '1';
  const disp = document.getElementById('npkAcreDisplay');
  if (disp) disp.innerText = typeof window.formatLandArea === 'function' ? window.formatLandArea(parseFloat(val)) : `${parseFloat(val).toFixed(1)} एकड़`;
  refreshCropCalendarAndNpk();
}

// Fertiliser bags + crop calendar for the chosen crop, from the crop almanac (ICAR/SAU per-acre NPK).
// The old /v1 advisory backend is not deployed, so this is computed on the phone for every crop.
function npkNumbers(raw) {
  const m = /^\s*([\d.]+)(?:\s*[–-]\s*([\d.]+))?\s*:\s*([\d.]+)(?:\s*[–-]\s*([\d.]+))?\s*:\s*([\d.]+)(?:\s*[–-]\s*([\d.]+))?/.exec(String(raw || ''));
  if (!m) return null;
  const mid = (a, b) => (b ? (Number(a) + Number(b)) / 2 : Number(a));
  return { n: mid(m[1], m[2]), p: mid(m[3], m[4]), k: mid(m[5], m[6]) };
}
function ensureNpkCropOptions(ctx) {
  const sel = document.getElementById('npkCropSelect');
  if (!sel || sel.dataset.full || !window.KrishiCrops) return;
  const mine = (ctx.crops || [ctx.crop]).filter(Boolean);
  const keep = sel.value;
  sel.innerHTML = (mine.length ? '<optgroup label="मेरी फसलें">' + mine.map((c) => `<option value="${c}">${window.KrishiCrops.icon(c)} ${window.KrishiCrops.name(c)}</option>`).join('') + '</optgroup>' : '') +
    window.KrishiCrops.optionsHtml('', mine.reduce((m, c) => { m[c] = 1; return m; }, {}));
  sel.dataset.full = '1';
  sel.value = mine.indexOf(keep) >= 0 && keep !== 'SOYBEAN' ? keep : (mine[0] || keep);
}

// Bags for a crop and area (used by the calculator and by ई-मित्र, so both always agree).
// Without a soil card this is the general recommendation and zinc is only a condition, not a bag.
// With the farmer's own card, N/P/K follow the soil-test rule (±25%) and zinc is added only when it is short.
function fertiliserPlan(ag, acres, card) {
  const SC = window.KrishiSoilCard;
  const base = npkNumbers(ag.npkKgPerAcre);
  const out = { npk: base, bags: [], lineHi: '', card: Boolean(card), adjusted: [], zincHi: '' };
  if (base) {
    const f = card && SC ? { n: SC.npkFactor('n', card), p: SC.npkFactor('p', card), k: SC.npkFactor('kk', card) } : { n: 1, p: 1, k: 1 };
    const npk = { n: base.n * f.n, p: base.p * f.p, k: base.k * f.k };
    [['n', 'नाइट्रोजन'], ['p', 'फॉस्फोरस'], ['k', 'पोटाश']].forEach(([k, hi]) => { if (f[k] !== 1) out.adjusted.push(`${hi} ${f[k] > 1 ? '25% ज़्यादा' : '25% कम'}`); });
    // P from DAP (18-46-0), the rest of N from urea (46-0-0), K from MOP (0-0-60); per acre × acres
    const dapKg = npk.p / 0.46;
    const ureaKg = Math.max(0, npk.n - dapKg * 0.18) / 0.46;
    const mopKg = npk.k / 0.6;
    const r1 = (x) => Math.round(x * 10) / 10;
    const dapBags = r1((dapKg * acres) / 50), ureaBags = r1((ureaKg * acres) / 45), mopBags = r1((mopKg * acres) / 50);
    out.bags.push({ code: 'DAP_50KG', nameHi: 'डी.ए.पी. (DAP 18-46-0) - 50 kg बोरी', bags: dapBags, timingHi: `बुवाई/रोपाई के समय (${Math.round(dapKg * acres)} kg)` });
    out.bags.push({ code: 'UREA_45KG', nameHi: 'नीम लेपित यूरिया (46% N) - 45 kg बोरी', bags: ureaBags, timingHi: `${Math.round(ureaKg * acres)} kg — किस्तें नीचे दी गई योजना अनुसार` });
    out.bags.push({ code: 'MOP_50KG', nameHi: 'म्यूरेट ऑफ पोटाश (MOP 0-0-60) - 50 kg बोरी', bags: mopBags, timingHi: `बुवाई/रोपाई के समय (${Math.round(mopKg * acres)} kg)` });
    out.lineHi = `कुल ${acres} एकड़: DAP ${dapBags} बोरी, यूरिया ${ureaBags} बोरी, MOP ${mopBags} बोरी।`;
  }
  const zn = /जिंक सल्फेट\s*([\d.]+)(?:\s*[–-]\s*[\d.]+)?\s*kg/.exec(ag.mineralsHi || '');
  const znLevel = card && SC ? SC.level('zn', card) : null;
  if (znLevel === 'low') {
    const per = zn ? Number(zn[1]) : 10;
    out.bags.push({ code: 'ZINC_21', nameHi: 'जिंक सल्फेट 21%', totalKg: Math.round(per * acres), timingHi: `${per} kg/एकड़ — आपके मृदा कार्ड में जिंक कम है (${card.v.zn} ppm)` });
    out.zincHi = `जिंक सल्फेट ${Math.round(per * acres)} kg, क्योंकि आपके मृदा कार्ड में जिंक कम है।`;
  } else if (znLevel === 'ok') out.zincHi = 'आपके मृदा कार्ड में जिंक पर्याप्त है। जिंक सल्फेट की ज़रूरत नहीं।';
  else if (zn) out.zincHi = `जिंक सल्फेट ${zn[1]} kg प्रति एकड़ तभी डालें जब मिट्टी की जाँच में जिंक कम निकले।`;
  return out;
}

async function refreshCropCalendarAndNpk() {
  const ctx = typeof window.getFarmerContext === 'function'
    ? window.getFarmerContext()
    : { state: 'Madhya Pradesh', crop: 'SOYBEAN', areaAcres: 2.0, soilCard: null };
  ensureNpkCropOptions(ctx);
  const cropSel = document.getElementById('npkCropSelect');
  const acreSlider = document.getElementById('npkAcreSlider');
  const cropKey = cropSel ? cropSel.value : ctx.crop;
  const acres = acreSlider && acreSlider.dataset.userChanged ? parseFloat(acreSlider.value) : ctx.areaAcres;

  let crop = null;
  try {
    const d = window.KrishiAreaIntel ? await window.KrishiAreaIntel.loadDatasets() : null;
    crop = d && d.almanac && d.almanac.crops[cropKey];
  } catch (e) { crop = null; }
  const ag = (crop && crop.agronomy) || {};
  const plan = fertiliserPlan(ag, acres, ctx.soilCard);
  const npk = plan.npk;
  const bags = plan.bags;
  const basalLine = plan.lineHi;

  const stages = [];
  if (crop) {
    stages.push({ dasRange: 'बुवाई/रोपाई', titleHi: '1. बुवाई, बीज उपचार व बेसल खाद', tasksHi: [crop.sowingWindowHi ? `समय: ${crop.sowingWindowHi}` : '', crop.seedRatePerAcre ? `बीज दर (प्रति एकड़): ${window.KrishiCropText ? window.KrishiCropText.seed(crop.seedRatePerAcre) : crop.seedRatePerAcre}` : '', npk ? 'बीज उपचार: ट्राइकोडर्मा 5 g/kg; दलहन में राइज़ोबियम + PSB भी।' : '', basalLine || (ag.npkKgPerAcre ? `पोषण: ${ag.npkKgPerAcre}` : '')].filter(Boolean) });
    if (ag.fertiliserPlanHi || ag.mineralsHi) stages.push({ dasRange: 'खाद की किस्तें', titleHi: '2. खाद व सूक्ष्म पोषक', tasksHi: [ag.fertiliserPlanHi, ag.mineralsHi].filter(Boolean) });
    if (ag.waterHi) stages.push({ dasRange: 'सिंचाई', titleHi: '3. सिंचाई की ज़रूरी अवस्थाएँ', tasksHi: [ag.waterHi] });
    const wc = ag.weedControl, firstDis = (ag.keyDiseases || [])[0];
    stages.push({ dasRange: 'फसल सुरक्षा', titleHi: '4. खरपतवार, रोग व कीट निगरानी', tasksHi: [wc ? `खरपतवार: ${wc.criticalHi} सबसे ज़रूरी — ${wc.cultureHi}` : '', firstDis ? `नज़र रखें: ${firstDis.nameHi}` : '', 'लक्षण दिखें तो मृदक में पत्ती की फोटो से जाँच करें।'].filter(Boolean) });
  } else {
    stages.push({ dasRange: '—', titleHi: 'इस फसल की जानकारी लोड नहीं हो सकी', tasksHi: ['इंटरनेट जाँचें या नज़दीकी KVK (1800-180-1551) से खाद की मात्रा पूछें।'] });
  }
  if (!npk && ag.npkKgPerAcre) bags.push({ code: 'TEXT', nameHi: 'खाद की मात्रा', totalKg: null, textHi: ag.npkKgPerAcre, timingHi: 'बागवानी/बहुवर्षीय फसल — प्रति पौधा/वर्ष, नीचे की योजना देखें' });
  lastCalendarPayload = { crop: cropKey, acreage: acres, fertilizerCalculator: { commercialBagsRequired: bags } };
  renderNpkAndCalendar({ acreage: acres, fertilizerCalculator: { commercialBagsRequired: bags, plan }, cropCalendarStages: stages });
}

function renderNpkAndCalendar(data) {
  const bagsGrid = document.getElementById('npkBagsGrid');
  const costSummary = document.getElementById('npkCostSummary');
  const timeline = document.getElementById('cropCalendarTimeline');

  const calc = data.fertilizerCalculator || data.npkCalculator;
  if (bagsGrid && calc) {
    if (Array.isArray(calc.commercialBagsRequired)) {
      bagsGrid.innerHTML = calc.commercialBagsRequired.map((item, idx) => {
        const isZinc = item.code === 'ZINC_21';
        if (item.code === 'TEXT') return `<div class="npk-bag-box" style="grid-column:1/-1"><span class="bag-title">${item.nameHi}</span><strong class="bag-count" style="font-size:var(--t-m)">${item.textHi}</strong><span class="bag-sub">${item.timingHi}</span></div>`;
        return `
          <div class="npk-bag-box" ${isZinc ? 'style="border-color:#fca5a5; background:#fef2f2;"' : ''}>
            <span class="bag-title" ${isZinc ? 'style="color:#991b1b;"' : ''}>${item.nameHi}</span>
            <strong class="bag-count" ${isZinc ? 'style="color:#b91c1c;"' : ''}>${isZinc ? `${item.totalKg} kg` : `${item.bags} बोरी`}</strong>
            <span class="bag-sub">${item.timingHi}</span>
          </div>
        `;
      }).join('');
    }
    if (costSummary) {
const pl = calc.plan || {};
      const lines = [pl.card
        ? (pl.adjusted.length ? `आपके मृदा कार्ड से: ${pl.adjusted.join(', ')}` : 'मात्रा आपके मृदा कार्ड से मिलाई गई है।')
        : 'यह सामान्य सिफारिश है, आपके खेत की जाँच पर आधारित नहीं।', pl.zincHi, 'नीचे कैलेंडर में लिखी खाद इसी में शामिल है, अलग से न जोड़ें।'].filter(Boolean);
      costSummary.innerHTML = lines.map((t) => `<div>${t}</div>`).join('');
      const badge = document.getElementById('soilLinkedBadge');
      if (badge) badge.textContent = pl.card ? 'मृदा कार्ड से जुड़ा' : 'मृदा कार्ड जोड़ें';
    }
  }

  const stages = data.cropCalendarStages || data.stages || [];
  if (timeline && Array.isArray(stages)) {
    timeline.innerHTML = stages.map(s => {
      const isCurrent = s.status === 'CURRENT_ACTIVE' || s.isCurrentStage;
      const stageTitle = s.titleHi || s.stageNameHi;
      const tasksHtml = Array.isArray(s.tasksHi)
        ? s.tasksHi.map(t => `<div class="cal-stage-desc">• ${t}</div>`).join('')
        : `<div class="cal-stage-desc">${s.keyOperationsHi || ''}</div>`;
      return `
        <div class="cal-stage-item ${isCurrent ? 'current-stage' : ''}">
          <span class="cal-das-badge">${s.dasRange}</span>
          <div class="cal-stage-title" data-translatable="true">${stageTitle}</div>
          ${tasksHtml}
        </div>
      `;
    }).join('');
  }
}

function speakCalendarSummary() {
  // Only what is really known: the live spray advice, else the general rule (no claim about today's weather)
  const reasonHi = lastSprayPayload?.sprayAdvisory?.reasonHi || 'लाइव मौसम अभी उपलब्ध नहीं है। छिड़काव तभी करें जब अगले 6 घंटे बारिश न हो और हवा शांत हो।';
  const bags = (lastCalendarPayload?.fertilizerCalculator?.commercialBagsRequired || []).filter((b) => b.bags > 0);
  const bagsHi = bags.length ? ` खाद गणना: ${lastCalendarPayload.acreage} एकड़ के लिए ${bags.map((b) => `${b.bags} बोरी ${b.code.indexOf('DAP') === 0 ? 'डीएपी' : b.code.indexOf('UREA') === 0 ? 'यूरिया' : 'पोटाश'}`).join(', ')}।` : '';
  speakHindiText(reasonHi + bagsHi);
}

// ----------------------------------------------------------------------------
// MODULE 4: Sarkari Yojana, KCC 4% Credit & PMFBY 72-Hour Claim Hub
// ----------------------------------------------------------------------------
const STATE_FLAGSHIP_SCHEMES_FALLBACK = {
  UP_BR: { code: 'UP_BR_TUBEWELL_SUB', badge: '100% मुफ्त नलकूप बिजली + इनपुट अनुदान', titleHi: 'उ.प्र. निःशुल्क निजी नलकूप बिजली एवं बिहार कृषि इनपुट अनुदान', descHi: 'उत्तर प्रदेश में निजी कृषि नलकूपों को 100% मुफ्त बिजली तथा बिहार में कृषि इनपुट अनुदान (₹6,800–₹13,500/हेक्टेयर) व ई-गन्ना पर्ची भुगतान।', annualBenefitInr: 12000, actionLabelHi: 'आवेदन कहाँ करें' },
  MP: { code: 'MP_KISAN_KALYAN', badge: 'अतिरिक्त ₹6,000/वर्ष', titleHi: 'मुख्यमंत्री किसान कल्याण योजना (मध्य प्रदेश)', descHi: 'मध्य प्रदेश सरकार द्वारा PM-KISAN के अतिरिक्त ₹6,000/वर्ष (कुल ₹12,000/वर्ष DBT) एवं ई-कृषि यंत्र 50% अनुदान।', annualBenefitInr: 6000, actionLabelHi: 'आवेदन कहाँ करें' },
  PB_HR: { code: 'PB_HR_DSR_SUB', badge: '₹1,500–₹7,000/एकड़ प्रोत्साहन', titleHi: 'धान सीधी बुवाई (DSR) एवं मेरा पानी-मेरी विरासत प्रोत्साहन', descHi: 'पंजाब में DSR पर ₹1,500/एकड़, हरियाणा में फसल विविधीकरण पर ₹7,000/एकड़ व सुपर सीडर पर 50–80% अनुदान।', annualBenefitInr: 7000, actionLabelHi: 'आवेदन कहाँ करें' },
  MH: { code: 'MH_NAMO_SHETKARI', badge: 'अतिरिक्त ₹6,000/वर्ष + महाडीबीटी', titleHi: 'नमो शेतकरी महासन्मान निधि एवं मागेल त्याला शेततळे (महाराष्ट्र)', descHi: 'महाराष्ट्र में PM-KISAN के अतिरिक्त ₹6,000/वर्ष DBT एवं ड्रिप/शेततळे पर 80% तक महाडीबीटी अनुदान।', annualBenefitInr: 6000, actionLabelHi: 'आवेदन कहाँ करें' },
  SOUTH: { code: 'SOUTH_RYTHU_BHAROSA', badge: '₹13,500–₹15,000/वर्ष सहायता', titleHi: 'रायथु भरोसा / अन्नदाता सुखीभव एवं कृषि भाग्य योजना', descHi: 'आंध्र प्रदेश व तेलंगाना में ₹13,500–₹15,000 वार्षिक कृषि निवेश सहायता एवं कर्नाटक कृषि भाग्य सिंचाई अनुदान।', annualBenefitInr: 13500, actionLabelHi: 'आवेदन कहाँ करें' },
  GJ_RJ: { code: 'GJ_RJ_SURYA_SUB', badge: '70% ड्रिप व तारबंदी अनुदान', titleHi: 'किसान सूर्योदय दिन-बिजली (गुजरात) एवं तारबंदी/डिग्गी अनुदान (राजस्थान)', descHi: 'गुजरात में दिन में सिंचाई बिजली व GGRC ड्रिप तथा राजस्थान में खेत तारबंदी पर ₹48,000 तक अनुदान।', annualBenefitInr: 15000, actionLabelHi: 'आवेदन कहाँ करें' },
  EAST: { code: 'EAST_KRISHAK_KALIA', badge: '₹10,000/वर्ष कृषक बंधु / कालिया', titleHi: 'कृषक बंधु (बंगाल) एवं कालिया / समृद्ध कृषक योजना (ओडिशा)', descHi: 'बंगाल में ₹10,000/एकड़ वार्षिक सहायता + निःशुल्क बीमा तथा ओडिशा में धान ₹3,100/क्विंटल बोनस खरीद।', annualBenefitInr: 10000, actionLabelHi: 'आवेदन कहाँ करें' },
  HILLS: { code: 'HILLS_ANTIHAIL_SUB', badge: '80% एंटी-हेल नेट व बेस प्राइस', titleHi: 'हिमाचल 80% एंटी-हेल नेट अनुदान एवं केरल सुभिक्षा मिशन', descHi: 'हिमाचल में ओलावृष्टि रोधी एंटी-हेल नेट पर 80% सब्सिडी तथा केरल में सब्जियों पर आधार मूल्य सुरक्षा।', annualBenefitInr: 18000, actionLabelHi: 'आवेदन कहाँ करें' }
};

// The farmer's own state only: grouped regions showed e.g. Telangana schemes in Tamil Nadu.
// States without a verified entry get a generic pointer, with no amount claimed.
function stScheme(titleHi, descHi, badge) {
  // No amounts: they change every budget — the farmer confirms the current figure and eligibility
  return { code: 'STATE_SCHEME', badge, titleHi, descHi: descHi + ' वर्तमान राशि व पात्रता ज़िला कृषि कार्यालय या CSC से पुष्टि करें।', annualBenefitInr: 0, actionLabelHi: 'आवेदन कहाँ करें' };
}
const STATE_SCHEME_BY_NAME = {
  'Madhya Pradesh': STATE_FLAGSHIP_SCHEMES_FALLBACK.MP,
  'Maharashtra': STATE_FLAGSHIP_SCHEMES_FALLBACK.MH,
  'Uttar Pradesh': stScheme('निजी नलकूप निःशुल्क बिजली योजना (उत्तर प्रदेश)', 'किसानों के निजी नलकूप के बिजली बिल में राहत।', 'बिजली राहत'),
  'Bihar': stScheme('कृषि इनपुट अनुदान योजना (बिहार)', 'बाढ़, सूखा या ओलावृष्टि से फसल नुकसान पर इनपुट अनुदान।', 'फसल नुकसान सहायता'),
  'Punjab': stScheme('धान की सीधी बुवाई (DSR) प्रोत्साहन (पंजाब)', 'पानी बचाने वाली सीधी बुवाई पर प्रति एकड़ प्रोत्साहन।', 'DSR प्रोत्साहन'),
  'Haryana': stScheme('मेरा पानी – मेरी विरासत (हरियाणा)', 'धान की जगह कम पानी वाली फसल लेने पर प्रति एकड़ प्रोत्साहन।', 'फसल विविधीकरण'),
  'Telangana': stScheme('रायथु भरोसा (तेलंगाना)', 'प्रति एकड़ वार्षिक कृषि निवेश सहायता।', 'निवेश सहायता'),
  'Andhra Pradesh': stScheme('अन्नदाता सुखीभव (आंध्र प्रदेश)', 'किसान परिवारों को वार्षिक निवेश सहायता।', 'निवेश सहायता'),
  'Karnataka': stScheme('कृषि भाग्य योजना (कर्नाटक)', 'वर्षा-आधारित खेती के लिए खेत-तालाब व सिंचाई अनुदान।', 'खेत-तालाब अनुदान'),
  'Gujarat': stScheme('किसान सूर्योदय योजना (गुजरात)', 'सिंचाई के लिए दिन में बिजली।', 'दिन में बिजली'),
  'Rajasthan': stScheme('तारबंदी अनुदान योजना (राजस्थान)', 'खेत की तारबंदी पर अनुदान।', 'तारबंदी अनुदान'),
  'West Bengal': stScheme('कृषक बंधु (पश्चिम बंगाल)', 'किसानों को वार्षिक वित्तीय सहायता व मृत्यु पर परिवार को सहायता।', 'वार्षिक सहायता'),
  'Himachal Pradesh': stScheme('एंटी-हेल नेट अनुदान (हिमाचल प्रदेश)', 'ओलावृष्टि से बचाव की जाली पर अनुदान।', 'ओला सुरक्षा'),
  'Chhattisgarh': stScheme('कृषक उन्नति योजना (छत्तीसगढ़)', 'धान बेचने वाले किसानों को आदान सहायता।', 'आदान सहायता')
};
function flagshipFor(ctx) {
  const st = ctx.exactState || '';
  if (STATE_SCHEME_BY_NAME[st]) return STATE_SCHEME_BY_NAME[st];
  return { code: 'STATE_DEPT', badge: 'राज्य योजना', titleHi: `${ctx.stateLabelHi || 'आपके राज्य'} — राज्य कृषि विभाग की योजनाएं`, descHi: 'राज्य की चालू योजना, अनुदान व आवेदन की सही जानकारी ज़िला कृषि कार्यालय, नज़दीकी CSC या किसान कॉल सेंटर 1800-180-1551 से लें।', annualBenefitInr: 0, actionLabelHi: 'आवेदन कहाँ करें' };
}

// Central schemes: only what holds for every farmer. Loan limits and insurance cover are set by the
// bank and the notified crop, so the app never works out a rupee figure for the farmer.
const CENTRAL_SCHEMES = [
  { code: 'PM_KISAN', badge: '₹6,000 हर साल', titleHi: 'प्रधानमंत्री किसान सम्मान निधि (PM-KISAN)', descHi: 'भूमिधारक किसान परिवार को ₹2,000 की 3 किस्तें सीधे बैंक खाते में।', docsHi: 'आधार, खतौनी, बैंक पासबुक',
    stepsHi: ['सरकारी वेबसाइट पर "New Farmer Registration" खोलें, या नज़दीकी CSC जाएं।', 'आधार से e-KYC पूरा करें। इसके बिना किस्त रुक जाती है।', 'किस्त की स्थिति वेबसाइट पर "Know Your Status" में देखें।'], url: 'https://pmkisan.gov.in', tel: '155261' },
  { code: 'KCC_4PCT_CREDIT', badge: '4% ब्याज', titleHi: 'किसान क्रेडिट कार्ड (KCC)', descHi: 'खेती के खर्च के लिए बैंक ऋण। समय पर चुकाने पर ब्याज 4% पड़ता है। कितना ऋण मिलेगा, यह बैंक आपकी ज़मीन और फसल देखकर तय करता है।', docsHi: 'आधार, खतौनी, फोटो, बैंक पासबुक',
    stepsHi: ['जिस बैंक में खाता है, वहाँ KCC का फ़ॉर्म माँगें। PM-KISAN वाले किसानों के लिए एक पन्ने का फ़ॉर्म है।', 'खतौनी और बोई फसल की जानकारी साथ लगाएं।', 'चुकाने की तारीख लिख लें। देर होने पर 4% की छूट नहीं मिलती।'], url: 'https://www.jansamarth.in', tel: '' },
  { code: 'PMFBY_CROP_INSURANCE', badge: '2% / 1.5% प्रीमियम', titleHi: 'प्रधानमंत्री फसल बीमा योजना (PMFBY)', descHi: 'किसान का हिस्सा खरीफ में 2%, रबी में 1.5% और बागवानी व नकदी फसल में 5%। बीमा राशि ज़िले और फसल के हिसाब से तय होती है।', docsHi: 'आधार, खतौनी, बुवाई प्रमाण, बैंक पासबुक',
    stepsHi: ['बुवाई के मौसम में बैंक, CSC या सरकारी वेबसाइट से बीमा करवाएं। आखिरी तारीख निकलने पर बीमा नहीं होता।', 'नुकसान होने पर 72 घंटे के भीतर 14447 पर बताएं और शिकायत नंबर लिख लें।', 'खेत की फोटो तारीख के साथ रखें।'], url: 'https://pmfby.gov.in', tel: '14447' },
  { code: 'PM_KUSUM_SOLAR', badge: 'सोलर पंप अनुदान', titleHi: 'पीएम-कुसुम सोलर पंप (PM-KUSUM)', descHi: 'सोलर पंप पर केंद्र और राज्य का अनुदान। अनुदान का हिस्सा और पंप की कीमत हर राज्य में अलग है।', docsHi: 'आधार, खतौनी, बैंक पासबुक',
    stepsHi: ['सरकारी वेबसाइट पर अपने राज्य की एजेंसी का लिंक खोलें।', 'नकली वेबसाइटों से बचें: पैसा केवल राज्य एजेंसी के बताए तरीके से दें।'], url: 'https://pmkusum.mnre.gov.in', tel: '' }
];
function loadGovernmentSchemes() {
  const ctx = window.getFarmerContext();
  const st = Object.assign({ docsHi: 'आधार, खतौनी, बैंक पासबुक', stepsHi: ['ज़िला कृषि कार्यालय या नज़दीकी CSC से पूछें कि योजना अभी चालू है या नहीं।', 'पात्रता और इस साल की राशि वहीं से पक्की करें।'], url: '', tel: '18001801551' }, flagshipFor(ctx));
  lastSchemesPayload = { schemes: [st].concat(CENTRAL_SCHEMES) };
  renderGovernmentSchemes(lastSchemesPayload);
}

function schemeKind(code, title) {
  const s = `${code || ''} ${title || ''}`.toUpperCase();
  if (/KCC|क्रेडिट/.test(s)) return { icon: 'fa-credit-card', cls: 'k-credit' };
  if (/PMFBY|बीमा/.test(s)) return { icon: 'fa-shield-halved', cls: 'k-shield' };
  if (/SINCH|DRIP|KUSUM|PMKSY|सिंचाई|ड्रिप|बिजली|पंप/.test(s)) return { icon: 'fa-droplet', cls: 'k-water' };
  if (/SMAM|MACHIN|यंत्र|ट्रैक्टर/.test(s)) return { icon: 'fa-tractor', cls: 'k-machine' };
  return { icon: 'fa-indian-rupee-sign', cls: '' };
}

function renderGovernmentSchemes(data) {
  const listEl = document.getElementById('schemesListContainer');
  if (!listEl || !data) return;
  listEl.innerHTML = data.schemes.map((sc) => {
    const k = schemeKind(sc.code, sc.titleHi);
    return `
        <div class="scheme-card-item">
          <div class="scheme-title-row">
            <div class="scheme-ico ${k.cls}" aria-hidden="true"><i class="fa-solid ${k.icon}"></i></div>
            <div>
              <div class="scheme-name">${sc.titleHi}</div>
              <span class="scheme-benefit-badge">${sc.badge}</span>
            </div>
          </div>
          <p class="scheme-desc">${sc.descHi}</p>
          <span class="scheme-docs"><i class="fa-regular fa-file-lines"></i> <span>${sc.docsHi}</span></span>
          <details class="scheme-how">
            <summary>आवेदन कैसे करें</summary>
            <ol>${sc.stepsHi.map((x) => `<li>${x}</li>`).join('')}</ol>
            ${sc.url ? `<a class="btn btn-primary" href="${sc.url}" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> <span>सरकारी वेबसाइट</span></a>` : ''}
            ${sc.tel ? `<a class="btn btn-secondary" href="tel:${sc.tel}"><i class="fa-solid fa-phone"></i> <span data-no-i18n>${sc.tel}</span></a>` : ''}
          </details>
        </div>`;
  }).join('');
}

// The app files no claims: it only tells the farmer how (the claim card is hidden at the owner's request)
function submitInstantPmfbyClaim() {
  const msg = 'मृदक से बीमा दावा दर्ज नहीं होता। फसल नुकसान के 72 घंटे के भीतर खुद सूचना दें: हेल्पलाइन 14447, "Crop Insurance" ऐप, pmfby.gov.in, बैंक या CSC।';
  speakHindiText(window.KrishiI18n ? window.KrishiI18n.t(msg) : msg);
  alert(window.KrishiI18n ? window.KrishiI18n.t(msg) : msg);
}

function speakSchemesSummary() {
  const T = window.KrishiI18n ? window.KrishiI18n.t : (x) => x;
  speakHindiText(((lastSchemesPayload && lastSchemesPayload.schemes) || []).map((x) => `${T(x.titleHi)}। ${T(x.descHi)}`).join(' '));
}

// Reports come only from photo checks (a typed report can't be verified): open the camera
function reportNewVillageOutbreak() {
  if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent('outbreak_report_via_photo', {});
  if (typeof switchView === 'function') switchView('viewCamera');
}

async function askMitraQuestion(queryText) {
  const input = document.getElementById('mitraQueryInput');
  if (input) { input.value = queryText; input.dataset.userEdited = '1'; }
  await submitMitraInput();
}
async function submitMitraInput() { // answers: mitra.js
  const input = document.getElementById('mitraQueryInput');
  await window.KrishiMitra.ask(input ? input.value : '');
}

function speakLastMitraAnswer() {
  speakHindiText(lastMitraSpokenText);
}

function startMitraVoiceRecognition() {
  const micBtn = document.getElementById('mitraMicBtn');
  const input = document.getElementById('mitraQueryInput');
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    // No Web Speech Recognition (e.g. Firefox, some WebViews): tell the farmer
    // honestly and let them type — never invent a question on their behalf.
    const msg = 'इस ब्राउज़र में बोलकर पूछने की सुविधा उपलब्ध नहीं है — कृपया सवाल लिखें, या कीबोर्ड के माइक से बोलकर लिखें।';
    if (window.KrishiB2C && typeof window.KrishiB2C.showToast === 'function') window.KrishiB2C.showToast(msg);
    else alert(msg);
    if (input) input.focus();
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = LANG_VOICE_MAP[currentLanguage] || 'hi-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  if (micBtn) micBtn.classList.add('listening');

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    if (input) input.value = transcript;
    submitMitraInput();
  };

  recognition.onerror = () => {
    if (micBtn) micBtn.classList.remove('listening');
  };

  recognition.onend = () => {
    if (micBtn) micBtn.classList.remove('listening');
  };

  recognition.start();
}

function speakVoiceText(text, lang = currentLanguage) {
  if (typeof window.speakInFarmerLanguage === 'function') {
    window.speakInFarmerLanguage(text, lang);
    return;
  }
}
const speakHindiText = speakVoiceText;

function updateJsonConsole(payload) {
  const pre = document.getElementById('jsonLog');
  if (pre && payload) {
    pre.textContent = JSON.stringify(payload, null, 2);
  }
}

function flipLiveCamera() {
  if (typeof flipCameraSimulation === 'function') {
    flipCameraSimulation();
  }
}

function toggleTorch() {
  const btn = document.getElementById('btnFlash');
  if (btn) btn.classList.toggle('active');
}

// ----------------------------------------------------------------------------
// MODULE 6: State-Wise Farmer Challenges & Tech Intervention Hub (viewStateMatrix)
// ----------------------------------------------------------------------------

// ============================================================================
// 19. LICENSED AGRICULTURE GRADUATE STATUTORY COMMERCE & CLINICAL ADVISORY
// ============================================================================
let currentClinicProductCategory = 'ALL';

// Offline Fallback Datasets for Edge/Offline Functionality
const OFFLINE_LICENSED_PRODUCTS = [
  {
    product_code: 'SEED-SOY-JS2034',
    category: 'CERTIFIED_SEED',
    crop_code: 'SOYBEAN',
    product_name_hi: 'प्रमाणित सोयाबीन बीज (JS 20-34) - ब्लू टैग',
    product_name_en: 'Certified Soybean Seed (JS 20-34) - Blue Tag',
    brand_or_source: 'JNKVV / MP State Seeds Dev Corp',
    composition_or_variety: 'JS 20-34 (कम वर्षा व तना मक्खी प्रतिरोधी, 85 दिन)',
    lot_number: 'MP-UJ-2026-SOY-901',
    germination_pct: 88.5,
    purity_pct: 99.2,
    unit_spec: '30 kg Bag',
    mrp_inr: 3200,
    farmer_price_inr: 2850,
    stock_quantity: 120,
    prescribed_dosage_per_acre: '25-30 किग्रा प्रति एकड़ (बीजोपचार उपरांत)',
    scientific_solution_note_hi: 'बीज विकास निगम द्वारा प्रमाणित। 88% से अधिक अंकुरण गारंटी। तना मक्खी व चारकोल रॉट प्रतिरोधी।',
    cibrc_or_fco_reg: 'Seeds Act 1966 Sec 7 / MP-SCA-8420'
  },
  {
    product_code: 'SEED-WHT-HI1544',
    category: 'CERTIFIED_SEED',
    crop_code: 'WHEAT',
    product_name_hi: 'प्रमाणित गेहूं बीज (पूर्णा HI-1544) - आधार/प्रमाणित',
    product_name_en: 'Certified Wheat Seed (HI-1544 Purna)',
    brand_or_source: 'IARI Regional Station Indore / NSC',
    composition_or_variety: 'HI-1544 Purna (मध्य भारत चपाती श्रेष्ठ, रस्ट प्रतिरोधी)',
    lot_number: 'MP-UJ-2026-WHT-410',
    germination_pct: 93.0,
    purity_pct: 99.6,
    unit_spec: '40 kg Bag',
    mrp_inr: 1800,
    farmer_price_inr: 1650,
    stock_quantity: 250,
    prescribed_dosage_per_acre: '40 किग्रा प्रति एकड़ (सिंचित मध्य मालवा)',
    scientific_solution_note_hi: 'उत्कृष्ट चमक व प्रोटीन सामग्री। भूरा व पीला रतुआ प्रतिरोधी। औसत उपज 22-25 क्विंटल/एकड़।',
    cibrc_or_fco_reg: 'Seeds Act 1966 Sec 7 / NSC-7712'
  },
  {
    product_code: 'NUT-ZN-BORON-01',
    category: 'CUSTOM_MICRONUTRIENT',
    crop_code: 'ALL',
    product_name_hi: 'चिलेटेड जिंक 12% (Zn-EDTA) + बोरॉन 20% कॉम्बो पैक',
    product_name_en: 'Chelated Zinc 12% (Zn-EDTA) + Boron 20% Chelate',
    brand_or_source: 'Krishi Graduate Custom Formulation (FCO Grade)',
    composition_or_variety: 'Zn-EDTA 12% (250g) + Disodium Octaborate Tetrahydrate 20% (250g)',
    lot_number: 'MN-2026-ZB-402',
    germination_pct: null,
    purity_pct: 99.0,
    unit_spec: '500 gm Combo',
    mrp_inr: 550,
    farmer_price_inr: 450,
    stock_quantity: 300,
    prescribed_dosage_per_acre: '1.0 ग्राम जिंक + 0.75 ग्राम बोरॉन प्रति लीटर पानी (200L/एकड़)',
    scientific_solution_note_hi: 'काली मिट्टी में जिंक लॉक-अप को 100% बायपास करता है। फूलों का झड़ना रोकता है एवं फली भराई में 18% वृद्धि।',
    cibrc_or_fco_reg: 'FCO 1985 Schedule I(f) Reg: MP-FCO-4910'
  },
  {
    product_code: 'KIT-SOY-YMV-01',
    category: 'DISEASE_SOLUTION_KIT',
    crop_code: 'SOYBEAN',
    product_name_hi: 'सोयाबीन पीला मोजेक वायरस (YMV) डॉक्टर क्योर किट',
    product_name_en: 'Soybean Yellow Mosaic Virus Vector Control Doctor Kit',
    brand_or_source: 'Dr. Vikas Agri-Clinic Tailored Curative Pack',
    composition_or_variety: 'इमिडाक्लोप्रिड 17.8% SL (100ml) + बायो-शील्ड नीम (250ml) + चिलेटेड जिंक व सूक्ष्म पोषक (250g)',
    lot_number: 'KIT-2026-SYMV-012',
    germination_pct: null,
    purity_pct: 100,
    unit_spec: '1 Complete Acre Kit',
    mrp_inr: 1050,
    farmer_price_inr: 850,
    stock_quantity: 90,
    prescribed_dosage_per_acre: '1 किट प्रति एकड़ (150-200 लीटर पानी में मिलाकर सुबह छिड़काव)',
    scientific_solution_note_hi: 'व्हाइटफ्लाई वाहक का तुरंत नियंत्रण + पत्तियों में क्लोरोफिल पुनर्जनन हेतु संपूर्ण 3-इन-1 क्लीनिकल किट।',
    cibrc_or_fco_reg: 'Approved by Registered Agronomist under FCO & CIB&RC'
  },
  {
    product_code: 'BIO-ZSB-RHIZO-01',
    category: 'BIO_FERTILIZER',
    crop_code: 'SOYBEAN',
    product_name_hi: 'जिंक सोल्यूबिलाइजिंग बायो-कल्चर (ZSB) + राइजोबियम कल्चर',
    product_name_en: 'Zinc Solubilizing Bio-Culture + Rhizobium Consortium',
    brand_or_source: 'ICAR-IISR Indore Technology Transfer / Agri-Clinic Lab',
    composition_or_variety: 'Pseudomonas striata (ZSB) + Bradyrhizobium japonicum (1x10^9 CFU/ml)',
    lot_number: 'BIO-2026-ZSB-882',
    germination_pct: null,
    purity_pct: 99.5,
    unit_spec: '1000 ml Bottle',
    mrp_inr: 450,
    farmer_price_inr: 360,
    stock_quantity: 150,
    prescribed_dosage_per_acre: '500 मिली प्रति एकड़ (ड्रिप / स्प्रे) अथवा 10 मिली/किग्रा बीज उपचार',
    scientific_solution_note_hi: 'मिट्टी में फिक्स जिंक को घुलनशील बनाकर जड़ों को उपलब्ध कराता है। रासायनिक जिंक पर निर्भरता 40% कम करता है।',
    cibrc_or_fco_reg: 'FCO 1985 Biofertilizer Specs Cl. 28B'
  },
  {
    product_code: 'BIO-TRICHO-WP-01',
    category: 'BIO_PESTICIDE',
    crop_code: 'ALL',
    product_name_hi: 'ट्राइकोडर्मा विरिडी 1% WP (बायो-फंगीसाइड)',
    product_name_en: 'Trichoderma viride 1% WP Bio-Fungicide',
    brand_or_source: 'IIHR Formula / CIB&RC Licensed',
    composition_or_variety: 'Trichoderma viride strain 2x10^8 cfu/gm',
    lot_number: 'TRI-2026-WP-312',
    germination_pct: null,
    purity_pct: 98.5,
    unit_spec: '1 kg Foil Pack',
    mrp_inr: 280,
    farmer_price_inr: 220,
    stock_quantity: 200,
    prescribed_dosage_per_acre: '1-2 किग्रा/एकड़ गोबर खाद के साथ अथवा 5 ग्राम/ली पानी छिड़काव',
    scientific_solution_note_hi: 'जड़ सड़न, उकठा (Wilt) और कॉलर रॉट के विरुद्ध 100% जैविक सुरक्षा। जड़ तंत्र को मजबूत करता है।',
    cibrc_or_fco_reg: 'Insecticides Act 1968 / CIB-CIR-9921'
  }
];

// 19.4 Load Certified Products Catalog
async function loadClinicProducts(category = 'ALL') {
  const listEl = document.getElementById('clinicProductList');
  if (!listEl) return;

  let products = [];
  try {
    const res = await fetch(`${API_BASE}/graduate/products?category=${encodeURIComponent(category)}`);
    const data = await res.json();
    products = data.products || [];
  } catch (err) {
    products = OFFLINE_LICENSED_PRODUCTS.filter(p => category === 'ALL' || p.category === category);
  }

  if (products.length === 0) {
    products = OFFLINE_LICENSED_PRODUCTS.filter(p => category === 'ALL' || p.category === category);
  }

  listEl.innerHTML = products.map(p => {
    let catBadgeClass = 'seed';
    let catBadgeText = t('catSeed', 'प्रमाणित बीज (Certified Seed)');
    if (p.category === 'CUSTOM_MICRONUTRIENT') {
      catBadgeClass = 'nutrient';
      catBadgeText = t('catMicro', 'कस्टम पोषक तत्व (FCO Chelate)');
    } else if (p.category === 'DISEASE_SOLUTION_KIT') {
      catBadgeClass = 'kit';
      catBadgeText = t('catKit', 'डॉक्टर क्योर किट (Curative Pack)');
    } else if (p.category === 'BIO_FERTILIZER') {
      catBadgeClass = 'bio';
      catBadgeText = t('catBioFert', 'बायो-फर्टिलाइजर (ICAR Tech)');
    } else if (p.category === 'BIO_PESTICIDE') {
      catBadgeClass = 'bio';
      catBadgeText = t('catBioPest', 'बायो-पेस्टीसाइड');
    }

    const prodName = (currentLanguage === 'en' && p.product_name_en) ? p.product_name_en : p.product_name_hi;
    const lotLabel = currentLanguage === 'en' ? 'Lot:' : 'लॉट:';
    const germLabel = currentLanguage === 'en' ? 'Germination:' : 'अंकुरण:';
    const purityLabel = currentLanguage === 'en' ? 'Purity:' : 'शुद्धता:';
    const usageLabel = currentLanguage === 'en' ? 'Dosage:' : 'अनुशंसित प्रयोग:';
    const perLabel = currentLanguage === 'en' ? 'per' : 'प्रति';
    const orderLabel = currentLanguage === 'en' ? 'Order' : 'ऑर्डर करें';

    return `
      <div class="agri-product-card">
        <div class="prod-card-top">
          <div class="prod-title-group">
            <span class="prod-badge ${catBadgeClass}">${catBadgeText}</span>
            <h5>${prodName}</h5>
            <p class="prod-variety">${p.composition_or_variety}</p>
          </div>
        </div>

        <div class="prod-meta-tags">
          <span class="lot-pill">${lotLabel} ${p.lot_number}</span>
          ${p.germination_pct ? `<span class="quality-pill"><i class="fa-solid fa-check"></i> ${germLabel} ${p.germination_pct}%</span>` : ''}
          ${p.purity_pct ? `<span class="quality-pill">${purityLabel} ${p.purity_pct}%</span>` : ''}
          <span class="lot-pill">${p.unit_spec}</span>
        </div>

        <div class="prod-solution-note">
          <strong>${usageLabel}</strong> ${p.prescribed_dosage_per_acre}
          <br><small style="color:#64748b;">${p.scientific_solution_note_hi}</small>
        </div>

        <div class="prod-bottom-row">
          <div class="prod-pricing">
            <span class="prod-mrp">MRP: ₹${p.mrp_inr}</span>
            <span class="prod-farmer-price">₹${p.farmer_price_inr}</span>
            <span class="prod-unit">${perLabel} ${p.unit_spec}</span>
          </div>
          <button class="btn-buy-prod" onclick="orderProductDirect('${p.product_code}', '${p.product_name_hi}', ${p.farmer_price_inr})">
            <i class="fa-solid fa-cart-plus"></i> ${orderLabel}
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// 19.5 Direct Catalog Order Handler (Disabled — Zero-Selling Mode)
async function orderProductDirect() {
  switchView('viewClinic');
}

// 19.7 Convert Active Diagnosis to Written Agri-Rx and Prefilled Cart (1-Click Auto-Converter)
async function convertActiveDiagnosisToRxAndCart() {
  switchView('viewClinic');
  if (typeof window.renderSelfReliantGuidanceHub === 'function') {
    window.renderSelfReliantGuidanceHub();
  }
}

// ============================================================================
// 20. PAST CROP SEARCHES & DIAGNOSTIC HISTORY CONTROLLER
// ============================================================================
let allDiagnosisHistory = [];
let currentHistoryCropFilter = 'ALL';
let currentHistorySearchQuery = '';

// 20.1 Load Diagnosis & Crop Search History (Scoped Per Logged-In Customer & Selected Crop)
function getCustomerHistoryStorageKey() {
  const uid = (typeof window.getFarmerContext === 'function' && window.getFarmerContext()?.uid) || 'default';
  return `agriscan_search_history_${uid}`;
}

async function loadDiagnosisHistory() {
  const ctx = typeof window.getFarmerContext === 'function'
    ? window.getFarmerContext()
    : { uid: 'default', crop: 'WHEAT', areaAcres: 3.5 };

  let localItems = [];
  try {
    const stored = localStorage.getItem(getCustomerHistoryStorageKey());
    if (stored) localItems = JSON.parse(stored);
  } catch (e) {}

  // Only real scans are listed — no starter or sample entries
  const map = new Map();
  localItems.forEach(d => map.set(d.id, d));

  allDiagnosisHistory = Array.from(map.values()).sort((a, b) => new Date(b.date) - new Date(a.date));

  renderRecentDiagnosesList();
  renderSearchHistoryScreen();
}

// Full phone storage must never lose the results: older photos go first, then the oldest entries
function saveHistoryToPhone() {
  allDiagnosisHistory = allDiagnosisHistory.slice(0, 100);
  for (let keep = 40; ; keep = Math.floor(keep / 2)) {
    const list = allDiagnosisHistory.map((d, i) => (i < keep || !d.imageUrl ? d : Object.assign({}, d, { imageUrl: '' })));
    try { localStorage.setItem(getCustomerHistoryStorageKey(), JSON.stringify(list)); return; } catch (e) { if (!keep) return; }
  }
}
// Small copy of the photo for the history list (the full photo filled the phone's storage after a few scans)
function historyThumb(img, max) {
  try {
    if (!img || !img.naturalWidth || img.classList.contains('hidden')) return '';
    const k = Math.min(1, (max || 320) / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.7);
  } catch (e) { return ''; }
}

// 20.2 Save New Diagnosis to History
function saveDiagnosisToHistory(item) {
  if (!item || !item.id) return;
  allDiagnosisHistory = [item, ...allDiagnosisHistory.filter(d => d.id !== item.id && !String(d.id).startsWith('diag-starter-'))];
  saveHistoryToPhone();
  if (window.KrishiBackup) window.KrishiBackup.touch();
  renderRecentDiagnosesList();
  renderSearchHistoryScreen();
}

// 20.3 Render Recent Diagnoses on Home Screen
function renderRecentDiagnosesList() {
  const container = document.getElementById('recentDiagnosesList');
  if (!container) return;

  const topItems = allDiagnosisHistory.slice(0, 4);
  if (topItems.length === 0) {
    container.innerHTML = `
      <div class="empty-history-box" style="padding:12px;">
        <p style="font-size:var(--t-xs); color:#64748b; margin:0;">कोई पूर्व जांच इतिहास नहीं मिला। नए पौधे की जांच करें।</p>
      </div>
    `;
    return;
  }

  container.innerHTML = topItems.map(item => `
    <div class="history-item-row" onclick="viewPastDiagnosis('${item.id}')" title="पर्चा व समाधान देखें">
      <div class="history-thumb">
        <img src="${item.imageUrl}" alt="${item.cropName}" onerror="this.src='icons/icon-192.png'">
      </div>
      <div class="history-details">
        <h6>${item.cropName || item.cropSpecies}</h6>
        <p>${item.diseaseTitle} • <strong class="text-green">${item.confidence || ''}</strong></p>
        <span style="font-size:var(--t-2xs); color:#94a3b8;"><i class="fa-regular fa-clock"></i> ${formatHistoryDate(item.date)}</span>
      </div>
      <span class="badge-rx-step">पर्चा देखें</span>
    </div>
  `).join('');
}

// 20.4 Render Dedicated Search History Screen
function renderSearchHistoryScreen() {
  const container = document.getElementById('fullSearchHistoryList');
  const countEl = document.getElementById('historyTotalCount');
  const activeCropsEl = document.getElementById('historyActiveCropsCount');
  const avgAccEl = document.getElementById('historyAvgAccuracy');
  if (!container) return;

  let filtered = allDiagnosisHistory;

  // Filter by crop
  if (currentHistoryCropFilter !== 'ALL') {
    filtered = filtered.filter(d => (d.cropSpecies || '').toUpperCase() === currentHistoryCropFilter.toUpperCase());
  }

  // Filter by search query
  if (currentHistorySearchQuery && currentHistorySearchQuery.trim() !== '') {
    const q = currentHistorySearchQuery.trim().toLowerCase();
    filtered = filtered.filter(d => 
      (d.cropName || '').toLowerCase().includes(q) ||
      (d.diseaseTitle || '').toLowerCase().includes(q) ||
      (d.cropSpecies || '').toLowerCase().includes(q) ||
      (d.scientificName || '').toLowerCase().includes(q)
    );
  }

  // Update metrics
  if (countEl) countEl.innerText = allDiagnosisHistory.length;
  if (activeCropsEl) {
    const uniqueCrops = new Set(allDiagnosisHistory.map(d => d.cropSpecies || 'SOYBEAN'));
    activeCropsEl.innerText = uniqueCrops.size;
  }
  if (avgAccEl) {
    const scored = allDiagnosisHistory.filter(d => typeof d.accuracyPct === 'number' && d.accuracyPct > 0);
    avgAccEl.innerText = scored.length ? `${Math.round(scored.reduce((acc, d) => acc + d.accuracyPct, 0) / scored.length)}%` : '—';
  }

  if (filtered.length === 0) {
    const emptyTitle = currentLanguage === 'en' ? 'No scan records found' : 'कोई जांच रिकॉर्ड नहीं मिला';
    const emptyDesc = currentLanguage === 'en' ? 'No past scan history for selected crop or query.' : 'आपके द्वारा खोजी गई फसल या रोग का कोई पिछला इतिहास नहीं है।';
    const emptyBtn = currentLanguage === 'en' ? '+ Scan New Crop' : '+ नई फसल स्कैन करें';
    container.innerHTML = `
      <div class="empty-history-box">
        <i class="fa-solid fa-seedling"></i>
        <h6>${emptyTitle}</h6>
        <p>${emptyDesc}</p>
        <button class="btn btn-outline btn-sm" onclick="openCameraView('photo')">${emptyBtn}</button>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(item => `
    <div class="diagnosis-history-card">
      <div class="dhc-top">
        <img src="${item.imageUrl}" alt="${item.cropName}" class="dhc-thumb" onerror="this.src='icons/icon-192.png'">
        <div class="dhc-body">
          <div class="dhc-badge-row">
            <span class="dhc-crop-tag">${item.cropName || item.cropSpecies}</span>
            <span class="dhc-time"><i class="fa-regular fa-calendar"></i> ${formatHistoryDate(item.date)}</span>
          </div>
          <h5 class="dhc-title">${item.diseaseTitle}</h5>
          ${item.scientificName ? `<p class="dhc-scientific">${item.scientificName}</p>` : ''}
        </div>
      </div>

      ${item.symptoms ? `<div class="dhc-symptoms"><strong>लक्षण:</strong> ${item.symptoms}</div>` : ''}

      <div class="dhc-footer">
        <span class="dhc-accuracy-tag">
          <i class="fa-solid fa-circle-check"></i> ${item.confidence || ''}
        </span>
        <button class="btn-view-rx-pill" onclick="viewPastDiagnosis('${item.id}')">
          <i class="fa-solid fa-file-prescription"></i> ${t('viewRxBtn', 'पर्चा व किट देखें')}
        </button>
      </div>
    </div>
  `).join('');
}

// 20.5 Open Past Diagnosis Prescription View
function viewPastDiagnosis(diagId) {
  const item = allDiagnosisHistory.find(d => d.id === diagId);
  if (!item) return;

  currentCrop = item.cropSpecies || 'SOYBEAN';
  selectedCropCode = item.cropSpecies || 'SOYBEAN';

  if (item.report) {
    item.report.saved = true; // the acre slider must keep this scan's own doses
    renderDynamicRecommendation(item.report);
    try {
      if (window.KrishiOutbreaks) window.KrishiOutbreaks.noteOnResult(null);
      if (window.KrishiSprayDiary) window.KrishiSprayDiary.offerFromResult({ crop: item.cropSpecies, local: { code: 'SAVED', nameHi: item.diseaseTitle } });
    } catch (e) {}
  } else {
    renderDynamicRecommendation({
      crop: item.cropName,
      diseaseTitle: item.diseaseTitle,
      scientificName: item.scientificName,
      confidence: item.confidence
    });
  }

  switchNav('viewRecommendation', null);
}

// 20.6 Crop Filter for History
function filterHistoryByCrop(cropCode, chipBtn) {
  currentHistoryCropFilter = cropCode;
  const container = document.getElementById('historyCropFilterChips');
  if (container) {
    container.querySelectorAll('.crop-chip').forEach(c => c.classList.remove('active'));
  }
  if (chipBtn) chipBtn.classList.add('active');
  renderSearchHistoryScreen();
}

// 20.7 Search Query Filter for History
function filterHistoryItems() {
  const input = document.getElementById('historySearchInput');
  currentHistorySearchQuery = input ? input.value : '';
  renderSearchHistoryScreen();
}

// 20.8 Manual Refresh Handler
function refreshDiagnosisHistory(showToast = false) {
  loadDiagnosisHistory();
  if (showToast) {
    alert('🔄 फसल जांच इतिहास सफलतापूर्वक रीफ्रेश किया गया!');
  }
}

// 20.9 Indian Localized Date Formatter
function formatHistoryDate(dateStr) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr || 'हाल ही में';
    const day = d.getDate();
    const months = ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    const month = months[d.getMonth()];
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${day} ${month}, ${hours}:${mins}`;
  } catch (e) {
    return dateStr || 'हाल ही में';
  }
}





