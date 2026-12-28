// ============================================================================
// MRIDAK — खाद की कमी कैलकुलेटर (soil nutrient gap → fertilizer dose)
//   1. "सरकारी रिकॉर्ड बताते हैं": the farmer's district soil test results from the
//      Government of India Soil Health Card portal (share of samples Low / Medium / High).
//   2. "कमी पूरी करने की मात्रा": ICAR-IISS 2026 district dose for rice, wheat, maize and
//      sugarcane; for other crops the general dose from Mridak's crop guide. Less for farmyard
//      manure (ICAR-IISS figures). Bags of urea / DAP / MOP or SSP, cost where the price is fixed.
//   3. What farmers in the district actually buy (fertilizer sales 2023-24, ICAR-IISS).
//   4. The farmer's own soil card, when filled: the app's soil-test rule (±25%) on the state dose.
// Data: data/soil-gap.json (scripts/soil, Soil Health Card refreshed monthly). Nothing is guessed.
// ============================================================================
(function () {
  'use strict';
  var KEY = 'mridak_soil_gap_v1';
  var HA = 2.471; // acres per hectare
  function T(s) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(s) : s; }
  function isEn() { return (window.currentLanguage || 'hi') === 'en'; }
  function L(hi, en) { return isEn() ? en : T(hi); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n, d) { return Number(n).toLocaleString('en-IN', { maximumFractionDigits: d == null ? 1 : d }); }
  function inr(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function getJSON(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function root() { return document.getElementById('soilGapRoot'); }

  // IISS crop → Mridak crop code
  var IISS = { rice: 'PADDY', rice_rabi: 'PADDY', wheat: 'WHEAT', sugarcane: 'SUGARCANE', maize_kharif: 'MAIZE', maize_rabi: 'MAIZE' };

  var S = { data: null, alm: null, loading: null, form: { pin: '', crop: 'WHEAT', acres: '1', season: '', fym: 0 }, loc: null, msg: '', res: null };
  try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv && sv.form) S.form = Object.assign(S.form, sv.form); } catch (e) { /* ignore */ }

  function load() {
    if (S.loading) return S.loading;
    S.loading = Promise.all([
      getJSON('data/soil-gap.json'),
      window.KRISHI_DATA_CROP_ALMANAC ? Promise.resolve(window.KRISHI_DATA_CROP_ALMANAC) : getJSON('data/crop-variety-almanac.json')
    ]).then(function (r) { S.data = r[0]; S.alm = r[1]; }).catch(function (e) { S.loading = null; throw e; });
    return S.loading;
  }

  // ---------------------------------------------------------------- places
  var ST_ALIAS = { 'Chattisgarh': 'Chhattisgarh', 'NCT of Delhi': 'Delhi', 'Orissa': 'Odisha', 'Pondicherry': 'Puducherry', 'Uttrakhand': 'Uttarakhand', 'Jammu & Kashmir': 'Jammu and Kashmir' };
  function norm(s) {
    s = String(s || '').toLowerCase().replace(/\b(district|dist\.?|zila|zilla)\b/g, '').replace(/&/g, 'and');
    [['aa', 'a'], ['ee', 'i'], ['oo', 'u'], ['w', 'v'], ['sh', 's'], ['kh', 'k'], ['th', 't'], ['dh', 'd'], ['bh', 'b'], ['ph', 'p'], ['gh', 'g'], ['ch', 'c'], ['y', 'i'], ['z', 'j']]
      .forEach(function (p) { s = s.split(p[0]).join(p[1]); });
    return s.replace(/[^a-z]/g, '');
  }
  function km(a, b) {
    var r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 12742 * Math.asin(Math.sqrt(h));
  }
  // The farmer's district record: same name (spelling-tolerant), else the nearest centre within 35 km
  function findDistrict(state, district) {
    var st = S.data && S.data.st[ST_ALIAS[state] || state];
    if (!st || !district) return null;
    var n = norm(String(district).replace(/\(.*?\)/g, '')), keys = Object.keys(st), k;
    k = keys.filter(function (x) { return norm(x) === n || norm(x.replace(/\(.*?\)/g, '')) === n; })[0];
    if (!k) k = keys.filter(function (x) { var m = norm(x); return n.length > 4 && (m.indexOf(n) === 0 || n.indexOf(m) === 0) && Math.abs(m.length - n.length) <= 3; })[0];
    if (k) return { name: k, r: st[k], near: false };
    var KM = window.KrishiModern && window.KrishiModern._test && window.KrishiModern._test.centreOf;
    var me = KM ? KM(state, district) : null;
    if (!me) return null;
    var best = null;
    keys.forEach(function (x) { var c = st[x].c; if (!c) return; var d = km(me, c); if (d < 35 && (!best || d < best.d)) best = { name: x, r: st[x], d: d }; });
    return best ? { name: best.name, r: best.r, near: true } : null;
  }

  // ---------------------------------------------------------------- doses
  // "48 : 24 : 16", "40–60 : 20–30 : 20–30 (…)" → kg/acre [N, P2O5, K2O] (range → middle), per-tree text → null
  function parseAcre(t) {
    t = String(t || '');
    if (/प्रति (पेड़|पौधा|ताड़|बेल)|मिश्रण/.test(t)) return null;
    var m = t.match(/^\s*(?:प्रति एकड़[^:]*:\s*)?([\d.]+)(?:\s*[–-]\s*([\d.]+))?\s*(?:N\s*)?:\s*([\d.]+)(?:\s*[–-]\s*([\d.]+))?\s*(?:P\s*)?:\s*([\d.]+)(?:\s*[–-]\s*([\d.]+))?/);
    if (!m) return null;
    var mid = function (a, b) { a = Number(a); return b ? (a + Number(b)) / 2 : a; };
    var v = [mid(m[1], m[2]), mid(m[3], m[4]), mid(m[5], m[6])];
    var ranged = !!(m[2] || m[4] || m[6]);
    return v.every(isFinite) ? { v: v, ranged: ranged } : null;
  }
  function crop(code) { return S.alm && S.alm.crops && S.alm.crops[code]; }
  function cropName(code) { var c = crop(code); return c ? (isEn() ? c.cropNameEn : T(c.cropNameHi)) : code; }
  function iissKeys(code, state) {
    var g = (S.res && S.res.d && S.res.d.r.g) || {};
    return Object.keys(g).filter(function (k) { return IISS[k] === code; });
  }
  function seasonDefault() { var m = new Date().getMonth(); return m >= 5 && m <= 8 ? 'kharif' : 'rabi'; }
  function soilCard() { try { return window.KrishiSoilCard && window.KrishiSoilCard.get(); } catch (e) { return null; } }

  function compute() {
    var f = S.form, d = S.res && S.res.d, state = S.res && S.res.state;
    var acres = Math.max(0.05, Number(f.acres) || 1);
    var g = d && d.r.g, keys = iissKeys(f.crop, state), key = null, src = null, perAcre = null, base = null;
    if (keys.length) {
      var want = f.season || seasonDefault();
      key = keys.filter(function (k) { return want === 'rabi' ? /rabi/.test(k) : !/rabi/.test(k); })[0] || keys[0];
      perAcre = g[key].map(function (x) { return x / HA; });
      src = 'iiss';
      var ear = S.data.ear && S.data.ear[state] && S.data.ear[state][key];
      if (ear) base = ear.map(function (x) { return x / HA; });
    } else {
      var c = crop(f.crop), p = c && parseAcre(c.agronomy && c.agronomy.npkKgPerAcre);
      if (p) { perAcre = p.v; base = p.v; src = p.ranged ? 'guide-range' : 'guide'; }
    }
    var out = { acres: acres, key: key, src: src, text: !perAcre && crop(f.crop) ? (crop(f.crop).agronomy || {}).npkKgPerAcre : '' };
    if (!perAcre) return out;
    // The farmer's own card — the soil-test rule (25% more when low, 25% less when high).
    // District dose (ICAR-IISS) already fits the district's usual soil, so it moves only where the
    // card differs from the district's most common class; the general guide dose moves on the card alone.
    var card = soilCard(), SC = window.KrishiSoilCard, sh = d && d.r.s;
    if (card && SC && ['n', 'p', 'kk'].some(function (k) { return SC.level(k, card); })) {
      var lv = [SC.level('n', card), SC.level('p', card), SC.level('kk', card)];
      var cls = function (l) { return l === 'low' ? 0 : l === 'high' ? 2 : l === 'ok' ? 1 : null; };
      var dist = ['n', 'p', 'k'].map(function (k) { var a = sh && sh[k]; if (!a || src !== 'iiss') return 1; var m = Math.max(a[0], a[1], a[2]); return a.indexOf(m); });
      var fac = lv.map(function (l, i) { var c = cls(l); return c == null ? 1 : c < dist[i] ? 1.25 : c > dist[i] ? 0.75 : 1; });
      out.card = { f: fac, lv: lv, dist: dist, date: card.date };
      out.cardDose = perAcre.map(function (x, i) { return x * fac[i]; });
    }
    var dose = out.cardDose || perAcre;
    var fym = Math.max(0, Math.min(20, Number(f.fym) || 0)), cr = (S.data.meta.fym && S.data.meta.fym.perTonne) || [1.65, 1.1, 2.75];
    out.district = perAcre;
    out.credit = cr.map(function (x) { return x * fym; });
    out.need = dose.map(function (x, i) { return Math.max(0, x - out.credit[i]); });
    out.fym = fym;
    // Products for the whole field
    var N = out.need[0] * acres, P = out.need[1] * acres, K = out.need[2] * acres;
    var dap = P / 0.46, mop = K / 0.60;
    out.opt1 = { dap: dap, urea: Math.max(0, (N - dap * 0.18) / 0.46), mop: mop };
    out.opt2 = { ssp: P / 0.16, urea: N / 0.46, mop: mop };
    return out;
  }

  // ---------------------------------------------------------------- views
  function bagTxt(kg, size) {
    if (kg < 0.5) return '—';
    var b = kg / size;
    return '<div class="sg-q"><b>' + num(kg, 0) + ' kg</b><small>' + (b < 0.25 ? L('¼ बोरी से कम', 'under ¼ bag') : '≈ ' + num(Math.round(b * 2) / 2, 1) + ' ' + L('बोरी', 'bags') + ' (' + size + ' kg)') + '</small></div>';
  }
  function bar3(arr, labels, cls) {
    if (!arr) return '<span class="sg-na">' + L('आँकड़ा नहीं', 'no data') + '</span>';
    return '<div class="sg-bar ' + (cls || '') + '">' + arr.map(function (p, i) {
      return p ? '<span class="b' + i + '" style="width:' + p + '%" title="' + esc(labels[i]) + ' ' + p + '%">' + (p >= 12 ? p + '%' : '') + '</span>' : '';
    }).join('') + '</div>';
  }
  function hero() {
    return '<div class="mg-hero sg-hero"><div class="mg-hero-t"><span class="mg-badge">' + L('नया', 'New') + '</span><h2>' + L('खाद की कमी कैलकुलेटर', 'Fertilizer gap calculator') + '</h2>' +
      '<p>' + L('सरकारी मिट्टी जाँच रिकॉर्ड से: आपके ज़िले की मिट्टी में क्या कम है, और कितनी खाद डालनी है', 'From government soil test records: what your district\'s soil lacks, and how much fertilizer to add') + '</p></div></div>';
  }
  function chips(name, opts) {
    return '<div class="mg-chips">' + opts.map(function (o) {
      return '<button type="button" class="mg-chip' + (String(S.form[name]) === String(o[0]) ? ' on' : '') + '" onclick="KrishiSoilGap.set(\'' + name + '\',\'' + o[0] + '\')">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function step(n, icon, title, body) { return '<div class="mg-step"><div class="mg-step-h"><span>' + n + '</span><i class="fa-solid ' + icon + '"></i> ' + title + '</div>' + body + '</div>'; }
  function cropOptions() {
    var all = Object.keys((S.alm && S.alm.crops) || {});
    var top = ['WHEAT', 'PADDY', 'MAIZE', 'SUGARCANE'].filter(function (c) { return all.indexOf(c) >= 0; });
    var rest = all.filter(function (c) { return top.indexOf(c) < 0; }).sort(function (a, b) { return cropName(a).localeCompare(cropName(b)); });
    var o = function (c) { return '<option value="' + c + '"' + (S.form.crop === c ? ' selected' : '') + '>' + esc(cropName(c)) + '</option>'; };
    return '<optgroup label="' + esc(L('ज़िले की सरकारी मात्रा वाली फसलें', 'Crops with an official district dose')) + '">' + top.map(o).join('') + '</optgroup>' +
      '<optgroup label="' + esc(L('सभी फसलें', 'All crops')) + '">' + rest.map(o).join('') + '</optgroup>';
  }
  function formView() {
    var f = S.form, isSeason = f.crop === 'MAIZE' || f.crop === 'PADDY';
    return '<div class="mg-card mg-form">' +
      step(1, 'fa-location-dot', L('खेत का पिन कोड', 'PIN code of the field'), '<input class="mg-in" inputmode="numeric" maxlength="6" placeholder="' + L('जैसे 202001', 'e.g. 202001') + '" value="' + esc(f.pin) + '" oninput="KrishiSoilGap.set(\'pin\',this.value,1)">') +
      step(2, 'fa-seedling', L('फसल', 'Crop'), '<select class="mg-in" onchange="KrishiSoilGap.set(\'crop\',this.value)">' + cropOptions() + '</select>' +
        (isSeason ? chips('season', [['kharif', '🌧️ ' + L('खरीफ', 'Kharif')], ['rabi', '❄️ ' + L('रबी', 'Rabi')]]) : '')) +
      step(3, 'fa-vector-square', L('खेत कितने एकड़ का है?', 'Field size'), '<div class="mg-row"><input class="mg-in mg-acre" inputmode="decimal" placeholder="1" value="' + esc(f.acres) + '" oninput="KrishiSoilGap.set(\'acres\',this.value,1)" onchange="KrishiSoilGap.set(\'acres\',this.value)"><span>' + L('एकड़', 'acres') + '</span></div>') +
      step(4, 'fa-cow', L('इस फसल में गोबर की सड़ी खाद (प्रति एकड़)', 'Farmyard manure for this crop (per acre)'), chips('fym', [[0, L('नहीं', 'None')], [2, '2 ' + L('टन', 't')], [4, '4 ' + L('टन', 't')], [6, '6 ' + L('टन', 't')]])) +
      (S.msg ? '<p class="mg-msg">' + esc(S.msg) + '</p>' : '') +
      '<button type="button" class="mg-go" onclick="KrishiSoilGap.find()"><i class="fa-solid fa-flask-vial"></i> ' + L('मिट्टी की कमी और खाद की मात्रा देखें', 'Show soil gaps and fertilizer dose') + '</button></div>';
  }

  var NUT = [['n', 'नाइट्रोजन (N)', 'Nitrogen (N)'], ['p', 'फॉस्फोरस (P)', 'Phosphorus (P)'], ['k', 'पोटाश (K)', 'Potash (K)'], ['oc', 'जैविक कार्बन', 'Organic carbon']];
  var MIC = [['s', 'सल्फर', 'Sulphur'], ['zn', 'जिंक', 'Zinc'], ['fe', 'लोहा', 'Iron'], ['mn', 'मैंगनीज', 'Manganese'], ['b', 'बोरॉन', 'Boron'], ['cu', 'तांबा', 'Copper']];
  function soilView() {
    var d = S.res.d, s = d && d.r.s, meta = S.data.meta.shc;
    var place = esc(d ? d.name : S.res.district) + ', ' + esc(isEn() ? S.res.state : (S.res.stateHi || S.res.state));
    if (!s) {
      return '<div class="mg-card"><h3 class="mg-h"><i class="fa-solid fa-landmark"></i> ' + L('सरकारी रिकॉर्ड', 'Government records') + '</h3>' +
        '<p class="sg-p">' + L('इस ज़िले के मृदा स्वास्थ्य कार्ड के आँकड़े अभी हमारे पास नहीं हैं', 'We do not have Soil Health Card results for this district yet') + ' (' + place + '). ' +
        '<a href="' + meta.url + '" target="_blank" rel="noopener">soilhealth.dac.gov.in</a></p></div>';
    }
    var lmh = [L('कम', 'Low'), L('मध्यम', 'Medium'), L('अधिक', 'High')];
    var rows = NUT.map(function (x) {
      var a = s[x[0]];
      return '<div class="sg-row"><div class="sg-lab">' + L(x[1], x[2]) + (a ? '<small>' + L('कम', 'Low') + ' ' + a[0] + '%</small>' : '') + '</div>' + bar3(a, lmh) + '</div>';
    }).join('');
    var mic = MIC.map(function (x) {
      var p = s[x[0]];
      if (p == null) return '';
      return '<div class="sg-mic' + (p >= 50 ? ' bad' : p >= 25 ? ' warn' : '') + '"><b>' + p + '%</b><span>' + L(x[1], x[2]) + '</span><small>' + L('खेतों में कमी', 'fields deficient') + '</small></div>';
    }).join('');
    // Plain sentence: "government records suggest"
    var say = [];
    NUT.slice(0, 3).forEach(function (x) {
      var a = s[x[0]]; if (!a) return;
      var m = Math.max(a[0], a[1], a[2]), top = a.indexOf(m);
      var lead = top === 0 ? '<b class="lo">' + a[0] + '% ' + L('खेतों में कम', 'of fields low') + '</b>' : top === 2 ? '<b class="hi">' + a[2] + '% ' + L('खेतों में अधिक', 'of fields high') + '</b>' : '<b>' + a[1] + '% ' + L('खेतों में मध्यम', 'of fields medium') + '</b>';
      say.push(L(x[1], x[2]) + ': ' + lead + ' <small>(' + L('कम', 'low') + ' ' + a[0] + ' · ' + L('मध्यम', 'medium') + ' ' + a[1] + ' · ' + L('अधिक', 'high') + ' ' + a[2] + '%)</small>');
    });
    var lack = MIC.filter(function (x) { return s[x[0]] >= 50; }).map(function (x) { return L(x[1], x[2]) + ' ' + s[x[0]] + '%'; });
    // Warnings: big change between years, near-total deficiency
    var warn = [];
    if (s.other) ['n', 'p', 'k'].forEach(function (k, i) {
      var a = s[k], b = s.other[k];
      if (a && b && Math.abs(a[0] - b[0]) >= 25) warn.push(L(NUT[i][1], NUT[i][2]) + ': ' + s.cycle + ' ' + L('में', 'in') + ' ' + a[0] + '% ' + L('कम', 'low') + ', ' + s.other.cycle + ' ' + L('में', 'in') + ' ' + b[0] + '% (' + num(s.other.samples, 0) + ' ' + L('नमूने', 'samples') + ')');
    });
    MIC.forEach(function (x) { if (s[x[0]] >= 95) warn.push(L(x[1], x[2]) + ' ' + s[x[0]] + '% ' + L('कमी — इतना ज़्यादा आँकड़ा जाँच की गड़बड़ी भी हो सकता है; KVK से पुष्टि करें', 'deficient — so high it may be a lab issue; confirm with the KVK')); });
    var ph = s.ph ? '<span class="sg-pill">pH: ' + L('अम्लीय', 'acidic') + ' ' + s.ph[0] + '% · ' + L('सामान्य', 'neutral') + ' ' + s.ph[1] + '% · ' + L('क्षारीय', 'alkaline') + ' ' + s.ph[2] + '%</span>' : '';
    var ec = s.ec != null ? '<span class="sg-pill">' + L('लवणीय (नमक ज़्यादा)', 'Saline') + ' ' + s.ec + '%</span>' : '';
    return '<div class="mg-card sg-gov"><h3 class="mg-h"><i class="fa-solid fa-landmark"></i> ' + L('सरकारी रिकॉर्ड बताते हैं', 'Government records suggest') + '</h3>' +
      '<p class="sg-src">' + L('मृदा स्वास्थ्य कार्ड', 'Soil Health Card') + ' ' + esc(s.cycle) + ' · ' + place + ' · <b>' + num(s.samples, 0) + '</b> ' + L('मिट्टी जाँचें', 'soil tests') + (d.near ? ' · ' + L('पास का ज़िला', 'nearest district') : '') + '</p>' +
      '<ul class="sg-say">' + say.map(function (x) { return '<li>' + x + '</li>'; }).join('') + (lack.length ? '<li>' + L('कमी वाले सूक्ष्म तत्व', 'Short micronutrients') + ': <b class="lo">' + lack.join(', ') + '</b></li>' : '') + '</ul>' +
      '<div class="sg-legend"><span class="b0"></span>' + lmh[0] + '<span class="b1"></span>' + lmh[1] + '<span class="b2"></span>' + lmh[2] + '</div>' + rows +
      (mic ? '<div class="sg-mics">' + mic + '</div>' : '') +
      (ph || ec ? '<div class="sg-pills">' + ph + ec + '</div>' : '') +
      (warn.length ? '<div class="sg-warn"><i class="fa-solid fa-triangle-exclamation"></i> <div>' + warn.map(esc).join('<br>') + '</div></div>' : '') +
      '<p class="sg-note">' + L('यह ज़िले का औसत है, आपके खेत का नहीं। आपके खेत की असली हालत सिर्फ़ मिट्टी जाँच से पता चलती है — KVK या मृदा परीक्षण प्रयोगशाला में जाँच मुफ़्त या बहुत सस्ती है।', 'This is the district picture, not your field. Only a soil test shows your field — it is free or very cheap at the KVK or soil testing lab.') + '</p></div>';
  }
  function doseView() {
    var o = S.res.o, f = S.form, d = S.res.d;
    var name = esc(cropName(f.crop));
    if (!o.src) {
      return '<div class="mg-card"><h3 class="mg-h"><i class="fa-solid fa-scale-balanced"></i> ' + L('खाद की मात्रा', 'Fertilizer dose') + ' — ' + name + '</h3>' +
        (o.text ? '<p class="sg-p">' + L('फसल गाइड की सामान्य सिफारिश', 'General dose from the crop guide') + ': <b>' + esc(T(o.text)) + '</b></p>' : '') +
        '<p class="sg-note">' + L('इस फसल की मात्रा प्रति पेड़/पौधे में है, इसलिए बोरी का हिसाब नहीं बनाया। मिट्टी में जो तत्व कम हैं (ऊपर देखें), उन पर KVK से सलाह लें।', 'This crop\'s dose is per tree/plant, so no bag count is made. Ask the KVK about the nutrients your district lacks (above).') + '</p></div>';
    }
    var srcTxt = o.src === 'iiss'
      ? L('ICAR-IISS 2026 की ज़िला सिफारिश', 'ICAR-IISS 2026 district recommendation') + ' (' + esc(d.name) + (o.key ? ', ' + ({ rice: L('धान खरीफ', 'kharif rice'), rice_rabi: L('धान रबी', 'rabi rice'), wheat: L('गेहूँ', 'wheat'), sugarcane: L('गन्ना', 'sugarcane'), maize_kharif: L('मक्का खरीफ', 'kharif maize'), maize_rabi: L('मक्का रबी', 'rabi maize') }[o.key] || '') : '') + ')'
      : L('फसल गाइड की सामान्य सिफारिश (पूरे देश के लिए, ज़िले की नहीं)', 'General dose from the crop guide (all-India, not district-specific)') + (o.src === 'guide-range' ? ' — ' + L('दायरे का बीच का अंक लिया', 'middle of the range') : '');
    var t3 = function (arr, cls) { return ['N', 'P₂O₅', 'K₂O'].map(function (n, i) { return '<div class="sg-t ' + (cls || '') + '"><b>' + num(arr[i], 0) + '</b><span>' + n + '</span><small>kg/' + L('एकड़', 'acre') + '</small></div>'; }).join(''); };
    var h = '<div class="mg-card sg-dose"><h3 class="mg-h"><i class="fa-solid fa-scale-balanced"></i> ' + L('कमी पूरी करने के लिए खाद', 'Fertilizer to fill the gap') + ' — ' + name + '</h3>' +
      '<p class="sg-src">' + srcTxt + '</p>';
    if (o.card) {
      var w = function (l) { return l === 'low' ? L('कम', 'low') : l === 'high' ? L('अधिक', 'high') : l === 'ok' ? L('मध्यम', 'medium') : '—'; };
      h += '<div class="sg-cardnote"><i class="fa-solid fa-id-card"></i> <div><b>' + L('आपके मृदा कार्ड से', 'From your soil card') + (o.card.date ? ' (' + esc(o.card.date) + ')' : '') + ':</b> N ' + w(o.card.lv[0]) + ', P ' + w(o.card.lv[1]) + ', K ' + w(o.card.lv[2]) + '. ' +
        (o.src === 'iiss'
          ? L('जहाँ आपके कार्ड का स्तर ज़िले के आम स्तर से कम है वहाँ 25% ज़्यादा, जहाँ अधिक है वहाँ 25% कम (मिट्टी जाँच का आम नियम)।', 'Where your card is lower than the district\'s usual level: 25% more; where higher: 25% less (the usual soil-test rule).')
          : L('मिट्टी जाँच का आम नियम: कम हो तो 25% ज़्यादा, अधिक हो तो 25% कम।', 'The usual soil-test rule: 25% more when low, 25% less when high.')) +
        ' <b>' + (o.card.f.every(function (x) { return x === 1; }) ? L('आपका कार्ड ज़िले के आम स्तर जैसा है, इसलिए मात्रा वही रही।', 'Your card matches the district\'s usual level, so the dose is unchanged.')
          : ['N', 'P', 'K'].map(function (n, i) { var x = o.card.f[i]; return x === 1 ? '' : n + ' ' + (x > 1 ? '+25%' : '−25%'); }).filter(Boolean).join(', ')) + '</b></div></div>' +
        '<div class="sg-ts">' + t3(o.cardDose, 'mine') + '</div>' + (o.card.f.every(function (x) { return x === 1; }) ? '' : '<p class="sg-cmp">' + L('ज़िले के औसत हिसाब से', 'By the district average') + ': ' + o.district.map(function (x) { return num(x, 0); }).join(' : ') + ' kg/' + L('एकड़', 'acre') + '</p>');
    } else {
      h += '<div class="sg-ts">' + t3(o.district) + '</div>';
    }
    if (o.fym) h += '<p class="sg-cmp">🐄 ' + num(o.fym, 0) + ' ' + L('टन गोबर खाद से इस फसल में मिलेगा', 't of manure gives this crop') + ' ≈ ' + o.credit.map(function (x) { return num(x, 1); }).join(' : ') + ' kg — ' + L('इतना घटाया', 'taken off') + '. <b>' + L('बाकी', 'Still needed') + ': ' + o.need.map(function (x) { return num(x, 0); }).join(' : ') + '</b></p>';
    var p = S.data.meta.prices, s = d && d.r.s, sLow = s && s.s >= 40;
    var c1 = o.opt1.urea / 45 * p.urea45 + o.opt1.dap / 50 * p.dap50;
    var acr = num(o.acres, 2) + ' ' + L('एकड़', 'acre');
    h += '<h4 class="sg-h4">' + L('आपके', 'For your') + ' ' + acr + ' ' + L('खेत के लिए', 'field') + '</h4><div class="sg-opts">' +
      '<div class="sg-opt"><div class="sg-opt-h">' + L('तरीका 1: DAP + यूरिया + MOP', 'Option 1: DAP + Urea + MOP') + '</div>' +
      '<div class="sg-prod"><span>DAP</span>' + bagTxt(o.opt1.dap, 50) + '</div><div class="sg-prod"><span>' + L('यूरिया', 'Urea') + '</span>' + bagTxt(o.opt1.urea, 45) + '</div><div class="sg-prod"><span>MOP (' + L('पोटाश', 'potash') + ')</span>' + bagTxt(o.opt1.mop, 50) + '</div>' +
      '<p class="sg-cost">' + L('यूरिया + DAP का सरकारी भाव', 'Urea + DAP at government MRP') + ': <b>' + inr(c1) + '</b>' + (o.opt1.mop >= 0.5 ? ' + MOP ' + L('का दाम दुकान पर', 'at the shop price') : '') + '</p></div>' +
      '<div class="sg-opt' + (sLow ? ' pick' : '') + '"><div class="sg-opt-h">' + L('तरीका 2: SSP + यूरिया + MOP', 'Option 2: SSP + Urea + MOP') + (sLow ? ' <em>' + L('सल्फर भी मिलेगा', 'also gives sulphur') + '</em>' : '') + '</div>' +
      '<div class="sg-prod"><span>SSP</span>' + bagTxt(o.opt2.ssp, 50) + '</div><div class="sg-prod"><span>' + L('यूरिया', 'Urea') + '</span>' + bagTxt(o.opt2.urea, 45) + '</div><div class="sg-prod"><span>MOP</span>' + bagTxt(o.opt2.mop, 50) + '</div>' +
      '<p class="sg-cost">' + L('यूरिया का भाव', 'Urea') + ': <b>' + inr(o.opt2.urea / 45 * p.urea45) + '</b> + SSP, MOP ' + L('का दाम दुकान पर', 'at the shop price') + '</p></div></div>' +
      '<p class="sg-note">' + (o.src === 'iiss' ? L('कैसे डालें: पूरा फॉस्फोरस (DAP/SSP) और पोटाश बुवाई पर; नाइट्रोजन (यूरिया) आधा बुवाई पर और बाकी दो बार में।', 'How: all phosphorus (DAP/SSP) and potash at sowing; nitrogen (urea) half at sowing, the rest in two splits.') + ' ' : '') +
      L('भाव', 'Prices') + ': ' + L('यूरिया', 'urea') + ' ₹' + Number(p.urea45).toLocaleString('en-IN', { minimumFractionDigits: 2 }) + '/45 kg, DAP ' + inr(p.dap50) + '/50 kg (<a href="' + p.url + '" target="_blank" rel="noopener">PIB</a>).</p></div>';
    return h;
  }
  function useView() {
    var d = S.res.d, u = d && d.r.u, o = S.res.o;
    if (!u || !o.src) return '';
    var ua = u.map(function (x) { return x / HA; }), rec = o.district;
    var lbl = ['N', 'P₂O₅', 'K₂O'], max = Math.max.apply(null, ua.concat(rec)) || 1;
    var rows = lbl.map(function (n, i) {
      return '<div class="sg-use"><span class="n">' + n + '</span><div class="sg-ub"><i class="r" style="width:' + Math.round(rec[i] / max * 100) + '%"></i><i class="u" style="width:' + Math.round(ua[i] / max * 100) + '%"></i></div><span class="v">' + num(rec[i], 0) + ' / <b>' + num(ua[i], 1) + '</b></span></div>';
    }).join('');
    var kLow = ua[2] < rec[2] * 0.5;
    return '<div class="mg-card"><h3 class="mg-h"><i class="fa-solid fa-cart-shopping"></i> ' + L('ज़िले में किसान असल में कितना डालते हैं', 'What farmers in the district actually use') + '</h3>' +
      '<div class="sg-legend"><span class="r"></span>' + L('ज़रूरत (इस फसल में)', 'Needed (this crop)') + '<span class="u"></span>' + L('औसत बिक्री (सभी फसलें)', 'Average sales (all crops)') + '</div>' + rows +
      (kLow ? '<p class="sg-warn sg-warn-k"><i class="fa-solid fa-circle-exclamation"></i> ' + L('पोटाश की असली कमी: ज़िले में पोटाश बहुत कम खरीदा जाता है। ज़्यादातर ज़िलों में यही हाल है (ICAR-IISS: 92% ज़िले)।', 'The real gap is potash: very little potash is bought here — true in most districts (ICAR-IISS: 92%).') + '</p>' : '') +
      '<p class="sg-note">' + L('बिक्री के आँकड़े 2023-24, kg प्रति एकड़ बोया गया क्षेत्र (सभी फसलें मिलाकर)। मंडी वाले ज़िलों में आस-पास के ज़िलों की खरीद भी जुड़ जाती है।', 'Sales 2023-24, kg per acre of cropped area (all crops). Market-town districts also include buyers from nearby districts.') + '</p></div>';
  }
  var FIXM = {
    s: ['सल्फर की कमी: SSP वाला तरीका 2 लें, या जिप्सम / बेंटोनाइट सल्फर (8–10 kg/एकड़) डालें।', 'Sulphur: use Option 2 (SSP), or gypsum / bentonite sulphur (8–10 kg/acre).'],
    zn: ['जिंक की कमी: जिंक सल्फेट (21%) 10 kg प्रति एकड़ मिट्टी में, 2–3 साल में एक बार।', 'Zinc: zinc sulphate (21%) 10 kg per acre in the soil, once in 2–3 years.'],
    fe: ['लोहे की कमी: गोबर की खाद डालें; नई पत्तियाँ पीली दिखें तो फेरस सल्फेट 0.5% का छिड़काव।', 'Iron: add manure; if young leaves turn yellow, spray ferrous sulphate 0.5%.'],
    mn: ['मैंगनीज की कमी: लक्षण दिखने पर मैंगनीज सल्फेट 0.5% का छिड़काव।', 'Manganese: spray manganese sulphate 0.5% when symptoms show.'],
    b: ['बोरॉन की कमी: बोरॉन थोड़ा ही लगता है और ज़्यादा होने पर नुकसान करता है — मात्रा KVK से पूछें।', 'Boron: needed in tiny amounts and harmful in excess — ask the KVK for the dose.']
  };
  function microView() {
    var s = S.res.d && S.res.d.r.s; if (!s) return '';
    var card = soilCard(), SC = window.KrishiSoilCard;
    var list = Object.keys(FIXM).filter(function (k) { var mine = card && SC && SC.level(k, card); return mine ? mine === 'low' : s[k] >= 40; });
    if (!list.length) return '';
    return '<div class="mg-card"><h3 class="mg-h"><i class="fa-solid fa-atom"></i> ' + L('सूक्ष्म तत्व व सल्फर', 'Micronutrients and sulphur') + '</h3><ul class="sg-fix">' +
      list.map(function (k) { return '<li>' + L(FIXM[k][0], FIXM[k][1]) + (s[k] != null ? ' <small>(' + L('ज़िले में', 'district') + ' ' + s[k] + '% ' + L('कमी', 'deficient') + ')</small>' : '') + '</li>'; }).join('') + '</ul></div>';
  }
  function cardView() {
    var card = soilCard();
    return '<div class="mg-card sg-mycard"><h3 class="mg-h"><i class="fa-solid fa-id-card"></i> ' + (card ? L('आपका मृदा कार्ड जुड़ा है', 'Your soil card is used') : L('अपने खेत का सही हिसाब', 'The exact figure for your field')) + '</h3>' +
      '<p class="sg-p">' + (card
        ? L('ऊपर की मात्रा आपके कार्ड के अंकों से बदली गई है। सरकार के अपने कैलकुलेटर पर भी कार्ड के अंक डालकर मात्रा मिला सकते हैं।', 'The dose above uses your card. You can also enter the card values in the government\'s own calculator.')
        : L('मृदा स्वास्थ्य कार्ड के अंक लिखें, तो मात्रा आपके खेत के हिसाब से बनेगी। कार्ड नहीं है तो KVK या मृदा परीक्षण प्रयोगशाला में मिट्टी जँचवाएँ।', 'Enter your Soil Health Card values and the dose will match your field. No card? Get your soil tested at the KVK or a soil testing lab.')) + '</p>' +
      '<div class="sg-btns">' + (card ? '' : '<button type="button" class="mg-go sg-sm" onclick="KrishiSoilCard.open()"><i class="fa-solid fa-pen"></i> ' + L('मृदा कार्ड के अंक लिखें', 'Enter soil card values') + '</button>') +
      '<a class="sg-link" href="https://soilhealth.dac.gov.in/" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> ' + L('सरकारी मृदा स्वास्थ्य कार्ड पोर्टल', 'Government Soil Health Card portal') + '</a></div></div>';
  }
  function sourcesView() {
    var m = S.data.meta;
    return '<div class="sg-sources"><b>' + L('स्रोत', 'Sources') + ':</b> ' +
      '<a href="' + m.shc.url + '" target="_blank" rel="noopener">' + L('मृदा स्वास्थ्य कार्ड पोर्टल, भारत सरकार', 'Soil Health Card portal, Government of India') + '</a>' + (m.shc.fetchedAt ? ' (' + L('लिया', 'read') + ' ' + esc(m.shc.fetchedAt) + ', ' + L('हर महीने', 'monthly') + ')' : '') + ' · ' +
      '<a href="' + m.iiss.url + '" target="_blank" rel="noopener">ICAR-IISS ' + L('भोपाल, ज़िलेवार खाद सिफारिश 2026', 'Bhopal, district fertilizer recommendations 2026') + '</a> · ' +
      '<a href="' + m.prices.url + '" target="_blank" rel="noopener">PIB ' + L('खाद के भाव', 'fertilizer prices') + '</a>. ' +
      L('ICAR-IISS के अनुसार ये सामान्य सिफारिशें हैं; मिट्टी जाँच पर आधारित सिफारिश की जगह नहीं लेतीं।', 'Per ICAR-IISS these are general recommendations; they do not replace a soil-test-based recommendation.') + '</div>';
  }

  // ---------------------------------------------------------------- the short answer (shown first)
  function bags(kg, size) { var b = Math.round(kg / size * 2) / 2; return b; }
  function bagWord(b) { return b < 0.5 ? L('आधी बोरी से कम', 'under ½ bag') : num(b, 1) + ' ' + L('बोरी', b === 1 ? 'bag' : 'bags'); }
  function answerView() {
    var o = S.res.o, f = S.form, d = S.res.d, s = d && d.r.s;
    var name = esc(cropName(f.crop)), acr = num(o.acres, 2);
    if (!o.src) {
      return '<div class="mg-card sg-ans"><div class="sg-ans-h">' + name + '</div>' +
        (o.text ? '<p class="sg-ans-txt">' + esc(T(o.text)) + '</p>' : '') +
        '<p class="sg-ans-foot">' + L('इस फसल में खाद प्रति पेड़/पौधा दी जाती है। मात्रा के लिए KVK से पूछें।', 'This crop is fed per tree/plant. Ask the KVK for the dose.') + '</p></div>';
    }
    var useSsp = s && s.s >= 40, p = S.data.meta.prices;
    var rows = useSsp
      ? [['SSP', o.opt2.ssp, 50, 'b'], [L('यूरिया', 'Urea'), o.opt2.urea, 45, 'u'], [L('पोटाश (MOP)', 'Potash (MOP)'), o.opt2.mop, 50, 'k']]
      : [['DAP', o.opt1.dap, 50, 'b'], [L('यूरिया', 'Urea'), o.opt1.urea, 45, 'u'], [L('पोटाश (MOP)', 'Potash (MOP)'), o.opt1.mop, 50, 'k']];
    var zn = s && s.zn >= 40 && !(soilCard() && window.KrishiSoilCard && window.KrishiSoilCard.level('zn', soilCard()) === 'ok');
    var list = rows.filter(function (r) { return r[1] >= 5; }).map(function (r) {
      var b = bags(r[1], r[2]);
      return '<div class="sg-bag ' + r[3] + '"><span class="sg-bag-i">🛍️</span><span class="sg-bag-n">' + r[0] + '</span><span class="sg-bag-v"><b>' + bagWord(b) + '</b><small>' + num(r[1], 0) + ' kg</small></span></div>';
    }).join('');
    if (zn) list += '<div class="sg-bag z"><span class="sg-bag-i">➕</span><span class="sg-bag-n">' + L('जिंक सल्फेट', 'Zinc sulphate') + '</span><span class="sg-bag-v"><b>' + num(10 * o.acres, 0) + ' kg</b><small>' + L('2–3 साल में एक बार', 'once in 2–3 years') + '</small></span></div>';
    var base = useSsp ? o.opt2 : o.opt1;
    var cost = base.urea / 45 * p.urea45 + (useSsp ? 0 : base.dap / 50 * p.dap50);
    var when = o.src === 'iiss'
      ? '<div class="sg-when"><div><b>' + L('बुवाई के समय', 'At sowing') + '</b>' + (useSsp ? 'SSP' : 'DAP') + ' + ' + L('पोटाश पूरा', 'all potash') + ' + ' + L('यूरिया आधा', 'half the urea') + '</div><div><b>' + L('बाद में', 'Later') + '</b>' + ({ WHEAT: L('बचा यूरिया दो बार में — पहली और दूसरी सिंचाई पर', 'rest of the urea in two doses — at the 1st and 2nd irrigation'),
        PADDY: L('बचा यूरिया दो बार में — कल्ले निकलते समय और बाली बनने से पहले', 'rest of the urea in two doses — at tillering and before the panicle forms'),
        MAIZE: L('बचा यूरिया दो बार में — घुटने भर ऊँचाई पर और झंडा (नर फूल) निकलने से पहले', 'rest of the urea in two doses — at knee height and before tasselling') }[f.crop] ||
        L('बचा यूरिया दो बार में, फसल बढ़ते समय — समय KVK से पूछें', 'rest of the urea in two doses while the crop grows — ask the KVK for timing')) + '</div></div>' : '';
    return '<div class="mg-card sg-ans"><div class="sg-ans-h">' + name + ' · ' + acr + ' ' + L('एकड़', 'acre') + ' — ' + L('इतनी खाद डालें', 'apply this much') + '</div>' +
      list + when +
      (cost > 0 ? '<p class="sg-ans-cost">' + L('यूरिया', 'Urea') + (useSsp ? '' : ' + DAP') + ' ' + L('का खर्च लगभग', 'costs about') + ' <b>' + inr(cost) + '</b></p>' : '') +
      (o.card ? '<p class="sg-ans-foot">🪪 ' + L('आपके मृदा कार्ड के हिसाब से', 'Based on your soil card') + '</p>' : '<p class="sg-ans-foot">' + L('यह ज़िले की मिट्टी के औसत से है। अपने खेत की मिट्टी जँचवाएँ तो और सही मात्रा मिलेगी।', 'This is from your district\'s average soil. Test your own field for a more exact dose.') + '</p>') + '</div>';
  }
  function statusView() {
    var d = S.res.d, s = d && d.r.s; if (!s) return '';
    var chip = function (label, st) {
      var w = st === 0 ? [L('कम', 'Low'), 'lo'] : st === 2 ? [L('अच्छा', 'Good'), 'ok'] : [L('ठीक-ठाक', 'Fair'), 'mid'];
      return '<div class="sg-st ' + w[1] + '"><span>' + label + '</span><b>' + w[0] + '</b></div>';
    };
    var top = function (a) { var m = Math.max(a[0], a[1], a[2]); return a.indexOf(m); };
    var h = NUT.slice(0, 3).filter(function (x) { return s[x[0]]; }).map(function (x) { return chip(L(x[1], x[2]).replace(/\s*\(.*\)/, ''), top(s[x[0]])); }).join('');
    MIC.forEach(function (x) { if (s[x[0]] >= 50) h += chip(L(x[1], x[2]), 0); });
    return '<div class="mg-card"><h3 class="mg-h"><i class="fa-solid fa-landmark"></i> ' + L('आपके ज़िले की मिट्टी', 'Your district\'s soil') + '</h3>' +
      '<div class="sg-sts">' + h + '</div><p class="sg-ans-foot">' + L('सरकारी मृदा स्वास्थ्य कार्ड', 'Government Soil Health Card') + ' · ' + num(s.samples, 0) + ' ' + L('जाँचें', 'tests') + ' · ' + esc(d.name) + '</p></div>';
  }
  function render() {
    var el = root(); if (!el) return;
    if (!S.data) {
      el.innerHTML = '<div class="mg-load"><i class="fa-solid fa-spinner fa-spin"></i> ' + L('जानकारी लोड हो रही है…', 'Loading…') + '</div>';
      load().then(render).catch(function () { el.innerHTML = '<div class="mg-load">' + L('जानकारी नहीं खुली। इंटरनेट जाँचकर दोबारा खोलें।', 'Could not load. Check the internet and try again.') + '</div>'; });
      return;
    }
    var h = hero() + formView();
    if (S.res) {
      S.res.o = compute();
      h += answerView() + statusView() +
        '<details class="sg-more"><summary><i class="fa-solid fa-chevron-down"></i> ' + L('पूरी जानकारी और हिसाब देखें', 'See full details and working') + '</summary>' +
        soilView() + doseView() + useView() + microView() + sourcesView() + '</details>' + cardView();
    }
    el.innerHTML = h;
  }

  // ---------------------------------------------------------------- actions
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ form: S.form })); } catch (e) { /* ignore */ } }
  function prefill() {
    if (S._pre) return; S._pre = true;
    try {
      var ctx = window.getFarmerContext ? window.getFarmerContext() : null;
      if (!S.form.pin && ctx && /^\d{6}$/.test(ctx.pincode || '')) S.form.pin = ctx.pincode;
      if (ctx && ctx.areaAcres && (!S.form.acres || S.form.acres === '1')) S.form.acres = String(ctx.areaAcres);
    } catch (e) { /* no profile */ }
  }
  function find() {
    var pin = String(S.form.pin || '').trim();
    if (!/^[1-9]\d{5}$/.test(pin)) { S.msg = L('6 अंकों का सही पिन कोड लिखें।', 'Enter a valid 6-digit PIN code.'); return render(); }
    S.msg = L('पिन से ज़िला खोज रहे हैं…', 'Finding your district…'); render();
    var KL = window.KrishiLocation;
    (KL && KL.lookupPincode ? KL.lookupPincode(pin) : Promise.reject(new Error('NO_RESOLVER'))).then(function (loc) {
      if (KL.setPin) KL.setPin(pin, loc);
      return load().then(function () {
        var state = ST_ALIAS[loc.state] || loc.state;
        var d = findDistrict(state, loc.district);
        S.msg = loc.district ? '' : L('पिन से ज़िला नहीं मिला (इंटरनेट नहीं है?)। दोबारा कोशिश करें।', 'Could not find the district from the PIN (offline?). Try again.');
        S.res = loc.district ? { state: state, stateHi: loc.stateHi, district: loc.district, d: d } : null;
        save(); render();
        if (S.res && window.trackAppEvent) try { window.trackAppEvent('soil_gap', { crop: S.form.crop, state: state, has_shc: !!(d && d.r.s) }); } catch (e) { /* ignore */ }
        var el = root() && root().querySelector('.sg-ans');
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }).catch(function (e) {
      S.msg = e && e.message === 'PINCODE_NOT_FOUND' ? L('यह पिन कोड नहीं मिला। दोबारा जाँचें।', 'PIN code not found. Please check.') : L('इलाका नहीं मिला। इंटरनेट जाँचकर दोबारा कोशिश करें।', 'Could not find the area. Check the internet and try again.');
      render();
    });
  }
  // PIN changed on another screen → start from it here too
  window.addEventListener('krishi:pin', function (e) {
    var p = e && e.detail && e.detail.pin; if (!p || p === S.form.pin) return;
    S.form.pin = p; S.res = null; save();
  });
  window.KrishiSoilGap = {
    open: function (crop, pin) {
      prefill();
      // the app-wide PIN wins over this screen's old one (the farmer changed it elsewhere)
      var sp = window.KrishiLocation && window.KrishiLocation.getPin ? window.KrishiLocation.getPin() : null;
      if (sp && !pin && sp.pin !== S.form.pin) { S.form.pin = sp.pin; S.res = null; }
      if (crop) { S.form.crop = crop; S.form.season = ''; }
      if (/^[1-9]\d{5}$/.test(pin || '')) S.form.pin = pin;
      if (crop || pin) save();
      var v = document.getElementById('viewSoilGap');
      if (typeof switchView === 'function' && v && !v.classList.contains('active')) { switchView('viewSoilGap'); return; }
      render();
    },
    render: function () { prefill(); render(); },
    set: function (k, v, quiet) { S.form[k] = v; if (k === 'crop') S.form.season = ''; save(); if (!quiet) render(); },
    find: find,
    _test: { S: S, parseAcre: parseAcre, compute: compute, findDistrict: findDistrict, norm: norm, load: load }
  };
  document.addEventListener('krishi:soilcard', function () { if (S.res) render(); });
})();
