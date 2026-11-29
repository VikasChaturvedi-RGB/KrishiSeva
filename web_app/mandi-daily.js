// ============================================================================
// MRIDAK — DAILY MANDI PRICES (Agmarknet via data.gov.in, refreshed every day
// by .github/workflows/daily-mandi-prices.yml into data/mandi/<state>.json)
// ----------------------------------------------------------------------------
// Shows only what Agmarknet reported: market, district, variety, min/max/modal
// ₹ per quintal and the arrival date. Distance/freight are unknown for real
// markets, so lot value is shown as gross with "freight extra" — never invented.
// ============================================================================
(function () {
  'use strict';
  var cache = {};
  // The daily GitHub Action commits fresh files to the public repo; reading them
  // straight from GitHub (CORS-enabled, ~5 min cache) means prices update every
  // day without redeploying the website. Override with window.KRISHI_MANDI_REMOTE_BASE.
  var REMOTE_BASE = window.KRISHI_MANDI_REMOTE_BASE ||
    'https://raw.githubusercontent.com/VikasChaturvedi-RGB/KrishiSeva/main/backend/src/data/mandi/';

  function fetchJson(url, ms) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null;
    return fetch(url, { cache: 'no-cache', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function newer(a, b) {
    if (!a) return b; if (!b) return a;
    return String((b.meta && b.meta.asOf) || '') > String((a.meta && a.meta.asOf) || '') ? b : a;
  }

  function slug(state) {
    return String(state || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function isEn() { return (window.currentLanguage || 'hi') === 'en'; }
  function inr(n) { return '₹' + Number(n).toLocaleString('en-IN'); }

  function loadViaScript(key) {
    return new Promise(function (resolve, reject) {
      var g = window.KRISHI_MANDI_DAILY || {};
      if (g[key]) return resolve(g[key]);
      var el = document.createElement('script');
      el.src = 'data/mandi/' + key + '.js';
      el.onload = function () { var d = (window.KRISHI_MANDI_DAILY || {})[key]; d ? resolve(d) : reject(new Error('missing')); };
      el.onerror = function () { reject(new Error('no file')); };
      document.head.appendChild(el);
    });
  }

  // state → { meta, crops } or null when we have no daily file for that state
  function load(state) {
    var key = slug(state);
    if (!key) return Promise.resolve(null);
    if (cache[key]) return Promise.resolve(cache[key]);
    if (typeof fetch !== 'function') return loadViaScript(key).catch(function () { return null; });
    // 1) today's file from GitHub, 2) the copy bundled with this build — use whichever is newer
    var remote = fetchJson(REMOTE_BASE + key + '.json', 7000).catch(function () { return null; });
    var local = (location.protocol === 'file:' ? loadViaScript(key) : fetchJson('data/mandi/' + key + '.json', 5000)
      .catch(function () { return loadViaScript(key); })).catch(function () { return null; });
    return Promise.all([remote, local]).then(function (r) {
      var d = newer(r[0], r[1]);
      if (d) cache[key] = d;
      return d;
    });
  }

  function daysOld(iso) {
    if (!iso) return Infinity;
    var t = new Date(iso + 'T00:00:00+05:30').getTime();
    return Math.floor((Date.now() - t) / 86400000);
  }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00+05:30');
    return d.toLocaleDateString(isEn() ? 'en-IN' : 'hi-IN', { day: 'numeric', month: 'short' });
  }

  function cropLabel(code) {
    var m = (window.MRIDAK_CROP_META || {})[code];
    if (m) return isEn() ? m.en : m.hi;
    return code.replace(/_/g, ' ').toLowerCase();
  }

  // Build the list of market rows for a crop filter, farmer's district first.
  function rows(data, cropFilter, district) {
    var crops = data && data.crops ? data.crops : {};
    var codes = cropFilter && cropFilter !== 'ALL' ? [cropFilter] : Object.keys(crops);
    var out = [];
    codes.forEach(function (code) {
      var c = crops[code];
      if (!c) return;
      c.markets.forEach(function (m) { out.push(Object.assign({ crop: code }, m)); });
    });
    var d = String(district || '').toLowerCase();
    out.sort(function (a, b) {
      var ad = d && String(a.district).toLowerCase() === d ? 1 : 0;
      var bd = d && String(b.district).toLowerCase() === d ? 1 : 0;
      return bd - ad || String(b.arrivalDate).localeCompare(String(a.arrivalDate)) || b.modalInrPerQtl - a.modalInrPerQtl;
    });
    return out.slice(0, cropFilter && cropFilter !== 'ALL' ? 25 : 30);
  }

  // Renders into the existing mandi screen. Returns true when daily data was shown.
  function render(data, opts) {
    var listEl = document.getElementById('mandiCardsList');
    var bestBanner = document.getElementById('mandiBestNetBanner');
    var note = document.getElementById('mandiFreshnessNote');
    if (!listEl || !data) return false;
    var list = rows(data, opts.crop, opts.district);
    if (!list.length) return false;

    var asOf = data.meta && data.meta.asOf;
    var age = daysOld(asOf);
    if (note) {
      note.style.display = '';
      var stale = age > 3;
      note.style.background = stale ? '#fef3c7' : '#ecfdf5';
      note.style.borderColor = stale ? '#fcd34d' : '#86efac';
      note.style.color = stale ? '#78350f' : '#14532d';
      note.innerHTML = '<i class="fa-solid fa-' + (stale ? 'circle-info' : 'circle-check') + '"></i> ' + (isEn()
        ? 'Agmarknet mandi prices (data.gov.in), reported up to <strong>' + fmtDate(asOf) + '</strong>' + (stale ? ' — not updated for ' + age + ' days; confirm before selling.' : '. Updated daily.')
        : 'एगमार्कनेट मंडी भाव (data.gov.in), <strong>' + fmtDate(asOf) + '</strong> तक की आवक' + (stale ? ' — ' + age + ' दिन से अपडेट नहीं; बेचने से पहले पुष्टि करें।' : '। रोज़ अपडेट।'));
    }

    var qty = Math.max(1, Number(opts.lotQtl || 25));
    var dLower = String(opts.district || '').toLowerCase();
    if (bestBanner) {
      var pool = list.filter(function (r) { return dLower && String(r.district).toLowerCase() === dLower; });
      if (!pool.length) pool = list;
      var best = pool.slice().sort(function (a, b) { return b.modalInrPerQtl - a.modalInrPerQtl; })[0];
      bestBanner.innerHTML = (isEn() ? 'Highest modal rate' : 'सबसे ऊँचा मॉडल भाव') +
        (pool !== list ? (isEn() ? ' in your district: ' : ' (आपका जिला): ') : ': ') +
        '<strong>' + esc(best.market) + ' — ' + inr(best.modalInrPerQtl) + '/' + (isEn() ? 'qtl' : 'क्विं') + '</strong> ' +
        '<small>(' + esc(cropLabel(best.crop)) + ', ' + fmtDate(best.arrivalDate) + (isEn() ? '; freight not included)' : '; भाड़ा शामिल नहीं)') + '</small>';
    }

    listEl.innerHTML = list.map(function (r) {
      var mine = dLower && String(r.district).toLowerCase() === dLower;
      return '' +
        '<div class="mandi-item-card">' +
        '  <div class="mandi-top-row">' +
        '    <div>' +
        '      <div class="mandi-title">' + esc(r.market) + (mine ? ' <span class="mandi-mine-tag">' + (isEn() ? 'your district' : 'आपका जिला') + '</span>' : '') + '</div>' +
        '      <div class="mandi-sub"><i class="fa-solid fa-wheat-awn"></i> ' + esc(cropLabel(r.crop)) + (r.variety && r.variety !== 'Other' ? ' (' + esc(r.variety) + ')' : '') +
        ' • <i class="fa-solid fa-location-dot"></i> ' + esc(r.district) + ' • <i class="fa-regular fa-calendar"></i> ' + fmtDate(r.arrivalDate) + '</div>' +
        '    </div>' +
        '    <div>' +
        '      <div class="mandi-price-val">' + inr(r.modalInrPerQtl) + '<small>/' + (isEn() ? 'qtl' : 'क्विं') + '</small></div>' +
        '      <div class="mandi-msp-tag">' + (isEn() ? 'Range ' : 'दायरा ') + inr(r.minInrPerQtl) + '–' + inr(r.maxInrPerQtl) + '</div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="mandi-metrics-row">' +
        '    <div class="mandi-metric-box"><span>' + (isEn() ? 'Lot value (' : 'लॉट मूल्य (') + qty + (isEn() ? ' qtl, modal)' : ' क्विं, मॉडल भाव)') + '</span>' +
        '      <strong class="text-green">' + inr(Math.round(r.modalInrPerQtl * qty)) + '</strong></div>' +
        '    <div class="mandi-metric-box"><span>' + (isEn() ? 'Freight & hamali' : 'भाड़ा व हमाली') + '</span>' +
        '      <strong>' + (isEn() ? 'extra — ask locally' : 'अलग — स्थानीय पूछें') + '</strong></div>' +
        '  </div>' +
        '</div>';
    }).join('');
    return true;
  }

  window.KrishiMandiDaily = { load: load, render: render, slug: slug, _rows: rows };
})();
