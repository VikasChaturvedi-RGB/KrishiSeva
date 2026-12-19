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

  // Middle value of the varieties' longest durations: one 5-month variety must not keep every paddy field standing
  function typicalDays(crop) {
    var d = (crop.varieties || []).map(function (v) { return maxDurationDays({ varieties: [v] }); }).filter(Boolean).sort(function (a, b) { return a - b; });
    return d.length ? d[Math.floor((d.length - 1) / 2)] : 120;
  }

  // Where is this crop in its calendar this month?
  // "up to 10 December" and today is the 14th → sowing is over even though December is named
  function sowingOver(crop, own, month) {
    var now = new Date(Date.now() + 5.5 * 3600000);
    if (month !== now.getUTCMonth() + 1 || own.indexOf(month % 12 + 1) >= 0) return false;
    var re = /(?:(\d{1,2})\s*)?(–|-|\bto\b|\bup to\b|\bby\b)\s*(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/gi, m, last = 0;
    while ((m = re.exec(String(crop.sowingWindowEn || '')))) if (MON[m[4].toLowerCase()] === month) last = Math.max(last, Number(m[3]));
    return last > 0 && now.getUTCDate() > last;
  }
  // Months named in the crop's own sowing window ("Timely: 15 Oct – 15 Nov • Late: up to 10 December")
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function ownSowMonths(crop) {
    var t = String(crop.sowingWindowEn || ''), re = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/gi, m, hits = [], out = [];
    while ((m = re.exec(t))) hits.push({ mon: MON[m[1].toLowerCase()], at: m.index, end: re.lastIndex });
    hits.forEach(function (h, i) {
      if (out.indexOf(h.mon) < 0) out.push(h.mon);
      var nx = hits[i + 1];
      if (nx && /^[^•]{0,12}(–|-|to)[^•]{0,12}$/.test(t.slice(h.end, nx.at))) {
        for (var k = h.mon % 12 + 1, guard = 0; k !== nx.mon && guard < 12; k = k % 12 + 1, guard++) if (out.indexOf(k) < 0) out.push(k);
      }
    });
    return out;
  }
  function cropStage(code, month) {
    var a = almanac();
    var crop = a && a.crops[code];
    if (!crop) return null;
    var win = a.seasonWindows || {};
    var seasons = crop.seasons || [];
    var pick = function (key) { return seasons.filter(function (s) { return win[s] && (win[s][key] || []).indexOf(month) >= 0; })[0]; };
    var s;
    // The season's sowing months are broad (Rabi = Oct–Dec); a crop's own window can be shorter
    // (chickpea ends mid-Nov). Past its own window the crop is in the field, not "sowing time".
    var own = ownSowMonths(crop);
    var evergreen = seasons.indexOf('PERENNIAL') >= 0;
    // could it still be standing, counting from its own last sowing month and its longest variety?
    var standing = evergreen || !own.length || own.some(function (m) { var since = (month - m + 12) % 12; return since > 0 && since <= Math.floor(typicalDays(crop) / 30 + 0.5); });
    if ((s = pick('sowingMonths'))) {
      if (!own.length || (own.indexOf(month) >= 0 && !sowingOver(crop, own, month))) return { id: 'SOW', season: s, crop: crop };
      if (standing || own.indexOf(month) >= 0 || own.indexOf(month === 1 ? 12 : month - 1) >= 0 || own.indexOf(month <= 2 ? month + 10 : month - 2) >= 0) return { id: 'GROW', season: s, crop: crop };
      // the crop's own window is in another season altogether (Kharif paddy in December)
      var ahead = Math.min.apply(null, own.map(function (m) { return (m - month + 12) % 12; }));
      if (ahead <= 2) return { id: 'PLAN', season: s, crop: crop };
      return { id: 'OFF', season: seasons[0], crop: crop };
    }
    if (standing && (s = pick('growingMonths'))) return { id: 'GROW', season: s, crop: crop };
    // Long crops (cotton, arhar, cane, banana…) stay in the field past the season's months:
    // in field = from first sowing month until the longest variety's duration
    for (var i = 0; standing && i < seasons.length; i++) {
      var w = win[seasons[i]], first = w && (w.sowingMonths || [])[0];
      if (!first) continue;
      var span = Math.ceil(maxDurationDays(crop) / 30);
      var since = (month - first + 12) % 12;
      if (span && since > 0 && since <= span) return { id: 'GROW', season: seasons[i], crop: crop };
    }
    if ((s = pick('planningMonths'))) return { id: 'PLAN', season: s, crop: crop };
    return { id: 'OFF', season: seasons[0], crop: crop };
  }

  // Translated text now (the card is built from it and re-rendered on 'krishi:i18n')
  function T(s) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(String(s)) : String(s); }
  // Label without its emoji, bracket or colon: "🧪 खाद (N:P:K kg/एकड़):" → "खाद (N:P:K kg/एकड़)"
  function label(s) { return T(s).replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s*[:：(]\s*$/, ''); }

  // Seed-rate notes are English in the dataset
  var SEED_WORDS = [
    [/timely sown/gi, 'समय पर बुवाई'], [/late sown/gi, 'पछेती'], [/nursery transplant/gi, 'रोपाई'], [/nursery\/tray|nursery/gi, 'नर्सरी'],
    [/line sowing/gi, 'कतार में बुवाई'], [/transplant/gi, 'रोपाई'], [/\bDSR\b/g, 'सीधी बुवाई'], [/\bdesi\b/gi, 'देसी'], [/\bkabuli\b/gi, 'काबुली'],
    [/\bsole\b/gi, 'अकेली फसल'], [/intercrop/gi, 'मिश्रित फसल'], [/bold seed/gi, 'मोटा बीज'], [/kharif/gi, 'खरीफ'],
    [/kernels( \(bunch type\))?/gi, 'दाना बीज'], [/three-bud setts/gi, 'तीन आँख के टुकड़े'], [/seed tubers/gi, 'बीज कंद'],
    [/tissue-culture plants/gi, 'टिशू कल्चर पौधे'], [/bottle gourd/gi, 'लौकी'], [/melon/gi, 'खरबूजा'], [/okra/gi, 'भिंडी'], [/, ?1\.5 inch deep on ridges/gi, '']
  ];
  function seedText(s) {
    if (window.KrishiCropText && window.currentLanguage !== 'en') return window.KrishiCropText.seed(s);
    var out = String(s || '');
    SEED_WORDS.forEach(function (w) { out = out.replace(w[0], function () { return w[1] ? T(w[1]) : ''; }); });
    return out;
  }
  // "40–44 kg (note), 50 kg (note)" → value + note pairs
  function seedHtml(s) {
    return seedText(s).split(/,\s+(?=\d)|\s*•\s*/).map(function (p) {
      var m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(p);
      return '<span class="fy-val"><b>' + esc(m ? m[1] : p) + '</b>' + (m ? '<em>' + esc(m[2]) + '</em>' : '') + '</span>';
    }).join('');
  }
  // "समय से: 1–25 नवम्बर • देर से: 10 दिसम्बर तक (…)" → one line per window, the bracket as a note
  function windowHtml(hi) {
    return T(hi).split(/\s*•\s*/).map(function (p) {
      var note = '', m = /^(.*?)\s*\(([^()]{12,})\)\s*$/.exec(p);
      if (m) { p = m[1]; note = m[2]; }
      var kv = /^([^:：]{1,40})[:：]\s*(.+)$/.exec(p);
      return '<span class="fy-val">' + (kv ? '<em>' + esc(kv[1]) + '</em><b>' + esc(kv[2]) + '</b>' : '<b>' + esc(p) + '</b>') + '</span>' +
        (note ? '<span class="fy-note">' + esc(note) + '</span>' : '');
    }).join('');
  }
  // Fruit trees and flowers give amounts per tree/plant, not kg per acre
  var PER_ACRE = /^\s*[\d.]+(\s*[–-]\s*[\d.]+)?\s*:\s*[\d.]+/;
  function npkHtml(raw) {
    var t = T(raw), m = /^([\d–\-.]+)\s*:\s*([\d–\-.]+)\s*:\s*([\d–\-.]+)\s*(?:\((.*)\))?$/.exec(t);
    if (!m) return '<span class="fy-val"><b>' + esc(t) + '</b></span>';
    var box = function (k, v, name) { return '<span class="fy-npk-i ' + k.toLowerCase() + '"><i>' + k + '</i><b>' + esc(v) + '</b><em>' + esc(T(name)) + '</em></span>'; };
    return '<span class="fy-npk">' + box('N', m[1], 'नाइट्रोजन') + box('P', m[2], 'फॉस्फोरस') + box('K', m[3], 'पोटाश') + '</span>' + (m[4] ? '<span class="fy-note plain">' + esc(m[4]) + '</span>' : '');
  }
  function factRow(icon, tone, title, body) {
    return '<div class="fy-fact"><span class="fy-ic ' + tone + '"><i class="fa-solid ' + icon + '"></i></span><div class="fy-fact-b"><span class="fy-lbl">' + esc(title) + '</span>' + body + '</div></div>';
  }
  var STAGE = {
    SOW: ['sow', '🟢 बुवाई का समय ('], GROW: ['grow', '🌱 फसल खेत में ('], PLAN: ['plan', '📋 तैयारी का समय ('], OFF: ['off', '⏳ अगला मौसम:']
  };
  function stageBadge(st) {
    var s = STAGE[st.id];
    return '<span class="fy-stage ' + s[0] + '"><i></i>' + esc(label(s[1])) + (st.season ? ' · ' + esc(T(SEASON_HI[st.season] || st.season)) : '') + '</span>';
  }
  function text(s) { return '<span class="fy-txt">' + esc(T(s)) + '</span>'; }

  // Crop protection, three separate rows: diseases (fungicide) • insect pests (insecticide) • weeds (herbicide).
  // Each item opens to show the remedy / dose.
  function protectHtml(ag) {
    var item = function (name, body) { return '<details class="fy-prot"><summary>' + esc(T(name)) + '</summary><p>' + esc(T(body)) + '</p></details>'; };
    var list = ag.keyDiseases || [], out = [];
    var dis = list.filter(function (d) { return d.type !== 'pest'; }).slice(0, 3);
    var pests = list.filter(function (d) { return d.type === 'pest'; }).slice(0, 3);
    var wc = ag.weedControl;
    if (dis.length) out.push(factRow('fa-virus', 'red', T('रोग व उपचार (फफूंदनाशक)'), dis.map(function (d) { return item(d.nameHi, d.remedyHi); }).join('')));
    if (pests.length) out.push(factRow('fa-bug', 'amber', T('कीट व कीटनाशक'), pests.map(function (d) { return item(d.nameHi, d.remedyHi); }).join('')));
    if (wc) {
      var herbs = (wc.herbicides || []).map(function (h) { return item(h.product + ' — ' + h.dose, 'कब: ' + h.timeHi + ' • किस पर: ' + h.targetHi); }).join('');
      out.push(factRow('fa-seedling', 'green', T('खरपतवार नियंत्रण व खरपतवारनाशी'),
        herbs + item(herbs ? 'बिना दवा के उपाय' : 'खरपतवार कैसे रोकें', wc.cultureHi + (wc.noteHi ? ' ' + wc.noteHi : ''))));
    }
    if (out.length) out.push('<p class="fy-prot-note"><i class="fa-solid fa-triangle-exclamation"></i> ' + esc(T('दवा केवल लेबल पर लिखी मात्रा में; मास्क-दस्ताने पहनें; पहले KVK/1800-180-1551 से पुष्टि करें।')) + '</p>');
    return out.join('');
  }

  function stageHtml(code, st) {
    var c = st.crop, ag = c.agronomy || {}, out = [];
    if (st.id === 'GROW') {
      // water text is translated as a whole, then shortened to its first sentence
      if (ag.waterHi) out.push(factRow('fa-droplet', 'blue', T('सिंचाई'), '<span class="fy-txt">' + esc(firstSentence(T(ag.waterHi))) + '</span>'));
      return out.join('') + protectHtml(ag);
    }
    out.push(factRow('fa-calendar-days', 'amber', label('📅 बुवाई'), windowHtml(c.sowingWindowHi)));
    if (st.id === 'SOW') {
      out.push(factRow('fa-seedling', 'green', label('🌾 बीज दर:'), seedHtml(c.seedRatePerAcre)));
      if (ag.npkKgPerAcre) out.push(factRow('fa-flask', 'plum', label(PER_ACRE.test(ag.npkKgPerAcre) ? '🧪 खाद (N:P:K kg/एकड़):' : '🧪 खाद (N:P:K):'), npkHtml(ag.npkKgPerAcre)));
    } else if (st.id === 'PLAN') {
      out.push(factRow('fa-seedling', 'green', label('🌾 बीज दर:'), seedHtml(c.seedRatePerAcre)));
    }
    return out.join('') + protectHtml(ag);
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

  // Home → "खेती का काम": one crop at a time, picked with chips (every chosen crop gets one)
  var activeCrop = null;
  function setCrop(code) { activeCrop = code; renderCrop(); }
  function renderCrop() {
    var box = $('homeForYou');
    if (!box) return;
    if (!almanac()) { box.innerHTML = '<div class="fy-loading"><i class="fa-solid fa-circle-notch fa-spin"></i> आपके लिए सलाह तैयार हो रही है...</div>'; loadAlmanac().then(function (x) { if (x) renderCrop(); else box.innerHTML = ''; }); return; }
    var p = profile();
    if (p.crops.indexOf(activeCrop) < 0) activeCrop = p.crops[0];
    var chips = p.crops.length < 2 ? '' : '<div class="hm-crops" role="group" aria-label="फसल चुनें">' + p.crops.map(function (c) {
      return '<button type="button" class="hm-crop" aria-pressed="' + (c === activeCrop) + '" onclick="KrishiPersona.setCrop(\'' + c + '\')"><span>' + cropIcon(c) + '</span><b>' + esc(cropName(c)) + '</b></button>';
    }).join('') + '</div>';
    box.innerHTML = chips + cropCard(activeCrop, p);
  }
  function cropCard(code, p) {
    var st = cropStage(code, p.month);
    return '<article class="fy-crop ' + (st ? STAGE[st.id][0] : '') + '">' +
      '<header class="fy-crop-head" data-no-i18n><span class="fy-crop-ic">' + cropIcon(code) + '</span><div><h4 class="fy-crop-name">' + esc(T(cropName(code))) + '</h4>' + (st ? stageBadge(st) : '') + '</div></header>' +
      '<div class="fy-actions">' +
      '<button type="button" onclick="KrishiVarieties.details(\'' + code + '\')"><i class="fa-solid fa-wheat-awn"></i><span>किस्में</span></button>' +
      '<button type="button" onclick="KrishiPersona.openFertFor(\'' + code + '\')"><i class="fa-solid fa-flask"></i><span>खाद</span></button>' +
      '<button type="button" onclick="openCameraView(\'photo\')"><i class="fa-solid fa-camera"></i><span>रोग जांच</span></button></div>' +
      (st ? '<div class="fy-facts" data-no-i18n>' + stageHtml(code, st) + '</div>' : '<p>इस फसल की विस्तृत सलाह जल्द जुड़ेगी — KVK 1800-180-1551 से पूछें।</p>') + '</article>';
  }
  // Home → "पैसा व योजना"
  function renderNews() {
    var box = $('homeNews'), p = profile(), news = cachedNews();
    if (!box) return;
    var mine = news && Array.isArray(news.items) ? news.items.filter(newsMatch(p)).slice(0, 3) : [];
    box.innerHTML = mine.length ? '<div class="fy-block"><h4 class="hm-h" style="margin:0 0 6px">आपकी फसल व राज्य की खबरें</h4>' + mine.map(function (it) {
      return '<a class="fy-news" href="' + esc(/^https?:\/\//.test(it.url) ? it.url : '#') + '" target="_blank" rel="noopener noreferrer"' + (it.lang === 'hi' ? '' : ' data-no-i18n') + '>' + esc(it.title) + ' <small>— ' + esc(it.source) + '</small></a>';
    }).join('') + '<button type="button" class="fy-more" onclick="KrishiPersona.openNewsMine()">सभी खबरें देखें</button></div>' : '';
  }
  function renderHome() {
    if (!$('homeForYou')) return;
    reorderTiles(profile());
    if (window.KrishiModes) window.KrishiModes.refresh(); else renderCrop();
    if (window.KrishiFarmTech) window.KrishiFarmTech.renderHome();
  }

  // Season-first order for the tool tiles (the rest keep their order)
  function reorderTiles(p) {
    var grid = document.querySelector('.home-tools-grid');
    if (!grid) return;
    var stages = p.crops.map(function (c) { var s = cropStage(c, p.month); return s ? s.id : 'OFF'; });
    var first;
    if (stages.indexOf('SOW') >= 0 || stages.indexOf('PLAN') >= 0) first = ['viewCropFit', 'viewSoilAtlas', 'viewFertGuide'];
    else if (stages.indexOf('GROW') >= 0) first = ['viewCalendar', 'viewFertGuide', 'viewDiary'];
    else first = ['viewCropFit', 'viewAgriNews', 'viewDiary'];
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
        ' <small>N:P:K ' + esc(ag.npkKgPerAcre || '') + (PER_ACRE.test(ag.npkKgPerAcre || '') ? ' kg/एकड़' : '') + '</small></summary>' +
        (ag.fertiliserPlanHi ? '<p>🧪 ' + esc(ag.fertiliserPlanHi) + '</p>' : '') +
        (ag.mineralsHi ? '<p>⚗️ ' + esc(ag.mineralsHi) + '</p>' : '') +
        (ag.waterHi ? '<p>💧 ' + esc(ag.waterHi) + '</p>' : '') + '</details>';
    }).join('');
    if (!rows) return '';
    return '<div class="fg-foryou"><h6><i class="fa-solid fa-user-check"></i> आपकी फसलों के लिए खाद योजना (' + esc(p.land.hi) + ', ' + esc(String(p.areaAcres)) + ' एकड़)</h6>' + rows +
      '<p class="fg-foryou-note">यह एक एकड़ की सामान्य सिफारिश है।</p><button type="button" class="btn btn-secondary btn-block" onclick="openFertilizerCalculator()"><i class="fa-solid fa-calculator"></i> <span>अपने खेत की बोरियाँ गिनें</span></button></div>';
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
    almanac: almanac, loadAlmanac: loadAlmanac, schemes: function () { return schemesFor(profile()); },
    setCrop: setCrop, renderCrop: renderCrop, renderNews: renderNews,
    renderHome: renderHome, mountFert: mountFert, openFertFor: openFertFor, openNewsMine: openNewsMine
  };

  document.addEventListener('krishi:i18n', function () { try { renderHome(); } catch (e) {} });
  function init() { wrapSync(); renderHome(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
