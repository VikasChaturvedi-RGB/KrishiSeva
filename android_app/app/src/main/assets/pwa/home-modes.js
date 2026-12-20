// ============================================================================
// MRIDAK — CONTENT-ADAPTIVE MODES
// "आज आपकी क्या मदद करें?" → doctor | grow | sell | money. MODES is the content schema
// (labels, theme colour, which screens belong to it, how its Home panel is drawn).
// The choice sets <html data-mode / data-home>; modes.css swaps colour, layout and
// card anatomy; render() swaps the content — no page reload, nothing is refetched
// that another module already has. Screens opened from anywhere take their own
// mode's colour (mandi is always "sell"), and Home returns to the farmer's choice.
// ============================================================================
(function () {
  'use strict';
  var KEY = 'mridak_home_mode_v1';
  var SEE_CURE = 'पूरा इलाज देखें';
  var MODES = {
    doctor: { color: '#14532d', views: ['viewCamera', 'viewProcessing', 'viewQuestionnaire', 'viewRecommendation', 'viewSearchHistory', 'viewMitra', 'viewAlerts'], render: renderDoctor },
    grow: { color: '#4a2610', views: ['viewCalendar', 'viewCropFit', 'viewSoilAtlas', 'viewFertGuide', 'viewClinic', 'viewFarm', 'viewFarmTech', 'viewStateMatrix', 'viewDiary'], render: renderGrow },
    sell: { color: '#451a3a', views: ['viewMandi'], render: renderSell },
    money: { color: '#14305f', views: ['viewSchemes', 'viewAgriNews'], render: renderMoney }
  };
  var VIEW = {}; Object.keys(MODES).forEach(function (m) { MODES[m].views.forEach(function (v) { VIEW[v] = m; }); });
  var root = document.documentElement, home = read();

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function read() { try { var m = localStorage.getItem(KEY); return MODES[m] ? m : 'doctor'; } catch (e) { return 'doctor'; } }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }
  function persona() { return window.KrishiPersona; }
  function ctx() { try { return window.getFarmerContext ? window.getFarmerContext() : {}; } catch (e) { return {}; } }
  function crops() { var p = persona(); return p ? p.profile().crops : []; }
  function name(c) { return persona() ? persona().cropName(c) : c; }
  function icon(c) { return (window.MRIDAK_CROP_META && window.MRIDAK_CROP_META[c] && window.MRIDAK_CROP_META[c].icon) || '🌱'; }
  function inr(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
  function put(id, html) { var el = $(id); if (el && el._h !== html) { el.innerHTML = html; el._h = html; } return el; }

  function paint(mode) {
    root.setAttribute('data-mode', mode);
    var meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', MODES[mode].color);
  }
  function select(mode, byUser) {
    if (!MODES[mode]) return;
    home = mode;
    root.setAttribute('data-home', mode);
    document.querySelectorAll('.hm-tab').forEach(function (t) { var on = t.dataset.m === mode; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    paint(mode);
    MODES[mode].render();
    if (!byUser) return;
    try { localStorage.setItem(KEY, mode); } catch (e) {}
    var panel = document.querySelector('.hm-panel[data-panel="' + mode + '"]');
    if (panel) { panel.classList.remove('hm-in'); void panel.offsetWidth; panel.classList.add('hm-in'); }
    track('home_mode_selected', { mode: mode });
  }
  function onView(view) {
    paint(view === 'viewHome' ? home : VIEW[view] || home);
    if (view === 'viewCamera') ownCropsFirst('cropSelectionBar', 'selectCrop', true);
    if (view === 'viewMandi') ownCropsFirst('mandiCropBar', 'filterMandiByCrop', false);
  }
  // The farmer's own crops lead every crop bar; the scan starts on the main crop instead of wheat
  function ownCropsFirst(barId, fn, choose) {
    var bar = $(barId), mine = crops(), sig = mine.join();
    if (!bar || !sig || bar.dataset.mine === sig) return;
    bar.dataset.mine = sig;
    var before = bar.querySelector('#mandiCropAllBtn'), at = before ? before.nextSibling : bar.firstChild;
    mine.forEach(function (c) {
      var b = [].slice.call(bar.querySelectorAll('button')).filter(function (x) { return (x.getAttribute('onclick') || '').indexOf("'" + c + "'") > 0; })[0];
      if (!b) { b = document.createElement('button'); b.className = 'crop-chip'; b.setAttribute('onclick', fn + "('" + c + "', this)"); b.textContent = name(c); }
      bar.insertBefore(b, at);
      at = b.nextSibling;
    });
    if (choose) { var f = bar.querySelector('button'); if (f) setTimeout(function () { f.click(); }, 0); }
  }
  function refresh() { try { MODES[home].render(); } catch (e) { console.warn('[home-modes]', e); } }

  // ------------------------------------------------------------------ doctor
  // First disease + pest of each crop. data/home-watch.json is small, so the cards show
  // at once; the full almanac (~95 KB) is only needed once a crop is opened.
  var watch = null, watchLoading = null;
  function loadWatch() {
    if (!watchLoading) watchLoading = fetch('data/home-watch.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (w) { watch = w; return w; }).catch(function () { watchLoading = null; return null; });
    return watchLoading;
  }
  function watchList(code, a) {
    if (a) {
      var list = ((a.crops[code] || {}).agronomy || {}).keyDiseases || [];
      return [list.filter(function (x) { return x.type !== 'pest'; })[0], list.filter(function (x) { return x.type === 'pest'; })[0]].filter(Boolean);
    }
    return (watch && watch[code]) || [];
  }
  function renderDoctor() {
    var p = persona(), a = p && p.almanac();
    if (!a && !watch) {
      loadWatch().then(function (w) {
        if (w) refresh();
        else if (p) p.loadAlmanac().then(function (x) { if (x) refresh(); });
      });
      return;
    }
    var cards = [];
    crops().forEach(function (code) {
      watchList(code, a).forEach(function (x) { cards.push({ code: code, d: x }); });
    });
    put('homeWatch', cards.slice(0, 8).map(function (c) {
      var pest = c.d.type === 'pest';
      return '<article class="hm-wcard"' + (pest ? ' style="--kc:var(--c-amber)"' : '') + '><span class="k">' + icon(c.code) + ' <span>' + esc(name(c.code)) + '</span> · <b>' + (pest ? 'कीट' : 'रोग') + '</b></span>' +
        '<h4>' + esc(c.d.nameHi) + '</h4><p>' + esc(c.d.remedyHi) + '</p><button type="button" onclick="KrishiModes.openCrop(\'' + c.code + '\')">' + SEE_CURE + '</button></article>';
    }).join(''));
    var el = $('homeOutbreak'), c = ctx();
    if (!el || !window.KrishiOutbreaks || !c.exactState) { if (el) el.hidden = true; return; }
    window.KrishiOutbreaks.load(c.exactState).then(function (data) {
      if (data === null) { el.hidden = true; return; }
      var hit = window.KrishiOutbreaks._relevant(data, { district: c.district || '', crops: crops() }).filter(function (x) { return x.mine || x.myCrop; })[0];
      el.hidden = false; el.className = 'hm-line' + (hit ? ' alert' : '');
      el.innerHTML = '<i class="fa-solid ' + (hit ? 'fa-triangle-exclamation' : 'fa-circle-check') + '"></i><span>' + (hit
        ? '<b>' + esc(hit.district) + '</b>: <span>' + esc(name(hit.crop)) + '</span> — ' + esc(hit.nameEn || '') + '<small>' + hit.farmers + ' <span>किसानों की फोटो जाँच में मिला</span></small>'
        : '<span>आसपास कोई रोग-कीट प्रकोप नहीं</span><small>किसानों की फोटो जाँच, पिछले 14 दिन</small>') + '</span><i class="fa-solid fa-chevron-right"></i>';
    });
  }

  // ------------------------------------------------------------------ grow
  function renderGrow() { if (persona()) persona().renderCrop(); }
  function openCrop(code) {
    if (persona()) persona().setCrop(code);
    select('grow', true);
    setTimeout(function () { var el = document.querySelector('#homeForYou .fy-prot') || $('homeForYou'); if (el) { var f = el.closest('.fy-fact') || el; f.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 380);
  }

  // ------------------------------------------------------------------ sell
  function renderSell() {
    var M = window.KrishiMandiDaily, c = ctx();
    if (!M) return;
    var had = M.peek(c);
    if (had) return drawSell(had, c);
    put('homeSellHero', '<h2>भाव लाए जा रहे हैं…</h2>');
    M.loadForContext(c).then(function (d) { drawSell(d, c); }, function () { drawSell(null, c); });
  }
  function drawSell(data, c) {
    var M = window.KrishiMandiDaily, mine = String(c.district || '').toLowerCase();
    var rows = crops().map(function (code) { return { code: code, r: data ? M.bestFor(data, code, c.district) : null }; });
    var top = rows.filter(function (x) { return x.r; })[0];
    if (top) {
      var r = top.r, lo = r.minInrPerQtl, hi = r.maxInrPerQtl, pos = hi > lo ? Math.max(4, Math.min(96, (r.modalInrPerQtl - lo) / (hi - lo) * 100)) : 50;
      put('homeSellHero', '<h2>' + icon(top.code) + ' <span>' + esc(name(top.code)) + '</span></h2>' +
        '<p class="hm-price"><span data-no-i18n>' + inr(r.modalInrPerQtl) + '</span><small> / क्विंटल</small></p>' +
        '<p><span data-no-i18n>' + esc(r.market) + '</span> · ' + esc(M.fmtDate(r.arrivalDate)) + ' · ' + (String(r.district).toLowerCase() === mine ? '<span>आपके ज़िले में सबसे ऊँचा भाव</span>' : '<span>राज्य में सबसे ऊँचा भाव</span>') + '</p>' +
        (hi > lo ? '<div class="hm-range"><div><i style="left:' + pos.toFixed(0) + '%"></i></div><p><span><span>कम से कम</span> ' + inr(lo) + '</span><span><span>ज़्यादा से ज़्यादा</span> ' + inr(hi) + '</span></p></div>' : '') +
        '<button type="button" class="hm-cta" onclick="openEcosystemView(\'viewMandi\')">सभी मंडियों से तुलना करें</button>');
    } else {
      put('homeSellHero', '<h2>आपकी फसल का आज का भाव नहीं आया</h2><p>एगमार्कनेट पर आवक दर्ज होते ही यहाँ दिखेगा। तब तक दूसरी फसलों व मंडियों के भाव देखें।</p>' +
        '<button type="button" class="hm-cta" onclick="openEcosystemView(\'viewMandi\')">मंडी भाव देखें</button>');
    }
    var rest = rows.filter(function (x) { return x !== top; }); // the hero already shows the first one
    if ($('homeSellRows')) $('homeSellRows').parentNode.hidden = !rest.length;
    put('homeSellRows', rest.map(function (x) {
      return '<button type="button" class="hm-row" onclick="openEcosystemView(\'viewMandi\')"><span class="e">' + icon(x.code) + '</span><span class="n"><span>' + esc(name(x.code)) + '</span>' +
        (x.r ? '<small data-no-i18n>' + esc(x.r.market) + ' · ' + esc(M.fmtDate(x.r.arrivalDate)) + '</small></span><span class="v" data-no-i18n>' + inr(x.r.modalInrPerQtl) + '</span>'
          : '</span><span class="v none">आज भाव नहीं आया</span>') + '</button>';
    }).join(''));
  }

  // ------------------------------------------------------------------ money
  var AMOUNT = [[/PM-KISAN/, '₹6,000', 'हर साल'], [/KCC/, '4%', 'ब्याज पर ऋण'], [/PMFBY/, '2%', 'खरीफ प्रीमियम'], [/SMAM/, '50%', 'तक अनुदान'], [/KUSUM/, '☀️', 'पंप अनुदान']];
  function renderMoney() {
    var p = persona();
    if (!p) return;
    var list = p.schemes().map(function (s) { var a = AMOUNT.filter(function (x) { return x[0].test(s.t); })[0] || ['', '', '']; return { amt: a[1], unit: a[2], t: s.t, d: s.d }; });
    // States that have stayed out of PMFBY or run their own scheme; the farmer should ask locally too
    var note = $('homeInsNote'); if (note) note.hidden = ['Punjab', 'Bihar', 'West Bengal'].indexOf(ctx().exactState) < 0;
    var st = typeof window.flagshipFor === 'function' ? window.flagshipFor(ctx()) : null;
    if (st) list.splice(1, 0, { amt: st.annualBenefitInr ? inr(st.annualBenefitInr) : '<i class="fa-solid fa-landmark"></i>', raw: true, unit: st.annualBenefitInr ? 'हर साल' : 'राज्य योजना', t: st.titleHi, d: st.descHi });
    put('homeBook', list.map(function (s) {
      return '<div class="hm-entry"><div class="a">' + (s.raw ? s.amt : esc(s.amt)) + '<small>' + esc(s.unit) + '</small></div><div class="b"><strong>' + esc(s.t) + '</strong><p>' + esc(s.d) + '</p></div></div>';
    }).join(''));
    p.renderNews();
  }

  window.KrishiModes = { select: select, onView: onView, refresh: refresh, openCrop: openCrop, current: function () { return home; }, MODES: MODES };

  function init() {
    var list = document.querySelector('.hm-tabs');
    if (list) {
      list.addEventListener('click', function (e) { var t = e.target.closest('.hm-tab'); if (t) select(t.dataset.m, true); });
      list.addEventListener('keydown', function (e) {
        var step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!step) return;
        var tabs = [].slice.call(list.querySelectorAll('.hm-tab')), n = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
        e.preventDefault(); select(n.dataset.m, true); n.focus();
      });
    }
    select(home, false);
    // The mic steps aside while reading down and returns on scrolling up
    var last = 0; window.addEventListener('scroll', function () { var y = window.scrollY; if (Math.abs(y - last) < 12) return; document.body.classList.toggle('fab-away', y > last && y > 80); last = y; }, { passive: true });
    onView(document.body.getAttribute('data-view') || 'viewHome');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
