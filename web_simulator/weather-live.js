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
  var CACHE_KEY = 'mridak_live_weather_v1';
  var GEO_KEY = 'mridak_weather_geo_v1';
  var MAX_AGE_MS = 60 * 60 * 1000;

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
    function tryName(i) {
      if (i >= place.names.length) return Promise.reject(new Error('GEOCODE_MISS'));
      var url = 'https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&countryCode=IN&name=' + encodeURIComponent(place.names[i]);
      return timeout(fetch(url), 8000).then(function (r) { return r.json(); }).then(function (d) {
        var rows = (d && d.results) || [];
        var pick = rows.filter(function (x) { return st && String(x.admin1 || '').toLowerCase() === st; })[0] || (st ? null : rows[0]);
        if (!pick) return tryName(i + 1);
        var geo = { key: place.key, lat: pick.latitude, lon: pick.longitude, label: pick.name };
        writeJson(GEO_KEY, geo);
        return geo;
      });
    }
    return tryName(0);
  }

  function fetchWeather(geo) {
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + geo.lat.toFixed(2) + '&longitude=' + geo.lon.toFixed(2) +
      '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation' +
      '&hourly=precipitation_probability&forecast_hours=6&timezone=Asia%2FKolkata';
    return timeout(fetch(url), 8000).then(function (r) { return r.json(); }).then(function (d) {
      var c = d && d.current;
      if (!c || typeof c.temperature_2m !== 'number') throw new Error('NO_WEATHER');
      var probs = (d.hourly && d.hourly.precipitation_probability) || [];
      var rain6h = probs.length ? Math.max.apply(null, probs.filter(function (x) { return typeof x === 'number'; })) : null;
      return {
        temp: Math.round(c.temperature_2m),
        humidity: Math.round(c.relative_humidity_2m),
        wind: Math.round(c.wind_speed_10m * 10) / 10,
        precipNow: c.precipitation || 0,
        rain6h: rain6h,
        place: geo.label,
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
    window.KRISHI_LIVE_WEATHER = w;
    var v = sprayVerdict(w);
    var mins = Math.max(1, Math.round((Date.now() - w.asOf) / 60000));
    setHtml('homeTempText', w.temp + '°C');
    setHtml('homeWeatherSub',
      (isEn() ? 'Humidity: ' : 'नमी: ') + w.humidity + '% | ' + (isEn() ? 'Wind: ' : 'हवा: ') + w.wind + ' km/h' +
      (w.rain6h !== null ? ' | ' + (isEn() ? 'Rain (6h): ' : 'बारिश (6 घं.): ') + w.rain6h + '%' : '') +
      ' • <small>' + (w.place || '') + ', ' + mins + (isEn() ? ' min ago' : ' मिनट पहले') + '</small>');
    setHtml('homeSprayBadge', '<i class="fa-solid fa-spray-can-sparkles"></i> ' + v.text + ' &rarr;');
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
      render(cached && cached.key === place.key ? cached.w : null);
      return Promise.resolve(null);
    }
    return geocode(place).then(fetchWeather).then(function (w) {
      writeJson(CACHE_KEY, { key: place.key, w: w });
      render(w);
      return w;
    }).catch(function () {
      // Show the last real reading for this place if we have one, else say "unavailable"
      render(cached && cached.key === place.key && Date.now() - cached.w.asOf < 6 * MAX_AGE_MS ? cached.w : null);
      return null;
    });
  }

  window.KrishiWeather = { refresh: refresh, render: render, sprayVerdict: sprayVerdict };

  function boot() {
    render(null); // never leave the static placeholder on screen
    refresh(false);
    setInterval(function () { refresh(false); }, 30 * 60 * 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 300); });
  else setTimeout(boot, 300);
})();
