// ============================================================================
// MRIDAK — GUEST MODE (login is optional) + LANGUAGE FROM LOCATION
//   • Everyone can use the whole app without an account. A guest's farm profile
//     (location, crops, language) lives only on the phone (krishi_farmer_profile_v2);
//     nothing is sent to our servers. Registering is offered, never required —
//     it adds cloud backup and use on another phone (DPDP consent at sign-up).
//   • First open: a short setup sheet — location (GPS or PIN code), crops, language.
//   • Default language: the phone's language if we support it, otherwise the main
//     language of the farmer's state — first guessed from the internet connection
//     (mandi-api/api/geo.js, no permission prompt), then from GPS / PIN / saved farm. A language the farmer picks
//     themselves always wins (mridak_lang_chosen).
// ============================================================================
(function () {
  'use strict';
  var PROFILE_KEY = 'krishi_farmer_profile_v2';
  var CHOSEN_KEY = 'mridak_lang_chosen';
  var SAVE_CARD_KEY = 'mridak_guest_save_card_dismissed';

  // Main language for each state / UT (Census mother-tongue majority; Hindi where several dialects mix)
  var STATE_LANG = {
    'Tamil Nadu': 'ta', 'Puducherry': 'ta', 'Kerala': 'ml', 'Lakshadweep': 'ml', 'Karnataka': 'kn',
    'Andhra Pradesh': 'te', 'Telangana': 'te', 'Maharashtra': 'mr', 'Goa': 'kok', 'Gujarat': 'gu',
    'Dadra and Nagar Haveli and Daman and Diu': 'gu', 'Punjab': 'pa', 'Chandigarh': 'pa',
    'West Bengal': 'bn', 'Tripura': 'bn', 'Odisha': 'or', 'Assam': 'as', 'Sikkim': 'ne',
    'Uttar Pradesh': 'hi', 'Bihar': 'hi', 'Jharkhand': 'hi', 'Madhya Pradesh': 'hi', 'Chhattisgarh': 'hi',
    'Rajasthan': 'hi', 'Haryana': 'hi', 'Delhi': 'hi', 'Himachal Pradesh': 'hi', 'Uttarakhand': 'hi',
    'Jammu and Kashmir': 'hi', 'Jammu & Kashmir': 'hi', 'Ladakh': 'hi', 'Andaman and Nicobar Islands': 'hi',
    'Arunachal Pradesh': 'en', 'Manipur': 'en', 'Meghalaya': 'en', 'Mizoram': 'en', 'Nagaland': 'en'
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function readProfile() { try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function isLoggedIn() { return !!(window.KrishiGoogleCloud && window.KrishiGoogleCloud.isCustomerLoggedIn && window.KrishiGoogleCloud.isCustomerLoggedIn()); }
  function supported(code) { return (window.KRISHI_SUPPORTED_LANGUAGES || []).some(function (l) { return l.code === code; }); }
  function langName(code) { var l = (window.KRISHI_SUPPORTED_LANGUAGES || []).filter(function (x) { return x.code === code; })[0]; return l ? l.native : code; }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }
  function T(s) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(s) : s; }

  // ------------------------------------------------------------------ language
  // Phone language (e.g. "ta-IN" → ta). "en-IN"/"en-US" is the default on most Indian phones,
  // so English counts only when it is the phone's *only* language.
  function languageFromPhone() {
    var list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).map(function (x) { return String(x).toLowerCase(); });
    for (var i = 0; i < list.length; i++) {
      var base = list[i].split('-')[0];
      if (base !== 'en' && base !== 'hi' && supported(base)) return base;
    }
    return null;
  }
  function languageForState(state) { return STATE_LANG[state] || null; }
  function userChoseLanguage() { try { return localStorage.getItem(CHOSEN_KEY) === '1'; } catch (e) { return false; } }

  // Switch language automatically (never over the farmer's own choice) and say so, with a way back
  function autoLanguage(code, why) {
    if (!code || !supported(code) || userChoseLanguage() || code === window.currentLanguage) return;
    var from = window.currentLanguage || 'hi';
    if (typeof selectPhoneLanguage === 'function') selectPhoneLanguage(code, false);
    track('language_auto', { language: code, reason: why });
    toast('भाषा अपने आप चुनी गई: ' + langName(code), from);
  }
  function toast(text, undoLang) {
    var old = $('guestToast'); if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'guestToast'; el.className = 'guest-toast'; el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + esc(T(text)) + '</span><button type="button">' + esc(T('बदलें')) + '</button>';
    el.querySelector('button').addEventListener('click', function () { el.remove(); if (typeof togglePhoneLangModal === 'function') togglePhoneLangModal(); });
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 9000);
  }

  // ------------------------------------------------------------------ first-run setup sheet
  var pending = null; // location found in the sheet: { state, stateHi, district, pincode, source }

  function setLoc(loc) {
    pending = loc;
    var out = $('guestLocOut');
    if (out) out.className = 'guest-loc-out';
    if (out) out.innerHTML = '<i class="fa-solid fa-circle-check"></i> ' + esc(window.KrishiLocation ? window.KrishiLocation.describe(loc, window.currentLanguage) : loc.state);
    if (!isLoggedIn() || !readProfile().language) autoLanguage(languageForState(loc.state), 'location');
    // the language switch re-renders the sheet — set the state after it
    var setSel = function () { var sel = $('b2cOnboardState'); if (sel && pending) sel.value = pending.state; };
    setSel(); setTimeout(setSel, 400); setTimeout(setSel, 1500);
  }
  function locMsg(t, bad) { var out = $('guestLocOut'); if (out) { out.className = 'guest-loc-out' + (bad ? ' bad' : ''); out.textContent = T(t); } }

  function detectGps() {
    if (!window.KrishiLocation) return;
    locMsg('स्थान पता किया जा रहा है...');
    window.KrishiLocation.detectFromGps().then(function (loc) { $('guestLocOut').className = 'guest-loc-out'; setLoc(loc); track('guest_location', { source: 'gps' }); }, function (e) {
      locMsg(e && e.message === 'GPS_DENIED' ? 'स्थान की अनुमति नहीं मिली — नीचे पिन कोड लिखें या राज्य चुनें।' : 'स्थान पता नहीं चल सका — पिन कोड लिखें या राज्य चुनें।', true);
    });
  }
  function lookupPin() {
    var pin = ($('guestPin') || {}).value || '';
    if (!window.KrishiLocation || !window.KrishiLocation.isValidPincode(pin)) { locMsg('6 अंकों का सही पिन कोड लिखें।', true); return; }
    locMsg('पिन कोड से क्षेत्र खोजा जा रहा है...');
    window.KrishiLocation.lookupPincode(pin).then(function (loc) { if (window.KrishiLocation.setPin) window.KrishiLocation.setPin(pin, loc); $('guestLocOut').className = 'guest-loc-out'; setLoc(loc); track('guest_location', { source: 'pincode' }); }, function () { pending = null; var s = $('b2cOnboardState'); if (s) s.value = ''; locMsg('यह पिन कोड नहीं मिला — दोबारा देखें या राज्य चुनें।', true); });
  }

  // Replace the old region list in the onboarding sheet with: GPS • PIN • exact state list
  function upgradeSheet() {
    var sel = $('b2cOnboardState');
    if (!sel || sel.dataset.guest) return;
    sel.dataset.guest = '1';
    var states = Object.keys(Object.assign({}, STATE_LANG, (window.KrishiLocation && window.KrishiLocation.STATE_HI) || {})).filter(function (x) { return x !== 'Jammu & Kashmir'; }).sort();
    var hi = (window.KrishiLocation && window.KrishiLocation.STATE_HI) || {};
    sel.innerHTML = '<option value="">-- राज्य चुनें --</option>' + states.map(function (s) { return '<option value="' + esc(s) + '">' + esc(hi[s] || s) + ' (' + esc(s) + ')</option>'; }).join('');
    sel.addEventListener('change', function () { if (sel.value) setLoc({ state: sel.value, stateHi: hi[sel.value] || sel.value, district: '', pincode: '', source: 'MANUAL' }); });
    var box = document.createElement('div');
    box.className = 'guest-loc';
    box.innerHTML = '<button type="button" class="btn btn-outline btn-block" id="guestGpsBtn"><i class="fa-solid fa-location-crosshairs"></i> मेरा स्थान पता करें (GPS)</button>' +
      '<div class="guest-pin-row"><input id="guestPin" class="form-control" inputmode="numeric" maxlength="6" placeholder="या पिन कोड (6 अंक)" aria-label="पिन कोड"><button type="button" class="btn btn-outline" id="guestPinBtn">भरें</button></div>' +
      '<p id="guestLocOut" class="guest-loc-out" role="status"></p>';
    sel.parentNode.insertBefore(box, sel);
    // Land size: every dose and bag count depends on it, and the sheet never asked
    var grid = document.querySelector('#b2cOnboardingModal .b2c-crop-grid');
    if (grid && !$('guestArea')) {
      var land = document.createElement('div');
      land.className = 'guest-land';
      land.innerHTML = '<label for="guestArea">3. कितने एकड़ में खेती है?</label><input id="guestArea" class="form-control" inputmode="decimal" maxlength="14" placeholder="जैसे 2.5">';
      grid.insertAdjacentElement('afterend', land);
      var had = readProfile(); if (had.state && had.areaAcres) land.querySelector('input').value = had.areaAcres;
    }
    box.querySelector('#guestGpsBtn').addEventListener('click', detectGps);
    box.querySelector('#guestPinBtn').addEventListener('click', lookupPin);
    var p = readProfile();
    if (p.state && !/&/.test(p.state)) { sel.value = p.state; pending = { state: p.state, district: p.district || '', pincode: p.pincode || '', source: p.locationSource || '' }; locMsg((hi[p.state] || p.state) + (p.district ? ', ' + p.district : '')); }
  }

  // The state was guessed from the PIN without internet: ask India Post once internet is there
  function recheckPin() {
    var p = readProfile();
    if (p.locationSource !== 'OFFLINE_PREFIX' || !p.pincode || !navigator.onLine || isLoggedIn() || !window.KrishiLocation) return;
    window.KrishiLocation.lookupPincode(p.pincode).then(function (loc) {
      var now = readProfile();
      if (loc.source !== 'INDIA_POST' || now.pincode !== p.pincode || now.locationSource !== 'OFFLINE_PREFIX') return;
      localStorage.setItem('krishi_farmer_profile_v2', JSON.stringify(Object.assign(now, { state: loc.state, district: loc.district || '', locationSource: 'INDIA_POST' })));
      if (pending && pending.pincode === p.pincode) pending = loc;
      if (window.syncAllModulesToFarmerContext) window.syncAllModulesToFarmerContext();
      paintHome();
      if (window.KrishiWeather) window.KrishiWeather.refresh(true).catch(function () {}).then(function () { if (window.KrishiAlerts) window.KrishiAlerts.refresh(true); });
    }, function () {});
  }
  window.addEventListener('online', function () { setTimeout(recheckPin, 2000); });
  setTimeout(recheckPin, 5000);

  // Called by KrishiB2C.completeQuickOnboarding — the location chosen in the sheet
  function pendingLocation() { return pending; }

  function openSetup() {
    upgradeSheet();
    var m = $('b2cOnboardingModal');
    if (m) m.classList.remove('hidden');
    if (window.KrishiB2C) window.KrishiB2C.renderCropChipsInOnboarding();
  }
  function needsSetup() { try { return !localStorage.getItem('krishi_b2c_onboarded_v1'); } catch (e) { return false; } }

  // ------------------------------------------------------------------ guest UI on Home
  function editFarm() { if (isLoggedIn()) switchView('viewAuth'); else openSetup(); }
  function paintHome() {
    var guest = !isLoggedIn();
    document.body.classList.toggle('is-guest', guest);
    var hint = $('onboardCurrentLangHint'); if (hint) hint.textContent = langName(window.currentLanguage || 'hi');
    var pill = $('googleCloudStatusPill');
    if (pill && guest) pill.innerHTML = '<button type="button" class="guest-pill" onclick="switchView(\'viewAuth\')"><i class="fa-regular fa-user"></i> ' + esc(T('अतिथि • खाता बनाएं')) + '</button>';
    var card = $('guestSaveCard');
    var dismissed = false; try { dismissed = !!localStorage.getItem(SAVE_CARD_KEY); } catch (e) {}
    if (!guest || dismissed) { if (card) card.remove(); return; }
    if (card) { wireSaveLater(card); return; }
    var anchor = document.querySelector('#viewHome .home-compact-profile');
    if (!anchor) return;
    card = document.createElement('div');
    card.id = 'guestSaveCard'; card.className = 'guest-save-card';
    card.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i><div><strong>अपनी जानकारी सुरक्षित रखें (वैकल्पिक)</strong>' +
      '<p>मुफ़्त खाता बनाएं — जाँच के नतीजे, खर्च, मृदा कार्ड व खेत की जानकारी का बैकअप, दूसरे फ़ोन पर भी। बिना खाते के भी पूरा ऐप चलता है।</p>' +
      '<div class="guest-save-actions"><button type="button" class="btn btn-primary" onclick="KrishiGuest.signUp()">खाता बनाएं</button><button type="button" class="btn btn-link" id="guestSaveLater">अभी नहीं</button></div></div>';
    anchor.insertAdjacentElement('afterend', card);
    wireSaveLater(card);
  }
  function wireSaveLater(card) {
    var later = card.querySelector('#guestSaveLater');
    if (!later || later.dataset.wired) return;
    later.dataset.wired = '1';
    later.addEventListener('click', function () { try { localStorage.setItem(SAVE_CARD_KEY, '1'); } catch (e) {} card.remove(); track('guest_save_later', {}); });
  }

  // "Continue without login" on the login screen
  function addSkipLink() {
    var box = $('authLoginGateBox');
    if (!box || $('guestSkipBtn')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'guestSkipBtn'; b.className = 'guest-skip';
    b.innerHTML = '<i class="fa-solid fa-arrow-right"></i> बिना लॉगिन ऐप इस्तेमाल करें';
    b.addEventListener('click', function () { track('guest_skip_login', {}); switchView('viewHome'); if (needsSetup()) openSetup(); });
    box.appendChild(b);
  }

  window.KrishiGuest = {
    signUp: function () { switchView('viewAuth'); setTimeout(function () { if (window.KrishiAuth && window.KrishiAuth.startSignup) window.KrishiAuth.startSignup(); }, 120); },
    openSetup: openSetup, editFarm: editFarm, pendingLocation: pendingLocation, paintHome: paintHome,
    languageFromPhone: languageFromPhone, languageForState: languageForState, autoLanguage: autoLanguage, languageFromNetwork: function () { languageFromNetwork(readProfile()); },
    isGuest: function () { return !isLoggedIn(); }
  };

  // First open, before the farmer gives a location: guess the state from the internet
  // connection (no permission prompt) and use its language. Asked once per phone; a
  // language the farmer picked, the phone's own language, or a saved state always win.
  var GEO_API = 'https://mandi-api-black.vercel.app/api/geo';
  var GEO_KEY = 'mridak_net_state_v1';
  function languageFromNetwork(p) {
    if (userChoseLanguage() || (p && p.state) || languageFromPhone()) return;
    try { if (localStorage.getItem(GEO_KEY)) return; } catch (e) { return; }
    if (!window.fetch || navigator.onLine === false) return;
    var ctl = window.AbortController ? new AbortController() : null;
    if (ctl) setTimeout(function () { ctl.abort(); }, 5000);
    fetch(GEO_API, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (g) {
        try { localStorage.setItem(GEO_KEY, (g && g.state) || '-'); } catch (e) {}
        // the farmer may have picked a language or a location while we waited
        if (!g || !g.state || userChoseLanguage() || readProfile().state || pending) return;
        autoLanguage(languageForState(g.state), 'network');
      })
      .catch(function () { /* offline or blocked: stay on the current language, try again next open */ });
  }

  function init() {
    addSkipLink();
    paintHome();
    // Profile already has a state but language never chosen → use the state's language
    var p = readProfile();
    if (p.state && !/&/.test(p.state) && !userChoseLanguage()) autoLanguage(languageForState(p.state), 'saved_state');
    else languageFromNetwork(p);
    if (!isLoggedIn() && needsSetup()) setTimeout(openSetup, 700);
    document.addEventListener('krishi:i18n', paintHome);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 200); }); else setTimeout(init, 200);
})();
