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

  // Our site's own daily file (built by the price-pages job): every state, last 14 days. It fills
  // in when today's feed is still thin (early morning) and gives the trend, chart and all-India price.
  var SITE = /(^|\.)mridak\.com$/.test(location.hostname) ? '' : 'https://mridak.com';
  var HIST = null, MSPS = null;
  function loadHist() { if (!HIST) HIST = fetchJson(SITE + '/mandi/history.json', 10000).catch(function () { HIST = null; return null; }); return HIST; }
  function loadMsp() { if (!MSPS) MSPS = fetchJson(SITE + '/mandi/msp.json', 8000).catch(function () { MSPS = null; return null; }); return MSPS; }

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

  // history.json entry for one state → the same { meta, crops } shape as the live feed
  function fromHist(store, state) {
    var s = store && store[state];
    if (!s) return null;
    var crops = {}, asOf = '';
    Object.keys(s).forEach(function (code) {
      var v = s[code];
      if (!v || !v.markets || daysOld(v.date) > 60) return;
      crops[code] = {
        markets: v.markets.map(function (m) { return { market: m[0], district: m[1], variety: m[2], minInrPerQtl: m[3], modalInrPerQtl: m[4], maxInrPerQtl: m[5], arrivalDate: m[6] }; }),
        latestArrivalDate: v.date, days: v.days || [], median: v.median, count: v.count, com: v.com
      };
      if (v.date > asOf) asOf = v.date;
    });
    return Object.keys(crops).length ? { meta: { asOf: asOf, state: state }, crops: crops } : null;
  }
  function names(list) { var o = {}; list.forEach(function (m) { o[m.market] = 1; }); return o; }
  // Live feed + our daily file: a fuller newer day wins; a thin newer day only adds its markets
  function combine(live, hist) {
    if (!live) return hist; if (!hist) return live;
    var crops = {};
    Object.keys(hist.crops).forEach(function (k) { crops[k] = Object.assign({}, hist.crops[k]); });
    Object.keys(live.crops || {}).forEach(function (code) {
      var L = live.crops[code], H = crops[code], lm = (L.markets || []).filter(function (m) { return m.modalInrPerQtl > 0; });
      if (!lm.length) return;
      var n = Object.keys(names(lm)).length, ld = L.latestArrivalDate || lm[0].arrivalDate;
      var med = L.medianModalInrPerQtl || lm[0].modalInrPerQtl;
      if (!H) { crops[code] = { markets: lm, latestArrivalDate: ld, days: [[ld, med]], median: med, count: L.marketsReporting || n }; return; }
      if (ld <= H.latestArrivalDate) return;
      if (n >= 3) {
        crops[code] = Object.assign({}, H, { markets: lm, latestArrivalDate: ld, median: med, count: L.marketsReporting || n,
          days: (H.days || []).filter(function (d) { return d[0] !== ld; }).concat([[ld, med]]) });
      } else {
        var seen = names(lm);
        crops[code] = Object.assign({}, H, { markets: lm.concat(H.markets.filter(function (m) { return !seen[m.market]; }))
          .sort(function (a, b) { return b.modalInrPerQtl - a.modalInrPerQtl; }) });
      }
    });
    var asOf = [hist.meta.asOf, live.meta && live.meta.asOf].sort().pop();
    return { meta: { asOf: asOf, state: hist.meta.state }, crops: crops };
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
    return Promise.all([live, remote, loadHist()]).then(function (r) {
      var h = fromHist(r[2], state);
      return r[0] || r[1] || h ? [r[0], r[1], null, h] : local().then(function (l) { return [null, null, l, null]; });
    }).then(function (r) {
      var d = combine(newer(newer(r[0], r[1]), r[2]), r[3]);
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
    extras(function () { if (document.getElementById('mandiCardsList')) render(data, opts); });
    var list = rows(data, opts.crop, opts.district);
    if (!list.length) {
      if (!data || !data.crops || !Object.keys(data.crops).length) return false;
      // We do have today's file, just not this crop in this area
      renderUnavailable(Object.assign({}, opts, { reason: 'crop', asOf: data.meta && data.meta.asOf }));
      return true;
    }

    var asOf = data.meta && data.meta.asOf;
    if (note) note.style.display = 'none';
    var qty = Math.max(1, Number(opts.lotQtl || 25));
    var dLower = String(opts.district || '').toLowerCase();
    var focus = opts.crop && opts.crop !== 'ALL' ? opts.crop : '';
    var c = focus && data.crops && data.crops[focus];
    if (bestBanner) bestBanner.style.display = 'none';

    // "All crops": one tile per crop, farmer's crop first — tap opens that crop
    if (!c) {
      var codes = Object.keys(data.crops || {}).filter(function (k) { var x = data.crops[k]; return x && x.markets && x.markets.length; });
      codes.sort(function (p, q) { return (q === opts.farmerCrop) - (p === opts.farmerCrop) || ((data.crops[q].count || 0) - (data.crops[p].count || 0)); });
      listEl.innerHTML = '<div class="md-wrap"><p class="md-src">' + (isEn() ? 'Agmarknet (data.gov.in), up to ' : 'एगमार्कनेट (data.gov.in), ') + fmtDate(asOf) + (isEn() ? '' : ' तक') + '</p>' +
        '<div class="md-tiles">' + codes.map(function (k) {
          var x = data.crops[k], tr = trendOf(x);
          return '<button type="button" class="md-tile" onclick="KrishiMandiDaily.pick(\'' + k + '\')">' +
            '<b>' + esc(cropLabel(k)) + '</b><strong>' + inr(medianOf(x)) + '</strong><small>' + (isEn() ? 'per qtl' : 'प्रति क्विं') + ' • ' + fmtDate(x.latestArrivalDate) + '</small>' +
            (tr ? '<span class="md-tr ' + tr.cls + '">' + tr.arrow + ' ' + tr.pct + '%</span>' : '') + '</button>';
        }).join('') + '</div></div>';
      return true;
    }

    var med = medianOf(c), mk = c.markets.slice().sort(function (p, q) {
      var pd = dLower && String(p.district).toLowerCase() === dLower ? 1 : 0, qd = dLower && String(q.district).toLowerCase() === dLower ? 1 : 0;
      return qd - pd || q.modalInrPerQtl - p.modalInrPerQtl;
    });
    var tr = trendOf(c), ms = mspFor(focus, c), nat = indiaFor(focus, c);
    var today = new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
    var chip = function (cls, top, sub) { return '<span class="md-chip ' + cls + '"><b>' + top + '</b><small>' + sub + '</small></span>'; };
    var chips = [
      tr ? chip(tr.cls, tr.arrow + ' ' + tr.pct + '%', fmtDate(tr.from) + ' → ' + fmtDate(c.latestArrivalDate)) : '',
      ms ? (ms.p.length > 1 ? chip('eq', 'MSP ' + ms.p.map(inr).join('–'), ms.label)
        : chip(cmp(med, ms.p[0], 2).cls, 'MSP ' + inr(ms.p[0]), cmp(med, ms.p[0], 2).arrow + ' ' + inr(Math.abs(med - ms.p[0])) + ' • ' + ms.label)) : '',
      nat ? chip(cmp(med, nat.p, 3).cls, (isEn() ? 'All India ' : 'पूरा भारत ') + inr(nat.p), cmp(med, nat.p, 3).arrow + ' ' + inr(Math.abs(med - nat.p)) + ' • ' + nat.n + (isEn() ? ' states' : ' राज्य')) : ''
    ].join('');
    var best = mk.slice().sort(function (p, q) { return q.modalInrPerQtl - p.modalInrPerQtl; })[0];
    var hero = '<div class="md-hero">' +
      '<div class="md-price"><strong>' + inr(med) + '</strong> <span>' + (isEn() ? 'per quintal' : 'प्रति क्विंटल') + '</span></div>' +
      '<span class="md-kg">₹' + (med / 100).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + (isEn() ? ' per kg' : ' प्रति किलो') + '</span>' +
      (chips ? '<div class="md-chips">' + chips + '</div>' : '') +
      '<div class="md-lot"><span>' + qty + (isEn() ? ' qtl' : ' क्विं') + ' × ' + inr(med) + '</span><b>≈ ' + inr(med * qty) + '</b>' +
      (best && best.modalInrPerQtl > med ? '<small>' + (isEn() ? 'Best market, ' : 'सबसे ऊँची मंडी, ') + esc(clean(best.market)) + ': ' + inr(best.modalInrPerQtl * qty) + '</small>' : '') +
      '<small>' + (isEn() ? 'Freight & hamali extra' : 'भाड़ा व हमाली अलग') + '</small></div>' +
      '<p class="md-src">' + (c.count || mk.length) + (isEn() ? ' markets • ' : ' मंडी • ') + fmtDate(c.latestArrivalDate) + ' • Agmarknet' +
      (c.latestArrivalDate < today && daysOld(c.latestArrivalDate) >= 1 ? '<br>' + (isEn() ? 'Today\u2019s prices are not in yet.' : 'आज का भाव अभी नहीं आया।') : '') + '</p>' +
      (ms ? '<p class="md-note">' + (isEn() ? 'Government buying at MSP is not available in every state or for every crop.' : 'MSP पर सरकारी खरीद हर राज्य और हर फसल में नहीं होती।') + '</p>' : '') +
      '</div>';

    var days = (c.days || []).slice(-10), chart = '';
    if (days.length > 2) {
      var vals = days.map(function (d) { return d[1]; }), lo = Math.min.apply(null, vals) * 0.85, hi = Math.max.apply(null, vals);
      chart = '<h3 class="md-h">' + (isEn() ? 'Earlier days' : 'पिछले दिनों का भाव') + '</h3><div class="md-bars" aria-hidden="true">' + days.map(function (d) {
        return '<div><span>' + Math.round(d[1]).toLocaleString('en-IN') + '</span><i style="height:' + (hi > lo ? Math.round(15 + 85 * (d[1] - lo) / (hi - lo)) : 60) + '%"></i><small>' + fmtDate(d[0]) + '</small></div>';
      }).join('') + '</div>';
    }

    var top = Math.max.apply(null, mk.map(function (m) { return m.modalInrPerQtl; })), floor = Math.min.apply(null, mk.map(function (m) { return m.modalInrPerQtl; })) * 0.8;
    var row = function (m) {
      var mine = dLower && String(m.district).toLowerCase() === dLower;
      return '<div class="md-row' + (mine ? ' is-mine' : '') + '"><p><b>' + esc(clean(m.market)) + '</b><small>' + esc(m.district) + (mine ? ' • ' + (isEn() ? 'your district' : 'आपका जिला') : '') +
        (m.arrivalDate !== c.latestArrivalDate ? ' • ' + fmtDate(m.arrivalDate) : '') + '</small></p>' +
        '<span class="md-bar"><i style="width:' + (top > floor ? Math.max(6, Math.round(100 * (m.modalInrPerQtl - floor) / (top - floor))) : 60) + '%"></i></span>' +
        '<p class="md-n"><b>' + inr(m.modalInrPerQtl) + '</b><small>' + (m.minInrPerQtl && m.maxInrPerQtl && m.minInrPerQtl !== m.maxInrPerQtl ? inr(m.minInrPerQtl) + '–' + inr(m.maxInrPerQtl) : '') + '</small></p></div>';
    };
    var listHtml = '<h3 class="md-h">' + (isEn() ? 'Price by market (₹ per quintal)' : 'मंडीवार भाव (₹ प्रति क्विंटल)') + '</h3><div class="md-list">' +
      mk.slice(0, 8).map(row).join('') + (mk.length > 8 ? '<details><summary>+' + (mk.length - 8) + '</summary>' + mk.slice(8).map(row).join('') + '</details>' : '') + '</div>';
    listEl.innerHTML = '<div class="md-wrap">' + hero + chart + listHtml + '</div>';
    return true;
  }

  function clean(n) { return String(n || '').replace(/\s*\bapmc\b\.?/ig, '').trim() || n; }
  function medianOf(c) {
    if (c.median) return c.median;
    var a = c.markets.map(function (m) { return m.modalInrPerQtl; }).sort(function (p, q) { return p - q; }), h = a.length >> 1;
    return a.length % 2 ? a[h] : Math.round((a[h - 1] + a[h]) / 2);
  }
  function cmp(v, ref, tol) {
    var p = Math.round(Math.abs(v - ref) / ref * 100);
    return p < tol ? { cls: 'eq', arrow: '≈', pct: p } : v > ref ? { cls: 'up', arrow: '▲', pct: p } : { cls: 'dn', arrow: '▼', pct: p };
  }
  // First kept day against the latest, when they are at least 2 days apart
  function trendOf(c) {
    var d = c.days || [];
    if (d.length < 3) return null;
    var first = d[0], last = d[d.length - 1];
    if ((Date.parse(last[0]) - Date.parse(first[0])) / 864e5 < 2) return null;
    var r = cmp(last[1], first[1], 3);
    return { cls: r.cls, arrow: r.arrow, pct: r.pct, from: first[0] };
  }
  // MSP from the official PIB table (mridak.com/mandi/msp.json), only for the matching product and season
  var MSP_T = null;
  function mspFor(code, c) {
    var m = MSP_T && MSP_T.crops && MSP_T.crops[code], date = c.latestArrivalDate;
    if (!m || !c.com || !new RegExp(m.com).test(c.com)) return null;
    for (var i = 0; i < m.seasons.length; i++) if (m.seasons[i].from <= date && date <= m.seasons[i].to) return m.seasons[i];
    return null;
  }
  var HIST_T = null;
  function indiaFor(code, c) {
    if (!HIST_T) return null;
    var meds = [];
    Object.keys(HIST_T).forEach(function (st) {
      var v = HIST_T[st] && HIST_T[st][code];
      if (v && v.com === c.com && Math.abs(Date.parse(v.date) - Date.parse(c.latestArrivalDate)) <= 3 * 864e5) meds.push(v.median);
    });
    if (meds.length < 3) return null;
    meds.sort(function (p, q) { return p - q; });
    var h = meds.length >> 1;
    return { p: meds.length % 2 ? meds[h] : Math.round((meds[h - 1] + meds[h]) / 2), n: meds.length };
  }
  // Fetch the two extras once; draw again when they arrive
  function extras(redraw) {
    if (MSP_T && HIST_T) return;
    Promise.all([loadMsp(), loadHist()]).then(function (r) {
      var changed = (!MSP_T && r[0]) || (!HIST_T && r[1]);
      MSP_T = MSP_T || r[0]; HIST_T = HIST_T || r[1];
      if (changed && redraw) redraw();
    });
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
    pick: function (code) {
      var chip = null;
      document.querySelectorAll('#mandiCropBar .crop-chip').forEach(function (b) { if ((b.getAttribute('onclick') || '').indexOf("'" + code + "'") >= 0) chip = b; });
      if (typeof window.filterMandiByCrop === 'function') window.filterMandiByCrop(code, chip);
      var bar = document.getElementById('mandiCropBar'); if (bar) bar.scrollIntoView({ block: 'nearest' });
    },
    render: render, renderUnavailable: renderUnavailable, slug: slug, fmtDate: fmtDate, cropLabel: cropLabel,
    statesForContext: statesForContext, _rows: rows
  };
})();
