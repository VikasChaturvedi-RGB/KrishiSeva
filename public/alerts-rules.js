// ============================================================================
// MRIDAK — CROP WEATHER ALERT RULES (shared by alerts.js and the service worker)
// Input: Open-Meteo daily forecast + the farmer's crops + month. Output: alerts
// with a reason and what to do. Thresholds follow IMD warning categories and
// ICAR/AICRPAM agromet advisories (heat ≥ 40 °C, frost ≤ 4 °C, heavy rain
// ≥ 64.5 mm/day, very heavy ≥ 115.6 mm/day, strong gusts ≥ 50 km/h, thunderstorm
// / hail weather codes). No network, no DOM: pure functions.
// ============================================================================
(function (root) {
  'use strict';

  // Crops hurt most by frost / cold nights
  var FROST_SENSITIVE = /POTATO|TOMATO|CHILLI|BRINJAL|CAPSICUM|MUSTARD|CHICKPEA|LENTIL|FIELD_PEA|RAJMA|BANANA|PAPAYA|MANGO|GUAVA|SAPOTA|LITCHI|DRAGON|AVOCADO|PASSION|OKRA|GOURD|CUCUMBER|PUMPKIN|MELON|LINSEED|CORIANDER|CUMIN|FENNEL|ISABGOL|SUGARCANE|GERBERA|ANTHURIUM|ORCHID|ROSE|MARIGOLD|CHRYSANTHEMUM|TUBEROSE|GLADIOLUS/;
  // Tall / soft-stemmed crops that lodge or break in wind
  var WIND_SENSITIVE = /BANANA|SUGARCANE|MAIZE|SORGHUM|PADDY|WHEAT|PAPAYA|MANGO|COCONUT|ARECANUT|DRAGON|CASTOR|SUNFLOWER|COTTON|PIGEONPEA|GLADIOLUS/;
  var WMO_THUNDER = { 95: 'आंधी-तूफ़ान', 96: 'ओलावृष्टि के साथ आंधी', 99: 'भारी ओलावृष्टि के साथ आंधी' };

  function fmtDay(iso) {
    var M = ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
    var p = String(iso).split('-');
    return Number(p[2]) + ' ' + M[Number(p[1]) - 1];
  }
  function pick(crops, re) { return (crops || []).filter(function (c) { return re.test(c); }); }

  // daily = { time:[], temperature_2m_max:[], temperature_2m_min:[], precipitation_sum:[], wind_gusts_10m_max:[], weather_code:[] }
  function weatherAlerts(daily, crops, month, placeLabel) {
    var out = [];
    if (!daily || !daily.time) return out;
    var days = daily.time.slice(0, 5);
    var at = function (k, i) { var a = daily[k]; return a && typeof a[i] === 'number' ? a[i] : null; };
    var worst = {}; // kind → its alert; the most dangerous day replaces a milder, earlier one
    var add = function (kind, i, sev, titleHi, bodyHi, cropsHit, danger) {
      var rank = (sev === 'high' ? 10000 : 0) + (danger || 0);
      if (worst[kind] && worst[kind].rank >= rank) return;
      worst[kind] = { rank: rank, alert: {
        id: 'wx-' + kind + '-' + days[i], type: 'weather', sev: sev, date: days[i], kind: kind,
        titleHi: titleHi + ' — ' + fmtDay(days[i]) + (placeLabel ? ' (' + placeLabel + ')' : ''),
        bodyHi: bodyHi, crops: cropsHit || []
      } };
    };
    for (var i = 0; i < days.length; i++) {
      var tmax = at('temperature_2m_max', i), tmin = at('temperature_2m_min', i);
      var rain = at('precipitation_sum', i), gust = at('wind_gusts_10m_max', i), code = at('weather_code', i);

      if (tmax !== null && tmax >= 40) {
        add('heat', i, tmax >= 45 ? 'high' : 'medium', 'लू / अधिक गर्मी: ' + Math.round(tmax) + '°C',
          'शाम को हल्की सिंचाई करें, खेत में नमी बनाए रखें, मल्चिंग करें। दोपहर (11–4 बजे) में छिड़काव व खाद न डालें। पशुओं को छाया व पानी दें।', [], tmax);
      } else if (tmax !== null && tmax >= 34 && (month === 2 || month === 3) && (crops || []).indexOf('WHEAT') >= 0) {
        add('heat', i, 'medium', 'गेहूँ में दाना भराव पर गर्मी: ' + Math.round(tmax) + '°C',
          'हल्की सिंचाई करें (तेज़ हवा में नहीं); पोटैशियम नाइट्रेट (13-0-45) 1% या 0-52-34 का छिड़काव दाना भराव में मदद करता है।', ['WHEAT'], tmax);
      }
      if (tmin !== null && tmin <= 4) {
        var frostCrops = pick(crops, FROST_SENSITIVE);
        add('frost', i, tmin <= 2 ? 'high' : 'medium', (tmin <= 2 ? 'पाला गिरने की आशंका: ' : 'बहुत ठंडी रात: ') + Math.round(tmin) + '°C',
          'शाम को हल्की सिंचाई करें (नमी से पाला कम लगता है); खेत की मेड़ पर रात में धुआँ करें; नर्सरी व छोटे पौधों को पुआल/पॉलीथीन से ढकें। घुलनशील सल्फर 0.1% का छिड़काव बचाव में सहायक।', frostCrops, 50 - tmin);
      }
      if (rain !== null && rain >= 64.5) {
        add('rain', i, rain >= 115.6 ? 'high' : 'medium', (rain >= 115.6 ? 'बहुत भारी वर्षा: ' : 'भारी वर्षा: ') + Math.round(rain) + ' mm',
          'खेत से पानी निकलने की नालियाँ साफ करें; खाद व दवा का छिड़काव टालें (बह जाएगा); पकी फसल जल्दी काटकर सुरक्षित जगह रखें; मंडी ले जाने वाली उपज ढककर रखें।', [], rain);
      }
      if (WMO_THUNDER[code] || (gust !== null && gust >= 50)) {
        var windCrops = pick(crops, WIND_SENSITIVE);
        var hail = code === 96 || code === 99;
        add('storm', i, hail || (gust !== null && gust >= 70) ? 'high' : 'medium',
          (WMO_THUNDER[code] || 'तेज़ हवा') + (gust !== null ? ': हवा ' + Math.round(gust) + ' km/h तक' : ''),
          'केला, गन्ना, पपीता व सब्ज़ी की बेलों को सहारा दें; छिड़काव टालें; पकी फसल व भूसा सुरक्षित करें।' + (hail ? ' ओलावृष्टि से नुकसान हो तो 72 घंटे में फसल बीमा (PMFBY) हेल्पलाइन 14447 पर सूचना दें।' : ''), windCrops, (hail ? 1000 : 0) + (gust || 0));
      }
    }
    Object.keys(worst).forEach(function (k) { out.push(worst[k].alert); });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }

  root.MridakAlertRules = { weatherAlerts: weatherAlerts, fmtDay: fmtDay };
})(typeof self !== 'undefined' ? self : this);
