// ============================================================================
// MRIDAK — AGRICULTURE NEWS (ICAR · state & central agricultural universities ·
// KVK · agri companies). Data: mandi-api/api/news.js (Vercel, Mumbai), which
// reads publishers' RSS feeds. Each card = headline + the publisher's own
// summary + a link to the original article. Last copy kept for offline use.
// ============================================================================
(function () {
  'use strict';
  var API = 'https://mandi-api-black.vercel.app/api/news';
  var CACHE_KEY = 'mridak_news_v1';

  var GROUPS = [
    { id: 'mine', label: 'मेरे लिए', icon: 'fa-user-check' },
    { id: 'all', label: 'सभी', icon: 'fa-newspaper' },
    { id: 'icar', label: 'ICAR', icon: 'fa-flask' },
    { id: 'sau', label: 'राज्य कृषि विश्वविद्यालय', icon: 'fa-building-columns' },
    { id: 'cau', label: 'केंद्रीय विश्वविद्यालय', icon: 'fa-landmark' },
    { id: 'kvk', label: 'KVK', icon: 'fa-tractor' },
    { id: 'company', label: 'कृषि कंपनियाँ', icon: 'fa-industry' }
  ];
  var LABEL = {}; GROUPS.forEach(function (g) { LABEL[g.id] = g; });

  var state = { data: null, group: 'all', lang: 'all', loading: false, autoMine: false };
  // 'mine' = the farmer's crops or state (personalise.js)
  function inGroup(it, g) {
    if (g === 'all') return true;
    if (g === 'mine') { var m = window.KrishiPersona && window.KrishiPersona.newsMatch(window.KrishiPersona.profile()); return m ? m(it) : false; }
    return it.cat === g;
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : '#'; }

  function ago(ts) {
    var m = Math.max(1, Math.round((Date.now() - ts) / 60000));
    if (m < 60) return m + ' मिनट पहले';
    var h = Math.round(m / 60);
    if (h < 24) return h + ' घंटे पहले';
    var d = Math.round(h / 24);
    if (d < 8) return d + ' दिन पहले';
    try { return new Date(ts).toLocaleDateString((window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN'), { day: 'numeric', month: 'short' }); } catch (e) { return d + ' दिन पहले'; }
  }

  function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; } }
  function writeCache(d) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch (e) {} }

  function card(it) {
    var g = LABEL[it.cat] || LABEL.all; if (it.cat === 'mine') g = LABEL.all;
    var url = safeUrl(it.url);
    return '<article class="news-card" lang="' + (it.lang === 'hi' ? 'hi' : 'en') + '"' + (it.lang === 'hi' ? '' : ' data-no-i18n') + '>' +
      '<div class="news-meta"><span class="news-badge news-' + esc(it.cat) + '"><i class="fa-solid ' + g.icon + '"></i> ' + esc(g.label) + '</span>' +
      '<span class="news-time">' + esc(ago(it.ts)) + '</span></div>' +
      '<h4 class="news-title"><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(it.title) + '</a></h4>' +
      (it.summary ? '<p class="news-summary">' + esc(it.summary) + '</p>' : '') +
      '<a class="news-source" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
      '<span>पूरी खबर पढ़ें — <strong>' + esc(it.source) + '</strong></span> <i class="fa-solid fa-arrow-up-right-from-square"></i></a>' +
      '</article>';
  }

  function renderList() {
    var list = $('newsList');
    if (!list) return;
    var d = state.data;
    if (!d || !d.items) {
      list.innerHTML = state.loading
        ? '<div class="news-empty"><i class="fa-solid fa-circle-notch fa-spin"></i> ताज़ा कृषि समाचार लोड हो रहे हैं...</div>'
        : '<div class="news-empty"><i class="fa-solid fa-wifi"></i> समाचार लोड नहीं हो सके। इंटरनेट जांचकर दोबारा खोलें।</div>';
      return;
    }
    if (!state.autoMine) {
      state.autoMine = true;
      if (state.group === 'all' && d.items.filter(function (it) { return inGroup(it, 'mine'); }).length >= 3) {
        state.group = 'mine';
        document.querySelectorAll('#newsChips .news-chip').forEach(function (b) { b.classList.toggle('active', b.dataset.group === 'mine'); });
      }
    }
    var items = d.items.filter(function (it) {
      return inGroup(it, state.group) && (state.lang === 'all' || it.lang === state.lang);
    });
    // chip counts
    GROUPS.forEach(function (g) {
      var el = document.querySelector('#newsChips [data-group="' + g.id + '"] .news-count');
      if (!el) return;
      var n = d.items.filter(function (it) { return inGroup(it, g.id) && (state.lang === 'all' || it.lang === state.lang); }).length;
      el.textContent = n;
    });
    list.innerHTML = items.length ? items.slice(0, 80).map(card).join('')
      : '<div class="news-empty"><i class="fa-regular fa-folder-open"></i> इस श्रेणी में पिछले 45 दिनों की कोई खबर अभी नहीं मिली। नई खबरें आते ही यहाँ दिखेंगी।</div>';
    var upd = $('newsUpdated');
    if (upd && d.updatedAt) upd.textContent = 'अपडेट: ' + ago(Date.parse(d.updatedAt)) + (d.offline ? ' (ऑफ़लाइन कॉपी)' : '');
  }

  function load(force) {
    state.loading = true;
    if (!state.data) state.data = readCache();
    renderList();
    return fetch(API, { cache: 'no-store' }) // the server refreshes feeds itself every 30 min
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { if (!d || !Array.isArray(d.items)) throw new Error('bad'); d.items = d.items.filter(function (it) { return !/^app-update/.test(it.id); }); state.data = d; writeCache(d); })
      .catch(function () { var c = readCache(); if (c) { c.offline = true; state.data = c; } })
      .then(function () { state.loading = false; renderList(); });
  }

  function setGroup(id) {
    state.group = id;
    document.querySelectorAll('#newsChips .news-chip').forEach(function (b) { b.classList.toggle('active', b.dataset.group === id); });
    renderList();
  }
  function setLang(l) {
    state.lang = l;
    document.querySelectorAll('#newsLang button').forEach(function (b) { b.classList.toggle('active', b.dataset.lang === l); });
    renderList();
  }

  function render() {
    var root = $('agriNewsRoot');
    if (!root) return;
    if (!root.dataset.built) {
      root.dataset.built = '1';
      root.innerHTML =
        '<div class="news-intro"><i class="fa-solid fa-newspaper"></i><span>ICAR, कृषि विश्वविद्यालयों, KVK और कृषि कंपनियों की ताज़ा खबरें — हर कार्ड में छोटा सारांश और मूल स्रोत का लिंक।</span></div>' +
        '<div class="news-chips" id="newsChips">' + GROUPS.map(function (g) {
          return '<button type="button" class="news-chip' + (g.id === state.group ? ' active' : '') + '" data-group="' + g.id + '"><i class="fa-solid ' + g.icon + '"></i> ' + g.label + ' <span class="news-count"></span></button>';
        }).join('') + '</div>' +
        '<div class="news-toolbar"><div class="news-lang" id="newsLang">' +
        '<button type="button" data-lang="all" class="active">सभी भाषा</button><button type="button" data-lang="hi">हिंदी</button><button type="button" data-lang="en" data-no-i18n>English</button></div>' +
        '<button type="button" class="news-refresh" id="newsRefresh" title="ताज़ा करें"><i class="fa-solid fa-rotate"></i></button></div>' +
        '<p class="news-updated" id="newsUpdated"></p>' +
        '<div id="newsList" class="news-list"></div>' +
        '<p class="news-note"><i class="fa-solid fa-circle-info"></i> खबरें व सारांश संबंधित प्रकाशकों (कृषि जागरण, कृषक जगत, BusinessLine, Economic Times, The Hindu, AgroSpectrum, Agriculture Post, Agri News) की फ़ीड से लिए गए हैं; अधिकार उन्हीं के हैं। ' +
        'पूरी व सही जानकारी के लिए मूल खबर पढ़ें — मृदक इन खबरों की सत्यता की पुष्टि नहीं करता। अधिकतर अंग्रेज़ी खबरें मूल भाषा में दिखाई जाती हैं।</p>';
      root.querySelector('#newsChips').addEventListener('click', function (e) { var b = e.target.closest('.news-chip'); if (b) setGroup(b.dataset.group); });
      root.querySelector('#newsLang').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setLang(b.dataset.lang); });
      root.querySelector('#newsRefresh').addEventListener('click', function () { load(false); });
    }
    var fresh = state.data && state.data.updatedAt && (Date.now() - Date.parse(state.data.updatedAt) < 15 * 60000) && !state.data.offline;
    if (fresh) renderList(); else load(false);
  }

  window.KrishiAgriNews = { render: render, setGroup: setGroup, load: load };
})();
