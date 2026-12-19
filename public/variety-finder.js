// ============================================================================
// MRIDAK — VARIETY FINDER + "दुकानदार को दिखाएँ" (show-the-dealer) CARD
// Government varieties are sold under their official code ("HD 3086",
// "PR 126", "Pusa Basmati 1509") — often with a licensed company's brand on the
// bag, but the code is always printed. Farmers struggle to ask for them, so:
//   1. Search by any name the farmer has heard: code, number, popular name
//      ("Karan Vandana", "1509", "गेहूँ 3086") → variety, crop, fit for state.
//   2. A full-screen card to show / send to the seed dealer: big code, other
//      names, crop, institute & year, what to check on the bag (certified tag,
//      SATHI QR), equivalent varieties if out of stock, where to buy;
//      read-aloud and WhatsApp share.
// Data: the crop almanac (data/crop-variety-almanac.json), same as the app.
// ============================================================================
(function () {
  'use strict';
  var state = { almanac: null, loading: null, index: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T(s) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(String(s)) : String(s); }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u093c]/g, '').replace(/\u0901/g, '\u0902').replace(/[\s\-_.()/,'\u2019]+/g, ''); }
  function skel(w) { return String(w).replace(/[aeiouy]/g, ''); } // consonant skeleton: "basamati" ≈ "basmati"
  function days(d, unit) { if (unit !== 'days' && window.KrishiCropText && window.currentLanguage !== 'en') return window.KrishiCropText.days(d); d = String(d == null ? '' : d).trim(); return !d || d === '—' ? '' : /^[0-9–\-\s.]+$/.test(d) ? d + ' ' + unit : d; }
  function cropIcon(code) { return window.KrishiCrops ? window.KrishiCrops.icon(code) : '🌱'; }

  function farmerState() {
    var p = window.KrishiPersona ? window.KrishiPersona.profile() : null;
    var saved = {}; try { saved = JSON.parse(localStorage.getItem('krishi_farmer_profile_v2') || '{}') || {}; } catch (e) {}
    return (p && p.stateEn) || saved.state || '';
  }

  function load() {
    if (state.almanac) return Promise.resolve(state.almanac);
    if (state.loading) return state.loading;
    var viaIntel = window.KrishiAreaIntel && window.KrishiAreaIntel.loadDatasets
      ? window.KrishiAreaIntel.loadDatasets().then(function (d) { return d.almanac; }) : Promise.reject();
    state.loading = viaIntel.catch(function () { return fetch('data/crop-variety-almanac.json').then(function (r) { return r.json(); }); })
      .then(function (a) { state.almanac = a; buildIndex(a); state.loading = null; return a; }, function (e) { state.loading = null; throw e; }); // offline once must not break it for good
    return state.loading;
  }

  var cropNames = [];
  function isAnyCropName(w) { return cropNames.some(function (k) { return k === w || k.indexOf(w) === 0; }); }
  function buildIndex(a) {
    cropNames = [];
    Object.keys(a.crops).forEach(function (code) { var c = a.crops[code]; [c.cropNameHi, c.cropNameEn].forEach(function (n) { if (n) cropNames.push(norm(n)); }); });
    state.index = [];
    Object.keys(a.crops).forEach(function (code) {
      var c = a.crops[code];
      (c.varieties || []).forEach(function (v, i) {
        var names = [v.name].concat(v.altNames || []);
        var inBracket = /\(([^)]+)\)/.exec(v.name);
        if (inBracket) names.push(inBracket[1]);
        var main = v.name.split('(')[0].trim();
        names.push(main);
        state.index.push({
          code: code, i: i, v: v, c: c, main: main,
          keys: names.map(norm).filter(Boolean),
          skel: names.map(function (n) { return skel(norm(n)); }).filter(Boolean),
          digits: (v.name.match(/\d{2,}/g) || []),
          cropWords: [c.cropNameHi, c.cropNameEn, window.KrishiCrops ? window.KrishiCrops.name(code) : ''].map(norm).filter(Boolean)
        });
      });
    });
  }

  // Rough Devanagari → Latin so "करण वंदना" / "पूसा बासमती" find "Karan Vandana" / "Pusa Basmati"
  var CONS = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l' };
  var VOW = { 'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri' };
  var MATRA = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॉ': 'o' };
  var DIG = '०१२३४५६७८९';
  function toLatin(word) {
    var out = '', ch, next;
    for (var i = 0; i < word.length; i++) {
      ch = word[i]; next = word[i + 1];
      if (next === '़') { i++; next = word[i + 1]; }
      if (CONS[ch]) {
        out += CONS[ch];
        if (next && (MATRA[next] || next === '्')) continue;
        var endOfWord = !next || !(CONS[next] || VOW[next] || next === 'ं' || next === 'ँ');
        if (!endOfWord) out += 'a';
      } else if (MATRA[ch]) out += MATRA[ch];
      else if (VOW[ch]) out += VOW[ch];
      else if (ch === 'ं' || ch === 'ँ') out += 'n';
      else if (DIG.indexOf(ch) >= 0) out += DIG.indexOf(ch);
      else if (ch !== '्') out += ch;
    }
    return out;
  }

  // Every word of the query must match the variety (name / other names / number) or its crop
  function search(q) {
    var raw = String(q || '').trim().split(/\s+/);
    var pairs = raw.map(function (w) { return [norm(w), /[\u0900-\u097F]/.test(w) ? norm(toLatin(w)) : null]; })
      .filter(function (p) { return p[0].length >= 2 || /\d/.test(p[0]); });
    var words = pairs.map(function (p) { return p[0]; }), latin = pairs.map(function (p) { return p[1]; });
    if (!words.length || !state.index) return [];
    var st = farmerState();
    return state.index.map(function (it) {
      var score = 0, ok = words.every(function (w0, wi) {
        var alts = [w0].concat(latin[wi] ? [latin[wi]] : []);
        if (alts.some(function (w) { return matchWord(w); })) return true;
        // Hindi spellings add/drop vowels: compare consonant skeletons ("पूसा बासमती" → "basamati" ≈ "basmati")
        var sk = latin[wi] ? skel(latin[wi]) : '';
        var isCropWord = it.cropWords.some(function (k) { return k.indexOf(w0) === 0 || (latin[wi] && k.indexOf(latin[wi]) === 0); }) || isAnyCropName(w0);
        if (!isCropWord && sk.length >= 3 && it.skel.some(function (k) { return k.indexOf(sk) >= 0; })) { score += 3; return true; }
        return false;
      });
      function matchWord(w) {
        if (it.keys.some(function (k) { return k === w; })) { score += 10; return true; }
        if (it.keys.some(function (k) { return k.indexOf(w) === 0; })) { score += 6; return true; }
        if (/^\d+$/.test(w) && it.digits.some(function (d) { return d === w; })) { score += 8; return true; }
        if (it.keys.some(function (k) { return k.indexOf(w) > 0; })) { score += 3; return true; }
        if (it.cropWords.some(function (k) { return k.indexOf(w) === 0; })) { score += 1; return true; }
        return false;
      }
      if (!ok) return null;
      var cropOnly = score <= words.length; // only the crop name matched → list that crop's varieties, ranked last
      if (it.keys.indexOf(norm(q)) >= 0) { score += 30; cropOnly = false; } // the whole name typed exactly
      var forState = !st || !(it.v.states || []).length || it.v.states.indexOf(st) >= 0;
      return { it: it, score: (cropOnly ? 0 : score) + (forState ? 1 : 0), forState: forState };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score || (b.it.v.releaseYear || 0) - (a.it.v.releaseYear || 0); }).slice(0, 12);
  }

  // ------------------------------------------------------------------ finder UI
  function finderHtml() {
    return '<div class="vf-box"><h6><i class="fa-solid fa-magnifying-glass"></i> ' + esc(T('किस्म का नाम खोजें')) + '</h6>' +
      '<p class="vf-sub">' + esc(T('दुकानदार या पड़ोसी से सुना कोई भी नाम/नंबर लिखें — जैसे 3086, करण वंदना, Pusa Basmati 1509')) + '</p>' +
      '<div class="vf-row"><input type="search" id="vfInput" autocomplete="off" placeholder="' + esc(T('किस्म का नाम या नंबर')) + '" oninput="KrishiVarieties.onInput(this.value)"></div>' +
      '<div id="vfOut" class="vf-out" aria-live="polite"></div></div>';
  }
  var timer = null;
  function onInput(q) {
    clearTimeout(timer);
    timer = setTimeout(function () { load().then(function () { paintResults(q); }, function () { var o = $('vfOut'); if (o) o.innerHTML = '<p class="vf-empty">' + esc(T('किस्मों की सूची नहीं खुली। इंटरनेट जाँचें और फिर लिखें।')) + '</p>'; }); }, 180);
  }
  function paintResults(q) {
    var out = $('vfOut');
    if (!out) return;
    if (!String(q || '').trim()) { out.innerHTML = ''; return; }
    var res = search(q);
    if (!res.length) {
      out.innerHTML = '<p class="vf-empty">' + esc(T('यह नाम हमारी सूची में नहीं है। सूची में हर सरकारी किस्म नहीं है, और यह किसी कंपनी का ब्रांड भी हो सकता है। बोरी पर छपा कोड लिखकर देखें, या KVK 1800-180-1551 से पूछें।')) + '</p>';
      track('variety_search', { found: 0 });
      return;
    }
    out.innerHTML = res.map(function (r) {
      var it = r.it, v = it.v;
      var alt = (v.altNames || []).filter(function (a) { return v.name.indexOf(a) < 0; });
      return '<div class="vf-hit">' +
        '<div class="vf-hit-top"><span class="vf-crop">' + cropIcon(it.code) + ' ' + esc(T(it.c.cropNameHi)) + '</span>' +
        (r.forState ? '<span class="vf-fit ok">' + esc(T('आपके राज्य हेतु')) + '</span>' : '<span class="vf-fit">' + esc(T('आपके राज्य की सूची में नहीं')) + '</span>') + '</div>' +
        '<b class="vf-name" data-no-i18n>' + esc(v.name) + '</b>' +
        (alt.length ? '<small data-no-i18n>' + esc(alt.join(', ')) + '</small>' : '') +
        '<small>' + esc(v.releasedBy) + (v.releaseYear ? ' • ' + v.releaseYear : '') + (days(v.durationDays, T('दिन')) ? ' • ' + esc(days(v.durationDays, T('दिन'))) : '') + '</small>' +
        '<div class="vf-acts"><button type="button" class="btn btn-primary" onclick="KrishiVarieties.dealer(\'' + it.code + '\',' + it.i + ')"><i class="fa-solid fa-store"></i> ' + esc(T('दुकानदार को दिखाएँ')) + '</button>' +
        '<button type="button" class="btn btn-secondary" onclick="KrishiVarieties.details(\'' + it.code + '\',' + it.i + ')"><i class="fa-solid fa-circle-info"></i> ' + esc(T('पूरी जानकारी')) + '</button></div></div>';
    }).join('');
    track('variety_search', { found: res.length });
  }
  function mountFinder() {
    var slot = $('varietyFinder');
    if (slot && !slot.dataset.ready) { slot.innerHTML = finderHtml(); slot.dataset.ready = '1'; }
  }
  // Open one crop's varieties: its card in the area recommendations if it is there, else the "any crop" lookup.
  // The screen renders asynchronously, so wait until the results are on the page.
  // Open one crop's varieties — and, when given, that exact variety: its card in the area recommendations
  // if the variety is listed there, else the "any crop" lookup (which lists every variety of the crop).
  // The screen renders asynchronously, so wait until the results are on the page.
  function details(code, vi) {
    if (typeof switchView === 'function') switchView('viewCropFit');
    var vname = vi != null && state.almanac && state.almanac.crops[code] ? (state.almanac.crops[code].varieties[vi] || {}).name : null;
    var openVariety = function (scope) {
      if (!vname || !scope) return null;
      var hit = [].slice.call(scope.querySelectorAll('details.vcard')).filter(function (d) { var h = d.querySelector('.ai-v-head strong'); return h && h.textContent.trim() === vname; })[0];
      if (!hit) return null;
      scope.querySelectorAll('details.vcard[open]').forEach(function (d) { if (d !== hit) d.open = false; });
      hit.open = true;
      return hit;
    };
    var tries = 0;
    (function go() {
      var res = $('cropFitResults');
      var ready = res && !res.querySelector('.loading-state-box') && (res.querySelector('[data-crop]') || $('cfAnyCrop'));
      if (!ready && tries++ < 40) { setTimeout(go, 150); return; }
      var card = res && res.querySelector('[data-crop="' + code + '"]');
      var target = card && (vname ? openVariety(card) : card);
      if (target) {
        res.querySelectorAll('details.ai-crop-card[open]').forEach(function (d) { if (d !== card) d.open = false; });
        card.open = true;
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        if (res) res.querySelectorAll('details.ai-crop-card[open]').forEach(function (d) { d.open = false; });
        var sel = $('cfAnyCrop');
        if (sel) sel.value = code;
        if (window.KrishiAreaIntel) window.KrishiAreaIntel.lookupCrop(code);
        var waits = 0;
        (function land() {
          var out = $('cfAnyCropOut');
          if (out && !out.children.length && waits++ < 30) { setTimeout(land, 120); return; }
          var v = openVariety(out);
          var el = v || out || sel;
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        })();
      }
      track('crop_varieties_opened', { crop: code, from_area_list: target ? 'yes' : 'no', variety: vname ? 'yes' : 'no' });
    })();
  }

  // ------------------------------------------------------------------ dealer card
  function alternatives(code, v) {
    var c = state.almanac.crops[code], st = farmerState();
    var d0 = (String(v.durationDays || '').match(/\d+/) || [0])[0] * 1;
    return (c.varieties || []).filter(function (x) { return x.name !== v.name; }).map(function (x) {
      var d = (String(x.durationDays || '').match(/\d+/) || [0])[0] * 1;
      var shared = (v.states || []).filter(function (s) { return (x.states || []).indexOf(s) >= 0; }).length;
      var mine = st && (x.states || []).indexOf(st) >= 0 ? 2 : 0;
      return { x: x, rank: mine + (shared ? 1 : 0) - Math.min(Math.abs(d - d0), 60) / 30 };
    }).sort(function (a, b) { return b.rank - a.rank; }).slice(0, 3).map(function (a) { return a.x; });
  }
  function shareText(code, v) {
    var c = state.almanac.crops[code];
    return [T('बीज चाहिए') + ': ' + v.name,
      c.cropNameHi + ' (' + c.cropNameEn + ')' + (v.releasedBy ? ' • ' + v.releasedBy : '') + (v.releaseYear ? ' • ' + v.releaseYear : ''),
      (v.altNames || []).length ? T('अन्य नाम') + ': ' + v.altNames.join(', ') : '',
      T('प्रमाणित बीज (नीला टैग), पक्के बिल के साथ।'),
      '— ' + (window.mridakShareUrl ? window.mridakShareUrl().replace('https://', '') : 'mridak.com')].filter(Boolean).join('\n');
  }
  function dealer(code, i) {
    load().then(function (a) {
      var c = a.crops[code], v = c && c.varieties[i];
      if (!v) return;
      var main = v.name.split('(')[0].trim(), pop = (/\(([^)]+)\)/.exec(v.name) || [])[1];
      var alt = (v.altNames || []).filter(function (x) { return x !== pop && x !== main; });
      var alts = alternatives(code, v);
      close();
      var el = document.createElement('div');
      el.id = 'dealerCard'; el.className = 'dc-overlay'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', T('दुकानदार को दिखाएँ') + ': ' + v.name); lastFocus = document.activeElement;
      el.innerHTML = '<div class="dc-sheet">' +
        '<div class="dc-head"><span><i class="fa-solid fa-store"></i> ' + esc(T('दुकानदार को दिखाएँ')) + ' <small data-no-i18n>/ Show to seed dealer</small></span>' +
        '<button type="button" class="dc-x" onclick="KrishiVarieties.close()" aria-label="' + esc(T('बंद करें')) + '"><i class="fa-solid fa-xmark"></i></button></div>' +
        '<div class="dc-main">' +
          '<span class="dc-crop">' + cropIcon(code) + ' ' + esc(c.cropNameHi) + ' <span data-no-i18n>(' + esc(c.cropNameEn) + ')</span></span>' +
          '<span class="dc-label">' + esc(T('इस किस्म का बीज चाहिए')) + ' <small data-no-i18n>• Seed variety</small></span>' +
          '<strong class="dc-code" data-no-i18n>' + esc(main) + '</strong>' +
          (pop ? '<span class="dc-pop" data-no-i18n>' + esc(pop) + '</span>' : '') +
          (alt.length ? '<span class="dc-alt">' + esc(T('इन नामों से भी:')) + ' <b data-no-i18n>' + esc(alt.join(', ')) + '</b></span>' : '') +
          '<span class="dc-meta" data-no-i18n>' + esc([v.releasedBy, v.releaseYear || v.releaseYearText, days(v.durationDays, 'days')].filter(Boolean).join(' • ')) + '</span>' +
        '</div>' +
        '<div class="dc-btns"><button type="button" class="btn btn-secondary" onclick="KrishiVarieties.speak(\'' + code + '\',' + i + ')"><i class="fa-solid fa-volume-high"></i> ' + esc(T('नाम सुनें')) + '</button>' +
        '<button type="button" class="btn btn-primary" onclick="KrishiVarieties.share(\'' + code + '\',' + i + ')"><i class="fa-brands fa-whatsapp"></i> ' + esc(T('भेजें')) + '</button></div>' +
        '<div class="dc-sec"><h6><i class="fa-solid fa-tags"></i> ' + esc(T('बीज लेते समय जाँचें')) + '</h6><ul>' +
          '<li>' + esc(T('बोरी/पैकेट के टैग पर यही किस्म का नाम/कोड छपा हो — ब्रांड कोई भी हो, किस्म का कोड वही होना चाहिए।')) + '</li>' +
          '<li>' + esc(T('प्रमाणित बीज पर नीला टैग (आधार बीज पर सफ़ेद टैग); लॉट नंबर और जाँच की वैधता तिथि देखें।')) + '</li>' +
          '<li>' + esc(T('टैग पर QR कोड हो तो SATHI पोर्टल (seedtrace.gov.in) से स्कैन करके असली होने की जाँच करें।')) + '</li>' +
          '<li>' + esc(T('पक्का बिल लें जिसमें किस्म, लॉट नंबर और मात्रा लिखी हो — शिकायत/बीमा में काम आता है।')) + '</li></ul></div>' +
        (alts.length ? '<div class="dc-sec"><h6><i class="fa-solid fa-right-left"></i> ' + esc(T('यह न मिले तो इनमें से पूछें')) + '</h6><ul class="dc-alts">' + alts.map(function (x) {
          return '<li><b data-no-i18n>' + esc(x.name) + '</b><small>' + esc([days(x.durationDays, T('दिन')), x.releasedBy].filter(Boolean).join(' • ')) + '</small></li>';
        }).join('') + '</ul></div>' : '') +
        '<div class="dc-sec"><h6><i class="fa-solid fa-location-dot"></i> ' + esc(T('कहाँ मिलेगा')) + '</h6><p>' + esc(T('राष्ट्रीय बीज निगम (NSC), राज्य बीज निगम के केंद्र, KVK व कृषि विश्वविद्यालय के बीज काउंटर, सहकारी समिति और लाइसेंसधारी बीज विक्रेता।')) + '</p></div>' +
      '</div>';
      el.addEventListener('click', function (e) { if (e.target === el) close(); });
      document.body.appendChild(el);
      try { if (!(window.history.state && window.history.state.overlay)) window.history.pushState({ mridakView: document.body.getAttribute('data-view') || 'viewHome', overlay: 'dealer' }, ''); } catch (e) {}
      document.addEventListener('keydown', onKey);
      var x = el.querySelector('.dc-x'); if (x) x.focus();
      track('dealer_card_opened', { crop: code });
    });
  }
  var lastFocus = null;
  function onKey(e) { if (e.key === 'Escape') close(); }
  // byBack = the phone's Back button already removed the history step
  function close(byBack) { var el = $('dealerCard'); if (el && byBack !== true && window.history.state && window.history.state.overlay) { window.history.back(); return; } if (el) el.remove(); document.removeEventListener('keydown', onKey); if (window.speechSynthesis) window.speechSynthesis.cancel(); if (el && lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} } lastFocus = null; }
  function speak(code, i) {
    var v = state.almanac.crops[code].varieties[i], c = state.almanac.crops[code];
    if (!window.speechSynthesis) return;
    var u = new SpeechSynthesisUtterance(c.cropNameHi + ' की किस्म: ' + v.name.replace(/[()]/g, ', '));
    u.lang = 'hi-IN'; u.rate = 0.8;
    window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
    track('dealer_card_spoken', { crop: code });
  }
  function share(code, i) {
    var text = shareText(code, state.almanac.crops[code].varieties[i]);
    track('dealer_card_shared', { crop: code });
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }
  // From a variety card: find the variety by its exact name (and crop name if two crops share it)
  function dealerByName(name, cropEn) {
    load().then(function (a) {
      var hit = null;
      Object.keys(a.crops).some(function (code) {
        var c = a.crops[code];
        if (cropEn && c.cropNameEn !== cropEn) return false;
        var i = (c.varieties || []).findIndex(function (v) { return v.name === name; });
        if (i >= 0) { hit = [code, i]; return true; }
        return false;
      });
      if (hit) dealer(hit[0], hit[1]);
    });
  }

  window.KrishiVarieties = { search: function (q) { return load().then(function () { return search(q); }); }, onInput: onInput, dealer: dealer, dealerByName: dealerByName, details: details, close: close, speak: speak, share: share, mount: mountFinder };
  function init() { mountFinder(); document.addEventListener('krishi:i18n', function () { var s = $('varietyFinder'); if (s) { var q = ($('vfInput') || {}).value; delete s.dataset.ready; mountFinder(); if (q) { $('vfInput').value = q; paintResults(q); } } }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
