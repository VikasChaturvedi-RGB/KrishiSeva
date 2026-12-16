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
  // Live source: Vercel function in Mumbai (mandi-api/) that fetches data.gov.in per state,
  // CDN-cached for 6 h. data.gov.in refuses US servers, so this must run in India.
  var LIVE_API = window.KRISHI_MANDI_API || 'https://mandi-api-black.vercel.app/api/mandi?state=';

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
  function inr(n) { return '₹' + Math.round(Number(n)).toLocaleString('en-IN'); }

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
  var MISS = {}; // key → time of last "no file" answer, so filter taps don't refetch 404s
  function load(state) {
    var key = slug(state);
    if (!key) return Promise.resolve(null);
    if (cache[key]) return Promise.resolve(cache[key]);
    if (MISS[key] && Date.now() - MISS[key] < 10 * 60 * 1000) return Promise.resolve(null);
    if (typeof fetch !== 'function') return loadViaScript(key).catch(function () { return null; });
    // 1) live Mumbai API, 2) a file on GitHub, 3) the copy bundled with this build — newest wins
    var live = fetchJson(LIVE_API + encodeURIComponent(state), 12000)
      .then(function (d) { return d && d.crops && Object.keys(d.crops).length ? d : null; })
      .catch(function () { return null; });
    var remote = live.then(function (d) { return d ? null : fetchJson(REMOTE_BASE + key + '.json', 7000).catch(function () { return null; }); }); // backup only
    // The bundled copy is only a last resort (usually not deployed): no wasted requests when online
    var local = function () {
      return (location.protocol === 'file:' ? loadViaScript(key) : fetchJson('data/mandi/' + key + '.json', 5000)
        .catch(function () { return loadViaScript(key); })).catch(function () { return null; });
    };
    return Promise.all([live, remote]).then(function (r) {
      return r[0] || r[1] ? r : local().then(function (l) { return [null, null, l]; });
    }).then(function (r) {
      var d = newer(newer(r[0], r[1]), r[2]);
      if (d) cache[key] = d; else MISS[key] = Date.now();
      return d;
    });
  }

  // Farmer context → list of states. Older profiles store a region label such as
  // "Uttar Pradesh & Bihar" or "Andhra, Telangana & Karnataka": use every state in it.
  var REGION_ALIASES = { andhra: 'Andhra Pradesh', bengal: 'West Bengal', himachal: 'Himachal Pradesh' };
  function statesForContext(ctx) {
    if (ctx && ctx.exactState) return [ctx.exactState];
    return String((ctx && ctx.state) || '').split(/\s*(?:&|,)\s*/).map(function (x) {
      x = x.trim();
      return REGION_ALIASES[x.toLowerCase()] || x;
    }).filter(Boolean);
  }

  // Merge several states' files into one { meta, crops } (markets keep their own district)
  function merge(list) {
    var ok = list.filter(Boolean);
    if (!ok.length) return null;
    if (ok.length === 1) return ok[0];
    var crops = {};
    var asOf = '';
    ok.forEach(function (d) {
      if (d.meta && d.meta.asOf > asOf) asOf = d.meta.asOf;
      Object.keys(d.crops || {}).forEach(function (code) {
        var c = d.crops[code];
        var m = crops[code] || (crops[code] = { markets: [], latestArrivalDate: '' });
        m.markets = m.markets.concat(c.markets || []);
        if (c.latestArrivalDate > m.latestArrivalDate) m.latestArrivalDate = c.latestArrivalDate;
      });
    });
    return { meta: { asOf: asOf, state: ok.map(function (d) { return d.meta && d.meta.state; }).join(', ') }, crops: crops };
  }

  var ctxCache = {};
  function loadForContext(ctx) {
    var states = statesForContext(ctx);
    var key = states.join('|');
    return Promise.all(states.map(load)).then(function (list) {
      var d = merge(list);
      ctxCache[key] = d;
      return d;
    });
  }
  // Synchronous: whatever was already loaded for this farmer (null if nothing yet)
  function peek(ctx) {
    return ctxCache[statesForContext(ctx).join('|')] || null;
  }

  // Best (highest modal) market for ONE crop, farmer's district first. Never mixes crops.
  function bestFor(data, crop, district) {
    var list = rows(data, crop, district);
    if (!list.length) return null;
    var d = String(district || '').toLowerCase();
    var pool = list.filter(function (r) { return d && String(r.district).toLowerCase() === d; });
    if (!pool.length) pool = list;
    return pool.slice().sort(function (a, b) { return b.modalInrPerQtl - a.modalInrPerQtl; })[0];
  }

  function daysOld(iso) {
    if (!iso) return Infinity;
    var t = new Date(iso + 'T00:00:00+05:30').getTime();
    return Math.floor((Date.now() - t) / 86400000);
  }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00+05:30');
    return d.toLocaleDateString((window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN'), { day: 'numeric', month: 'short' });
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
    if (!list.length) {
      if (!data || !data.crops || !Object.keys(data.crops).length) return false;
      // We do have today's file, just not this crop in this area
      renderUnavailable(Object.assign({}, opts, { reason: 'crop', asOf: data.meta && data.meta.asOf }));
      return true;
    }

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
      // Compare markets for one crop only: the chosen crop, or the farmer's own crop on "All"
      var focus = opts.crop && opts.crop !== 'ALL' ? opts.crop : opts.farmerCrop;
      var best = focus ? bestFor(data, focus, opts.district) : null;
      if (best) {
        var inDistrict = dLower && String(best.district).toLowerCase() === dLower;
        bestBanner.style.display = '';
        bestBanner.innerHTML = (isEn() ? 'Highest ' + esc(cropLabel(best.crop)) + ' rate' : esc(cropLabel(best.crop)) + ' का सबसे ऊँचा भाव') +
          (inDistrict ? (isEn() ? ' in your district: ' : ' (आपका जिला): ') : ': ') +
          '<strong>' + esc(best.market) + ' — ' + inr(best.modalInrPerQtl) + '/' + (isEn() ? 'qtl' : 'क्विं') + '</strong> ' +
          '<small>(' + fmtDate(best.arrivalDate) + (isEn() ? '; freight not included)' : '; भाड़ा शामिल नहीं)') + '</small>';
      } else {
        bestBanner.style.display = 'none';
      }
    }

    // Where today's usual price sits between the lowest and highest price
    function rangeBar(r) {
      var lo = Number(r.minInrPerQtl), hi = Number(r.maxInrPerQtl), mo = Number(r.modalInrPerQtl);
      if (!(lo > 0) || !(hi >= lo)) return '';
      var pct = hi > lo ? Math.max(0, Math.min(100, (mo - lo) / (hi - lo) * 100)) : 50;
      return '<div class="mandi-range"><div class="mandi-range-track" aria-hidden="true"><span class="mandi-range-dot" style="left:' + pct.toFixed(0) + '%"></span></div>' +
        '<div class="mandi-range-ends"><span>' + (isEn() ? 'Lowest ' : 'सबसे कम ') + inr(lo) + '</span><span>' + (isEn() ? 'Highest ' : 'सबसे ज़्यादा ') + inr(hi) + '</span></div></div>';
    }

    listEl.innerHTML = list.map(function (r) {
      var mine = dLower && String(r.district).toLowerCase() === dLower;
      return '' +
        '<div class="mandi-item-card' + (mine ? ' is-mine' : '') + '">' +
        '  <div class="mandi-top-row">' +
        '    <div>' +
        '      <div class="mandi-title">' + esc(String(r.market).replace(/\bapmc\b/i, 'APMC')) + (mine ? ' <span class="mandi-mine-tag">' + (isEn() ? 'your district' : 'आपका जिला') + '</span>' : '') + '</div>' +
        '      <div class="mandi-sub"><span><i class="fa-solid fa-wheat-awn"></i> ' + esc(cropLabel(r.crop)) + (r.variety && r.variety !== 'Other' ? ' (' + esc(r.variety) + ')' : '') +
        '</span><span><i class="fa-solid fa-location-dot"></i> ' + esc(r.district) + '</span><span><i class="fa-regular fa-calendar"></i> ' + fmtDate(r.arrivalDate) + '</span></div>' +
        '    </div>' +
        '    <div>' +
        '      <div class="mandi-price-val">' + inr(r.modalInrPerQtl) + '<small>/' + (isEn() ? 'qtl' : 'क्विं') + '</small></div>' +
        '    </div>' +
        '  </div>' +
        rangeBar(r) +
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

  // Honest empty state: no invented prices, just where to check today's rate.
  function renderUnavailable(opts) {
    opts = opts || {};
    var listEl = document.getElementById('mandiCardsList');
    var bestBanner = document.getElementById('mandiBestNetBanner');
    var note = document.getElementById('mandiFreshnessNote');
    if (bestBanner) bestBanner.style.display = 'none';
    if (note) note.style.display = 'none';
    if (!listEl) return;
    var crop = opts.crop && opts.crop !== 'ALL' ? cropLabel(opts.crop) : '';
    var head = opts.reason === 'crop'
      ? (isEn() ? 'No ' + crop + ' prices reported in your area' + (opts.asOf ? ' (up to ' + fmtDate(opts.asOf) + ')' : '') + '.'
                : 'आपके क्षेत्र में ' + crop + ' का भाव' + (opts.asOf ? ' (' + fmtDate(opts.asOf) + ' तक)' : '') + ' दर्ज नहीं हुआ है।')
      : (isEn() ? "Today's mandi prices are not available right now." : 'आज के मंडी भाव अभी उपलब्ध नहीं हैं।');
    listEl.innerHTML = '' +
      '<div class="eco-section-card mandi-unavailable" role="status">' +
      '  <p style="font-weight:700;margin:0 0 6px;"><i class="fa-solid fa-circle-info"></i> ' + head + '</p>' +
      '  <p style="margin:0 0 10px;font-size:var(--t-s);">' + (isEn()
          ? 'We do not show guessed prices. Check the official rate before selling:'
          : 'हम अनुमानित भाव नहीं दिखाते। बेचने से पहले सरकारी भाव यहाँ देखें:') + '</p>' +
      '  <div style="display:flex;flex-wrap:wrap;gap:8px;">' +
      '    <a class="btn-install-chip mandi-link" href="https://enam.gov.in/web/dashboard/trade-data" target="_blank" rel="noopener">e-NAM</a>' +
      '    <a class="btn-install-chip mandi-link" href="https://agmarknet.gov.in/" target="_blank" rel="noopener">Agmarknet</a>' +
      '    <a class="btn-install-chip mandi-link" href="tel:18001801551">📞 1800-180-1551</a>' +
      '  </div>' +
      '</div>';
  }

  window.KrishiMandiDaily = {
    load: load, loadForContext: loadForContext, peek: peek, bestFor: bestFor,
    render: render, renderUnavailable: renderUnavailable, slug: slug, fmtDate: fmtDate, cropLabel: cropLabel,
    statesForContext: statesForContext, _rows: rows
  };
})();
