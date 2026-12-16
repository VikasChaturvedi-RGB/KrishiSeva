// ============================================================================
// MRIDAK — ALERTS (मौसम • योजना • नई किस्म • नई सुविधा)
// Four free sources, no server of our own:
//   1. Weather that can hurt the farmer's crops — Open-Meteo 5-day forecast for
//      their district + alerts-rules.js (heat, frost, heavy rain, storm/hail)
//   2. New schemes — scheme/subsidy stories from the agri-news API for the
//      farmer's state or all-India, plus hand-written items in data/alerts-feed.json
//   3. New varieties — varieties of the farmer's crops added by the monthly
//      almanac refresh (addedAt) or released last/this year
//   4. New app features — data/alerts-feed.json
//   5. Disease/pest outbreaks — farmers' photo checks clustered by district
//      (outbreak-radar.js → /api/outbreaks)
// Shown in the bell (header) and the Alerts screen. With permission, new alerts
// also appear as phone notifications (and the service worker checks weather in
// the background on Android where Periodic Background Sync is available).
// ============================================================================
(function () {
  'use strict';
  var PREF_KEY = 'mridak_alert_prefs_v1';
  var SEEN_KEY = 'mridak_alerts_seen_v1';
  var NOTIFIED_KEY = 'mridak_alerts_notified_v1';
  var CACHE_KEY = 'mridak_alerts_cache_v1';
  var GEO_KEY = 'mridak_weather_geo_v1';
  var NEWS_API = 'https://mandi-api-black.vercel.app/api/news';
  var TYPES = [
    { id: 'weather', icon: 'fa-cloud-bolt', label: 'मौसम चेतावनी', sub: 'लू, पाला, भारी वर्षा, आंधी-ओले' },
    { id: 'diary', icon: 'fa-book-open', label: 'डायरी याद', sub: 'दोबारा छिड़काव, कटाई की सुरक्षित तारीख' },
    { id: 'outbreak', icon: 'fa-bug', label: 'रोग-कीट प्रकोप', sub: 'आपके ज़िले/फसल में किसानों की रिपोर्ट' },
    { id: 'scheme', icon: 'fa-landmark', label: 'नई योजनाएं', sub: 'सरकारी योजना, अनुदान, किस्त' },
    { id: 'variety', icon: 'fa-seedling', label: 'नई किस्में', sub: 'आपकी फसल की नई सरकारी किस्में' },
    { id: 'feature', icon: 'fa-wand-magic-sparkles', label: 'ऐप में नया', sub: 'नई सुविधाएं' }
  ];
  var TYPE = {}; TYPES.forEach(function (t) { TYPE[t.id] = t; });
  var SCHEME_RE = /(योजना|स्कीम|अनुदान|सब्सिडी|किस्त|पीएम[-\s]?किसान|फसल बीमा|किसान क्रेडिट|scheme|yojana|subsidy|instal?lment|PM[-\s]?KISAN|PMFBY|Kisan Credit Card|\bMSP\b)/i;
  var MAX_AGE_DAYS = { weather: 6, diary: 2, outbreak: 14, scheme: 30, variety: 120, feature: 45 };

  var state = { list: [], loading: null, filter: 'all' };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function readJson(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function writeJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function T(s) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(String(s)) : String(s); }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }
  function today() { return new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10); } // the date in India
  function daysAgo(iso) { return Math.floor((Date.parse(today()) - Date.parse(String(iso).slice(0, 10))) / 86400000); }

  function prefs() { return Object.assign({ weather: true, diary: true, outbreak: true, scheme: true, variety: true, feature: true }, readJson(PREF_KEY, {})); }
  function setPref(id, on) { var p = prefs(); p[id] = !!on; writeJson(PREF_KEY, p); saveSwContext(); paint(); track('alert_pref_changed', { alert_type: id, on: on ? 'yes' : 'no' }); }

  function profile() {
    var p = window.KrishiPersona ? window.KrishiPersona.profile() : null;
    var ctx = {};
    try { ctx = window.getFarmerContext ? window.getFarmerContext() : {}; } catch (e) {}
    return { crops: (p && p.crops) || (ctx.crops || [ctx.crop]).filter(Boolean), stateEn: (p && p.stateEn) || ctx.exactState || '', stateHi: (p && p.stateHi) || '', month: (p && p.month) || new Date().getMonth() + 1, district: ctx.district || '' };
  }

  // ------------------------------------------------------------------ sources
  function weatherSource(pr) {
    var geo = readJson(GEO_KEY, null);
    var ready = geo && geo.lat ? Promise.resolve(geo)
      : (window.KrishiWeather ? window.KrishiWeather.refresh(true).then(function () { return readJson(GEO_KEY, null); }) : Promise.resolve(null));
    return ready.then(function (g) {
      if (!g || !g.lat) return [];
      var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + g.lat.toFixed(2) + '&longitude=' + g.lon.toFixed(2) +
        '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max,weather_code&forecast_days=6&timezone=Asia%2FKolkata';
      return fetch(url).then(function (r) { return r.json(); }).then(function (d) {
        return window.MridakAlertRules.weatherAlerts(d.daily, pr.crops, pr.month, g.label || pr.district);
      });
    }).catch(function () { return null; }); // null = keep last known weather alerts
  }

  function outbreakSource() {
    return window.KrishiOutbreaks ? window.KrishiOutbreaks.alertItems().catch(function () { return null; }) : Promise.resolve([]);
  }

  function feedSource() {
    return fetch('data/alerts-feed.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) { return d.items || []; }).catch(function () { return null; });
  }

  function newsSchemes(pr) {
    var fromNews = function (d) {
      var place = new RegExp('(' + [pr.stateEn, pr.stateHi].filter(Boolean).map(function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'i');
      var otherState = /(Andhra|Arunachal|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|बिहार|राजस्थान|मध्य प्रदेश|उत्तर प्रदेश|महाराष्ट्र|गुजरात|हरियाणा|पंजाब|छत्तीसगढ़|झारखंड|ओडिशा|कर्नाटक|तमिलनाडु|तेलंगाना|आंध्र|केरल|असम|उत्तराखंड|हिमाचल)/i;
      return (d.items || []).filter(function (it) {
        var t = (it.title || '') + ' ' + (it.summary || '');
        if (!SCHEME_RE.test(it.title || '')) return false; // the headline must be about a scheme
        var m = t.match(otherState);
        return !m || (pr.stateEn || pr.stateHi) && place.test(t); // all-India story, or about the farmer's state
      }).slice(0, 8).map(function (it) {
        return { id: 'news-' + (it.id || it.url), type: 'scheme', date: new Date(it.ts || Date.now()).toISOString().slice(0, 10), titleHi: it.title, bodyHi: it.summary || '', url: it.url, source: it.source, lang: it.lang };
      });
    };
    return fetch(NEWS_API).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(fromNews)
      .catch(function () { var c = readJson('mridak_news_v1', null); return c ? fromNews(c) : null; });
  }

  function varietySource(pr) {
    // share the one download of the crop file with the rest of the app
    var ai = window.KrishiAreaIntel;
    var load = ai && ai._almanac ? Promise.resolve(ai._almanac)
      : ai && ai.loadDatasets ? ai.loadDatasets().then(function (d) { return d.almanac; })
      : fetch('data/crop-variety-almanac.json').then(function (r) { return r.json(); });
    var year = Number(today().slice(0, 4));
    return load.then(function (a) {
      var out = [];
      pr.crops.forEach(function (code) {
        var c = a.crops[code];
        if (!c) return;
        (c.varieties || []).forEach(function (v) {
          var isNew = (v.addedAt && daysAgo(v.addedAt) <= MAX_AGE_DAYS.variety) || (v.releaseYear && v.releaseYear >= year - 1);
          var forState = !v.states || !v.states.length || !pr.stateEn || v.states.indexOf(pr.stateEn) >= 0;
          if (!isNew || !forState) return;
          out.push({ id: 'var-' + code + '-' + v.name, type: 'variety', date: v.addedAt || (v.releaseYear + '-01-01'), crops: [code],
            titleHi: c.cropNameHi + ' की नई किस्म: ' + v.name, bodyHi: [v.releasedBy, v.durationDays && ('अवधि ' + v.durationDays), v.noteHi].filter(Boolean).join(' • '), view: 'viewCropFit' });
        });
      });
      return out;
    }).catch(function () { return null; });
  }

  // ------------------------------------------------------------------ assemble
  function fitsFarmer(it, pr) {
    if (it.states && it.states.length && it.states.indexOf('ALL') < 0 && pr.stateEn && it.states.indexOf(pr.stateEn) < 0) return false;
    if (it.crops && it.crops.length && it.type !== 'weather' && it.type !== 'outbreak' && it.type !== 'diary' && !it.crops.some(function (c) { return pr.crops.indexOf(c) >= 0; })) return false;
    return daysAgo(it.date) <= (MAX_AGE_DAYS[it.type] || 30) && daysAgo(it.date) >= -10;
  }

  function refresh(force) {
    // force = the farm changed: an answer already on its way is for the old place, so ask again after it
    if (state.loading) return force === true ? state.loading.then(function () { return refresh(); }) : state.loading;
    var pr = profile();
    var cache = readJson(CACHE_KEY, { parts: {} });
    state.loading = Promise.all([weatherSource(pr), feedSource(), newsSchemes(pr), varietySource(pr), outbreakSource()]).then(function (r) {
      var parts = { weather: r[0], feed: r[1], news: r[2], variety: r[3], outbreak: r[4] };
      Object.keys(parts).forEach(function (k) { if (parts[k] === null) parts[k] = cache.parts[k] || []; });
      writeJson(CACHE_KEY, { at: Date.now(), parts: parts });
      var diary = window.KrishiSprayDiary ? window.KrishiSprayDiary.alertItems() : [];
      var all = [].concat(diary, parts.weather, parts.outbreak, parts.feed, parts.news, parts.variety).filter(function (it) { return it && it.type && fitsFarmer(it, pr); });
      var sevRank = { high: 0, medium: 1 };
      all.sort(function (a, b) {
        var sev = function (x) { return x.sev in sevRank ? sevRank[x.sev] : 2; }; // high is 0, so "|| 2" put it last
        var urg = function (x) { return x.type === 'weather' ? 0 : x.type === 'diary' ? 1 : x.type === 'outbreak' ? 2 : 3; };
        if (urg(a) !== urg(b)) return urg(a) - urg(b);
        if (a.type === 'weather' || a.type === 'outbreak' || a.type === 'diary') return sev(a) - sev(b) || (a.date < b.date ? -1 : 1);
        return a.date < b.date ? 1 : -1;
      });
      state.list = all;
      paint();
      notifyNew();
      saveSwContext();
      return all;
    }).then(function (x) { state.loading = null; return x; }, function () { state.loading = null; return state.list; });
    return state.loading;
  }

  function enabledList() { var p = prefs(); return state.list.filter(function (it) { return p[it.type]; }); }
  function unreadCount() { var seen = readJson(SEEN_KEY, {}); return enabledList().filter(function (it) { return !seen[it.id]; }).length; }
  function markAllSeen() { var seen = readJson(SEEN_KEY, {}); enabledList().forEach(function (it) { seen[it.id] = Date.now(); }); pruneAndWrite(SEEN_KEY, seen); paintBadge(); }
  function pruneAndWrite(k, obj) {
    var cutoff = Date.now() - 200 * 86400000;
    Object.keys(obj).forEach(function (id) { if (obj[id] < cutoff) delete obj[id]; });
    writeJson(k, obj);
  }

  // ------------------------------------------------------------------ phone notifications
  function canNotify() { return 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker; }
  function notifyNew() {
    if (!canNotify()) return;
    var done = readJson(NOTIFIED_KEY, {});
    var fresh = enabledList().filter(function (it) { return !done[it.id] && (it.type === 'weather' || daysAgo(it.date) <= 7); }).slice(0, 3);
    if (!fresh.length) return;
    navigator.serviceWorker.ready.then(function (reg) {
      fresh.forEach(function (it) {
        reg.showNotification(T(it.titleHi), { body: T(String(it.bodyHi || '').slice(0, 180)), tag: it.id, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './#alerts' } });
        done[it.id] = Date.now();
      });
      pruneAndWrite(NOTIFIED_KEY, done);
      track('alert_notification_shown', { count: fresh.length });
    }).catch(function () {});
  }
  function askPermission() {
    if (!('Notification' in window)) { msg('इस फ़ोन/ब्राउज़र में सूचना (नोटिफ़िकेशन) की सुविधा नहीं है।'); return; }
    Notification.requestPermission().then(function (p) {
      track('alert_permission', { result: p });
      if (p === 'granted') { registerPeriodic(); notifyNew(); }
      paint();
    });
  }
  // Android Chrome (installed app): let the service worker check weather about twice a day
  function registerPeriodic() {
    if (!navigator.serviceWorker) return;
    navigator.serviceWorker.ready.then(function (reg) {
      if (!reg.periodicSync) return;
      return navigator.permissions.query({ name: 'periodic-background-sync' }).then(function (st) {
        if (st.state === 'granted') return reg.periodicSync.register('mridak-alerts', { minInterval: 12 * 3600 * 1000 });
      });
    }).catch(function () {});
  }
  // What the service worker needs to check weather on its own (no localStorage there)
  function saveSwContext() {
    if (!('caches' in window)) return;
    var geo = readJson(GEO_KEY, null), pr = profile();
    var body = JSON.stringify({ lat: geo && geo.lat, lon: geo && geo.lon, label: geo && geo.label, crops: pr.crops, prefs: prefs(), notified: Object.keys(readJson(NOTIFIED_KEY, {})) });
    caches.open('mridak-alerts-ctx').then(function (c) { return c.put(new URL('alerts-ctx', document.baseURI).href, new Response(body, { headers: { 'Content-Type': 'application/json' } })); }).catch(function () {});
  }

  // ------------------------------------------------------------------ UI
  function msg(t) { var el = $('alertsMsg'); if (el) { el.textContent = t; el.hidden = false; } }
  function paintBadge() {
    var n = unreadCount();
    document.querySelectorAll('.alerts-badge').forEach(function (b) { b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n; });
    var btn = $('hdrAlertsBtn'); if (btn) btn.classList.toggle('has-alert', enabledList().some(function (it) { return (it.type === 'weather' || it.type === 'outbreak' || it.type === 'diary') && it.sev === 'high'; }));
  }
  function card(it, seen) {
    var t = TYPE[it.type];
    var open = it.url ? '<a class="al-link" href="' + esc(/^https?:\/\//.test(it.url) ? it.url : '#') + '" target="_blank" rel="noopener noreferrer">पूरी खबर पढ़ें <i class="fa-solid fa-arrow-up-right-from-square"></i></a>'
      : it.view ? '<button type="button" class="al-link" onclick="switchView(\'' + esc(it.view) + '\')">खोलें <i class="fa-solid fa-arrow-right"></i></button>' : '';
    var when = it.type === 'weather' || it.type === 'diary' ? '' : '<span class="al-date">' + esc(window.MridakAlertRules.fmtDay(it.date)) + '</span>';
    return '<article class="al-card al-' + it.type + (it.sev ? ' sev-' + it.sev : '') + (seen ? '' : ' unread') + '"' + (it.lang === 'en' ? ' data-no-i18n' : '') + '>' +
      '<span class="al-ic"><i class="fa-solid ' + t.icon + '"></i></span><div class="al-b">' +
      '<div class="al-top"><span class="al-type">' + esc(t.label) + '</span>' + when + '</div>' +
      '<h6>' + esc(it.titleHi) + '</h6>' + (it.bodyHi ? '<p>' + esc(it.bodyHi) + '</p>' : '') +
      (it.crops && it.crops.length && window.KrishiCrops ? '<div class="al-crops">' + it.crops.map(function (c) { return '<span>' + window.KrishiCrops.icon(c) + ' ' + esc(window.KrishiCrops.name(c)) + '</span>'; }).join('') + '</div>' : '') +
      (it.source ? '<small class="al-src">' + esc(it.source) + '</small>' : '') + open + '</div></article>';
  }
  function paint() {
    paintBadge();
    var root = $('alertsRoot');
    if (!root) return;
    var p = prefs(), seen = readJson(SEEN_KEY, {});
    var list = enabledList().filter(function (it) { return state.filter === 'all' || it.type === state.filter; });
    var perm = !('Notification' in window) ? 'none' : Notification.permission;
    root.innerHTML =
      '<div class="al-filters" role="tablist">' + [{ id: 'all', label: 'सभी' }].concat(TYPES).map(function (t) {
        var n = t.id === 'all' ? enabledList().length : enabledList().filter(function (it) { return it.type === t.id; }).length;
        return '<button type="button" class="al-chip' + (state.filter === t.id ? ' active' : '') + '" onclick="KrishiAlerts.filter(\'' + t.id + '\')">' + esc(t.label) + ' <b>' + n + '</b></button>';
      }).join('') + '</div>' +
      (list.length ? list.map(function (it) { return card(it, seen[it.id]); }).join('')
        : '<div class="al-empty"><i class="fa-regular fa-bell"></i><p>' + (state.loading ? 'अलर्ट जाँचे जा रहे हैं...' : state.filter === 'weather' || state.filter === 'all' ? 'अभी कोई अलर्ट नहीं — मौसम सामान्य है। नया कुछ होने पर यहाँ दिखेगा।' : 'इस प्रकार का कोई अलर्ट अभी नहीं। नया कुछ होने पर यहाँ दिखेगा।') + '</p></div>') +
      '<section class="al-settings"><h6><i class="fa-solid fa-sliders"></i> कौन-से अलर्ट चाहिए</h6>' + TYPES.map(function (t) {
        return '<label class="al-toggle"><span><i class="fa-solid ' + t.icon + '"></i><span><b>' + esc(t.label) + '</b><small>' + esc(t.sub) + '</small></span></span>' +
          '<input type="checkbox"' + (p[t.id] ? ' checked' : '') + ' onchange="KrishiAlerts.setPref(\'' + t.id + '\', this.checked)"></label>';
      }).join('') +
      (perm === 'granted' ? '<p class="al-perm ok"><i class="fa-solid fa-circle-check"></i> फ़ोन पर सूचना चालू है।</p>'
        : perm === 'denied' ? '<p class="al-perm"><i class="fa-solid fa-bell-slash"></i> फ़ोन की सेटिंग में इस ऐप/वेबसाइट की सूचनाएं बंद हैं — वहाँ से चालू करें।</p>'
        : perm === 'none' ? '' : '<button type="button" class="btn btn-primary btn-block" onclick="KrishiAlerts.askPermission()"><i class="fa-solid fa-bell"></i> फ़ोन पर सूचना पाएं</button>') +
      '<p class="al-note">मौसम: Open-Meteo पूर्वानुमान (अगले 5 दिन), IMD चेतावनी सीमा के अनुसार • रोग-कीट: किसानों की फोटो जाँच (ज़िला स्तर, बिना नाम) • योजनाएं: कृषि समाचार स्रोत • किस्में: ICAR/कृषि विश्वविद्यालय। आधिकारिक चेतावनी हेतु मेघदूत/मौसम ऐप व KVK 1800-180-1551 देखें।</p>' +
      '<p id="alertsMsg" class="al-note" hidden></p></section>';
  }

  function render() {
    paint();
    refresh().then(function () { markAllSeen(); });
    track('alerts_viewed', {});
  }
  function open() { if (typeof switchView === 'function') switchView('viewAlerts'); }

  // Notification tap → ./#alerts
  function fromHash() { if (location.hash === '#alerts') { setTimeout(open, 600); } }

  window.KrishiAlerts = { refresh: refresh, render: render, open: open, setPref: setPref, askPermission: askPermission, filter: function (f) { state.filter = f; paint(); }, list: function () { return state.list; } };

  function init() {
    var cache = readJson(CACHE_KEY, null);
    if (cache && cache.parts) state.list = [].concat(window.KrishiSprayDiary ? window.KrishiSprayDiary.alertItems() : [], cache.parts.weather || [], cache.parts.outbreak || [], cache.parts.feed || [], cache.parts.news || [], cache.parts.variety || []).filter(function (it) { return fitsFarmer(it, profile()); });
    paintBadge();
    // first refresh after the page has loaded (it fetches news, weather and the crop file)
    // The saved alerts show at once (above); the network refresh (news, weather, crop file)
    // waits for the farmer to touch the page, or 12 s after loading, so the first screen
    // never waits on it and a slow news server cannot show up as a page-load error.
    var refreshed = false;
    function firstRefresh() { if (refreshed) return; refreshed = true; refresh(); }
    ['pointerdown', 'keydown', 'scroll'].forEach(function (e) { window.addEventListener(e, function () { setTimeout(firstRefresh, 1500); }, { once: true, passive: true }); });
    if (document.readyState === 'complete') setTimeout(firstRefresh, 12000); else window.addEventListener('load', function () { setTimeout(firstRefresh, 12000); });
    setInterval(refresh, 3 * 3600 * 1000);
    if ('Notification' in window && Notification.permission === 'granted') registerPeriodic();
    fromHash();
    document.addEventListener('krishi:i18n', function () { if ($('alertsRoot') && document.querySelector('#viewAlerts.active')) paint(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
