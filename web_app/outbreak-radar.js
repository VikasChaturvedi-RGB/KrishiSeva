// ============================================================================
// MRIDAK — REAL OUTBREAK RADAR (रोग एवं कीट रडार)
// Built from farmers' own photo checks: every confident disease/pest diagnosis
// is counted on the server by district + crop + problem (no photo, name, phone
// or location point is kept — see mandi-api/lib/outbreak-core.js).
// GET https://mandi-api-black.vercel.app/api/outbreaks?state=<State>
//   → clusters seen by 2+ different phones in the last 14 days (3+ = ALERT).
// Used by: the e-Mitra radar screen, the Home tile and the Alerts bell.
// ============================================================================
(function () {
  'use strict';
  var API = 'https://mandi-api-black.vercel.app/api/outbreaks?state=';
  var CACHE_KEY = 'mridak_outbreaks_v1';
  var FRESH_MS = 15 * 60 * 1000;
  var inflight = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T(s) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(String(s)) : String(s); }
  function readJson(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function writeJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function slug(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, ''); }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }

  function farmer() {
    var p = window.KrishiPersona ? window.KrishiPersona.profile() : null;
    var ctx = {};
    try { ctx = window.getFarmerContext ? window.getFarmerContext() : {}; } catch (e) {}
    var saved = readJson('krishi_farmer_profile_v2', {}) || {};
    return {
      stateEn: (p && p.stateEn) || saved.state || ctx.exactState || '',
      district: (p && p.district) || saved.district || ctx.district || '',
      crops: (p && p.crops) || (ctx.crops || [ctx.crop]).filter(Boolean)
    };
  }

  // { state, clusters: [...] } or null when unknown (offline and nothing cached)
  function load(stateEn, force) {
    if (!stateEn || /&/.test(stateEn)) return Promise.resolve(null);
    var cache = readJson(CACHE_KEY, {}) || {};
    var hit = cache[stateEn];
    if (!force && hit && Date.now() - hit.at < FRESH_MS) return Promise.resolve(hit.data);
    if (inflight[stateEn]) return inflight[stateEn];
    inflight[stateEn] = fetch(API + encodeURIComponent(stateEn)).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      var c = readJson(CACHE_KEY, {}) || {};
      c[stateEn] = { at: Date.now(), data: d };
      writeJson(CACHE_KEY, c);
      return d;
    }).catch(function () { return hit ? hit.data : null; })
      .then(function (d) { delete inflight[stateEn]; return d; });
    return inflight[stateEn];
  }

  function kb(code) { var e = window.KrishiLeafVision; return e && e.KNOWLEDGE && e.KNOWLEDGE[code]; }
  function problemName(c) { var k = kb(c.problem); return k ? k.nameHi : (c.nameEn || 'रोग / कीट'); }
  function cropName(code) { return window.KrishiCrops ? window.KrishiCrops.name(code) : code; }
  // "केला: सिगाटोका…" already names the crop — don't say it twice
  function titleOf(c) { var p = problemName(c), n = cropName(c.crop); return p.indexOf(n) >= 0 ? p : n + ': ' + p; }
  function cropIcon(code) { return window.KrishiCrops ? window.KrishiCrops.icon(code) : '🌱'; }
  function advice(c) {
    var k = kb(c.problem);
    // Step 1 of the curated advice is always non-chemical
    if (k && k.step1 && k.step1.actionHi) return k.step1.actionHi;
    return c.category === 'PEST'
      ? 'हर 2-3 दिन खेत के अलग-अलग कोनों में पौधे देखें; कीट दिखें तो फोटो से जाँच करें। दवा से पहले KVK या 1800-180-1551 से पुष्टि करें।'
      : 'हर 2-3 दिन पत्तियाँ जाँचें; लक्षण दिखें तो संक्रमित पत्तियाँ हटाएं और फोटो से जाँच करें। दवा से पहले KVK या 1800-180-1551 से पुष्टि करें।';
  }
  function daysAgoText(iso) {
    var d = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86400000));
    return d === 0 ? 'आज' : d === 1 ? 'कल' : d + ' दिन पहले';
  }

  // Clusters that matter to this farmer: their district first, then their crops in the state
  function relevant(data, f) {
    var list = (data && data.clusters) || [];
    var dist = slug(f.district);
    return list.map(function (c) {
      var mine = !!dist && slug(c.district) === dist;
      var myCrop = f.crops.indexOf(c.crop) >= 0;
      return Object.assign({}, c, { mine: mine, myCrop: myCrop, rank: (mine ? 0 : 2) + (myCrop ? 0 : 1) });
    }).sort(function (a, b) { return a.rank - b.rank || b.farmers - a.farmers; });
  }

  function cardHtml(c) {
    var alert = c.level === 'ALERT';
    return '<div class="outbreak-item-card ob-live' + (alert ? '' : ' medium') + '">' +
      '<div class="outbreak-top-row"><div>' +
        '<div class="outbreak-title">' + cropIcon(c.crop) + ' ' + esc(titleOf(c)) + '</div>' +
        '<div class="outbreak-meta"><i class="fa-solid fa-location-dot"></i> ' + esc(c.district) + (c.mine ? ' <b class="ob-tag">' + esc(T('आपका ज़िला')) + '</b>' : '') +
          ' • <strong>' + c.farmers + ' ' + esc(T('किसानों ने फोटो जाँच में पाया')) + '</strong> • ' + esc(T(daysAgoText(c.lastSeen))) +
          (c.severe ? ' • ' + c.severe + ' ' + esc(T('गंभीर')) : '') + '</div>' +
      '</div><span class="badge-72h">' + esc(T(alert ? 'प्रकोप अलर्ट' : 'निगरानी')) + '</span></div>' +
      '<div class="outbreak-advisory"><strong><i class="fa-solid fa-shield-halved"></i> ' + esc(T('बचाव सलाह:')) + '</strong> ' + esc(advice(c)) + '</div>' +
    '</div>';
  }

  function seasonalHtml(s) {
    if (!s) return '';
    return '<div class="outbreak-item-card medium"><div class="outbreak-top-row"><div>' +
      '<div class="outbreak-title">' + esc(s.disease_name_hi) + '</div>' +
      '<div class="outbreak-meta"><i class="fa-solid fa-location-dot"></i> ' + esc(s.district) + ' ' + esc(T('क्षेत्र • इस मौसम का सामान्य जोखिम (किसान रिपोर्ट नहीं)')) + '</div>' +
      '</div><span class="badge-72h">' + esc(T('मौसमी निगरानी')) + '</span></div>' +
      '<div class="outbreak-advisory"><strong><i class="fa-solid fa-shield-halved"></i> ' + esc(T('बचाव सलाह:')) + '</strong> ' + esc(s.preventive_step_hi || s.preventive_action_hi || '') + '</div></div>';
  }

  function renderRadar() {
    var el = $('outbreakRadarList');
    if (!el) return Promise.resolve();
    var f = farmer();
    var seasonal = null;
    try { var ctx = window.getFarmerContext ? window.getFarmerContext() : null; seasonal = ctx && ctx.region && ctx.region.offlineOutbreak; } catch (e) {}
    var how = '<p class="ob-how"><i class="fa-solid fa-circle-info"></i> ' + esc(T('यह रडार किसानों की फोटो जाँच से बनता है: जब आपके ज़िले के 2 या अधिक किसानों की फोटो में एक ही रोग/कीट मिलता है, तो वह यहाँ दिखता है (पिछले 14 दिन)। नाम, फ़ोन या फोटो साझा नहीं होते।')) + '</p>';
    if (!f.stateEn || /&/.test(f.stateEn)) {
      el.innerHTML = '<div class="ob-empty">' + esc(T('अपना राज्य और ज़िला चुनें, ताकि आपके क्षेत्र का रडार दिखे।')) + ' <button type="button" class="al-link" onclick="KrishiGuest && KrishiGuest.editFarm()">' + esc(T('मेरा खेत चुनें')) + '</button></div>' + seasonalHtml(seasonal) + how;
      return Promise.resolve();
    }
    el.innerHTML = '<div class="ob-empty">' + esc(T('क्षेत्र की रिपोर्ट जाँची जा रही है...')) + '</div>';
    return load(f.stateEn).then(function (data) {
      var list = relevant(data, f).slice(0, 12);
      var head = data === null
        ? '<div class="ob-empty"><i class="fa-solid fa-wifi"></i> ' + esc(T('किसान रिपोर्ट अभी नहीं मिल सकीं — इंटरनेट जाँचें, थोड़ी देर में फिर देखें।')) + '</div>'
        : list.length ? '' : '<div class="ob-empty ok"><i class="fa-solid fa-circle-check"></i> ' + esc(T('पिछले 14 दिन में आपके राज्य में किसी रोग/कीट की एक से अधिक किसान रिपोर्ट नहीं।')) + '</div>';
      el.innerHTML = head + list.map(cardHtml).join('') + (list.some(function (c) { return c.mine; }) ? '' : seasonalHtml(seasonal)) + how;
      track('outbreak_radar_viewed', { clusters: list.length, own_district: list.filter(function (c) { return c.mine; }).length });
    });
  }

  // Home tile one-liner
  function paintHomeTile() {
    var sub = $('homeTileMitraSub');
    if (!sub) return;
    var f = farmer();
    load(f.stateEn).then(function (data) {
      var top = relevant(data, f)[0];
      if (!top) return;
      sub.textContent = (top.mine ? '' : top.district + ': ') + titleOf(top).replace(/\s*\(.*$/, '') + ' (' + top.farmers + ' ' + T('किसान') + ')';
    });
  }

  // Alerts bell items: ALERT clusters for the farmer's crops in the state, and any cluster in their district
  function alertItems() {
    var f = farmer();
    return load(f.stateEn).then(function (data) {
      if (data === null) return null;
      return relevant(data, f).filter(function (c) { return (c.myCrop && c.level === 'ALERT') || c.mine; }).slice(0, 6).map(function (c) {
        return {
          id: 'ob-' + slug(c.district) + '-' + c.crop + '-' + c.problem + '-' + (c.level === 'ALERT' ? 'a' : 'w'),
          type: 'outbreak', sev: c.mine && c.level === 'ALERT' ? 'high' : 'medium', date: c.lastSeen.slice(0, 10), crops: [c.crop],
          titleHi: (c.mine ? T('आपके ज़िले में') + ' ' : c.district + ': ') + titleOf(c),
          bodyHi: c.farmers + ' ' + T('किसानों ने फोटो जाँच में पाया') + ' • ' + advice(c), view: 'viewMitra'
        };
      });
    });
  }

  // Result screen: tell the farmer their check was counted, and link to the radar
  function noteOnResult(result) {
    var anchor = $('rxScientificName');
    if (!anchor) return;
    var el = $('rxOutbreakNote');
    if (!el) { el = document.createElement('div'); el.id = 'rxOutbreakNote'; el.className = 'rx-outbreak-note'; anchor.insertAdjacentElement('afterend', el); }
    if (!result || !result.outbreakCounted) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = '<i class="fa-solid fa-tower-broadcast"></i> <span>' + esc(T('यह जाँच आपके ज़िले के रोग-कीट रडार में गिनी गई (बिना नाम, फ़ोन या फोटो), ताकि पास के किसान समय पर सावधान हों।')) + '</span> <button type="button" class="al-link" onclick="switchView(\'viewMitra\')">' + esc(T('रडार देखें')) + '</button>';
    try { var c = readJson(CACHE_KEY, {}); var f = farmer(); if (c[f.stateEn]) { c[f.stateEn].at = 0; writeJson(CACHE_KEY, c); } } catch (e) {}
  }

  window.KrishiOutbreaks = { load: load, renderRadar: renderRadar, paintHomeTile: paintHomeTile, alertItems: alertItems, noteOnResult: noteOnResult, _relevant: relevant };
  document.addEventListener('krishi:i18n', function () { if (document.querySelector('#viewMitra.active')) renderRadar(); });
})();
