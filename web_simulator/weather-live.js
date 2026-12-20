// ============================================================================
// MRIDAK — LIVE FARM WEATHER & SPRAY WINDOW (Open-Meteo, free, no key)
// ----------------------------------------------------------------------------
// Finds the farmer's district (from their GPS/pincode profile), geocodes it with
// Open-Meteo, and shows real temperature, humidity, wind and 6-hour rain chance,
// plus an honest spray verdict. When offline it says so — it never shows
// invented numbers. The diagnosis pipeline reads humidity from here.
// ============================================================================
(function () {
  'use strict';
  var CACHE_KEY = 'mridak_live_weather_v2'; // v2 adds the hourly forecast
  var GEO_KEY = 'mridak_weather_geo_v2';
  var MAX_AGE_MS = 60 * 60 * 1000;
  var SPRAY_AGE_MS = 3 * MAX_AGE_MS; // an older reading must not say "spray now"
  var SHOW_AGE_MS = 6 * MAX_AGE_MS;  // an older reading is not shown at all
  function usable(cached, place) { return !!(cached && cached.key === place.key && cached.w && Date.now() - cached.w.asOf < SHOW_AGE_MS); }

  function readJson(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function writeJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function setHtml(id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; }
  function isEn() { return (window.currentLanguage || 'hi') === 'en'; }

  function timeout(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })]);
  }

  function placeFor(ctx) {
    var state = ctx.exactState || '';
    var district = ctx.district || '';
    if (!state) {
      // legacy region label ("Uttar Pradesh & Bihar") → first state
      state = String(ctx.state || '').split(/[&,]/)[0].trim();
    }
    // Older profiles (before GPS/pincode) have no district: use the region's main city
    var hub = String(ctx.hubDistrictEn || '').split('/')[0].trim();
    var names = [district, hub, state].filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    return { district: district, state: state, names: names, key: (names[0] + '|' + state).toLowerCase() };
  }

  function geocode(place) {
    var cached = readJson(GEO_KEY);
    if (cached && cached.key === place.key && cached.lat) return Promise.resolve(cached);
    if (!place.names.length) return Promise.reject(new Error('NO_PLACE'));
    var st = place.state.toLowerCase();
    function save(lat, lon, label) { var geo = { key: place.key, lat: lat, lon: lon, label: label }; writeJson(GEO_KEY, geo); return geo; }
    var rules = window.MridakAlertRules;
    function inDistrict(name) { return !!(rules && place.district && rules.placeKey(name) === rules.placeKey(place.district)); }
    function tryName(i) {
      if (i >= place.names.length) return Promise.reject(new Error('GEOCODE_MISS'));
      var url = 'https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&countryCode=IN&name=' + encodeURIComponent(place.names[i]);
      return timeout(fetch(url), 8000).then(function (r) { return r.json(); }).then(function (d) {
        var rows = (d && d.results) || [];
        var here = rows.filter(function (x) { return st && String(x.admin1 || '').toLowerCase() === st; });
        // Villages share names with districts: prefer the one inside the farmer's own district
        var pick = here.filter(function (x) { return inDistrict(x.admin2); })[0] || here[0] || (st ? null : rows[0]);
        if (!pick) return tryName(i + 1);
        return save(pick.latitude, pick.longitude, pick.name);
      });
    }
    if (!place.district || !place.state || !rules) return tryName(0);
    // About 225 districts are not found by name (Udham Singh Nagar, Kushi Nagar…) or lead to a
    // village elsewhere (Ballia): for those the app carries the headquarters town's position
    return fetch('data/district-places.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (all) {
      var farm = { district: place.district, stateEn: place.state };
      for (var s in all) for (var d in all[s]) if (rules.samePlace([d, s], farm)) return save(all[s][d][0], all[s][d][1], place.district);
      return tryName(0);
    });
  }

  // Several cards ask for the weather while the page loads: one request serves them all
  var inflight = {};
  function fetchWeather(geo) {
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + geo.lat.toFixed(2) + '&longitude=' + geo.lon.toFixed(2) +
      '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation' +
      '&hourly=precipitation_probability,wind_speed_10m,temperature_2m&forecast_hours=36&timezone=Asia%2FKolkata';
    if (inflight[url]) return inflight[url];
    var p = inflight[url] = fetchWeatherUrl(url, geo);
    p.then(function () { delete inflight[url]; }, function () { delete inflight[url]; });
    return p;
  }
  function fetchWeatherUrl(url, geo) {
    return timeout(fetch(url), 8000).then(function (r) { return r.json(); }).then(function (d) {
      var c = d && d.current;
      if (!c || typeof c.temperature_2m !== 'number') throw new Error('NO_WEATHER');
      var probs = ((d.hourly && d.hourly.precipitation_probability) || []).slice(0, 6);
      var rain6h = probs.length ? Math.max.apply(null, probs.filter(function (x) { return typeof x === 'number'; })) : null;
      var hourly = d.hourly ? (d.hourly.time || []).map(function (t, i) {
        return { time: t, rain: d.hourly.precipitation_probability[i], wind: d.hourly.wind_speed_10m[i], temp: d.hourly.temperature_2m[i] };
      }) : [];
      return {
        temp: Math.round(c.temperature_2m),
        humidity: Math.round(c.relative_humidity_2m),
        wind: Math.round(c.wind_speed_10m * 10) / 10,
        precipNow: c.precipitation || 0,
        rain6h: rain6h,
        place: geo.label,
        hourly: hourly,
        asOf: Date.now()
      };
    });
  }

  function sprayVerdict(w) {
    var hour = new Date().getHours();
    var reasons = [];
    if (w.precipNow > 0) reasons.push(isEn() ? 'raining now' : 'अभी बारिश');
    if (w.rain6h !== null && w.rain6h >= 40) reasons.push(isEn() ? 'rain likely in 6 h (' + w.rain6h + '%)' : '6 घंटे में बारिश संभव (' + w.rain6h + '%)');
    if (w.wind >= 15) reasons.push(isEn() ? 'strong wind' : 'तेज हवा');
    if (w.temp >= 35) reasons.push(isEn() ? 'too hot' : 'बहुत गर्मी');
    if (reasons.length) return { ok: false, text: (isEn() ? 'Avoid spraying now: ' : 'अभी स्प्रे न करें: ') + reasons.join(', ') };
    var goodHour = (hour >= 6 && hour < 10) || (hour >= 16 && hour < 19);
    return {
      ok: true,
      text: goodHour
        ? (isEn() ? 'Good time to spray now' : 'अभी स्प्रे हेतु अनुकूल समय')
        : (isEn() ? 'Weather OK — spray 6:30–9:30 AM or 4:30–6:30 PM' : 'मौसम ठीक — सुबह 6:30–9:30 या शाम 4:30–6:30 स्प्रे करें')
    };
  }

  function render(w) {
    if (!w) {
      window.KRISHI_LIVE_WEATHER = null;
      setHtml('homeTempText', '—');
      setHtml('homeWeatherSub', isEn()
        ? 'Live weather unavailable right now. Check IMD / Meghdoot before spraying.'
        : 'लाइव मौसम अभी उपलब्ध नहीं। स्प्रे से पहले मेघदूत / IMD देखें।');
      setHtml('homeSprayBadge', '<i class="fa-solid fa-spray-can-sparkles"></i> ' + (isEn() ? 'Check weather before spraying →' : 'मौसम देखकर ही स्प्रे करें →'));
      return;
    }
    var mins = Math.max(1, Math.round((Date.now() - w.asOf) / 60000)), old = Date.now() - w.asOf >= SPRAY_AGE_MS;
    window.KRISHI_LIVE_WEATHER = old ? null : w;
    var v = old ? { ok: true, text: isEn() ? 'Old reading. Check the weather before spraying' : 'यह पुराना मौसम है। स्प्रे से पहले मौसम देखें' } : sprayVerdict(w);
    setHtml('homeTempText', w.temp + '°C');
    setHtml('homeWeatherSub',
      (isEn() ? 'Humidity: ' : 'नमी: ') + w.humidity + '% | ' + (isEn() ? 'Wind: ' : 'हवा: ') + w.wind + ' km/h' +
      (w.rain6h !== null ? ' | ' + (isEn() ? 'Rain (6h): ' : 'बारिश (6 घं.): ') + w.rain6h + '%' : '') +
      ' • <small>' + (w.place || '') + ', ' + (mins < 90 ? mins + (isEn() ? ' min ago' : ' मिनट पहले') : Math.round(mins / 60) + (isEn() ? ' hours ago' : ' घंटे पहले')) + '</small>');
    setHtml('homeSprayBadge', '<i class="fa-solid fa-spray-can-sparkles"></i> <span>' + v.text + '</span> <span aria-hidden="true">&rarr;</span>');
    var badge = document.getElementById('homeSprayBadge');
    if (badge) badge.className = v.ok ? 'badge-risk-warning' : 'badge-risk-warning badge-risk-danger';
  }

  function refresh(force) {
    var ctx = typeof window.getFarmerContext === 'function' ? window.getFarmerContext() : {};
    var place = placeFor(ctx);
    var cached = readJson(CACHE_KEY);
    if (!force && cached && cached.key === place.key && Date.now() - cached.w.asOf < MAX_AGE_MS) {
      render(cached.w);
      return Promise.resolve(cached.w);
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      render(usable(cached, place) ? cached.w : null);
      return Promise.resolve(null);
    }
    return geocode(place).then(fetchWeather).then(function (w) {
      writeJson(CACHE_KEY, { key: place.key, w: w });
      render(w);
      return w;
    }).catch(function () {
      // Show the last real reading for this place if we have one, else say "unavailable"
      render(usable(cached, place) ? cached.w : null);
      return null;
    });
  }

  // Four spray windows for today (or tomorrow once today's last window has passed),
  // computed from the real hourly forecast — never simulated.
  var SLOT_DEFS = [
    { from: 6, to: 9, label: '06:30 – 09:30' },
    { from: 10, to: 12, label: '10:00 – 13:00' },
    { from: 13, to: 15, label: '13:30 – 16:00' },
    { from: 16, to: 18, label: '16:30 – 18:30' }
  ];
  function spraySlots(w) {
    if (!w || !w.hourly || !w.hourly.length) return [];
    if (Date.now() - (w.asOf || 0) >= SHOW_AGE_MS) return [];
    var ist = new Date(Date.now() + 5.5 * 3600000), istHour = ist.getUTCHours() + ist.getUTCMinutes() / 60;
    var day = ist.toISOString().slice(0, 10);
    if (istHour >= 18.5) {
      var next = w.hourly.find(function (h) { return h.time.slice(0, 10) > day; });
      if (next) day = next.time.slice(0, 10);
    }
    var en = isEn();
    return SLOT_DEFS.map(function (def) {
      var hrs = w.hourly.filter(function (h) {
        var hh = +h.time.slice(11, 13);
        return h.time.slice(0, 10) === day && hh >= def.from && hh <= def.to;
      });
      if (!hrs.length) return null;
      var rain = Math.max.apply(null, hrs.map(function (h) { return h.rain || 0; }));
      var wind = Math.round(hrs.reduce(function (a, h) { return a + (h.wind || 0); }, 0) / hrs.length);
      var temp = Math.round(Math.max.apply(null, hrs.map(function (h) { return h.temp || 0; })));
      var status = 'SAFE', label = en ? 'Good to spray' : 'स्प्रे हेतु अच्छा';
      if (rain >= 40) { status = 'AVOID'; label = en ? 'Rain likely' : 'बारिश संभव'; }
      else if (wind >= 15) { status = 'AVOID'; label = en ? 'Strong wind' : 'तेज हवा'; }
      else if (temp >= 35) { status = 'AVOID'; label = en ? 'Too hot' : 'बहुत गर्मी'; }
      else if (wind >= 10 || def.from >= 10 && def.to <= 15) { status = 'CAUTION'; label = en ? 'Okay, not ideal' : 'ठीक, आदर्श नहीं'; }
      return { timeSlot: def.label, windKmh: wind, rainProbPct: rain, tempC: temp, status: status, labelHi: label, day: day };
    }).filter(Boolean);
  }

  // Position of the farm as it is set now (never the one left over from an earlier farm)
  function geo() { try { return geocode(placeFor(window.getFarmerContext ? window.getFarmerContext() : {})); } catch (e) { return Promise.reject(e); } }
  window.KrishiWeather = { geo: geo, refresh: refresh, render: render, sprayVerdict: sprayVerdict, spraySlots: spraySlots };

  function boot() {
    render(null); // never leave the static placeholder on screen
    refresh(false);
    setInterval(function () { refresh(false); }, 30 * 60 * 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 300); });
  else setTimeout(boot, 300);
})();
