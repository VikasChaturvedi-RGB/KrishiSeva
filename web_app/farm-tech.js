// ============================================================================
// MRIDAK — FARM TECHNOLOGY BY CROP
// Home: three picture tiles under "आज आपकी क्या मदद करें?" (machines, water, applying
// fertilizer/spray) for one crop, with a picker for every crop. A tile opens
// #viewFarmTech: name, picture, what it is for, how to use it, and the research
// going on for that crop. Content: farm-tech-data.js; photo credits:
// farm-tech-photos.js. Both load only when the screen is opened.
// ============================================================================
(function () {
  'use strict';
  var crop = null, sec = 'm', picked = false, loading = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }
  function data() { return window.MRIDAK_FARM_TECH; }
  function photos() { return window.MRIDAK_FARM_TECH_PHOTOS || {}; }
  function catalog() { return window.MRIDAK_CROP_CATALOG || []; }
  function known(code) { return catalog().some(function (c) { return c.code === code; }); }
  function myCrops() { try { return window.KrishiPersona.profile().crops.filter(known); } catch (e) { return []; } }
  function nameOf(code) { return window.KrishiPersona ? window.KrishiPersona.cropName(code) : code; }
  function iconOf(code) { var m = (window.MRIDAK_CROP_META || {})[code]; return (m && m.icon) || '🌱'; }

  // ------------------------------------------------------------ which crops an item is for
  // spec: "CEREAL @TREE COTTON -MAIZE" → group names, @sets, crop codes; "*" all; "-" removes
  function expand(spec, d, depth) {
    var out = {};
    if (depth > 4) return out;
    spec.split(/\s+/).forEach(function (tok) {
      if (!tok) return;
      var minus = tok.charAt(0) === '-', t = minus ? tok.slice(1) : tok, hit = {};
      if (t.charAt(0) === '@') hit = expand(d.sets[t.slice(1)] || '', d, (depth || 0) + 1);
      else catalog().forEach(function (c) { if (t === '*' || c.code === t || c.group === t) hit[c.code] = 1; });
      Object.keys(hit).forEach(function (k) { if (minus) delete out[k]; else out[k] = 1; });
    });
    return out;
  }
  // Fewest crops first: what is special to this crop leads, what suits every crop comes last
  function itemsFor(code, section) {
    var d = data();
    if (!d) return [];
    return d.items.filter(function (it) {
      if (!it._for) { it._for = expand(it.c, d, 0); it._n = Object.keys(it._for).length; }
      return it.sec === section && it._for[code];
    }).sort(function (a, b) { return a._n - b._n; });
  }

  // ------------------------------------------------------------ loading
  function script(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = function () { s.remove(); no(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function load() {
    if (data()) return Promise.resolve();
    if (!loading) loading = Promise.all([script('farm-tech-data.js'), script('farm-tech-photos.js').catch(function () {})]).catch(function (e) { loading = null; throw e; });
    return loading;
  }

  // ------------------------------------------------------------ crop choice
  function current() {
    var mine = myCrops();
    if (!crop || (!picked && mine.length && mine.indexOf(crop) < 0)) crop = mine[0] || 'WHEAT';
    return crop;
  }
  function pickerHtml(id) {
    return '<select id="' + id + '" class="ft-select" aria-label="फसल बदलें" onchange="KrishiFarmTech.setCrop(this.value)">' + (window.KrishiCrops ? window.KrishiCrops.optionsHtml(current()) : '') + '</select>';
  }
  function setCrop(code) {
    if (!known(code)) return;
    crop = code; picked = true;
    renderHome();
    if ($('viewFarmTech') && $('viewFarmTech').classList.contains('active')) render();
    track('farm_tech_crop', { crop: code });
  }

  // ------------------------------------------------------------ home
  function renderHome() {
    var box = $('homeTechCrop');
    if (!box) return;
    var code = current(), key = code + '|' + ((window.KrishiCrops && catalog().length) || 0);
    if (box._k === key) return;
    box._k = key;
    box.innerHTML = '<span class="ft-now"><span aria-hidden="true">' + iconOf(code) + '</span> <b>' + esc(nameOf(code)) + '</b></span><label class="ft-change"><span>फसल बदलें</span>' + pickerHtml('homeTechSelect') + '</label>';
  }
  function open(section) {
    sec = section;
    if (typeof window.openEcosystemView === 'function') window.openEcosystemView('viewFarmTech');
    track('farm_tech_open', { section: section, crop: current() });
  }
  function setSec(section) { sec = section; render(); track('farm_tech_open', { section: section, crop: current() }); }

  // ------------------------------------------------------------ the screen
  function sourceHtml(ref) {
    if (!ref) return '';
    var p = ref.split(':'), s = data().src[p[0]];
    if (!s) return '';
    return '<a class="ft-src" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-book-open" aria-hidden="true"></i> <span>' + esc(s.name) + '</span>' + (p[1] ? ', <span>पेज</span> ' + esc(p[1]) : '') + '</a>';
  }
  function photoHtml(it) {
    var p = it.img && photos()[it.img];
    if (!p) return '<div class="ft-nophoto"><i class="fa-solid ' + data().sections[it.sec].icon + '" aria-hidden="true"></i><span>इसकी खुली अनुमति वाली फोटो अभी नहीं मिली</span></div>';
    var note = p.draw ? 'समझाने के लिए बनाया चित्र' : (p.like || it.like || it.st === 'lab') ? 'मिलती-जुलती चीज़ की फोटो' : '';
    return '<figure class="ft-photo"><img src="images/farm-tech/' + esc(it.img) + (p.draw ? '.svg' : '.webp') + '" width="480" height="320" loading="lazy" decoding="async" alt="' + esc(it.hi) + '">' +
      (note ? '<figcaption>' + note + '</figcaption>' : '') + '</figure>';
  }
  function creditHtml(it) {
    var p = it.img && photos()[it.img];
    if (!p || p.draw) return '';
    return '<p class="ft-credit"><span>फोटो</span>: <a href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer" data-no-i18n>' + esc(p.by) + '</a>, <a href="' + esc(p.licUrl || p.url) + '" target="_blank" rel="noopener noreferrer" data-no-i18n>' + esc(p.lic) + '</a>, <span>काटकर छोटी की गई</span></p>';
  }
  function cardHtml(it) {
    return '<article class="ft-card' + (it.st === 'lab' ? ' lab' : '') + '">' + photoHtml(it) +
      '<div class="ft-body">' + (it.st === 'lab' ? '<span class="ft-tag">खोज जारी, बाज़ार में नहीं</span>' : '') +
      '<h4>' + esc(it.hi) + '</h4><p class="ft-en" lang="en" data-no-i18n>' + esc(it.en) + '</p>' +
      '<h5>किस काम आता है</h5><p>' + esc(it.use) + '</p>' +
      '<h5>' + (it.st === 'lab' ? 'कैसे काम करता है' : 'कैसे इस्तेमाल करें') + '</h5><ol>' + it.how.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ol>' +
      (it.gain ? '<p class="ft-gain"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> <span>' + esc(it.gain) + '</span></p>' : '') +
      (it.care ? '<p class="ft-care"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> <span>' + esc(it.care) + '</span></p>' : '') +
      sourceHtml(it.src) + creditHtml(it) + '</div></article>';
  }
  // What our crop almanac already says about this crop's water and weeds
  function cropFact(code) {
    var a = window.KrishiPersona && window.KrishiPersona.almanac && window.KrishiPersona.almanac();
    var g = a && a.crops && a.crops[code] && a.crops[code].agronomy;
    if (!g) return '';
    var t = sec === 'w' ? g.waterHi : sec === 'a' ? (g.weedControl || {}).noteHi : (g.weedControl || {}).cultureHi;
    if (!t) return '';
    return '<div class="ft-fact"><h3>' + (sec === 'w' ? 'इस फसल को पानी कब और कितना' : sec === 'a' ? 'इस फसल में दवा से पहले' : 'इस फसल की निराई-गुड़ाई') + '</h3><p>' + esc(t) + '</p></div>';
  }
  function render() {
    var root = $('farmTechRoot');
    if (!root) return;
    if (!data()) {
      root.innerHTML = '<div class="fy-loading"><i class="fa-solid fa-circle-notch fa-spin"></i> खुल रहा है...</div>';
      load().then(render, function () {
        root.innerHTML = '<p>अभी नहीं खुला। इंटरनेट देखकर फिर कोशिश करें।</p><button type="button" class="btn-primary" onclick="KrishiFarmTech.render()">फिर कोशिश करें</button>';
      });
      return;
    }
    var d = data(), code = current(), mine = myCrops(), all = itemsFor(code, sec), help = d.help[sec];
    var now = all.filter(function (i) { return i.st === 'now'; }), lab = all.filter(function (i) { return i.st === 'lab'; });
    var P = window.KrishiPersona;
    if (P && P.almanac && !P.almanac() && P.loadAlmanac && !render._a) { render._a = 1; P.loadAlmanac().then(function (x) { if (x) render(); }); }
    root.innerHTML =
      (mine.length > 1 ? '<div class="hm-crops" role="group" aria-label="फसल चुनें">' + mine.map(function (c) {
        return '<button type="button" class="hm-crop" aria-pressed="' + (c === code) + '" onclick="KrishiFarmTech.setCrop(\'' + c + '\')"><span>' + iconOf(c) + '</span><b>' + esc(nameOf(c)) + '</b></button>';
      }).join('') + '</div>' : '') +
      '<div class="ft-crop"><span class="ft-now"><span aria-hidden="true">' + iconOf(code) + '</span> <b>' + esc(nameOf(code)) + '</b></span><label class="ft-change"><span>फसल बदलें</span>' + pickerHtml('farmTechSelect') + '</label></div>' +
      '<div class="ft-secs" role="group" aria-label="विषय चुनें">' + Object.keys(d.sections).map(function (k) {
        return '<button type="button" aria-pressed="' + (k === sec) + '" onclick="KrishiFarmTech.setSec(\'' + k + '\')"><i class="fa-solid ' + d.sections[k].icon + '" aria-hidden="true"></i><span>' + esc(d.sections[k].hi) + '</span></button>';
      }).join('') + '</div>' + cropFact(code) +
      '<div class="ft-list">' + now.map(cardHtml).join('') + '</div>' +
      '<div class="ft-help"><p>' + esc(help.text) + '</p>' + sourceHtml(help.src) + '</div>' +
      '<h3 class="ft-h">इस फसल पर नई खोज</h3>' +
      (lab.length ? '<p class="ft-sub">ये चीज़ें सरकारी संस्थानों में जाँची जा रही हैं। अभी खरीदने की जल्दी न करें।</p><div class="ft-list">' + lab.map(cardHtml).join('') + '</div>'
        : '<p class="ft-sub">ICAR की ताज़ा रिपोर्ट में इस फसल के लिए ऐसी कोई नई चीज़ नहीं मिली।</p>');
  }

  window.KrishiFarmTech = { open: open, setCrop: setCrop, setSec: setSec, render: render, renderHome: renderHome, itemsFor: itemsFor, load: load };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderHome); else renderHome();
})();
