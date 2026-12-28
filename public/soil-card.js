// ============================================================================
// MRIDAK — मेरा मृदा कार्ड (the farmer's own Soil Health Card)
// The values printed on the farmer's card are typed in once and kept on the phone
// (mridak_soil_card_v1; also in the account backup when signed in). Only these values
// may be called "your soil card" anywhere in the app — regional averages never are.
// Limits are the ones printed on the Government of India Soil Health Card.
// ============================================================================
(function () {
  'use strict';
  var KEY = 'mridak_soil_card_v1';
  // k, label, unit, min–max accepted, [low limit, high limit], words for low / ok / high
  var FIELDS = [
    { k: 'ph', hi: 'पी.एच. (pH)', unit: '', min: 3, max: 11, lim: [6, 8.5], w: ['अम्लीय', 'सामान्य', 'क्षारीय'] },
    { k: 'ec', hi: 'विद्युत चालकता (EC)', unit: 'dS/m', min: 0, max: 30, lim: [null, 1], w: ['', 'सामान्य', 'लवणीय'] },
    { k: 'oc', hi: 'जैविक कार्बन (OC)', unit: '%', min: 0, max: 10, lim: [0.5, 0.75] },
    { k: 'n', hi: 'नाइट्रोजन (N)', unit: 'kg/ha', min: 1, max: 1500, lim: [280, 560] },
    { k: 'p', hi: 'फॉस्फोरस (P)', unit: 'kg/ha', min: 0.1, max: 400, lim: [10, 25] },
    { k: 'kk', hi: 'पोटाश (K)', unit: 'kg/ha', min: 1, max: 3000, lim: [120, 280] },
    { k: 's', hi: 'सल्फर (S)', unit: 'ppm', min: 0, max: 500, crit: 10 },
    { k: 'zn', hi: 'जिंक (Zn)', unit: 'ppm', min: 0, max: 50, crit: 0.6 },
    { k: 'b', hi: 'बोरॉन (B)', unit: 'ppm', min: 0, max: 50, crit: 0.5 },
    { k: 'fe', hi: 'लोहा (Fe)', unit: 'ppm', min: 0, max: 500, crit: 4.5 },
    { k: 'mn', hi: 'मैंगनीज (Mn)', unit: 'ppm', min: 0, max: 500, crit: 2 },
    { k: 'cu', hi: 'तांबा (Cu)', unit: 'ppm', min: 0, max: 100, crit: 0.2 }
  ];
  // What to do for a micronutrient shortage: only widely published per-acre corrections
  var FIX = {
    s: 'जिप्सम या सिंगल सुपर फॉस्फेट (SSP) से सल्फर मिलता है। मात्रा कार्ड की सिफारिश से लें।',
    zn: 'जिंक सल्फेट 10 kg प्रति एकड़, मिट्टी में, 2–3 साल में एक बार।',
    b: 'बोरॉन की मात्रा बहुत थोड़ी लगती है और ज़्यादा होने पर नुकसान करती है। कार्ड या KVK की बताई मात्रा ही डालें।',
    fe: 'गोबर की खाद डालें; पत्ती पीली दिखे तो फेरस सल्फेट 0.5% का छिड़काव।',
    mn: 'मैंगनीज सल्फेट 0.5% का छिड़काव, लक्षण दिखने पर।',
    cu: 'कमी कम ही मिलती है। KVK से पूछकर ही डालें।',
    ph: ['चूना डालने से पहले KVK से मात्रा पूछें।', 'जिप्सम और गोबर की खाद से सुधार होता है। मात्रा जाँच के अनुसार।'],
    ec: 'मिट्टी में नमक ज़्यादा है। अच्छे पानी से सिंचाई और निकास ज़रूरी है।',
    oc: 'गोबर की खाद, कम्पोस्ट या हरी खाद हर साल डालें।'
  };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T(s) { return window.KrishiI18n ? window.KrishiI18n.t(s) : s; }

  function clean(raw) {
    var v = {}, src = (raw && raw.v) || {};
    FIELDS.forEach(function (f) { var n = src[f.k]; if (typeof n === 'number' && isFinite(n) && n >= f.min && n <= f.max) v[f.k] = n; });
    if (!Object.keys(v).length) return null;
    return { v: v, date: /^\d{4}-\d{2}-\d{2}$/.test((raw && raw.date) || '') ? raw.date : '', at: Number(raw && raw.at) || 0 };
  }
  function get() { try { return clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return null; } }
  function set(card) {
    var c = clean(card);
    if (!c) return null;
    localStorage.setItem(KEY, JSON.stringify(c));
    changed();
    return c;
  }
  function changed() {
    document.dispatchEvent(new CustomEvent('krishi:soilcard'));
    try { if (window.syncAllModulesToFarmerContext) window.syncAllModulesToFarmerContext(); } catch (e) {}
  }

  // 'low' | 'ok' | 'high' | null (not on the card)
  function level(k, card) {
    card = card || get();
    var f = FIELDS.filter(function (x) { return x.k === k; })[0], v = card && card.v[k];
    if (!f || typeof v !== 'number') return null;
    if (f.crit != null) return v < f.crit ? 'low' : 'ok';
    if (f.lim[0] != null && v < f.lim[0]) return 'low';
    return v > f.lim[1] ? 'high' : 'ok';
  }
  // Soil-test rule used across India: 25% more when the soil is low, 25% less when it is high
  function npkFactor(k, card) { var l = level(k, card); return l === 'low' ? 1.25 : l === 'high' ? 0.75 : 1; }

  function word(f, l) {
    if (f.w) return f.w[l === 'low' ? 0 : l === 'high' ? 2 : 1];
    if (f.crit != null) return l === 'low' ? 'कमी' : 'पर्याप्त';
    return l === 'low' ? 'कम' : l === 'high' ? 'अधिक' : 'मध्यम';
  }
  function fixText(f, l) {
    if (f.k === 'ph') return l === 'low' ? FIX.ph[0] : l === 'high' ? FIX.ph[1] : '';
    if (f.k === 'ec') return l === 'high' ? FIX.ec : '';
    return l === 'low' ? FIX[f.k] || '' : '';
  }
  // One spoken/typed line for ई-मित्र
  function summary() {
    var c = get();
    if (!c) return '';
    return FIELDS.filter(function (f) { return typeof c.v[f.k] === 'number'; })
      .map(function (f) { return T(f.hi) + ' ' + c.v[f.k] + (f.unit ? ' ' + f.unit : '') + ' (' + T(word(f, level(f.k, c))) + ')'; }).join(', ');
  }

  var editing = false;
  function render() {
    var root = $('soilCardRoot');
    if (!root) return;
    var c = get();
    root.innerHTML = c && !editing ? resultHtml(c) : formHtml(c);
  }
  function resultHtml(c) {
    var rows = FIELDS.filter(function (f) { return typeof c.v[f.k] === 'number'; }).map(function (f) {
      var l = level(f.k, c), fix = fixText(f, l), bad = f.k === 'p' || f.k === 'kk' || f.k === 'n' || f.k === 'oc' ? l === 'low' : l !== 'ok';
      return '<li class="sc-row' + (bad ? ' sc-bad' : '') + '"><div class="sc-line"><span class="sc-name">' + esc(f.hi) + '</span><b data-no-i18n>' + c.v[f.k] + (f.unit ? ' ' + f.unit : '') + '</b><span class="sc-state">' + esc(word(f, l)) + '</span></div>' +
        (fix ? '<p>' + esc(fix) + '</p>' : '') + '</li>';
    }).join('');
    return '<div class="eco-section-card">' +
      (c.date ? '<p class="eco-desc-text"><span>कार्ड की तारीख</span>: <b data-no-i18n>' + esc(c.date.split('-').reverse().join('-')) + '</b></p>' : '') +
      '<ul class="sc-list">' + rows + '</ul>' +
      '<button type="button" class="btn btn-primary btn-block" onclick="openFertilizerCalculator()"><i class="fa-solid fa-calculator"></i> <span>इसी कार्ड से खाद की बोरियाँ गिनें</span></button>' +
      '<button type="button" class="btn btn-secondary btn-block" onclick="KrishiSoilGap.open()"><i class="fa-solid fa-flask-vial"></i> <span>ज़िले की मिट्टी के साथ खाद की कमी देखें</span></button>' +
      '<div class="sc-actions"><button type="button" class="btn btn-secondary" onclick="KrishiSoilCard.edit()">बदलें</button><button type="button" class="btn btn-link" onclick="KrishiSoilCard.remove()">कार्ड हटाएं</button></div>' +
      '<p class="sc-note">ये सीमाएँ भारत सरकार के मृदा स्वास्थ्य कार्ड की हैं। कार्ड पर आपकी फसल की सिफारिश छपी हो तो उसी को मानें।</p></div>';
  }
  function formHtml(c) {
    var v = (c && c.v) || {};
    return '<div class="eco-section-card">' +
      '<p class="eco-desc-text">कार्ड पर छपे अंक यहाँ लिखें। जो अंक कार्ड पर न हो, उसे खाली छोड़ दें।</p>' +
      '<form id="soilCardForm" onsubmit="KrishiSoilCard.save(event)" novalidate><div class="sc-grid">' + FIELDS.map(function (f) {
        return '<label class="sc-field"><span><span>' + esc(f.hi) + '</span>' + (f.unit ? ' <small data-no-i18n>' + f.unit + '</small>' : '') + '</span>' +
          '<input type="text" inputmode="decimal" id="sc_' + f.k + '" class="form-control" maxlength="7" autocomplete="off" value="' + (typeof v[f.k] === 'number' ? v[f.k] : '') + '"></label>';
      }).join('') + '</div>' +
      '<label class="sc-field sc-date"><span>कार्ड की तारीख</span><input type="date" id="sc_date" class="form-control" max="' + new Date().toISOString().slice(0, 10) + '" value="' + esc((c && c.date) || '') + '"></label>' +
      '<p id="soilCardError" class="sc-error" role="alert" hidden></p>' +
      '<button type="submit" class="btn btn-primary btn-block"><i class="fa-solid fa-check"></i> <span>कार्ड सहेजें</span></button>' +
      (c ? '<button type="button" class="btn btn-link btn-block" onclick="KrishiSoilCard.cancel()">रद्द करें</button>' : '') + '</form></div>' +
      '<div class="eco-section-card"><h5>कार्ड नहीं है?</h5><p class="eco-desc-text">मिट्टी की जाँच मुफ़्त होती है। नमूना कैसे लें और कहाँ दें, यह "मेरी मिट्टी" में लिखा है।</p>' +
      '<button type="button" class="btn btn-secondary btn-block" onclick="switchView(\'viewSoilAtlas\')">जाँच कैसे करवाएं</button></div>';
  }
  function save(ev) {
    if (ev) ev.preventDefault();
    var v = {}, bad = null;
    FIELDS.forEach(function (f) {
      var el = $('sc_' + f.k), raw = String(el.value || '').trim().replace(',', '.').replace(/[०-९]/g, function (d) { return '०१२३४५६७८९'.indexOf(d); });
      el.removeAttribute('aria-invalid');
      if (!raw) return;
      var n = Number(raw);
      if (!isFinite(n) || n < f.min || n > f.max) { el.setAttribute('aria-invalid', 'true'); if (!bad) bad = { f: f, el: el }; return; }
      v[f.k] = n;
    });
    var err = $('soilCardError');
    function fail(t, el) { err.textContent = t; err.hidden = false; if (el) el.focus(); }
    if (bad) return fail(T(bad.f.hi) + ': ' + T('यह अंक ठीक नहीं लगता। कार्ड देखकर फिर लिखें।') + ' (' + bad.f.min + '–' + bad.f.max + ')', bad.el);
    if (!Object.keys(v).length) return fail(T('कम से कम एक अंक लिखें।'), $('sc_ph'));
    editing = false;
    set({ v: v, date: $('sc_date').value, at: Date.now() });
    render();
    window.scrollTo(0, 0);
    if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent('soil_card_saved', { values: Object.keys(v).length });
  }
  function remove() {
    if (!window.confirm(T('यह मृदा कार्ड हटाएं?'))) return;
    localStorage.removeItem(KEY);
    editing = false;
    changed();
    render();
  }

  window.KrishiSoilCard = {
    KEY: KEY, FIELDS: FIELDS, get: get, set: set, level: level, npkFactor: npkFactor, summary: summary, render: render, save: save, remove: remove,
    edit: function () { editing = true; render(); window.scrollTo(0, 0); }, cancel: function () { editing = false; render(); },
    open: function () { if (typeof switchView === 'function') switchView('viewFarm'); }
  };
})();
