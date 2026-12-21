// ============================================================================
// MRIDAK — ALERTS (मौसम • योजना • नई किस्म • नई सुविधा)
// Sources:
//   1. Weather that can hurt the farmer's crops — Open-Meteo forecast for their
//      place + official warnings for their district (/api/warnings, NDMA/IMD).
//      alerts-rules.js turns both into cause → effect → loss → what to do, only
//      for crops this farmer grows. The place and crops stay on the phone.
//   2. New schemes — scheme/subsidy stories from the agri-news API for the
//      farmer's state or all-India, plus hand-written items in data/alerts-feed.json
//   3. New varieties — varieties of the farmer's crops added by the monthly
//      almanac refresh (addedAt) or released last/this year
//   4. New app features — data/alerts-feed.json
//   5. Disease/pest outbreaks — farmers' photo checks clustered by district
//      (outbreak-radar.js → /api/outbreaks)
// Shown in the bell (header) and the Alerts screen. With permission, new alerts
// also appear as phone notifications. With the app closed: the Android app checks
// by itself (CropAlertWorker.kt); in Chrome the service worker does, where
// Periodic Background Sync is available; other browsers only when opened.
// ============================================================================
(function () {
  'use strict';
  var PREF_KEY = 'mridak_alert_prefs_v1';
  var SEEN_KEY = 'mridak_alerts_seen_v1';
  var NOTIFIED_KEY = 'mridak_alerts_notified_v1';
  var CACHE_KEY = 'mridak_alerts_cache_v2'; // v2: weather alerts carry cause, effect and loss
  var CHECK_KEY = 'mridak_weather_check_v1'; // what the last weather check found, for the status box
  var TOLD_KEY = 'mridak_weather_told_v1';   // weather dangers already shown on the phone or read here
  var OFFICIAL_KEY = 'mridak_official_v1';   // this district's official warnings, kept while a source is down
  var GEO_KEY = 'mridak_weather_geo_v2';
  var NEWS_API = 'https://mandi-api-black.vercel.app/api/news';
  var TYPES = [
    { id: 'weather', icon: 'fa-cloud-bolt', label: 'मौसम चेतावनी', sub: 'पाला, कोहरा, झुलसा, लू, भारी बारिश, आंधी-ओले' },
    { id: 'diary', icon: 'fa-book-open', label: 'डायरी याद', sub: 'दोबारा छिड़काव, कटाई की सुरक्षित तारीख' },
    { id: 'outbreak', icon: 'fa-bug', label: 'रोग-कीट प्रकोप', sub: 'आपके ज़िले/फसल में किसानों की रिपोर्ट' },
    { id: 'scheme', icon: 'fa-landmark', label: 'नई योजनाएं', sub: 'सरकारी योजना, अनुदान, किस्त' },
    { id: 'variety', icon: 'fa-seedling', label: 'नई किस्में', sub: 'आपकी फसल की नई सरकारी किस्में' },
    { id: 'feature', icon: 'fa-wand-magic-sparkles', label: 'ऐप में नया', sub: 'नई सुविधाएं' }
  ];
  var TYPE = {}; TYPES.forEach(function (t) { TYPE[t.id] = t; });
  var SCHEME_RE = /(योजना|स्कीम|अनुदान|सब्सिडी|किस्त|पीएम[-\s]?किसान|फसल बीमा|किसान क्रेडिट|scheme|yojana|subsidy|instal?lment|PM[-\s]?KISAN|PMFBY|Kisan Credit Card|\bMSP\b)/i;
  var MAX_AGE_DAYS = { weather: 0, diary: 2, outbreak: 14, scheme: 30, variety: 120, feature: 45 };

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
    return { crops: (p && p.crops) || (ctx.crops || [ctx.crop]).filter(Boolean), stateEn: (p && p.stateEn) || ctx.exactState || '', stateHi: (p && p.stateHi) || '', month: (p && p.month) || new Date().getMonth() + 1, district: ctx.district || '', allCrops: ctx.crops || [], farmSet: ctx.farmSet !== false };
  }
  function farmKey(pr) { return [pr.stateEn, pr.district].concat(pr.allCrops).join('|'); }

  // ------------------------------------------------------------------ sources
  // One slow source must not hold back the others: after this long it counts as "not answered"
  function within(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]); }
  function getJson(url, ms) { return within(fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }), ms || 12000); }
  function weatherSource(pr, before) { // before = this farm's weather alerts already on the list
    if (!pr.farmSet) return Promise.resolve([]); // no farm chosen: nothing here would be about this farmer
    var R = window.MridakAlertRules;
    var ready = window.KrishiWeather ? window.KrishiWeather.geo() : Promise.resolve(null);
    return ready.catch(function () { return null; }).then(function (g) {
      return Promise.all([g && g.lat ? getJson(R.forecastUrl(g.lat, g.lon)) : null, getJson(R.WARNINGS_URL, 25000)]);
    }).then(function (x) {
      if (!x[0] && !x[1]) return null; // offline: keep the last known weather alerts
      var farm = { crops: pr.allCrops, district: pr.district, stateEn: pr.stateEn }, now = Date.now(), old = readJson(OFFICIAL_KEY, {}), key = farmKey(pr);
      var o = R.keepOfficial(farm, old.farm === key ? old.list : [], x[1], now), w = o.warnings;
      writeJson(OFFICIAL_KEY, { farm: key, list: o.saved });
      writeJson(CHECK_KEY, { at: now, farm: key, forecast: R.outlook(x[0], now), gotWarnings: o.complete, official: R.official(farm, w, now) });
      var list = R.build(farm, x[0], w, now), has = {};
      if (x[0]) return list;
      // the forecast did not answer: its dangers stay until their day has passed
      list.forEach(function (a) { has[a.kind] = 1; });
      return list.concat((before || []).filter(function (a) { return !a.official && !has[a.kind] && a.date >= today(); }));
    }).catch(function () { return null; });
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
        if (/^app-update/.test(it.id)) return false; // a notice for old Android apps only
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
    return daysAgo(it.date) <= (it.type in MAX_AGE_DAYS ? MAX_AGE_DAYS[it.type] : 30) && daysAgo(it.date) >= -10;
  }

  function isLocal(k) { return k === 'weather' || k === 'outbreak'; } // belongs to one farm only
  function assemble(parts, pr) {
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
    return all;
  }

  function refresh(force) {
    // force = the farm changed: an answer already on its way is for the old place, so ask again after it
    if (state.loading) return force === true ? state.loading.then(function () { return refresh(); }) : state.loading;
    var pr = profile();
    var cache = readJson(CACHE_KEY, { parts: {} });
    var known = function (k) { return (!isLocal(k) || cache.farm === farmKey(pr)) && cache.parts[k] || []; }, parts = {};
    ['weather', 'feed', 'news', 'variety', 'outbreak'].forEach(function (k) { parts[k] = known(k); });
    assemble(parts, pr); // another farm's dangers leave the list at once
    var weather = within(weatherSource(pr, parts.weather), 40000).then(function (w) { // the place, then the forecast
      if (w) { parts.weather = w; assemble(parts, pr); paint(); } // danger first, the rest when it comes
      return w;
    });
    state.loading = Promise.all([weather, within(feedSource(), 12000), within(newsSchemes(pr), 12000), within(varietySource(pr), 12000), within(outbreakSource(), 12000)]).then(function (r) {
      // the news service lists only its newest stories: one the farmer has seen here stays its 30 days
      if (r[2] && cache.farm === farmKey(pr)) {
        var fresh = {}; r[2].forEach(function (it) { fresh[it.id] = 1; });
        r[2] = r[2].concat(parts.news.filter(function (it) { return !fresh[it.id] && fitsFarmer(it, pr); })).slice(0, 15);
      }
      ['weather', 'feed', 'news', 'variety', 'outbreak'].forEach(function (k, i) { if (r[i]) parts[k] = r[i]; });
      writeJson(CACHE_KEY, { at: Date.now(), farm: farmKey(pr), parts: parts });
      var all = assemble(parts, pr);
      notifyNew().then(saveSwContext);
      return all;
    }).then(function (x) { state.loading = null; paint(); return x; }, function () { state.loading = null; paint(); return state.list; }); // paint after loading ends, or the status box would stay on "checking"
    return state.loading;
  }

  function enabledList() { var p = prefs(); return state.list.filter(function (it) { return p[it.type]; }); }
  function unreadCount() { var seen = readJson(SEEN_KEY, {}); return enabledList().filter(function (it) { return !seen[it.id]; }).length; }
  function markAllSeen() { var seen = readJson(SEEN_KEY, {}); enabledList().forEach(function (it) { seen[it.id] = Date.now(); }); pruneAndWrite(SEEN_KEY, seen); paintBadge();
    // read here = no need to ring the phone for it
    var told = readJson(TOLD_KEY, {});
    enabledList().forEach(function (it) { if (it.key) told[it.key + ':' + it.sev] = Date.now(); });
    writeJson(TOLD_KEY, told); saveSwContext();
  }
  function pruneAndWrite(k, obj) {
    var cutoff = Date.now() - 200 * 86400000;
    Object.keys(obj).forEach(function (id) { if (obj[id] < cutoff) delete obj[id]; });
    writeJson(k, obj);
  }

  // ------------------------------------------------------------------ phone notifications
  // Inside the Android app the phone part is native: the page only hands over the farm
  function bridge() { var b = window.AndroidBridge; return b && typeof b.saveAlertContext === 'function' ? b : null; }
  function permission() {
    var b = bridge();
    if (b) return b.alertPermission();
    return 'Notification' in window && navigator.serviceWorker ? Notification.permission : 'none';
  }
  function noteCtx() {
    var names = {}, tr = {};
    profile().allCrops.forEach(function (c) { names[c] = T(window.KrishiCrops ? window.KrishiCrops.name(c) : c); });
    if ((window.currentLanguage || 'hi') !== 'hi') window.MridakAlertRules.texts().forEach(function (s) { var t = T(s); if (t !== s) tr[s] = t; });
    return { names: names, tr: tr, locale: window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN' };
  }
  function ctxUrl() { return new URL('alerts-ctx', document.baseURI).href; }
  // Weather dangers the background check has already shown count as told here too
  function readTold() {
    var mine = readJson(TOLD_KEY, {});
    if (!('caches' in window)) return Promise.resolve(mine);
    return caches.open('mridak-alerts-ctx').then(function (c) { return c.match(ctxUrl()); }).then(function (r) { return r ? r.json() : null; })
      .then(function (x) { return Object.assign({}, x && x.told, mine); }).catch(function () { return mine; });
  }
  function notifyNew() {
    if (bridge() || permission() !== 'granted') return Promise.resolve();
    return Promise.all([navigator.serviceWorker.ready, readTold()]).then(function (x) {
      var reg = x[0], R = window.MridakAlertRules, done = readJson(NOTIFIED_KEY, {}), ctx = noteCtx();
      var list = enabledList();
      var wx = R.toTell(list.filter(function (it) { return it.key; }), x[1], Date.now());
      writeJson(TOLD_KEY, wx.told);
      var others = list.filter(function (it) { return !it.key && !done[it.id] && daysAgo(it.date) <= 7; }).slice(0, Math.max(0, 3 - wx.show.length));
      wx.show.forEach(function (it) { var n = R.notification(it, ctx); reg.showNotification(n.title, { body: n.body, tag: n.id, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './#alerts' } }); });
      others.forEach(function (it) {
        reg.showNotification(T(it.titleHi), { body: T(String(it.bodyHi || '').slice(0, 180)), tag: it.id, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: './#alerts' } });
        done[it.id] = Date.now();
      });
      pruneAndWrite(NOTIFIED_KEY, done);
      if (wx.show.length + others.length) track('alert_notification_shown', { count: wx.show.length + others.length });
    }).catch(function () {});
  }
  function onPermission(p) {
    track('alert_permission', { result: p });
    if (p === 'granted') { registerPeriodic(); notifyNew().then(saveSwContext); }
    paint();
  }
  function askPermission() {
    var b = bridge();
    if (b) { b.requestAlertPermission(); return; } // the app calls onPermission() with the answer
    if (!('Notification' in window)) { msg('इस फ़ोन/ब्राउज़र में सूचना (नोटिफ़िकेशन) की सुविधा नहीं है।'); return; }
    Notification.requestPermission().then(onPermission);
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
  // Live alerts in the browser: join the channel of the farmer's district (the Android app does this itself)
  var LIVE_KEY = 'mridak_live_v1', LIVE_API = 'https://mandi-api-black.vercel.app/api/live', SDK = 'https://www.gstatic.com/firebasejs/10.14.1/', joining = null;
  function liveTopic() { var pr = profile(), p = prefs(); return pr.farmSet && (p.weather || p.outbreak) ? window.MridakAlertRules.topic(pr.district, pr.stateEn) : ''; }
  function postLive(body) {
    return fetch(LIVE_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw new Error('live ' + r.status); });
  }
  function joinLive() {
    if (bridge() || joining || !('PushManager' in window)) return joining || Promise.resolve();
    var cur = readJson(LIVE_KEY, {}), want = permission() === 'granted' ? liveTopic() : '';
    if (want === (cur.topic || '') && (!want || Date.now() - cur.at < 7 * 86400000)) return Promise.resolve();
    joining = (want ? Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-messaging.js'), navigator.serviceWorker.ready]).then(function (x) {
      var cfg = window.KrishiAuth.webConfig(), app = x[0].getApps().filter(function (a) { return a.name === 'live'; })[0] || x[0].initializeApp(cfg, 'live');
      return x[1].getToken(x[1].getMessaging(app), { serviceWorkerRegistration: x[2] });
    }) : Promise.resolve(cur.token)).then(function (token) {
      return postLive({ token: token, topic: want, old: cur.topic && cur.topic !== want ? cur.topic : '' }).then(function () {
        writeJson(LIVE_KEY, want ? { token: token, topic: want, at: Date.now() } : {});
        paint();
      });
    }).catch(function () {}).then(function () { // offline or refused: tried again next time; the twice-a-day check goes on
      joining = null;
    });
    return joining;
  }
  // "Delete my data": leave the channel before the phone forgets which one it was
  function leaveLive() {
    var b = bridge(), cur = readJson(LIVE_KEY, {});
    if (b) { try { b.saveAlertContext('{"on":false,"topic":""}'); } catch (e) {} }
    return cur.topic ? postLive({ token: cur.token, topic: '', old: cur.topic }).catch(function () {}) : Promise.resolve();
  }
  function isLive() { var b = bridge(); if (b) return typeof b.liveAlertsOn === 'function' && b.liveAlertsOn(); var t = readJson(LIVE_KEY, {}).topic; return !!t && t === liveTopic(); }
  // What the background check needs to work on its own: farm, crops, words. Stays on the phone.
  function saveSwContext() { return writeContext().then(joinLive); }
  function writeContext() {
    var geo = readJson(GEO_KEY, null), pr = profile(), hasGeo = geo && geo.lat;
    var ctx = Object.assign(noteCtx(), { on: !!(pr.farmSet && prefs().weather), lat: hasGeo ? +geo.lat.toFixed(2) : null, lon: hasGeo ? +geo.lon.toFixed(2) : null,
      district: pr.district, stateEn: pr.stateEn, crops: pr.allCrops, outbreak: !!(pr.farmSet && prefs().outbreak), topic: permission() === 'granted' ? liveTopic() : '' });
    return readTold().then(function (told) {
      ctx.told = told;
      var b = bridge();
      if (b) { b.saveAlertContext(JSON.stringify(ctx)); return; }
      if (!('caches' in window)) return;
      return caches.open('mridak-alerts-ctx').then(function (c) { return c.put(ctxUrl(), new Response(JSON.stringify(ctx), { headers: { 'Content-Type': 'application/json' } })); });
    }).catch(function () {});
  }

  // ------------------------------------------------------------------ UI
  function msg(t) { var el = $('alertsMsg'); if (el) { el.textContent = t; el.hidden = false; } }
  function paintBadge() {
    var n = unreadCount();
    document.querySelectorAll('.alerts-badge').forEach(function (b) { b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n; });
    var btn = $('hdrAlertsBtn'); if (btn) btn.classList.toggle('has-alert', enabledList().some(function (it) { return (it.type === 'weather' || it.type === 'outbreak' || it.type === 'diary') && it.sev === 'high'; }));
  }
  function dayLabel(iso) {
    var n = -daysAgo(iso);
    if (n <= 0) return 'आज';
    if (n === 1) return 'कल';
    try { return new Date(iso + 'T12:00:00+05:30').toLocaleDateString(window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }); } catch (e) { return window.MridakAlertRules.fmtDay(iso); }
  }
  function cropChips(it) {
    return it.crops && it.crops.length && window.KrishiCrops ? '<div class="al-crops">' + it.crops.map(function (c) { return '<span>' + window.KrishiCrops.icon(c) + ' ' + esc(window.KrishiCrops.name(c)) + '</span>'; }).join('') + '</div>' : '';
  }
  // How far the official warning and the weather models agree, and the days they share
  function confHtml(it) {
    if (!it.confHi) return '';
    var R = window.MridakAlertRules, days = (it.days || []).map(function (d) {
      try { return new Date(d + 'T12:00:00+05:30').toLocaleDateString(window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }); } catch (e) { return R.fmtDay(d); }
    });
    return '<div class="al-conf ' + it.conf + '">' + (it.conf === 'maybe' ? '<b>' + esc(R.LABEL.maybe) + '</b> ' : '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> ') + '<span>' + esc(it.confHi) + '</span>' +
      (days.length ? '<p>' + esc(R.fill(R.CONF.days, days.join(', '))) + '</p>' : '') + '</div>';
  }
  // Weather: crop first, then why → effect on the crop → what is lost → what to do
  function weatherCard(it, seen) {
    var R = window.MridakAlertRules, L = R.LABEL;
    var row = function (cls, icon, label, text) { return '<div class="al-row ' + cls + '"><i class="fa-solid ' + icon + '"></i><div><b>' + esc(label) + '</b><p>' + esc(text) + '</p></div></div>'; };
    return '<article class="al-card al-weather' + (it.sev ? ' sev-' + it.sev : '') + (seen ? '' : ' unread') + '"><div class="al-b">' +
      '<div class="al-top"><span class="al-type">' + (it.official ? '<i class="fa-solid fa-building-columns"></i> <span>सरकारी चेतावनी</span>' : esc(TYPE.weather.label)) + '</span><span class="al-when">' + esc(dayLabel(it.date)) + '</span></div>' +
      '<h6>' + esc(it.titleHi) + '</h6>' + confHtml(it) + cropChips(it) +
      row('cause', 'fa-cloud', L.cause, R.fill(it.causeHi, it.causeNum)) + row('effect', 'fa-leaf', L.effect, it.effectHi) +
      row('loss', 'fa-indian-rupee-sign', L.loss, it.lossHi) + row('act', 'fa-check', L.act, it.actHi) +
      (it.srcHi ? '<small class="al-src"><span>' + esc(L.src) + '</span>: <span>' + esc(it.srcHi) + '</span></small>' : '') + '</div></article>';
  }
  function clock(ms) { return new Date(ms).toLocaleTimeString(window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }); }
  function clockDay(ms) { // with the date, unless it was today
    var d = new Date(ms + 5.5 * 3600000).toISOString().slice(0, 10);
    return (d === today() ? '' : window.MridakAlertRules.fmtDay(d) + ', ') + clock(ms);
  }
  var CHECK_OLD_MS = 6 * 3600000;
  function lastCheck(pr) { var c = readJson(CHECK_KEY, null); return c && c.farm === farmKey(pr) ? c : null; }
  // Both the forecast and the official warnings were read a short time ago for this farm, and nothing is wrong
  function allClear(pr) {
    var c = lastCheck(pr);
    return !!(pr.farmSet && prefs().weather && c && Date.now() - c.at < CHECK_OLD_MS && c.forecast && c.gotWarnings && !c.official.live.length && !state.list.some(function (it) { return it.type === 'weather'; }));
  }
  // "No alert" must never look like "not working": say what was checked, for where, and when
  function statusBox(pr) {
    if (!pr.farmSet || !prefs().weather) return '';
    var c = lastCheck(pr), n = enabledList().filter(function (it) { return it.type === 'weather'; }).length;
    var p = function (s, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(s) + '</p>'; };
    var head = '<div class="al-status-top"><b data-no-i18n><i class="fa-solid fa-location-dot"></i> ' + esc(pr.district || T(pr.stateHi || pr.stateEn)) + '</b>' + (c ? '<span><span>जाँचा गया</span> <span data-no-i18n>' + esc(clockDay(c.at)) + '</span></span>' : '') + '</div>';
    var body = '';
    if (!c) body = p(state.loading ? 'आपके खेत का मौसम जाँचा जा रहा है...' : 'मौसम की जानकारी अभी नहीं मिली। इंटरनेट देखकर दोबारा जाँचें।');
    else if (Date.now() - c.at >= CHECK_OLD_MS) body = p(state.loading ? 'आपके खेत का मौसम जाँचा जा रहा है...' : 'यह जाँच पुरानी है। इंटरनेट देखकर दोबारा जाँचें।') + (n ? p('नीचे की चेतावनी पिछली जाँच की है।', 'al-mute') : '');
    else {
      if (n) body += p('आपकी फसल के लिए मौसम चेतावनी नीचे देखें।');
      else if (c.official.live.length) body += c.official.live.map(function (o) { return p(o.textHi); }).join('') + p('आपकी चुनी हुई फसलों पर इसका बड़ा असर नहीं दिखता।');
      else if (c.forecast) body += p('अगले 3 दिन आपकी फसल पर मौसम का कोई बड़ा खतरा नहीं दिखता।');
      else if (c.gotWarnings) body += p('आपके ज़िले में अभी कोई सरकारी मौसम चेतावनी नहीं है।');
      if (c.forecast) body += p('अगले 3 दिन: रात ' + c.forecast.min + '°C तक, दिन ' + c.forecast.max + '°C तक', 'al-mute');
      else body += p('मौसम का अनुमान अभी नहीं मिला।', 'al-mute');
      if (!n && !c.official.live.length) body += c.official.ended.map(function (o) {
        return '<p class="al-mute"><span>' + esc(o.titleHi) + '</span>: <span>सरकारी चेतावनी खत्म हुई</span> <span data-no-i18n>' + esc(clockDay(o.to)) + '</span>. <span>नई चेतावनी आते ही यहाँ दिखेगी।</span></p>';
      }).join('');
      if (!c.gotWarnings) body += p('सरकारी चेतावनी अभी नहीं मिल पाई।', 'al-mute');
    }
    return '<section class="al-status' + (n ? ' warn' : '') + '">' + head + body +
      '<button type="button" class="al-link" onclick="KrishiAlerts.check()"><i class="fa-solid fa-rotate"></i> <span>दोबारा जाँचें</span></button></section>';
  }
  function check() { var p = refresh(true); paint(); p.then(paint); }
  function card(it, seen) {
    if (it.causeHi) return weatherCard(it, seen);
    var t = TYPE[it.type];
    var open = it.url ? '<a class="al-link" href="' + esc(/^https?:\/\//.test(it.url) ? it.url : '#') + '" target="_blank" rel="noopener noreferrer">पूरी खबर पढ़ें <i class="fa-solid fa-arrow-up-right-from-square"></i></a>'
      : it.view ? '<button type="button" class="al-link" onclick="switchView(\'' + esc(it.view) + '\')">खोलें <i class="fa-solid fa-arrow-right"></i></button>' : '';
    var when = it.type === 'weather' || it.type === 'diary' ? '' : '<span class="al-date">' + esc(window.MridakAlertRules.fmtDay(it.date)) + '</span>';
    return '<article class="al-card al-' + it.type + (it.sev ? ' sev-' + it.sev : '') + (seen ? '' : ' unread') + '"' + (it.lang === 'en' ? ' data-no-i18n' : '') + '>' +
      '<span class="al-ic"><i class="fa-solid ' + t.icon + '"></i></span><div class="al-b">' +
      '<div class="al-top"><span class="al-type">' + esc(t.label) + '</span>' + when + '</div>' +
      '<h6>' + esc(it.titleHi) + '</h6>' + (it.bodyHi ? '<p>' + esc(it.bodyHi) + '</p>' : '') +
      cropChips(it) +
      (it.source ? '<small class="al-src">' + esc(it.source) + '</small>' : '') + open + '</div></article>';
  }
  function paint() {
    paintBadge();
    var root = $('alertsRoot');
    if (!root) return;
    var p = prefs(), seen = readJson(SEEN_KEY, {});
    var list = enabledList().filter(function (it) { return state.filter === 'all' || it.type === state.filter; });
    var perm = permission(), farm = profile();
    root.innerHTML =
      (farm.farmSet ? '' : '<div class="al-ask"><p>आपके खेत के अलर्ट के लिए अपना गाँव और फसल बताएं।</p><button type="button" class="btn btn-primary btn-block" onclick="KrishiGuest.editFarm()"><i class="fa-solid fa-location-dot"></i> गाँव और फसल चुनें</button></div>') +
      (farm.farmSet && perm === 'default' ? '<div class="al-ask"><p>पाला, कोहरा या तेज़ बारिश आने से पहले आपके फ़ोन पर बताएं?</p><button type="button" class="btn btn-primary btn-block" onclick="KrishiAlerts.askPermission()"><i class="fa-solid fa-bell"></i> फ़ोन पर सूचना पाएं</button></div>' : '') +
      statusBox(farm) +
      '<div class="al-filters" role="tablist">' + [{ id: 'all', label: 'सभी' }].concat(TYPES).map(function (t) {
        var n = t.id === 'all' ? enabledList().length : enabledList().filter(function (it) { return it.type === t.id; }).length;
        return '<button type="button" class="al-chip' + (state.filter === t.id ? ' active' : '') + '" onclick="KrishiAlerts.filter(\'' + t.id + '\')">' + esc(t.label) + ' <b>' + n + '</b></button>';
      }).join('') + '</div>' +
      (list.length ? list.map(function (it) { return card(it, seen[it.id]); }).join('')
        : '<div class="al-empty"><i class="fa-regular fa-bell"></i><p>' + (state.loading ? 'अलर्ट जाँचे जा रहे हैं...' : state.filter === 'weather' || state.filter === 'all' ? (allClear(farm) ? 'अभी कोई अलर्ट नहीं — मौसम सामान्य है। नया कुछ होने पर यहाँ दिखेगा।' : 'अभी दिखाने के लिए कोई अलर्ट नहीं है।') : 'इस प्रकार का कोई अलर्ट अभी नहीं। नया कुछ होने पर यहाँ दिखेगा।') + '</p></div>') +
      '<section class="al-settings"><h6><i class="fa-solid fa-sliders"></i> कौन-से अलर्ट चाहिए</h6>' + TYPES.map(function (t) {
        return '<label class="al-toggle"><span><i class="fa-solid ' + t.icon + '"></i><span><b>' + esc(t.label) + '</b><small>' + esc(t.sub) + '</small></span></span>' +
          '<input type="checkbox"' + (p[t.id] ? ' checked' : '') + ' onchange="KrishiAlerts.setPref(\'' + t.id + '\', this.checked)"></label>';
      }).join('') +
      (perm === 'granted' ? '<p class="al-perm ok"><i class="fa-solid fa-circle-check"></i> <span>फ़ोन पर सूचना चालू है।</span>' + (isLive() ? ' <span>नई सरकारी चेतावनी जारी होने पर जल्दी सूचना आएगी।</span>' : '') + '</p>'
        : perm === 'denied' ? '<p class="al-perm"><i class="fa-solid fa-bell-slash"></i> फ़ोन की सेटिंग में इस ऐप/वेबसाइट की सूचनाएं बंद हैं — वहाँ से चालू करें।</p>' +
          (bridge() ? '<button type="button" class="btn btn-secondary btn-block" onclick="AndroidBridge.openAlertSettings()"><i class="fa-solid fa-gear"></i> सेटिंग खोलें</button>' : '') : '') +
      '<p class="al-note">मौसम: तारीख और चेतावनी मौसम विभाग (IMD) और NDMA से, फिर ECMWF, GFS और ICON मॉडल से मिलान। मेल न हो तो "संभावना" लिखा आता है • झुलसा: नमी और ठंड के घंटों की गिनती (CPRI मॉडल) • रोग-कीट: किसानों की फोटो जाँच (ज़िला स्तर, बिना नाम) • योजनाएं: कृषि समाचार स्रोत • किस्में: ICAR/कृषि विश्वविद्यालय। आधिकारिक चेतावनी हेतु मेघदूत/मौसम ऐप व KVK 1800-180-1551 देखें।</p>' +
      '<p id="alertsMsg" class="al-note" hidden></p></section>';
  }

  function render() {
    paint();
    refresh().then(function () { markAllSeen(); paint(); });
    track('alerts_viewed', {});
  }
  function open() { if (typeof switchView === 'function') switchView('viewAlerts'); }

  // Notification tap → ./#alerts
  function fromHash() { if (location.hash === '#alerts') { setTimeout(open, 600); } }

  window.KrishiAlerts = { leaveLive: leaveLive, refresh: refresh, check: check, render: render, open: open, setPref: setPref, askPermission: askPermission, onPermission: onPermission, filter: function (f) { state.filter = f; paint(); }, list: function () { return state.list; } };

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
    if (!bridge() && permission() === 'granted') registerPeriodic();
    fromHash();
    document.addEventListener('krishi:i18n', function () { if ($('alertsRoot') && document.querySelector('#viewAlerts.active')) paint(); saveSwContext(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
