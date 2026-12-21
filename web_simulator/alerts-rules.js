// ============================================================================
// MRIDAK — CROP WEATHER ALERT RULES
// Shared by the Alerts screen (alerts.js), the service worker (sw.js) and the
// Android background check (CropAlertWorker.kt runs this same file), so a farmer
// gets the same alert everywhere. No network, no DOM: pure functions.
//
// In:  the farmer's crops and district, Open-Meteo forecast for that place, and
//      the official warnings in force (/api/warnings, from NDMA SACHET / IMD).
// Out: one alert per danger and crop group — only for crops the farmer grows and
//      that are in the field now — each in four short parts:
//      cause → effect on the crop → what the farmer loses → what to do.
//
// Limits: IMD warning categories (heat ≥ 40 °C, heavy rain ≥ 64.5 mm/day, very
// heavy ≥ 115.6, cold day: max ≤ 16 °C with min ≤ 10 °C in the plains, dense fog),
// frost risk ≤ 4 °C, gusts ≥ 50 km/h, thunderstorm / hail weather codes.
// Late blight: hours from CPRI's JHULSACAST model for Punjab (within 7 days,
// ≥ 90 h with humidity ≥ 85 % and ≥ 115 h at 7.2–26.6 °C), run on forecast hours.
// Texts are whole fixed sentences ({0} = a number) so the language packs can
// translate them; name no medicine and no dose here.
// ============================================================================
(function (root) {
  'use strict';

  function set(s) { var o = {}; s.split(/\s+/).forEach(function (c) { o[c] = 1; }); return o; }
  function join() { var o = {}; [].forEach.call(arguments, function (a) { Object.keys(a).forEach(function (k) { o[k] = 1; }); }); return o; }
  var POTATO = set('POTATO');
  var FRUIT_VEG = set('TOMATO CHILLI BRINJAL CAPSICUM');
  var VINES = set('BOTTLE_GOURD BITTER_GOURD CUCUMBER PUMPKIN WATERMELON MUSKMELON MUSKMELON_VEG_ZAID OKRA FRENCH_BEAN COWPEA');
  var MUSTARD = set('MUSTARD');
  var RABI_PULSE = set('CHICKPEA LENTIL FIELD_PEA');
  var PULSE = join(RABI_PULSE, set('RAJMA PIGEONPEA'));
  var SEED = set('LINSEED CUMIN CORIANDER FENNEL FENUGREEK AJWAIN ISABGOL');
  var GRAIN = set('WHEAT BARLEY');
  var TALL = set('WHEAT BARLEY PADDY MAIZE SORGHUM PEARL_MILLET FINGER_MILLET SUGARCANE MUSTARD SUNFLOWER CASTOR SESAME');
  var SOFT_STEM = set('BANANA PAPAYA');
  var TREES = set('MANGO GUAVA SAPOTA LITCHI AONLA AVOCADO DRAGON_FRUIT PASSION_FRUIT JACKFRUIT CUSTARD_APPLE MANDARIN SWEET_ORANGE ACID_LIME POMEGRANATE BER APPLE GRAPES');
  var ROOTS = set('POTATO ONION GARLIC GROUNDNUT GINGER TURMERIC RADISH CARROT SWEET_POTATO TAPIOCA TARO ELEPHANT_FOOT_YAM');
  var FLOWERS = set('ROSE DAMASK_ROSE MARIGOLD TUBEROSE CHRYSANTHEMUM GLADIOLUS GERBERA CARNATION ORCHID ANTHURIUM LILIUM MOGRA CHAMELI JUHI CROSSANDRA CHINA_ASTER DAHLIA');
  // Not in the field in these months (plains): no alert for a crop that is not standing
  var RABI = join(GRAIN, MUSTARD, RABI_PULSE, SEED, set('SAFFLOWER BERSEEM'));
  var KHARIF = set('SOYBEAN KODO_MILLET LITTLE_MILLET FOXTAIL_MILLET BARNYARD_MILLET GUAR MOTHBEAN NIGER');
  function inField(crop, month, hills) {
    if (hills) return true;
    if (RABI[crop]) return month < 5 || month > 9;
    if (KHARIF[crop]) return month > 5 && month < 12;
    return true;
  }

  // kind → title, what to do, the official-warning sentence, and who it hurts:
  // [crops (null = any other crop), effect, loss]. The first group that has the crop wins.
  var KINDS = {
    frost: {
      title: 'पाला गिरने का खतरा',
      official: 'सरकारी मौसम चेतावनी: आपके ज़िले में पाला गिर सकता है।',
      act: 'शाम को हल्की सिंचाई करें। छोटे पौधों को पुआल से ढकें।',
      hurts: [
        [POTATO, 'पत्तों के अंदर का पानी जम जाता है। पत्ते काले पड़कर सूख जाते हैं।', 'आलू छोटे रह जाते हैं और पैदावार घटती है।'],
        [FRUIT_VEG, 'पत्ते, फूल और छोटे फल ठंड से जल जाते हैं।', 'फल कम लगेंगे और तुड़ाई घटेगी।'],
        [VINES, 'पत्ते और बेल ठंड से जल जाते हैं।', 'पौधे मर सकते हैं और दोबारा बोना पड़ सकता है।'],
        [join(PULSE, MUSTARD, SEED), 'फूल और कच्ची फलियाँ ठंड से मर जाती हैं।', 'दाने कम बनेंगे और पैदावार घटेगी।'],
        [set('SUGARCANE'), 'ऊपर के पत्ते और आँखें सूख जाती हैं।', 'गन्ने का वज़न और रस घटता है।'],
        [join(SOFT_STEM, TREES), 'नई कोंपलें और छोटे पौधे ठंड से जल जाते हैं।', 'छोटे पौधे मर सकते हैं और फल कम आएंगे।'],
        [FLOWERS, 'कलियाँ और पंखुड़ियाँ ठंड से जल जाती हैं।', 'फूल कम मिलेंगे और भाव घटेगा।']
      ]
    },
    cold: {
      title: 'बहुत ठंड का खतरा',
      official: 'सरकारी मौसम चेतावनी: आपके ज़िले में बहुत ठंड रह सकती है।',
      act: 'शाम को हल्की सिंचाई करें। नर्सरी और छोटे पौधों को ढकें।',
      hurts: [
        [join(POTATO, FRUIT_VEG, VINES), 'धूप और गर्मी कम मिलने से पौधा बढ़ना रोक देता है। फूल झड़ते हैं।', 'फसल देर से तैयार होगी और कम निकलेगी।'],
        [join(SOFT_STEM, TREES), 'पत्ते पीले पड़ते हैं और नई कोंपल नहीं निकलती।', 'फल छोटे रहेंगे और देर से आएंगे।'],
        [set('PADDY'), 'धान की छोटी पौध पीली पड़ती है और बढ़ती नहीं।', 'रोपाई में देर होगी।'],
        [set('BERSEEM'), 'चारा धीरे बढ़ता है।', 'कटाई देर से होगी और चारा कम मिलेगा।'],
        [FLOWERS, 'कलियाँ देर से खिलती हैं।', 'फूल कम मिलेंगे।']
      ]
    },
    fog: {
      title: 'कोहरा',
      official: 'सरकारी मौसम चेतावनी: आपके ज़िले में कोहरा रह सकता है।',
      act: 'सुबह खेत देखें। पत्ते पर दाग दिखे तो उसकी फोटो इस ऐप में जाँचें। कोहरे में छिड़काव न करें।',
      hurts: [
        [join(POTATO, set('TOMATO')), 'पत्ते देर तक गीले रहते हैं। गीले पत्तों पर झुलसा रोग जल्दी लगता है।', 'झुलसा लग गया तो कुछ ही दिनों में पूरा खेत खराब हो सकता है।'],
        [MUSTARD, 'ठंड और नमी में सरसों पर माहू कीड़ा और सफेद रतुआ रोग बढ़ते हैं।', 'फलियाँ और दाने कम बनेंगे। तेल भी कम निकलेगा।'],
        [GRAIN, 'पत्ते देर तक गीले रहते हैं। ठंड और नमी में रतुआ रोग लग सकता है।', 'रतुआ लगने पर दाना पतला रहता है और पैदावार घटती है।'],
        [PULSE, 'धूप कम मिलने से फूल झड़ते हैं। नमी से फफूंद लग सकती है।', 'फलियाँ कम बनेंगी।'],
        [SEED, 'नमी से पत्तों और फूलों पर फफूंद लग सकती है।', 'दाने कम बनेंगे और उनका रंग खराब होगा।'],
        [set('ONION GARLIC'), 'पत्ते देर तक गीले रहते हैं। उन पर बैंगनी धब्बे का रोग लग सकता है।', 'पत्ते सूखेंगे और गाँठ छोटी रहेगी।']
      ]
    },
    blight: {
      title: 'झुलसा रोग का खतरा',
      act: 'रोज़ सुबह नीचे के पत्ते देखें। काले या भूरे दाग दिखें तो तुरंत फोटो जाँचें या KVK से पूछें। अभी सिंचाई कम करें।',
      hurts: [
        [POTATO, 'इस मौसम में झुलसा रोग फैलता है। पत्तों पर काले दाग बनते हैं और पत्ते गल जाते हैं।', 'कुछ ही दिनों में पूरा खेत सूख सकता है। आलू छोटे रहेंगे और सड़ेंगे।'],
        [set('TOMATO'), 'इस मौसम में झुलसा रोग फैलता है। पत्तों और फलों पर काले-भूरे दाग बनते हैं।', 'फल सड़ जाते हैं और मंडी में नहीं बिकते।']
      ]
    },
    heat: {
      title: 'तेज़ गर्मी और लू',
      official: 'सरकारी मौसम चेतावनी: आपके ज़िले में लू चल सकती है।',
      act: 'शाम को हल्की सिंचाई करें। दोपहर में छिड़काव न करें और खाद न डालें। पशुओं को छाया और पानी दें।',
      hurts: [
        [GRAIN, 'गर्मी से दाना जल्दी पक जाता है और पूरा नहीं भरता।', 'दाना पतला और हल्का रहेगा। पैदावार घटेगी।'],
        [join(FRUIT_VEG, VINES), 'गर्मी से फूल झड़ते हैं और पत्ते मुरझाते हैं।', 'फल कम लगेंगे और तुड़ाई घटेगी।'],
        [join(SOFT_STEM, TREES), 'पत्ते झुलसते हैं और छोटे फल झड़ते हैं।', 'फल कम और दागी होंगे। भाव कम मिलेगा।'],
        [null, 'मिट्टी जल्दी सूखती है और पौधा मुरझाता है।', 'पौधा कमज़ोर होगा और पैदावार घट सकती है।']
      ]
    },
    rain: {
      title: 'भारी बारिश',
      official: 'सरकारी मौसम चेतावनी: आपके ज़िले में भारी बारिश हो सकती है।',
      act: 'खेत से पानी निकलने की नाली आज ही साफ करें। खाद और दवा अभी न डालें, बह जाएगी।',
      hurts: [
        [set('PADDY'), 'ज़्यादा पानी में छोटे पौधे डूबते हैं और बड़ी फसल गिर जाती है।', 'पौधे गल सकते हैं और दाना कम मिलेगा।'],
        [ROOTS, 'मिट्टी में पानी रुकता है और जड़-कंद को हवा नहीं मिलती।', 'कंद खेत में ही सड़ सकते हैं।'],
        [set('COTTON'), 'पानी रुकने से फूल और टिंडे झड़ते हैं।', 'कपास कम निकलेगी।'],
        [join(FRUIT_VEG, VINES, FLOWERS), 'फूल झड़ते हैं और जड़ में पानी भरने से पौधा मुरझाता है।', 'तुड़ाई घटेगी और पौधे मर सकते हैं।'],
        [null, 'खेत में पानी भरता है और जड़ को हवा नहीं मिलती।', 'पौधे पीले पड़ेंगे और पैदावार घट सकती है।']
      ]
    },
    harvest: {
      title: 'पकी फसल पर बारिश',
      act: 'पकी फसल काटकर सूखी जगह रखें। कटी फसल तिरपाल से ढकें।',
      hurts: [
        [set('COTTON'), 'खुली कपास भीग जाती है।', 'कपास का रंग खराब होगा और भाव कम मिलेगा।'],
        [null, 'पकी फसल भीगकर गिर जाती है। दाने में नमी भर जाती है।', 'दाना काला पड़ सकता है या अंकुरित हो सकता है। भाव कम मिलेगा।']
      ]
    },
    storm: {
      title: 'आंधी और तेज़ हवा',
      official: 'सरकारी मौसम चेतावनी: आपके ज़िले में आंधी आ सकती है।',
      act: 'अभी सिंचाई न करें, गीली मिट्टी में फसल जल्दी गिरती है। बिजली चमके तो खेत और पेड़ से दूर पक्के घर में रहें।',
      hurts: [
        [SOFT_STEM, 'तेज़ हवा से पौधा टूट जाता है या जड़ से गिर जाता है।', 'गिरे पौधे का फल नहीं बिकेगा।'],
        [TALL, 'तेज़ हवा से खड़ी फसल ज़मीन पर गिर जाती है।', 'दाना कम भरेगा और कटाई मुश्किल होगी।'],
        [TREES, 'फूल और कच्चे फल झड़ जाते हैं।', 'इस साल फल कम मिलेंगे।'],
        [null, 'तेज़ हवा से पौधे टूटते हैं और फूल झड़ते हैं।', 'पैदावार घट सकती है।']
      ]
    },
    hail: {
      title: 'ओले गिरने का खतरा',
      official: 'सरकारी मौसम चेतावनी: आपके ज़िले में ओले गिर सकते हैं।',
      act: 'पकी फसल जल्दी काटकर ढकें। नुकसान हो तो 72 घंटे के अंदर फसल बीमा नंबर 14447 पर बताएं।',
      hurts: [
        [null, 'ओलों से पत्ते फटते हैं और फूल, फल व बालियाँ टूट जाती हैं।', 'थोड़ी देर में ही बड़ा नुकसान हो सकता है।']
      ]
    }
  };
  var CAUSE = {
    frost: 'रात का तापमान {0}°C तक गिर सकता है।',
    cold: 'दिन में भी धूप कम रहेगी। सबसे ज़्यादा तापमान {0}°C रहेगा।',
    fog: 'रात और सुबह करीब {0} घंटे घना कोहरा रह सकता है।',
    blight: 'इस हफ़्ते हवा में बहुत नमी है और मौसम ठंडा है।',
    heat: 'दिन का तापमान {0}°C तक जा सकता है।',
    rain: 'एक दिन में करीब {0} मिमी बारिश हो सकती है।',
    storm: 'हवा {0} किमी प्रति घंटा तक चल सकती है।',
    thunder: 'बादल गरजने और बिजली गिरने का मौसम बन रहा है।',
    hail: 'आंधी के साथ ओले गिरने का मौसम बन रहा है।'
  };
  var LABEL = { cause: 'क्यों', effect: 'फसल पर असर', loss: 'आपका नुकसान', act: 'क्या करें', src: 'स्रोत', maybe: 'संभावना' };
  var CONF = {
    sure: 'सरकारी चेतावनी और ज़्यादातर मौसम मॉडल एक जैसा बता रहे हैं।',
    maybe: 'मौसम मॉडल अभी सरकारी चेतावनी से पूरी तरह मेल नहीं खाते। फिर भी तैयारी रखें।',
    far: 'यह 3 दिन से आगे की बात है। पास आने पर फिर जाँचेंगे।',
    model: 'मौसम मॉडल यह दिखा रहे हैं, पर मौसम विभाग (IMD) ने अभी यह चेतावनी नहीं दी है।',
    modelOnly: 'यह मौसम मॉडल का अनुमान है।',
    days: 'सबसे ज़्यादा संभावना: {0}'
  };
  var SRC = {
    imd: 'भारत मौसम विज्ञान विभाग (IMD)',
    state: 'राज्य आपदा प्रबंधन, NDMA SACHET',
    models: 'मौसम मॉडल ECMWF, GFS और ICON',
    forecast: 'Open-Meteo का मौसम अनुमान',
    blight: 'CPRI का झुलसा मॉडल और Open-Meteo का मौसम अनुमान'
  };
  // /api/warnings kinds → the kinds above
  var OFFICIAL = { frost: 'frost', coldday: 'cold', coldwave: 'cold', fog: 'fog', storm: 'storm', hail: 'hail', rain: 'rain', heat: 'heat' };
  // Crop stands ripe in these months: ordinary rain (≥ 15.6 mm) already spoils it
  var RIPE = [
    [set('WHEAT BARLEY MUSTARD CHICKPEA LENTIL CUMIN CORIANDER ISABGOL'), [3, 4]],
    [set('SOYBEAN BLACKGRAM GREENGRAM'), [9, 10]],
    [set('PADDY'), [10, 11]],
    [set('COTTON'), [10, 11, 12]]
  ];

  function fmtDay(iso) {
    var M = ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    var p = String(iso).split('-');
    return Number(p[2]) + ' ' + M[Number(p[1]) - 1];
  }
  function indiaDay(ms) { return new Date(ms + 19800000).toISOString().slice(0, 10); }
  function addDays(iso, n) { return new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10); }
  function fill(t, v) { return String(t).replace('{0}', v == null ? '' : v); }

  // "Budaun" / "Badaun", "Udham Singh Nagar" / "Udam Singh Nagar" → the same key (vowels and
  // h are dropped). Other names of a district (old, short or turned round) are listed here:
  // official name in the government list ← what GPS and pincode services call it.
  var ALIASES = 'prayagraj=allahabad;ayodhya=faizabad;thoothukudi=tuticorin;gurugram=gurgaon;nuh=mewat;belagavi=belgaum;bengaluru urban=bangalore,bengaluru,bangalore urban;' +
    'bengaluru rural=bangalore rural;mysuru=mysore;kalaburagi=gulbarga;vijayapura=bijapur;shivamogga=shimoga;ballari=bellary;narmadapuram=hoshangabad;dharashiv=osmanabad;' +
    'ahilyanagar=ahmednagar,ahmadnagar;lakhimpur kheri=kheri;sas nagar mohali=mohali,s.a.s nagar,s.a.s. nagar,sas nagar,sahibzada ajit singh nagar;24 paraganas north=north 24 parganas,north twenty four parganas;' +
    '24 paraganas south=south 24 parganas,south twenty four parganas;medinipur east=purba medinipur,east midnapore,east medinipur;medinipur west=paschim medinipur,west midnapore,west medinipur;' +
    'dinajpur dakshin=dakshin dinajpur,south dinajpur;dinajpur uttar=uttar dinajpur,north dinajpur;purba bardhaman=bardhaman,burdwan;purbi champaran=east champaran;pashchim champaran=west champaran;' +
    'east singhbhum=purbi singhbhum;west singhbhum=paschimi singhbhum,pashchimi singhbhum;east nimar=khandwa;khargone=west nimar;kachchh=kutch;panch mahals=panchmahal;y.s.r.=ysr kadapa,kadapa,cuddapah,y.s.r. kadapa;' +
    'spsr nellore=nellore,sri potti sriramulu nellore;the nilgiris=nilgiris;leh ladakh=leh;sri muktsar sahib=muktsar;shahid bhagat singh nagar=nawanshahr,sbs nagar;rupnagar=ropar;bhadohi=sant ravidas nagar;' +
    'amroha=jyotiba phule nagar;kasganj=kanshiram nagar;hathras=mahamaya nagar;ganganagar=sri ganganagar;kanpur nagar=kanpur;kabirdham=kawardha;dantewada=dakshin bastar dantewada;kanker=uttar bastar kanker;' +
    'pondicherry=puducherry;kamrup metro=kamrup metropolitan;sivasagar=sibsagar;konaseema=dr. b.r. ambedkar konaseema,dr. b. r. ambedkar konaseema;hanumakonda=warangal urban,hanamkonda;ramanagara=bengaluru south;' +
    'central=central delhi;east=east delhi;north=north delhi;north east=north east delhi;north west=north west delhi;south=south delhi;south east=south east delhi;south west=south west delhi;west=west delhi';
  var RENAMED = {};
  ALIASES.split(';').forEach(function (p) { var x = p.split('='); x[1].split(',').forEach(function (a) { RENAMED[a] = x[0]; }); });
  function placeKey(s) {
    s = String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/&/g, ' and ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/ district$/, '');
    s = (RENAMED[s] || s).replace(/[^a-z]/g, '');
    if (!s) return '';
    s = s.replace(/[sdt]h/g, function (m) { return m[0]; }).replace(/w/g, 'v').replace(/z/g, 'j').replace(/y/g, 'i');
    return (s[0] + s.slice(1).replace(/[aeiouh]/g, '')).replace(/(.)\1+/g, '$1');
  }
  function stateKey(s) { return String(s || '').toLowerCase().replace(/&/g, 'and').replace(/^the /, '').replace(/[^a-z]/g, ''); }
  // District names repeat across states (Bilaspur, Hamirpur…), so the state must match too
  function samePlace(pair, f) { return stateKey(pair[1]) === stateKey(f.stateEn) && placeKey(pair[0]) === placeKey(f.district); }

  function forecastUrl(lat, lon) {
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + Number(lat).toFixed(2) + '&longitude=' + Number(lon).toFixed(2) +
      '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max,weather_code' +
      '&hourly=relative_humidity_2m,temperature_2m,visibility&past_days=2&forecast_days=6&timezone=Asia%2FKolkata&models=best_match,' + MODELS.join(',');
  }

  // Split one danger into the farmer's crop groups → alerts. Nothing for crops it does not hurt.
  function alertsFor(hit, farm) {
    var K = KINDS[hit.kind], month = Number(hit.date.slice(5, 7)), groups = {}, out = [];
    var crops = (hit.crops || farm.crops).filter(function (c) { return inField(c, month, farm.hills); });
    crops.forEach(function (c) {
      for (var g = 0; g < K.hurts.length; g++) {
        if (K.hurts[g][0] && !K.hurts[g][0][c]) continue;
        (groups[g] = groups[g] || []).push(c);
        return;
      }
    });
    // Storm, hail, heavy rain and heat matter on any farm, even with no crop standing
    var last = K.hurts.length - 1;
    if (!crops.length && !K.hurts[last][0] && hit.kind !== 'harvest') groups[last] = [];
    Object.keys(groups).forEach(function (g) {
      var h = K.hurts[g];
      out.push({
        id: 'wx-' + hit.kind + g + '-' + hit.date, key: 'wx-' + hit.kind + g, type: 'weather', kind: hit.kind, sev: hit.sev, date: hit.date,
        titleHi: K.title, causeHi: hit.cause, causeNum: hit.num == null ? null : hit.num, effectHi: h[1], lossHi: h[2], actHi: K.act,
        crops: groups[g], official: !!hit.official,
        conf: hit.conf, confHi: hit.why || '', srcHi: hit.src, days: hit.conf === 'maybe' && hit.days.join() !== hit.date ? hit.days : []
      });
    });
    return out;
  }

  // ------------------------------------------------------------ IMD first, then the models
  // 1. Dates and dangers come from the official warning (IMD first, then the state authority).
  // 2. ECMWF, GFS and ICON are the second opinion: two of the three must show it.
  // 3. All agree → a firm alert. If not → "संभावना" and the days they share. An official
  //    warning is never dropped because the models are quiet.
  // 4. Today and the next 3 days; later only an orange or red official warning, as "संभावना".
  var MODELS = ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'], AHEAD = 3;
  // One answer holds every model as "<name>_<model>" → { daily, hourly, models: [daily, …] }
  function views(forecast) {
    var pick = function (block, m) {
      if (!block || !block.time) return null;
      var o = { time: block.time }, n = 0;
      Object.keys(block).forEach(function (k) { if (k.slice(-m.length - 1) === '_' + m) { o[k.slice(0, -m.length - 1)] = block[k]; n++; } });
      return n ? o : null;
    };
    if (!forecast) return { daily: null, hourly: null, models: [] };
    var daily = pick(forecast.daily, 'best_match') || forecast.daily || null;
    var models = MODELS.map(function (m) { return pick(forecast.daily, m); }).filter(Boolean);
    return { daily: daily, hourly: pick(forecast.hourly, 'best_match') || forecast.hourly || null, models: models.length ? models : daily ? [daily] : [], many: models.length > 1 };
  }
  function at(d, k, day) { var i = d.time.indexOf(day), v = i < 0 || !d[k] ? null : d[k][i]; return typeof v === 'number' ? v : null; }
  // Does this model back an official warning on this day? Looser than our own limits: a model
  // gives the average of a wide square, the warning is for the worst place in the district.
  function backs(d, kind, day) {
    var hi = at(d, 'temperature_2m_max', day), lo = at(d, 'temperature_2m_min', day), rain = at(d, 'precipitation_sum', day), gust = at(d, 'wind_gusts_10m_max', day), code = at(d, 'weather_code', day);
    if (hi === null && lo === null && rain === null) return null;
    if (kind === 'frost') return lo !== null && lo <= 5;
    if (kind === 'cold') return (hi !== null && hi <= 18) || (lo !== null && lo <= 6);
    if (kind === 'heat') return hi !== null && hi >= 39;
    if (kind === 'rain') return rain !== null && rain >= 35.5;
    if (kind === 'storm') return code >= 95 || (gust !== null && gust >= 40);
    if (kind === 'hail') return code >= 95;
    return null; // fog: only one of the models gives visibility
  }
  function agreed(models, kind, day) {
    var v = models.map(function (d) { return backs(d, kind, day); }).filter(function (x) { return x !== null; });
    return v.length < 2 ? null : v.filter(Boolean).length >= 2;
  }
  function isImd(w) { return w.src === 'imd' || /^imd-/.test(w.id || ''); }

  // farm = { crops: [codes], district, stateEn }; forecast = Open-Meteo answer or null;
  // warnings = the list from /api/warnings or null; now = ms
  // onlyOfficial: a pushed warning; the models then only confirm it
  function build(farm, forecast, warnings, now, onlyOfficial) {
    var today = indiaDay(now), lastDay = addDays(today, AHEAD), hits = {}, V = views(forecast);
    farm = { crops: farm.crops || [], district: farm.district || '', stateEn: farm.stateEn || '', hills: !!(forecast && forecast.elevation > 1000) };
    // say "IMD is silent" only when IMD's list for this state was read
    var silent = (warnings || []).some(function (w) { return isImd(w) && Date.parse(w.to) > now && (w.d || []).some(function (p) { return stateKey(p[1]) === stateKey(farm.stateEn); }); }) ? CONF.model : CONF.modelOnly;
    function add(kind, date, sev, cause, num, danger, crops) {
      var rank = (sev === 'high' ? 10000 : 0) + danger, old = hits[kind], days = (old ? old.days : []).concat(date);
      // the most dangerous day stands for the whole spell
      if (!old || old.rank < rank) hits[kind] = { kind: kind, date: date, sev: sev, cause: cause, num: num, rank: rank, crops: crops, days: days, conf: 'maybe', why: silent, src: V.many ? SRC.models : SRC.forecast };
      else old.days = days;
    }
    ((V.daily && V.daily.time) || []).forEach(function (day) {
      if (day < today || day > lastDay) return;
      var month = Number(day.slice(5, 7)), r = Math.round;
      // The middle value of the models that show it; nothing when only one of several does
      var vote = function (k, test) {
        var all = V.models.map(function (d) { return at(d, k, day); }).filter(function (x) { return x !== null; });
        var yes = all.filter(test).sort(function (a, b) { return a - b; }), n = yes.length;
        return n && n >= Math.min(2, all.length) ? (yes[Math.floor((n - 1) / 2)] + yes[Math.ceil((n - 1) / 2)]) / 2 : null;
      };
      var tmax = vote('temperature_2m_max', function (v) { return v >= 40; }), warm = vote('temperature_2m_max', function (v) { return v >= 34; });
      var tmin = vote('temperature_2m_min', function (v) { return v <= 4; }), rain = vote('precipitation_sum', function (v) { return v >= 64.5; });
      var wet = vote('precipitation_sum', function (v) { return v >= 15.6; }), gust = vote('wind_gusts_10m_max', function (v) { return v >= 50; });
      var thunder = vote('weather_code', function (v) { return v >= 95; });
      if (tmax !== null) add('heat', day, tmax >= 45 ? 'high' : 'medium', CAUSE.heat, r(tmax), tmax);
      else if (warm !== null && (month === 2 || month === 3)) add('heat', day, 'medium', CAUSE.heat, r(warm), warm, farm.crops.filter(function (c) { return GRAIN[c]; }));
      if (tmin !== null) add('frost', day, tmin <= 2 ? 'high' : 'medium', CAUSE.frost, r(tmin), 50 - tmin);
      var chill = vote('temperature_2m_max', function (v) { return v <= 16; });
      if (!farm.hills && chill !== null && vote('temperature_2m_min', function (v) { return v <= 10; }) !== null) add('cold', day, 'medium', CAUSE.cold, r(chill), 50 - chill);
      if (rain !== null) add('rain', day, rain >= 115.6 ? 'high' : 'medium', CAUSE.rain, r(rain), rain);
      if (wet !== null) {
        var ripe = farm.crops.filter(function (c) { return RIPE.some(function (x) { return x[0][c] && x[1].indexOf(month) >= 0; }); });
        if (ripe.length) add('harvest', day, 'high', CAUSE.rain, r(wet), wet, ripe);
      }
      if (thunder !== null && V.models.some(function (d) { return at(d, 'weather_code', day) >= 96; })) add('hail', day, 'high', CAUSE.hail, null, 96);
      else if (gust !== null) add('storm', day, gust >= 70 ? 'high' : 'medium', CAUSE.storm, r(gust), gust);
      else if (thunder !== null) add('storm', day, 'medium', CAUSE.thunder, null, 1);
      var foggy = 0, see = V.hourly && V.hourly.visibility;
      ((see && V.hourly.time) || []).forEach(function (t, h) { if (t.slice(0, 10) === day && typeof see[h] === 'number' && see[h] <= 500) foggy++; });
      if (foggy >= 3) { add('fog', day, 'medium', CAUSE.fog, foggy, foggy); hits.fog.src = SRC.forecast; }
    });
    var wetDay = blightDay(V.hourly, today, lastDay);
    if (wetDay) hits.blight = { kind: 'blight', date: wetDay, sev: 'high', cause: CAUSE.blight, num: null, days: [], conf: '', src: SRC.blight };

    // Official warnings for the farmer's own district replace the models' forecast of the same danger
    var told = {};
    (farm.district && farm.stateEn ? warnings || [] : []).forEach(function (w) {
      var to = Date.parse(w.to);
      if (!(to > now) || !(w.d || []).some(function (p) { return samePlace(p, farm); })) return;
      var from = indiaDay(Date.parse(w.from)), day = from < today ? today : from, far = day > lastDay;
      if (far && (w.sev !== 'high' || day > addDays(today, 4))) return;
      // a warning runs to 8:30 the next morning: that last night belongs to the day before
      var end = indiaDay(to - 8.5 * 3600000 - 1), until = indiaDay(to), days = [];
      for (var x = day; x === day || (x <= end && x <= lastDay); x = addDays(x, 1)) days.push(x);
      (w.kinds || []).forEach(function (k) {
        var kind = OFFICIAL[k];
        if (!kind) return;
        // fog warnings are graded for road travel, not for crops
        var sev = kind === 'fog' ? 'medium' : w.sev === 'high' ? 'high' : 'medium', old = told[kind], imd = isImd(w);
        var rank = (far ? 0 : 4) + (sev === 'high' ? 2 : 0) + (imd ? 1 : 0);
        if (old && old.rank > rank) return;
        if (!old || old.rank < rank) old = told[kind] = { rank: rank, sev: sev, imd: imd, far: far, days: {} };
        days.forEach(function (d) {
          var next = addDays(d, 1), ok = agreed(V.models, kind, d);
          if (ok === false && !/^(heat|cold)$/.test(kind) && next <= until && agreed(V.models, kind, next)) ok = true;
          old.days[d] = old.days[d] || ok;
        });
      });
    });
    Object.keys(told).forEach(function (kind) {
      var o = told[kind], days = Object.keys(o.days).sort(), yes = days.filter(function (d) { return o.days[d]; });
      var checked = !o.far && days.every(function (d) { return o.days[d] !== null; }), sure = checked && yes.length === days.length;
      hits[kind] = { kind: kind, date: days[0], sev: o.sev === 'high' || (hits[kind] && hits[kind].sev === 'high') ? 'high' : o.sev, cause: KINDS[kind].official, num: null, official: true,
        days: sure || o.far ? [] : yes, conf: sure ? 'sure' : checked || o.far ? 'maybe' : '', why: sure ? CONF.sure : o.far ? CONF.far : checked ? CONF.maybe : '', src: o.imd ? SRC.imd : SRC.state };
    });
    // Rain on a ripe crop is the same rain the official warning speaks of
    if (hits.harvest && hits.rain && hits.rain.official) ['date', 'official', 'days', 'conf', 'why', 'src'].forEach(function (k) { hits.harvest[k] = hits.rain[k]; });
    if (onlyOfficial) Object.keys(hits).forEach(function (k) { if (!hits[k].official) delete hits[k]; });

    var out = [], byKind = {};
    Object.keys(hits).forEach(function (k) { byKind[k] = alertsFor(hits[k], farm); });
    // The same crop does not need two cards for one trouble: the first of each pair wins
    [['blight', 'fog'], ['frost', 'cold'], ['harvest', 'rain'], ['hail', 'storm']].forEach(function (p) {
      var told = {}, any = byKind[p[0]] && byKind[p[0]].length;
      if (!any || !byKind[p[1]]) return;
      byKind[p[0]].forEach(function (a) { a.crops.forEach(function (c) { told[c] = 1; }); });
      byKind[p[1]] = byKind[p[1]].filter(function (a) {
        if (!a.crops.length) return false;
        a.crops = a.crops.filter(function (c) { return !told[c]; });
        return a.crops.length;
      });
    });
    Object.keys(byKind).forEach(function (k) { out = out.concat(byKind[k]); });
    return out.sort(function (a, b) { return a.sev !== b.sev ? (a.sev === 'high' ? -1 : 1) : a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }

  // For the status line on the Alerts screen: every official warning for the district, also
  // one that does not hurt the chosen crops, and those that ended in the last 12 hours
  function official(farm, warnings, now) {
    var live = {}, ended = {};
    (farm.district && farm.stateEn ? warnings || [] : []).forEach(function (w) {
      var to = Date.parse(w.to);
      if (!(to > now - 12 * 3600000) || Date.parse(w.from) > now + 2 * 86400000 || !(w.d || []).some(function (p) { return samePlace(p, farm); })) return;
      (w.kinds || []).forEach(function (k) {
        var kind = OFFICIAL[k], into = to > now ? live : ended;
        if (kind) into[kind] = Math.max(into[kind] || 0, to);
      });
    });
    var list = function (o) { return Object.keys(o).map(function (k) { return { kind: k, titleHi: KINDS[k].title, textHi: KINDS[k].official, to: o[k] }; }); };
    Object.keys(live).forEach(function (k) { delete ended[k]; });
    return { live: list(live), ended: list(ended) };
  }
  // A source that did not answer is not an "all clear". Official warnings of this district seen in the
  // last 18 hours stay until they end by themselves, unless the source that gave them answers without them.
  // saved = [{ w: warning, at: ms }], answer = /api/warnings or null → { warnings, saved, complete }
  function keepOfficial(farm, saved, answer, now) {
    var got = (answer && answer.warnings) || [], src = (answer && answer.sources) || {}, here = {};
    var map = !!answer && src.imdStates > 0, feed = !!answer && src.sachet !== false && !answer.partial;
    var mine = got.filter(function (w) { return Date.parse(w.to) > now && (w.d || []).some(function (p) { return samePlace(p, farm); }); })
      .map(function (w) { here[w.id] = 1; return { w: w, at: now }; });
    var kept = (saved || []).filter(function (x) {
      return x && x.w && !here[x.w.id] && now - x.at < 18 * 3600000 && Date.parse(x.w.to) > now && !(/^imd-/.test(x.w.id) ? map : feed);
    });
    return { warnings: answer || kept.length ? got.concat(kept.map(function (x) { return x.w; })) : null, saved: mine.concat(kept), complete: map && feed };
  }
  // Coldest night and warmest day until 3 days from now, or null
  function outlook(forecast, now) {
    var d = views(forecast).daily, today = indiaDay(now), last = addDays(today, AHEAD), lo = [], hi = [];
    ((d && d.time) || []).forEach(function (day, i) {
      if (day < today || day > last) return;
      if (typeof d.temperature_2m_min[i] === 'number') lo.push(d.temperature_2m_min[i]);
      if (typeof d.temperature_2m_max[i] === 'number') hi.push(d.temperature_2m_max[i]);
    });
    return lo.length && hi.length ? { min: Math.round(Math.min.apply(null, lo)), max: Math.round(Math.max.apply(null, hi)) } : null;
  }

  // First day (today or later) that ends a 7-day window wet and cool enough for late blight
  function blightDay(hourly, today, last) {
    var t = (hourly && hourly.time) || [], rh = (hourly && hourly.relative_humidity_2m) || [], tc = (hourly && hourly.temperature_2m) || [];
    var wet = 0, cool = 0;
    var isWet = function (i) { return typeof rh[i] === 'number' && rh[i] >= 85 ? 1 : 0; };
    var isCool = function (i) { return typeof tc[i] === 'number' && tc[i] >= 7.2 && tc[i] <= 26.6 ? 1 : 0; };
    for (var i = 0; i < t.length; i++) {
      wet += isWet(i) - (i >= 168 ? isWet(i - 168) : 0);
      cool += isCool(i) - (i >= 168 ? isCool(i - 168) : 0);
      if (wet >= 90 && cool >= 115) { var d = t[i].slice(0, 10); d = d < today ? today : d; return d > last ? last : d; }
    }
    return null;
  }

  // ------------------------------------------------------------ phone notifications
  // Every fixed sentence, so the page can hand translations to the background check
  function texts() {
    var out = {};
    Object.keys(KINDS).forEach(function (k) {
      var K = KINDS[k];
      [K.title, K.act, K.official].forEach(function (s) { if (s) out[s] = 1; });
      K.hurts.forEach(function (h) { out[h[1]] = 1; out[h[2]] = 1; });
    });
    [CAUSE, LABEL, CONF, SRC, OUTBREAK].forEach(function (o) { Object.keys(o).forEach(function (k) { out[o[k]] = 1; }); });
    return Object.keys(out);
  }
  // ctx = { names: {CODE: name}, tr: {hindi: translated}, locale }
  function notification(a, ctx) {
    var tr = function (s) { return (ctx.tr && ctx.tr[s]) || s; };
    var names = a.crops.map(function (c) { return (ctx.names && ctx.names[c]) || ''; }).filter(Boolean);
    var show = function (iso) {
      try { if (ctx.locale && ctx.locale !== 'hi-IN') return new Date(iso + 'T12:00:00+05:30').toLocaleDateString(ctx.locale, { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }); } catch (e) {}
      return fmtDay(iso);
    };
    var rows = [[LABEL.cause, fill(tr(a.causeHi), a.causeNum)], [LABEL.effect, tr(a.effectHi)], [LABEL.loss, tr(a.lossHi)], [LABEL.act, tr(a.actHi)], [LABEL.src, tr(a.srcHi)]]
      .map(function (p) { return tr(p[0]) + ': ' + p[1]; });
    if (a.days.length) rows.splice(1, 0, fill(tr(CONF.days), a.days.map(show).join(', ')));
    return {
      id: a.key,
      title: (names.length ? names.slice(0, 3).join(', ') + ': ' : '') + tr(a.titleHi) + ' (' + (a.conf === 'maybe' ? tr(LABEL.maybe) + ', ' : '') + show(a.date) + ')',
      body: rows.join('\n')
    };
  }
  // What to put on the phone now: dangers of today and the next two days, once per danger
  // in 3 days (a 5-day cold spell is one message, not five) unless it turned serious.
  // told = { 'wx-frost0:medium': ms }. Returns { show: [alerts], told }.
  // Told as "संभावना" and now confirmed for today or tomorrow: told once more.
  // live = a new official warning: a second hailstorm tomorrow is news again, a fifth foggy day is not
  function toTell(alerts, told, now, limit, live) {
    var soon = addDays(indiaDay(now), 2), next = {}, show = [];
    Object.keys(told || {}).forEach(function (k) { if (now - told[k] < 3 * 86400000) next[k] = told[k]; });
    var heard = function (a, sev) {
      var at = next[a.key + ':' + sev];
      return at && (!live || !/^(storm|hail|rain)$/.test(a.kind) || now - at < 20 * 3600000);
    };
    alerts.forEach(function (a) {
      var confirmed = a.conf === 'sure' && next[a.key + ':maybe'] && a.date <= addDays(indiaDay(now), 1);
      if (a.date > soon || (!confirmed && (heard(a, 'high') || (a.sev !== 'high' && heard(a, 'medium'))))) return;
      if (show.length >= (limit || 2)) return;
      show.push(a);
      next[a.key + ':' + a.sev] = now;
      if (a.conf === 'maybe') next[a.key + ':maybe'] = now; else delete next[a.key + ':maybe'];
    });
    return { show: show, told: next };
  }
  // Alerts arrive day and night. From 9 pm to 6 am only a danger of today or tomorrow that the
  // farmer can still act on rings; the rest is there, without sound, when they wake.
  function ringsAtNight(a, now) { return /^(storm|hail|rain|harvest|frost)$/.test(a.kind) && a.date <= addDays(indiaDay(now), 1); }
  function isNight(now) { var h = new Date(now + 19800000).getUTCHours(); return h < 6 || h >= 21; }
  function notesFor(alerts, ctx, now) {
    return alerts.map(function (a) {
      var n = notification(a, ctx);
      if (isNight(now) && !ringsAtNight(a, now)) n.silent = true;
      return n;
    });
  }
  // One call for the service worker and the Android worker. ctx is what the page saved:
  // { on, crops, district, stateEn, names, tr, locale, told }
  function background(ctx, forecast, warnings, now) {
    if (!ctx || !ctx.on) return { notes: [], told: (ctx && ctx.told) || {} };
    var r = toTell(build(ctx, forecast, warnings, now), ctx.told, now);
    return { notes: notesFor(r.show, ctx, now), told: r.told };
  }

  // ------------------------------------------------------------ live alerts (push)
  // Every phone of a district listens to one channel. The server (mandi-api/lib/live-core.js uses
  // this same function) sends a new warning there; crops are matched here, on the phone.
  function topic(district, stateEn) {
    var d = placeKey(district), s = stateKey(stateEn);
    return d && s ? 'd1_' + s + '_' + d : '';
  }
  var OUTBREAK = { DISEASE: 'आपके ज़िले में इस फसल में रोग फैल रहा है', PEST: 'आपके ज़िले में इस फसल में कीट फैल रहा है',
    seen: '{0} किसानों की फोटो जाँच में यही समस्या मिली', act: 'आज ही अपना खेत देखें। लक्षण दिखें तो ऐप में फोटो से जाँच करें।' };
  // msg = { t: 'wx', w: '[warnings]' } or { t: 'ob', c: '{crop, name, category, farmers, id}' }.
  // forecast = Open-Meteo answer, when the phone could get it: confirms the warning or marks it "संभावना".
  // must = the browser insists on showing something: then the plain official sentence, without sound
  function live(ctx, msg, now, must, forecast) {
    var none = { notes: [], told: (ctx && ctx.told) || {} }, tr = function (s) { return (ctx.tr && ctx.tr[s]) || s; };
    if (!ctx || !msg) return none;
    if (msg.t === 'ob') {
      var c = JSON.parse(msg.c), key = 'ob-' + c.id + ':high';
      if (!ctx.outbreak || (ctx.crops || []).indexOf(c.crop) < 0 || now - (none.told[key] || 0) < 7 * 86400000) return none;
      var told = Object.assign({}, none.told), name = (ctx.names && ctx.names[c.crop]) || '';
      told[key] = now;
      return { told: told, notes: [{ id: 'ob-' + c.id, silent: isNight(now), title: (name ? name + ': ' : '') + tr(OUTBREAK[c.category] || OUTBREAK.DISEASE),
        body: (c.name ? c.name + '\n' : '') + fill(tr(OUTBREAK.seen), c.farmers) + '\n' + tr(LABEL.act) + ': ' + tr(OUTBREAK.act) }] };
    }
    if (msg.t !== 'wx' || !ctx.on) return none;
    var w = JSON.parse(msg.w), r = toTell(build(ctx, forecast || null, w, now, true), ctx.told, now, 2, true);
    var notes = notesFor(r.show, ctx, now);
    if (!notes.length && must) official(ctx, w, now).live.slice(0, 1).forEach(function (o) { notes.push({ id: 'official-' + o.kind, title: tr(o.titleHi), body: tr(o.textHi), silent: true }); });
    return { notes: notes, told: r.told };
  }

  root.MridakAlertRules = {
    topic: topic, live: live,
    build: build, keepOfficial: keepOfficial, official: official, outlook: outlook, notification: notification, toTell: toTell, background: background, texts: texts, forecastUrl: forecastUrl,
    fmtDay: fmtDay, fill: fill, LABEL: LABEL, CONF: CONF, WARNINGS_URL: 'https://mandi-api-black.vercel.app/api/warnings', placeKey: placeKey, samePlace: samePlace
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MridakAlertRules;
})(typeof self !== 'undefined' ? self : this);
