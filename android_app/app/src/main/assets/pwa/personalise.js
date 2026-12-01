// ============================================================================
// MRIDAK — PERSONALISATION
// One place that turns the farmer's profile (state, district, crops, land size,
// language) into "what matters to this farmer right now", and uses it to tailor:
//   • Home: a "For you" card (each crop's stage this month, what to do, key
//     disease, schemes for the farmer's land size, news about their crops) and
//     the order of the tool tiles (season first)
//   • News: a "For me" filter (their crops / their state)
//   • Fertilizer guide: dose plan for their own crops at the top
// Data: getFarmerContext() (google-cloud-client.js) + the crop almanac
// (data/crop-variety-almanac, loaded by area-intelligence.js). Works offline.
// No new personal data is collected.
// ============================================================================
(function () {
  'use strict';

  // Words that identify a crop in Hindi and English text (news, guides)
  var CROP_WORDS = {
    WHEAT: ['गेहूं', 'गेहूँ', 'wheat'], PADDY: ['धान', 'चावल', 'paddy', 'rice'], SOYBEAN: ['सोयाबीन', 'soybean', 'soya'],
    COTTON: ['कपास', 'cotton'], CHICKPEA: ['चना', 'chickpea', 'gram'], MUSTARD: ['सरसों', 'mustard', 'rapeseed'],
    MAIZE: ['मक्का', 'maize', 'corn'], PIGEONPEA: ['अरहर', 'तुअर', 'pigeonpea', 'pigeon pea', 'tur'], GROUNDNUT: ['मूंगफली', 'groundnut', 'peanut'],
    SUGARCANE: ['गन्ना', 'sugarcane'], POTATO: ['आलू', 'potato'], ONION: ['प्याज', 'onion'], PEARL_MILLET: ['बाजरा', 'bajra', 'pearl millet'],
    FINGER_MILLET: ['रागी', 'मंडुआ', 'ragi', 'finger millet'], GREENGRAM: ['मूंग', 'moong', 'green gram', 'greengram'],
    TOMATO: ['टमाटर', 'tomato'], CHILLI: ['मिर्च', 'chilli', 'chili'], BANANA: ['केला', 'केले', 'banana'],
    MUSKMELON_VEG_ZAID: ['खरबूजा', 'तरबूज', 'भिंडी', 'लौकी', 'melon', 'okra']
  };

  // Govt. land-holding classes (Agriculture Census): hectares
  var LAND = [
    { id: 'MARGINAL', max: 1, hi: 'सीमांत किसान', note: '1 हेक्टेयर (2.5 एकड़) तक' },
    { id: 'SMALL', max: 2, hi: 'लघु किसान', note: '1–2 हेक्टेयर (2.5–5 एकड़)' },
    { id: 'SEMI_MEDIUM', max: 4, hi: 'अर्ध-मध्यम किसान', note: '2–4 हेक्टेयर (5–10 एकड़)' },
    { id: 'MEDIUM', max: 10, hi: 'मध्यम किसान', note: '4–10 हेक्टेयर (10–25 एकड़)' },
    { id: 'LARGE', max: Infinity, hi: 'बड़े किसान', note: '10 हेक्टेयर (25 एकड़) से अधिक' }
  ];

  var SEASON_HI = { KHARIF: 'खरीफ', RABI: 'रबी', ZAID: 'जायद', PERENNIAL: 'बारहमासी' };
  var MONTH_HI = ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function firstSentence(s) { var t = String(s || ''); var i = t.search(/[।.](\s|$)/); return i > 20 ? t.slice(0, i + 1) : t; }
  function istMonth() { var n = new Date(); return new Date(n.getTime() + n.getTimezoneOffset() * 60000 + 5.5 * 3600000).getMonth() + 1; }

  function landClass(acres) {
    var ha = Number(acres || 0) / 2.471;
    for (var i = 0; i < LAND.length; i++) if (ha <= LAND[i].max) return LAND[i];
    return LAND[LAND.length - 1];
  }
  function seasonNow(m) { return m >= 6 && m <= 9 ? 'KHARIF' : (m >= 10 || m <= 2) ? 'RABI' : 'ZAID'; }

  function almanac() {
    return window.KRISHI_DATA_CROP_ALMANAC || (window.KrishiAreaIntel && window.KrishiAreaIntel._almanac) || null;
  }
  var almanacPromise = null;
  function loadAlmanac() {
    if (almanac()) return Promise.resolve(almanac());
    if (!almanacPromise) {
      var ai = window.KrishiAreaIntel;
      almanacPromise = (ai && ai.loadDatasets ? ai.loadDatasets().then(function (d) { window.KrishiAreaIntel._almanac = d.almanac; return d.almanac; }) : Promise.reject(new Error('no loader')))
        .catch(function () { almanacPromise = null; return null; });
    }
    return almanacPromise;
  }

  // ---------------------------------------------------------------- profile
  function profile() {
    var ctx = {};
    try { ctx = window.getFarmerContext ? window.getFarmerContext() : {}; } catch (e) { ctx = {}; }
    var month = istMonth();
    var crops = (ctx.crops && ctx.crops.length ? ctx.crops : [ctx.crop || 'WHEAT']).slice(0, 4);
    var stateEn = ctx.exactState || ctx.stateLabelEn || '';
    var stateHi = ctx.exactState && window.KrishiLocation && window.KrishiLocation.STATE_HI ? (window.KrishiLocation.STATE_HI[ctx.exactState] || ctx.stateLabelHi) : ctx.stateLabelHi;
    return {
      name: ctx.name || 'किसान मित्र', stateEn: stateEn, stateHi: stateHi || '', district: ctx.district || '',
      crops: crops, mainCrop: crops[0], areaAcres: ctx.areaAcres || 0, land: landClass(ctx.areaAcres),
      month: month, season: seasonNow(month), language: window.currentLanguage || 'hi', signedIn: !!(window.currentUser)
    };
  }

  function cropName(code) {
    var a = almanac(), meta = window.MRIDAK_CROP_META || {};
    if (a && a.crops[code]) return a.crops[code].cropNameHi;
    return (meta[code] && meta[code].hi) || code;
  }
  function cropIcon(code) { var meta = window.MRIDAK_CROP_META || {}; return (meta[code] && meta[code].icon) || '🌱'; }

  // "86–88", "Early (300–330)", "11–12 months" → longest duration in days
  function maxDurationDays(crop) {
    var max = 0;
    (crop.varieties || []).forEach(function (v) {
      var s = String(v.durationDays || ''), nums = (s.match(/\d+/g) || []).map(Number);
      if (!nums.length) return;
      var n = Math.max.apply(null, nums) * (/month/i.test(s) ? 30 : 1);
      if (n > max && n < 500) max = n;
    });
    return max;
  }

  // Where is this crop in its calendar this month?
  function cropStage(code, month) {
    var a = almanac();
    var crop = a && a.crops[code];
    if (!crop) return null;
    var win = a.seasonWindows || {};
    var seasons = crop.seasons || [];
    var pick = function (key) { return seasons.filter(function (s) { return win[s] && (win[s][key] || []).indexOf(month) >= 0; })[0]; };
    var s;
    if ((s = pick('sowingMonths'))) return { id: 'SOW', season: s, crop: crop };
    if ((s = pick('growingMonths'))) return { id: 'GROW', season: s, crop: crop };
    // Long crops (cotton, arhar, cane, banana…) stay in the field past the season's months:
    // in field = from first sowing month until the longest variety's duration
    for (var i = 0; i < seasons.length; i++) {
      var w = win[seasons[i]], first = w && (w.sowingMonths || [])[0];
      if (!first) continue;
      var span = Math.ceil(maxDurationDays(crop) / 30);
      var since = (month - first + 12) % 12;
      if (span && since > 0 && since <= span) return { id: 'GROW', season: seasons[i], crop: crop };
    }
    if ((s = pick('planningMonths'))) return { id: 'PLAN', season: s, crop: crop };
    return { id: 'OFF', season: seasons[0], crop: crop };
  }

  function stageHtml(code, st) {
    var c = st.crop, ag = c.agronomy || {}, dis = (ag.keyDiseases || [])[0];
    var lines = [];
    if (st.id === 'SOW') {
      lines.push('<span class="fy-stage sow">🟢 बुवाई का समय (' + esc(SEASON_HI[st.season] || st.season) + ')</span>');
      lines.push('<p>📅 ' + esc(c.sowingWindowHi) + '</p><p>🌾 बीज दर: ' + esc(c.seedRatePerAcre) + '</p>');
      if (ag.npkKgPerAcre) lines.push('<p>🧪 खाद (N:P:K kg/एकड़): ' + esc(ag.npkKgPerAcre) + '</p>');
    } else if (st.id === 'GROW') {
      lines.push('<span class="fy-stage grow">🌱 फसल खेत में (' + esc(SEASON_HI[st.season] || st.season) + ')</span>');
      if (ag.waterHi) lines.push('<p>💧 ' + esc(firstSentence(ag.waterHi)) + '</p>');
      if (dis) lines.push('<p>⚠️ नज़र रखें: <strong>' + esc(dis.nameHi) + '</strong></p>');
    } else if (st.id === 'PLAN') {
      lines.push('<span class="fy-stage plan">📋 तैयारी का समय (' + esc(SEASON_HI[st.season] || st.season) + ')</span>');
      lines.push('<p>किस्म व बीज अभी चुनें — बुवाई: ' + esc(c.sowingWindowHi) + '</p>');
    } else {
      lines.push('<span class="fy-stage off">⏳ अगला मौसम: ' + esc(SEASON_HI[st.season] || st.season || '') + '</span>');
      lines.push('<p>बुवाई: ' + esc(c.sowingWindowHi) + '</p>');
    }
    return lines.join('');
  }

  // Schemes that fit the farmer's land size (central schemes; state schemes on the Schemes screen)
  function schemesFor(p) {
    var small = p.land.id === 'MARGINAL' || p.land.id === 'SMALL';
    var out = [
      { t: 'PM-KISAN', d: 'सभी भूमिधारक किसान परिवार — ₹6,000 प्रति वर्ष, 3 किस्तों में' },
      { t: 'किसान क्रेडिट कार्ड (KCC)', d: '₹3 लाख तक फसल ऋण, समय पर चुकाने पर 4% ब्याज' },
      { t: 'PM फसल बीमा (PMFBY)', d: 'खरीफ 2%, रबी 1.5% प्रीमियम — बुवाई के मौसम में बैंक/CSC से' }
    ];
    if (small) out.push({ t: 'कृषि यंत्र अनुदान (SMAM)', d: 'लघु व सीमांत किसानों को यंत्रों पर अधिक अनुदान (अक्सर 50% तक)' });
    else out.push({ t: 'PM-KUSUM', d: 'सोलर पंप पर अनुदान — सिंचाई लागत घटाएं' });
    return out;
  }

  // ---------------------------------------------------------------- matching (news, guides)
  function wordsFor(p) {
    var w = [];
    p.crops.forEach(function (c) { (CROP_WORDS[c] || [cropName(c)]).forEach(function (x) { w.push(x); }); });
    return w;
  }
  function placeWords(p) { return [p.stateEn, p.stateHi, p.district].filter(function (x) { return x && x.length > 2; }); }
  function matcher(words) {
    if (!words.length) return function () { return false; };
    var re = new RegExp('(^|[^\\p{L}])(' + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')(?=$|[^\\p{L}\\p{M}])', 'iu');
    return function (text) { return re.test(String(text || '')); };
  }
  function newsMatch(p) {
    var crop = matcher(wordsFor(p)), place = matcher(placeWords(p));
    return function (it) { var t = (it.title || '') + ' ' + (it.summary || ''); return crop(t) || place(t); };
  }

  // ---------------------------------------------------------------- home
  function cachedNews() { try { return JSON.parse(localStorage.getItem('mridak_news_v1') || 'null'); } catch (e) { return null; } }

  function renderHome() {
    var box = $('homeForYou');
    if (!box) return;
    var p = profile();
    reorderTiles(p);
    var a = almanac();
    if (!a) { box.innerHTML = '<div class="fy-loading"><i class="fa-solid fa-circle-notch fa-spin"></i> आपके लिए सलाह तैयार हो रही है...</div>'; loadAlmanac().then(function (x) { if (x) renderHome(); else box.innerHTML = ''; }); return; }

    var cropsHtml = p.crops.slice(0, 3).map(function (code) {
      var st = cropStage(code, p.month);
      return '<div class="fy-crop">' +
        '<div class="fy-crop-head"><span class="fy-crop-name">' + cropIcon(code) + ' ' + esc(cropName(code)) + '</span></div>' +
        (st ? stageHtml(code, st) : '<p>इस फसल की विस्तृत सलाह जल्द जुड़ेगी — KVK 1800-180-1551 से पूछें।</p>') +
        '<div class="fy-actions">' +
        '<button type="button" onclick="switchView(\'viewCropFit\')"><i class="fa-solid fa-wheat-awn"></i> किस्में</button>' +
        '<button type="button" onclick="KrishiPersona.openFertFor(\'' + code + '\')"><i class="fa-solid fa-flask"></i> खाद</button>' +
        '<button type="button" onclick="openCameraView(\'photo\')"><i class="fa-solid fa-camera"></i> रोग जांच</button>' +
        '</div></div>';
    }).join('');

    var schemes = schemesFor(p).map(function (s) { return '<li><strong>' + esc(s.t) + '</strong> — ' + esc(s.d) + '</li>'; }).join('');

    var news = cachedNews(), newsHtml = '';
    if (news && Array.isArray(news.items)) {
      var m = newsMatch(p), mine = news.items.filter(m).slice(0, 2);
      if (mine.length) newsHtml = '<div class="fy-block"><h6><i class="fa-solid fa-newspaper"></i> आपकी फसल/राज्य की खबरें</h6>' + mine.map(function (it) {
        return '<a class="fy-news" href="' + esc(/^https?:\/\//.test(it.url) ? it.url : '#') + '" target="_blank" rel="noopener noreferrer"' + (it.lang === 'hi' ? '' : ' data-no-i18n') + '>' + esc(it.title) + ' <small>— ' + esc(it.source) + '</small></a>';
      }).join('') + '<button type="button" class="fy-more" onclick="KrishiPersona.openNewsMine()">मेरे लिए सभी खबरें &rarr;</button></div>';
    }

    var where = [p.district, p.stateHi].filter(Boolean).join(', ');
    box.innerHTML =
      '<div class="fy-card">' +
      '<div class="fy-head"><h5><i class="fa-solid fa-user-check"></i> आपके लिए — ' + MONTH_HI[p.month - 1] + '</h5>' +
      '<div class="fy-tags">' + (where ? '<span>📍 ' + esc(where) + '</span>' : '') +
      '<span>🧑‍🌾 ' + esc(p.land.hi) + '</span><span>🗓 ' + esc(SEASON_HI[p.season]) + ' मौसम</span></div></div>' +
      '<div class="fy-crops">' + cropsHtml + '</div>' +
      '<div class="fy-block"><h6><i class="fa-solid fa-landmark"></i> ' + esc(p.land.hi) + ' (' + esc(p.land.note) + ') के लिए योजनाएं</h6><ul class="fy-schemes">' + schemes + '</ul>' +
      '<button type="button" class="fy-more" onclick="openEcosystemView(\'viewSchemes\')">सभी योजनाएं &rarr;</button></div>' +
      newsHtml +
      '<p class="fy-edit">फसल, ज़मीन या स्थान बदलना है? <button type="button" onclick="switchView(\'viewAuth\')">मेरा खेत बदलें</button></p>' +
      '</div>';
  }

  // Season-first order for the tool tiles (the rest keep their order)
  function reorderTiles(p) {
    var grid = document.querySelector('.home-tools-grid');
    if (!grid) return;
    var stages = p.crops.map(function (c) { var s = cropStage(c, p.month); return s ? s.id : 'OFF'; });
    var first;
    if (stages.indexOf('SOW') >= 0 || stages.indexOf('PLAN') >= 0) first = ['viewCropFit', 'viewSoilAtlas', 'viewFertGuide', 'viewMandi'];
    else if (stages.indexOf('GROW') >= 0) first = ['viewCalendar', 'viewFertGuide', 'viewClinic', 'viewMandi'];
    else first = ['viewMandi', 'viewSchemes', 'viewCropFit'];
    var tiles = Array.prototype.slice.call(grid.querySelectorAll('.quick-tile'));
    if (!grid.dataset.origOrder) tiles.forEach(function (t, i) { t.dataset.origIdx = i; });
    grid.dataset.origOrder = '1';
    var rank = function (t) {
      var on = t.getAttribute('onclick') || '';
      for (var i = 0; i < first.length; i++) if (on.indexOf("'" + first[i] + "'") >= 0) return i;
      return 100 + Number(t.dataset.origIdx || 0);
    };
    tiles.sort(function (x, y) { return rank(x) - rank(y); }).forEach(function (t) { grid.appendChild(t); });
  }

  // ---------------------------------------------------------------- fertilizer guide
  function fertForYouHtml() {
    var p = profile(), a = almanac();
    if (!a) return '';
    var rows = p.crops.map(function (code) {
      var c = a.crops[code], ag = c && c.agronomy;
      if (!ag) return '';
      return '<details class="fg-foryou-crop" id="fgFor_' + code + '"' + (code === p.mainCrop ? ' open' : '') + '><summary>' + cropIcon(code) + ' ' + esc(c.cropNameHi) +
        ' <small>N:P:K ' + esc(ag.npkKgPerAcre || '') + ' kg/एकड़</small></summary>' +
        (ag.fertiliserPlanHi ? '<p>🧪 ' + esc(ag.fertiliserPlanHi) + '</p>' : '') +
        (ag.mineralsHi ? '<p>⚗️ ' + esc(ag.mineralsHi) + '</p>' : '') +
        (ag.waterHi ? '<p>💧 ' + esc(ag.waterHi) + '</p>' : '') + '</details>';
    }).join('');
    if (!rows) return '';
    return '<div class="fg-foryou"><h6><i class="fa-solid fa-user-check"></i> आपकी फसलों के लिए खाद योजना (' + esc(p.land.hi) + ', ' + esc(String(p.areaAcres)) + ' एकड़)</h6>' + rows +
      '<p class="fg-foryou-note">मात्रा सामान्य सिफारिश है — मिट्टी जांच (Soil Health Card) के अनुसार घटाएं-बढ़ाएं।</p></div>';
  }
  function mountFert() {
    var root = $('fertGuideRoot');
    if (!root) return;
    var old = $('fgForYou');
    var html = fertForYouHtml();
    if (!html) { loadAlmanac().then(function (x) { if (x && fertForYouHtml()) mountFert(); }); return; }
    if (!old) { old = document.createElement('div'); old.id = 'fgForYou'; root.insertBefore(old, root.children[1] || null); }
    old.innerHTML = html;
  }
  function openFertFor(code) {
    if (typeof switchView === 'function') switchView('viewFertGuide');
    setTimeout(function () {
      mountFert();
      var el = $('fgFor_' + code);
      if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }, 250);
  }

  function openNewsMine() {
    if (typeof switchView === 'function') switchView('viewAgriNews');
    setTimeout(function () { if (window.KrishiAgriNews) window.KrishiAgriNews.setGroup('mine'); }, 200);
  }

  // Re-render Home whenever the profile is synced
  function wrapSync() {
    var orig = window.syncAllModulesToFarmerContext;
    if (typeof orig !== 'function' || orig._persona) return;
    var wrapped = function () { var r = orig.apply(this, arguments); try { renderHome(); } catch (e) {} return r; };
    wrapped._persona = true;
    window.syncAllModulesToFarmerContext = wrapped;
  }

  window.KrishiPersona = {
    profile: profile, landClass: landClass, newsMatch: newsMatch, cropName: cropName,
    renderHome: renderHome, mountFert: mountFert, openFertFor: openFertFor, openNewsMine: openNewsMine
  };

  function init() { wrapSync(); renderHome(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
