// ============================================================================
// MRIDAK — SIGN-UP & LOGIN HUB
// ----------------------------------------------------------------------------
//   Sign up : mobile number + 4-digit MPIN (+ optional email) → farm location (no code needed)
//   Log in  : MPIN first (mobile/email + MPIN) — it supersedes every other method
//             or Google / Apple / passkey; email link only for "forgot MPIN"
//   Forgot MPIN: log in any other way → set a new MPIN
// Every method ends in the same Firebase user, then KrishiGoogleCloud.finishLogin().
//
// Server parts (email codes, MPIN check, passkeys) run in a Vercel function in
// Mumbai (mandi-api/api/auth.js) that hands back a Firebase custom token, because
// the Firebase Spark plan has no server code. If that function isn't configured
// yet, MPIN still works on this device (encrypted vault), email falls back to
// Firebase magic links (5 emails/day on Spark), and passkeys stay hidden.
// ============================================================================
(function () {
  'use strict';

  var AUTH_API = 'https://mandi-api-black.vercel.app/api/auth';
  var SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
  // Public web config (same as /__/firebase/init.json) for localhost and the Android app
  var FALLBACK_CONFIG = {
    apiKey: 'AIzaSyDusvkxOkaROs9zt8HCSFHqQwwXoza1n9w', authDomain: 'kris-seva.firebaseapp.com',
    projectId: 'kris-seva', appId: '1:1072901452961:web:da889774c1f1a58c262ce0', messagingSenderId: '1072901452961'
  };
  // Apple sign-in needs a paid Apple Developer account + Firebase setup; switch on when done
  var PROVIDERS = { google: true, apple: false };

  var VAULT_KEY = 'mridak_mpin_vault_v1';
  var EMAIL_LINK_KEY = 'mridak_email_link_pending_v1';
  var LEGACY_SESSION_KEY = 'mridak_customer_session_v1';
  var LOCAL_MAX_FAILS = 5;

  var isWebView = location.hostname === 'appassets.androidplatform.net' || /; wv\)/.test(navigator.userAgent);
  var isWebOrigin = /^https?:$/.test(location.protocol);

  var state = {
    status: null,          // server capabilities
    signedIn: null,       // { uid, idToken, refreshToken, email, displayName, method }
    pendingSignup: null,  // { mobile, email } typed on the sign-up screen
    pendingLocation: null,
    emailForCode: '',
    resetMpin: false,
    busy: false
  };

  function $(id) { return document.getElementById(id); }
  function gc() { return window.KrishiGoogleCloud || null; }
  function cfg() { var c = gc() && gc().firebaseConfig; return c && c.apiKey ? c : FALLBACK_CONFIG; }

  // ---------------------------------------------------------------- UI basics
  var SCREENS = ['Login', 'Email', 'Signup', 'Details', 'SetMpin', 'Passkey', 'Reset'];
  function show(name) {
    SCREENS.forEach(function (s) { var el = $('authScr' + s); if (el) el.classList.toggle('hidden', s !== name); });
    message('');
    var hub = $('authHub'), legacy = $('legacyDobLogin');
    if (hub) hub.classList.remove('hidden');
    if (legacy) legacy.classList.add('hidden');
    var focus = { Login: 'authMpinInput', Email: 'authEmailInput', Signup: 'authSignupMobile', Reset: 'authResetId', SetMpin: 'authNewMpin' }[name];
    if (focus && $(focus) && !$(focus).closest('.hidden')) setTimeout(function () { try { $(focus).focus(); } catch (e) {} }, 50);
  }

  function message(msg, isError) {
    var box = $('authHubMsg');
    if (!box) return;
    if (!msg) { box.classList.add('hidden'); box.textContent = ''; return; }
    box.classList.remove('hidden');
    box.classList.toggle('is-error', !!isError);
    box.innerHTML = '<i class="fa-solid ' + (isError ? 'fa-circle-exclamation' : 'fa-circle-check') + '"></i> <span></span>';
    box.querySelector('span').textContent = msg;
  }

  function busy(btn, on, text) {
    var b = typeof btn === 'string' ? $(btn) : btn;
    state.busy = on;
    if (!b) return;
    if (on) {
      b.dataset.html = b.innerHTML; b.disabled = true;
      b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>' + (text || 'कृपया प्रतीक्षा करें...') + '</span>';
    } else { b.disabled = false; if (b.dataset.html) b.innerHTML = b.dataset.html; }
  }

  function maskMobile(m) { return '+91-XXXXXX' + String(m).slice(-4); }
  function maskEmail(e) {
    var p = String(e).split('@'); if (p.length !== 2) return e;
    return p[0].slice(0, 2) + '•••@' + p[1];
  }
  function normMobile(m) { return String(m || '').replace(/\D/g, '').replace(/^(91|0)(?=[6-9]\d{9}$)/, ''); }
  function isMobile(m) { return /^[6-9]\d{9}$/.test(m); }
  function isEmail(e) { return /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e); }

  // ---------------------------------------------------------------- server API
  function api(action, body, idToken) {
    var headers = { 'Content-Type': 'application/json' };
    if (idToken) headers.Authorization = 'Bearer ' + idToken;
    return fetch(AUTH_API + '?a=' + encodeURIComponent(action), {
      method: action === 'status' ? 'GET' : 'POST', headers: headers,
      body: action === 'status' ? undefined : JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || ('HTTP_' + r.status)); e.code = d.error; e.data = d; e.status = r.status; throw e; }
        return d;
      });
    });
  }

  function loadStatus() {
    if (state.statusPromise) return state.statusPromise;
    state.statusPromise = api('status').then(function (s) { state.status = s; return s; })
      .catch(function () { state.status = { ok: false }; return state.status; })
      .then(function (s) { applyCapabilities(); return s; });
    return state.statusPromise;
  }

  // ---------------------------------------------------------------- Firebase
  var sdkPromise = null;
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = res; s.onerror = function () { rej(new Error('SDK_LOAD_FAILED')); };
      document.head.appendChild(s);
    });
  }
  function sdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = loadScript(SDK + 'firebase-app-compat.js')
      .then(function () { return loadScript(SDK + 'firebase-auth-compat.js'); })
      .then(function () {
        var fb = window.firebase;
        if (!fb.apps.length) fb.initializeApp(cfg());
        var auth = fb.auth();
        auth.languageCode = 'hi';
        return auth.setPersistence(fb.auth.Auth.Persistence.NONE).catch(function () {}).then(function () { return auth; });
      });
    sdkPromise.catch(function () { sdkPromise = null; });
    return sdkPromise;
  }

  function idTk(path, body) {
    return fetch('https://identitytoolkit.googleapis.com/v1/' + path + '?key=' + encodeURIComponent(cfg().apiKey), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw Object.assign(new Error((d.error && d.error.message) || 'AUTH_FAILED'), { code: 'auth/' + ((d.error && d.error.message) || 'failed') }); return d; }); });
  }

  function signInWithCustomToken(token, method) {
    return idTk('accounts:signInWithCustomToken', { token: token, returnSecureToken: true }).then(function (d) {
      return idTk('accounts:lookup', { idToken: d.idToken }).catch(function () { return {}; }).then(function (lk) {
        var u = (lk.users && lk.users[0]) || {};
        return { uid: u.localId || decodeUid(d.idToken), idToken: d.idToken, refreshToken: d.refreshToken, email: u.email || '', displayName: u.displayName || '', method: method };
      });
    });
  }
  function decodeUid(jwt) {
    try { return JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).user_id; } catch (e) { return ''; }
  }

  function refreshIdToken(refreshToken) {
    return fetch('https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(cfg().apiKey), {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(refreshToken)
    }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw Object.assign(new Error('SESSION_REVOKED'), { code: 'SESSION_REVOKED' }); return d; }); })
      .then(function (d) { return { idToken: d.id_token, refreshToken: d.refresh_token, uid: d.user_id }; });
  }

  // ---------------------------------------------------------------- Firestore profile
  function docUrl(uid) {
    return 'https://firestore.googleapis.com/v1/projects/' + cfg().projectId + '/databases/(default)/documents/farmers/' + encodeURIComponent(uid);
  }
  function fetchFarmer(s) {
    return fetch(docUrl(s.uid), { headers: { Authorization: 'Bearer ' + s.idToken } }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw Object.assign(new Error('FIRESTORE_' + r.status), { code: 'network' });
      return r.json();
    });
  }
  function str(f, k) { return f[k] && f[k].stringValue ? f[k].stringValue : ''; }

  function userFromDoc(doc, s) {
    var f = doc.fields || {};
    var mobile = str(f, 'mobile');
    var masked = str(f, 'mobileMasked') || (mobile ? maskMobile(mobile) : '');
    var name = str(f, 'name') || s.displayName || ('किसान मित्र' + (mobile ? ' (+91-' + mobile.slice(-4) + ')' : ''));
    var u = {
      uid: s.uid, userId: s.uid, mobileNumber: mobile || (masked ? masked.slice(-4) : ''), mobileMasked: masked,
      email: str(f, 'email') || s.email || '', name: name, fullName: name, authMethod: str(f, 'authMethod') || s.method,
      state: str(f, 'state') || 'Madhya Pradesh', district: str(f, 'district'), pincode: str(f, 'pincode'),
      locationSource: str(f, 'locationSource'), crop: str(f, 'crop'), landUnit: str(f, 'landUnit') || 'ACRE',
      preferredLanguage: str(f, 'language') || window.currentLanguage || 'hi', updatedAt: str(f, 'updatedAt')
    };
    var a = f.areaAcres && (f.areaAcres.doubleValue != null ? f.areaAcres.doubleValue : f.areaAcres.integerValue);
    u.areaAcres = a != null ? Number(a) : 3.5;
    if (!u.crop) u.crop = (window.resolveMridakRegion ? window.resolveMridakRegion(u.state).defaultCrop : 'WHEAT');
    u.crops = [u.crop];
    return u;
  }

  // ---------------------------------------------------------------- after any sign-in
  // s = { uid, idToken, refreshToken, email, displayName, method }
  function afterSignIn(s) {
    state.signedIn = s;
    return fetchFarmer(s).then(function (doc) {
      if (!doc) { if (state.resetPin) { state.pendingSignup = { mobile: state.resetId.indexOf('@') < 0 ? state.resetId : '' }; state.signupPin = state.resetPin; state.resetPin = ''; } return startDetails(); }
      state.user = userFromDoc(doc, s);
      if (state.resetPin) { var np = state.resetPin; state.resetPin = ''; return mpinSaved(np); } // came in with the recovery code
      if (s.method === 'MPIN') return finish(false);
      return needsMpin().then(function (need) { return need ? startSetMpin() : finish(false); });
    });
  }

  function needsMpin() {
    if (state.resetMpin) return Promise.resolve(true);
    var v = readVault();
    if (v && v.uid === state.signedIn.uid) return Promise.resolve(false);
    return loadStatus().then(function (st) {
      if (!st.mpin) return !v;   // device-only MPIN: ask once per device
      return api('mpin-has', {}, state.signedIn.idToken).then(function (r) { return !r.set; }).catch(function () { return false; });
    });
  }

  function finish(isNewUser) {
    var g = gc(), s = state.signedIn, u = state.user;
    if (!g || typeof g.finishLogin !== 'function') { message('लॉगिन पूरा नहीं हो सका। कृपया पेज दोबारा खोलें।', true); return; }
    // Keep the encrypted vault's copy of the refresh token current
    updateVaultToken(s.uid, s.refreshToken, u);
    g.finishLogin({ isNewUser: !!isNewUser, method: s.method, token: s.idToken, firebaseIdToken: s.idToken, firebaseRefreshToken: s.refreshToken, user: u }, u.crop);
    state.resetMpin = false; state.pendingSignup = null; state.pendingLocation = null; state.newUser = false;
    setTimeout(function () { show('Login'); renderLogin(); applyCapabilities(); }, 300);
    setTimeout(function () { if (window.KrishiPrivacy) window.KrishiPrivacy.afterSignIn(!!isNewUser); }, 1500);
  }

  // ---------------------------------------------------------------- details (first sign-in)
  function startDetails() {
    var s = state.signedIn, p = state.pendingSignup || {};
    show('Details');
    var mob = $('authDetMobile');
    if (mob) { mob.value = p.mobile || ''; mob.closest('.form-group').classList.toggle('hidden', !!p.mobile); }
    var nm = $('authDetName');
    if (nm && !nm.value && s.displayName) nm.value = s.displayName;
    var em = $('authDetEmail');
    if (em) em.textContent = s.email ? ('ईमेल: ' + s.email) : '';
  }

  function renderLocation(st, loc, msg) { if (gc()) gc().renderLocationBox('authDetLocation', st, loc, msg); }

  function detectLocation() {
    if (!window.KrishiLocation) return;
    renderLocation('loading', null, 'आपकी लोकेशन पता की जा रही है...');
    window.KrishiLocation.detectFromGps().then(function (loc) {
      var typed = ($('authDetPincode') || {}).value || '';
      if (!loc.pincode && window.KrishiLocation.isValidPincode(typed)) loc.pincode = typed;
      if (loc.pincode && $('authDetPincode')) $('authDetPincode').value = loc.pincode;
      state.pendingLocation = loc; renderLocation('ok', loc);
    }).catch(function (e) {
      var c = e && e.message;
      renderLocation('error', null, c === 'GPS_DENIED' ? 'लोकेशन की अनुमति नहीं मिली। कृपया नीचे अपना 6 अंकों का पिन कोड डालें।'
        : c === 'OUTSIDE_INDIA' ? 'लोकेशन भारत के बाहर दिख रही है। कृपया अपने खेत का पिन कोड डालें।'
          : 'लोकेशन पता नहीं चल सकी (GPS/इंटरनेट)। कृपया नीचे पिन कोड डालें।');
    });
  }

  function lookupPincode(pin) {
    if (!window.KrishiLocation) return Promise.resolve();
    if (!window.KrishiLocation.isValidPincode(pin)) { renderLocation('error', null, 'पिन कोड 6 अंकों का होना चाहिए और 0 से शुरू नहीं होता।'); return Promise.resolve(); }
    renderLocation('loading', null, 'पिन कोड ' + pin + ' से क्षेत्र खोजा जा रहा है...');
    return window.KrishiLocation.lookupPincode(pin).then(function (loc) {
      if (!loc.state) throw new Error('NF');
      state.pendingLocation = loc; renderLocation('ok', loc);
    }).catch(function () { state.pendingLocation = null; renderLocation('error', null, 'पिन कोड ' + pin + ' नहीं मिला। कृपया दोबारा जांचें।'); });
  }

  function saveDetails() {
    if (state.busy || !state.signedIn) return;
    var mobile = normMobile(($('authDetMobile') || {}).value);
    if (!isMobile(mobile)) { message('कृपया सही 10 अंकों का मोबाइल नंबर डालें।', true); return; }
    var typed = ($('authDetPincode') || {}).value || '';
    var ready = (!state.pendingLocation && typed.length === 6) ? lookupPincode(typed) : Promise.resolve();
    ready.then(function () {
      var loc = state.pendingLocation;
      if (!loc || !loc.state) { message('कृपया GPS से लोकेशन लें या अपने खेत का 6 अंकों का पिन कोड डालें।', true); return; }
      if (loc.pincode && window.KrishiLocation.setPin) window.KrishiLocation.setPin(loc.pincode, loc);
      busy('authDetBtn', true, 'खाता बन रहा है...');
      var s = state.signedIn;
      var reg = window.resolveMridakRegion ? window.resolveMridakRegion(loc.state) : { defaultCrop: 'WHEAT' };
      // The farm already set up on this phone without an account goes into the new account
      var had = window.getFarmerContext ? window.getFarmerContext() : {}; if (!had.farmSet) had = {};
      var crop = ($('authDetCrop') || {}).value || had.crop || reg.defaultCrop;
      var crops = [crop].concat((had.crops || []).filter(function (c) { return c !== crop; })), area = had.areaAcres || 3.5, unit = had.landUnit || 'ACRE';
      var name = String(($('authDetName') || {}).value || '').trim().slice(0, 80) || s.displayName || ('किसान मित्र (+91-' + mobile.slice(-4) + ')');
      var now = new Date().toISOString();
      var lang = window.currentLanguage || 'hi';
      var u = {
        uid: s.uid, userId: s.uid, mobileNumber: mobile, mobileMasked: maskMobile(mobile), email: s.email || (state.pendingSignup || {}).email || '',
        name: name, fullName: name, authMethod: s.method, state: loc.state, district: loc.district || '', pincode: loc.pincode || '',
        locationSource: loc.source === 'GPS' ? 'GPS' : (loc.pincode ? 'PINCODE' : 'MANUAL'),
        crop: crop, crops: crops, areaAcres: area, landUnit: unit, preferredLanguage: lang, updatedAt: now
      };
      var fields = {
        uid: { stringValue: u.uid }, name: { stringValue: u.name }, mobile: { stringValue: mobile }, mobileMasked: { stringValue: u.mobileMasked },
        authMethod: { stringValue: s.method }, state: { stringValue: u.state }, crop: { stringValue: crop }, areaAcres: { doubleValue: area },
        landUnit: { stringValue: unit }, language: { stringValue: lang }, locationSource: { stringValue: u.locationSource }, updatedAt: { stringValue: now }
      };
      if (u.email) fields.email = { stringValue: u.email.toLowerCase() };
      if (u.district) fields.district = { stringValue: u.district };
      if (u.pincode) fields.pincode = { stringValue: u.pincode };
      return fetch('https://firestore.googleapis.com/v1/projects/' + cfg().projectId + '/databases/(default)/documents/farmers?documentId=' + encodeURIComponent(s.uid), {
        method: 'POST', headers: { Authorization: 'Bearer ' + s.idToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: fields })
      }).then(function (r) {
        if (!r.ok && window.console) console.warn('[auth] farmer profile not saved to cloud:', r.status);
      }).catch(function () {}).then(function () {
        state.user = u;
        state.newUser = true;
        busy('authDetBtn', false);
        if (state.signupPin) { var p = state.signupPin; state.signupPin = null; return mpinSaved(p); }
        startSetMpin();
      });
    });
  }

  // ---------------------------------------------------------------- MPIN: set
  function startSetMpin() {
    show('SetMpin');
    ['authNewMpin', 'authNewMpin2'].forEach(function (id) { if ($(id)) $(id).value = ''; });
    var t = $('authSetMpinTitle');
    if (t) t.textContent = state.resetMpin ? 'नया MPIN बनाएं' : '4 अंकों का MPIN बनाएं';
  }

  function weakMpin(p) { return /^(\d)\1{3}$/.test(p) || ['1234', '4321', '0123', '9876'].indexOf(p) >= 0; }

  function saveMpin() {
    if (state.busy || !state.signedIn) return;
    var a = ($('authNewMpin') || {}).value || '', b = ($('authNewMpin2') || {}).value || '';
    if (!/^\d{4}$/.test(a)) { message('MPIN ठीक 4 अंकों का होना चाहिए।', true); return; }
    if (weakMpin(a)) { message('यह MPIN बहुत आसान है (जैसे 1111 या 1234)। कृपया कोई दूसरा चुनें।', true); return; }
    if (a !== b) { message('दोनों MPIN एक जैसे नहीं हैं। कृपया दोबारा डालें।', true); return; }
    var s = state.signedIn, u = state.user;
    var mobile = normMobile(u.mobileNumber);
    busy('authSetMpinBtn', true, 'MPIN सहेजा जा रहा है...');
    loadStatus().then(function (st) {
      if (!st.mpin || !isMobile(mobile)) return null;
      return api('mpin-set', { mpin: a, mobile: mobile, email: u.email || s.email || '' }, s.idToken);
    }).then(function () {
      busy('authSetMpinBtn', false);
      return mpinSaved(a);
    }).catch(function (e) {
      busy('authSetMpinBtn', false);
      message(errText(e), true);
    });
  }

  function mpinSaved(pin) {
    var s = state.signedIn, u = state.user;
    var mobile = normMobile(u.mobileNumber);
    var id = isMobile(mobile) ? mobile : (state.resetId || u.email || s.email);
    state.resetId = '';
    return writeVault(pin, s, u, id).then(function () {
      if (passkeysAvailable() && !hasPasskeyHint(s.uid)) { show('Passkey'); return; }
      finish(state.newUser);
    });
  }

  // ---------------------------------------------------------------- forgotten MPIN: code by email, then a new MPIN
  function resetStep(two) {
    $('authResetStep1').classList.toggle('hidden', two); $('authResetStep2').classList.toggle('hidden', !two);
  }
  function resetSend(again) {
    if (state.busy) return;
    var id = again ? state.resetId : String(($('authResetId') || {}).value || '').trim();
    if (id.indexOf('@') >= 0 ? !isEmail(id) : !isMobile(normMobile(id))) { message('कृपया अपना पंजीकृत मोबाइल नंबर या ईमेल डालें।', true); return; }
    if (id.indexOf('@') < 0) id = normMobile(id);
    var btn = again ? 'authResetAgain' : 'authResetSend';
    message('');
    busy(btn, true, 'भेजा जा रहा है...');
    api('reset-send', { id: id }).then(function (r) {
      state.resetId = id;
      ['authResetCode', 'authResetMpin', 'authResetMpin2'].forEach(function (x) { $(x).value = ''; });
      $('authResetTo').textContent = r.to;
      resetStep(true);
      $('authResetCode').focus();
      if (again) message('नया कोड भेज दिया गया है।', false);
    }).catch(function (e) { message(errText(e), true); }).then(function () { busy(btn, false); });
  }
  function resetSave() {
    if (state.busy) return;
    var code = String(($('authResetCode') || {}).value || '').replace(/\D/g, ''), a = ($('authResetMpin') || {}).value || '', b = ($('authResetMpin2') || {}).value || '', id = state.resetId;
    if (code.length !== 6) { message('कृपया ईमेल में आया 6 अंकों का कोड डालें।', true); return; }
    if (!/^\d{4}$/.test(a)) { message('MPIN ठीक 4 अंकों का होना चाहिए।', true); return; }
    if (weakMpin(a)) { message('यह MPIN बहुत आसान है (जैसे 1111 या 1234)। कृपया कोई दूसरा चुनें।', true); return; }
    if (a !== b) { message('दोनों MPIN एक जैसे नहीं हैं। कृपया दोबारा डालें।', true); return; }
    message('');
    busy('authResetBtn', true, 'जांच हो रही है...');
    var changed = false;
    api('reset-verify', { id: id, code: code, mpin: a }).then(function (r) {
      changed = true;
      localStorage.removeItem(VAULT_KEY); // it opens with the forgotten MPIN only
      return signInWithCustomToken(r.customToken, 'MPIN').then(function (s) { state.resetPin = a; return afterSignIn(s); });
    }).catch(function (e) {
      state.resetPin = '';
      if (changed) { show('Login'); renderLogin(); }
      message(changed ? 'नया MPIN बन गया, पर लॉगिन पूरा नहीं हुआ। नए MPIN से लॉगिन करें।' : errText(e), true);
    }).then(function () { busy('authResetBtn', false); });
  }
  // Other ways in, for accounts that were made with them
  function forgotOther() {
    state.resetMpin = true;
    show('Login');
    applyCapabilities();
    message('MPIN बदलने के लिए नीचे Google, ईमेल लिंक या पासकी से लॉगिन करें — फिर नया MPIN बनाएं।', false);
    var alt = $('authAltMethods'); if (alt) alt.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ---------------------------------------------------------------- MPIN: device vault
  // AES-GCM( PBKDF2(MPIN) ) over { refreshToken, user } → MPIN works offline and without the server
  function readVault() { try { return JSON.parse(localStorage.getItem(VAULT_KEY) || 'null'); } catch (e) { return null; } }
  function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
  function unb64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function deriveKey(pin, salt) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function writeVault(pin, s, u, id) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve();
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(pin, salt).then(function (key) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(JSON.stringify({ refreshToken: s.refreshToken, user: u })));
    }).then(function (ct) {
      localStorage.setItem(VAULT_KEY, JSON.stringify({
        v: 1, uid: s.uid, id: String(id || ''), label: isMobile(id) ? maskMobile(id) : maskEmail(id || ''),
        name: u.name, salt: b64(salt), iv: b64(iv), ct: b64(ct), fails: 0
      }));
      // remember the key material only for re-encrypting fresher tokens during this page's life
      state.vaultPin = pin;
    });
  }
  function openVault(pin) {
    var v = readVault();
    if (!v || !window.crypto || !crypto.subtle) return Promise.reject(new Error('NO_VAULT'));
    return deriveKey(pin, unb64(v.salt)).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(v.iv) }, key, unb64(v.ct));
    }).then(function (pt) {
      v.fails = 0; localStorage.setItem(VAULT_KEY, JSON.stringify(v));
      state.vaultPin = pin;
      return JSON.parse(new TextDecoder().decode(pt));
    }, function () {
      v.fails = (v.fails || 0) + 1;
      if (v.fails >= LOCAL_MAX_FAILS) { localStorage.removeItem(VAULT_KEY); throw Object.assign(new Error('VAULT_WIPED'), { code: 'VAULT_WIPED' }); }
      localStorage.setItem(VAULT_KEY, JSON.stringify(v));
      throw Object.assign(new Error('MPIN_WRONG'), { code: 'MPIN_WRONG', data: { left: LOCAL_MAX_FAILS - v.fails } });
    });
  }
  function updateVaultToken(uid, refreshToken, u) {
    var v = readVault();
    if (!v || v.uid !== uid || !state.vaultPin) return;
    writeVault(state.vaultPin, { uid: uid, refreshToken: refreshToken }, u, v.id).catch(function () {});
  }

  // ---------------------------------------------------------------- MPIN: log in
  function renderLogin() {
    var v = readVault();
    var known = $('authMpinKnown'), idRow = $('authMpinIdRow');
    if (v && v.label) {
      if (known) { known.classList.remove('hidden'); $('authMpinKnownLabel').textContent = (v.name ? v.name + ' · ' : '') + v.label; }
      if (idRow) idRow.classList.add('hidden');
    } else {
      if (known) known.classList.add('hidden');
      if (idRow) idRow.classList.remove('hidden');
    }
    if ($('authMpinInput')) $('authMpinInput').value = '';
    toggleIdKeyboard('tel');
  }

  // Number pad by default; one tap switches to a full keyboard for email (and back)
  function toggleIdKeyboard(forceMode) {
    var el = $('authMpinId'), btn = $('authMpinIdMode');
    if (!el) return;
    var toEmail = forceMode ? forceMode === 'email' : el.getAttribute('inputmode') !== 'email';
    el.setAttribute('inputmode', toEmail ? 'email' : 'tel');
    el.setAttribute('placeholder', toEmail ? 'naam@gmail.com' : '98XXXXXXXX');
    if (btn) btn.textContent = toEmail ? 'मोबाइल नंबर से लॉगिन करें' : 'ईमेल से लॉगिन करें';
    if (!forceMode) { el.value = ''; el.blur(); setTimeout(function () { el.focus(); }, 60); }
  }

  function forgetDevice() {
    localStorage.removeItem(VAULT_KEY);
    renderLogin();
    if ($('authMpinId')) $('authMpinId').focus();
  }

  function mpinLogin() {
    if (state.busy) return;
    var pin = ($('authMpinInput') || {}).value || '';
    if (!/^\d{4}$/.test(pin)) { message('कृपया अपना 4 अंकों का MPIN डालें।', true); return; }
    var v = readVault();
    var id = v && v.id ? v.id : String(($('authMpinId') || {}).value || '').trim();
    if (!v) {
      if (id.indexOf('@') >= 0 ? !isEmail(id) : !isMobile(normMobile(id))) { message('कृपया अपना पंजीकृत मोबाइल नंबर या ईमेल डालें।', true); return; }
      if (id.indexOf('@') < 0) id = normMobile(id);
    }
    message('');
    busy('authMpinBtn', true, 'जांच हो रही है...');

    var viaVault = v ? openVault(pin).then(function (data) {
      return refreshIdToken(data.refreshToken).then(function (t) {
        state.user = data.user;
        state.signedIn = { uid: t.uid || v.uid, idToken: t.idToken, refreshToken: t.refreshToken, email: data.user.email || '', displayName: data.user.name, method: 'MPIN' };
        return finish(false);
      }, function (err) {
        // No network → offline session from the vault. Token revoked → ask the server.
        if (!navigator.onLine || !(err && err.code === 'SESSION_REVOKED')) {
          state.user = data.user;
          state.signedIn = { uid: v.uid, idToken: 'mridak-offline-verified', refreshToken: data.refreshToken, method: 'MPIN' };
          return finish(false);
        }
        return viaServer();
      });
    }, function (err) {
      // The MPIN may have been changed on another phone: the server knows the new one
      if (!navigator.onLine || !err || err.code === 'NO_VAULT') throw err;
      return viaServer().catch(function (e) { throw e && e.status ? e : err; });
    }) : viaServer();

    function viaServer() {
      return loadStatus().then(function (st) {
        if (!st.mpin) throw Object.assign(new Error(v ? 'SESSION_REVOKED' : 'NO_SERVER_MPIN'), { code: v ? 'SESSION_REVOKED' : 'NO_SERVER_MPIN' });
        return api('mpin-login', { id: id, mpin: pin });
      }).then(function (r) { return signInWithCustomToken(r.customToken, 'MPIN'); })
        .then(function (s) { if (v) state.vaultPin = pin; return afterSignIn(s); });
    }

    viaVault.catch(function (e) {
      if (e && e.code === 'VAULT_WIPED') renderLogin();
      message(errText(e), true);
      if ($('authMpinInput')) $('authMpinInput').value = '';
    }).then(function () { busy('authMpinBtn', false); });
  }

  // ---------------------------------------------------------------- Google / Apple
  function oauth(kind) {
    if (state.busy) return;
    var btn = kind === 'apple' ? 'authAppleBtn' : 'authGoogleBtn';
    busy(btn, true, 'खुल रहा है...');
    sdk().then(function (auth) {
      var fb = window.firebase, provider;
      if (kind === 'apple') { provider = new fb.auth.OAuthProvider('apple.com'); provider.addScope('email'); provider.addScope('name'); }
      else { provider = new fb.auth.GoogleAuthProvider(); provider.setCustomParameters({ prompt: 'select_account' }); }
      return auth.signInWithPopup(provider);
    }).then(function (res) {
      var u = res.user;
      return u.getIdToken().then(function (tok) {
        return afterSignIn({ uid: u.uid, idToken: tok, refreshToken: u.refreshToken, email: u.email || '', displayName: u.displayName || '', method: kind === 'apple' ? 'APPLE' : 'GOOGLE' });
      });
    }).catch(function (e) {
      var c = e && e.code;
      if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return;
      message(errText(e), true);
    }).then(function () { busy(btn, false); });
  }

  // ---------------------------------------------------------------- Email: 6-digit code (or magic link)
  function startEmail(prefill) {
    show('Email');
    $('authEmailStep1').classList.remove('hidden');
    $('authEmailStep2').classList.add('hidden');
    $('authEmailLinkSent').classList.add('hidden');
    if (prefill && $('authEmailInput')) $('authEmailInput').value = prefill;
  }

  function sendEmailCode(isResend) {
    if (state.busy) return;
    var email = String(($('authEmailInput') || {}).value || '').trim().toLowerCase();
    if (!isEmail(email)) { message('कृपया सही ईमेल पता डालें।', true); return; }
    state.emailForCode = email;
    var btn = isResend ? 'authEmailResend' : 'authEmailSendBtn';
    busy(btn, true, 'भेजा जा रहा है...');
    loadStatus().then(function (st) {
      if (st.emailOtp) {
        return api('email-send', { email: email }).then(function () {
          $('authEmailStep1').classList.add('hidden');
          $('authEmailStep2').classList.remove('hidden');
          $('authEmailSentTo').textContent = email + ' पर 6 अंकों का कोड भेजा गया है। (स्पैम फ़ोल्डर भी देखें)';
          $('authEmailCode').value = ''; $('authEmailCode').focus();
          if (isResend) message('नया कोड भेज दिया गया है।', false);
        });
      }
      return sendMagicLink(email);
    }).catch(function (e) { message(errText(e), true); })
      .then(function () { busy(btn, false); });
  }

  function verifyEmailCode() {
    if (state.busy) return;
    var code = String(($('authEmailCode') || {}).value || '').replace(/\D/g, '');
    if (code.length !== 6) { message('कृपया ईमेल में आया 6 अंकों का कोड डालें।', true); return; }
    busy('authEmailVerifyBtn', true, 'जांच हो रही है...');
    api('email-verify', { email: state.emailForCode, code: code })
      .then(function (r) { return signInWithCustomToken(r.customToken, 'EMAIL_OTP'); })
      .then(function (s) { if (!s.email) s.email = state.emailForCode; return afterSignIn(s); })
      .catch(function (e) { message(errText(e), true); })
      .then(function () { busy('authEmailVerifyBtn', false); });
  }

  function sendMagicLink(email) {
    return sdk().then(function (auth) {
      return auth.sendSignInLinkToEmail(email, { url: location.origin + location.pathname + '?emailLink=1', handleCodeInApp: true });
    }).then(function () {
      localStorage.setItem(EMAIL_LINK_KEY, JSON.stringify({ email: email, signup: state.pendingSignup, at: Date.now() }));
      $('authEmailStep1').classList.add('hidden');
      $('authEmailLinkSent').classList.remove('hidden');
      $('authEmailLinkTo').textContent = email;
    });
  }

  function handleMagicLinkReturn() {
    if (!/[?&](emailLink=1|oobCode=)/.test(location.search)) return;
    sdk().then(function (auth) {
      if (!auth.isSignInWithEmailLink(location.href)) return;
      var saved = {}; try { saved = JSON.parse(localStorage.getItem(EMAIL_LINK_KEY) || '{}'); } catch (e) {}
      var email = saved.email || window.prompt('पुष्टि के लिए अपना ईमेल पता डालें (Confirm your email):') || '';
      if (!email) return;
      if (saved.signup) state.pendingSignup = saved.signup;
      if (typeof switchView === 'function') switchView('viewAuth', false);
      message('ईमेल लिंक से लॉगिन हो रहा है...', false);
      return auth.signInWithEmailLink(email.trim(), location.href).then(function (res) {
        localStorage.removeItem(EMAIL_LINK_KEY);
        history.replaceState(null, '', location.pathname);
        var u = res.user;
        return u.getIdToken().then(function (tok) {
          return afterSignIn({ uid: u.uid, idToken: tok, refreshToken: u.refreshToken, email: u.email || email, displayName: u.displayName || '', method: 'EMAIL_LINK' });
        });
      });
    }).catch(function (e) { message(errText(e), true); });
  }

  // ---------------------------------------------------------------- Sign up
  function startSignup() {
    show('Signup');
  }
  function signupContinue() {
    if (state.busy) return;
    var mobile = normMobile(($('authSignupMobile') || {}).value);
    var email = String(($('authSignupEmail') || {}).value || '').trim().toLowerCase();
    var pin = ($('authSignupMpin') || {}).value || '', pin2 = ($('authSignupMpin2') || {}).value || '';
    if (!isMobile(mobile)) { message('कृपया सही 10 अंकों का मोबाइल नंबर डालें (6, 7, 8 या 9 से शुरू)।', true); return; }
    if (email && !isEmail(email)) { message('ईमेल पता सही नहीं है — सुधारें या खाली छोड़ दें (ईमेल वैकल्पिक है)।', true); return; }
    if (!/^\d{4}$/.test(pin)) { message('MPIN ठीक 4 अंकों का होना चाहिए।', true); return; }
    if (weakMpin(pin)) { message('यह MPIN बहुत आसान है (जैसे 1111 या 1234)। कृपया कोई दूसरा चुनें।', true); return; }
    if (pin !== pin2) { message('दोनों MPIN एक जैसे नहीं हैं। कृपया दोबारा डालें।', true); return; }
    if (!consentTicked()) return;
    state.pendingSignup = { mobile: mobile, email: email };
    busy('authSignupBtn', true, 'खाता बन रहा है...');
    loadStatus().then(function (st) {
      if (!st.mpin) {
        // Server not reachable: without email we can't create the account now
        if (!email) throw Object.assign(new Error('SIGNUP_OFFLINE'), { code: 'SIGNUP_OFFLINE' });
        busy('authSignupBtn', false);
        startEmail(email); return sendEmailCode(false);
      }
      return api('mpin-signup', { mobile: mobile, email: email || '', mpin: pin })
        .then(function (r) { return signInWithCustomToken(r.customToken, 'MPIN'); })
        .then(function (s) { s.method = 'MPIN'; if (!s.email && email) s.email = email; state.signupPin = pin; return afterSignIn(s); });
    }).catch(function (e) { message(errText(e), true); })
      .then(function () { busy('authSignupBtn', false); });
  }
  // DPDP: 18+ and consent before an account is made (recorded after sign-in by privacy-center.js)
  function consentTicked() {
    var ok = !!($('authSignupConsent') || {}).checked;
    if (!ok) message('खाता बनाने के लिए 18+ और सहमति वाले बॉक्स पर निशान लगाएं। 18 से कम उम्र है तो माता-पिता के खाते से ऐप चलाएं।', true);
    if (window.KrishiPrivacy) window.KrishiPrivacy.signupConsent(ok);
    return ok;
  }
  function signupWithGoogle() {
    if (!consentTicked()) return;
    var mobile = normMobile(($('authSignupMobile') || {}).value);
    if (isMobile(mobile)) state.pendingSignup = { mobile: mobile };
    oauth('google');
  }

  // ---------------------------------------------------------------- Passkeys
  function passkeysAvailable() {
    return !!(state.status && state.status.passkeys && window.PublicKeyCredential && navigator.credentials && isWebOrigin && !isWebView);
  }
  function hasPasskeyHint(uid) { try { return localStorage.getItem('mridak_passkey_' + uid) === '1'; } catch (e) { return false; } }

  function b64uToBuf(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return unb64(s).buffer; }
  function bufToB64u(b) { return b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

  function passkeyLogin() {
    if (state.busy) return;
    busy('authPasskeyBtn', true, 'पासकी खुल रही है...');
    api('passkey-login-options', {}).then(function (r) {
      var o = r.options;
      return navigator.credentials.get({
        publicKey: {
          challenge: b64uToBuf(o.challenge), rpId: o.rpId, timeout: o.timeout, userVerification: o.userVerification,
          allowCredentials: (o.allowCredentials || []).map(function (c) { return { type: 'public-key', id: b64uToBuf(c.id), transports: c.transports }; })
        }
      }).then(function (cred) {
        var resp = {
          id: cred.id, rawId: bufToB64u(cred.rawId), type: cred.type, clientExtensionResults: cred.getClientExtensionResults ? cred.getClientExtensionResults() : {},
          authenticatorAttachment: cred.authenticatorAttachment || undefined,
          response: {
            clientDataJSON: bufToB64u(cred.response.clientDataJSON), authenticatorData: bufToB64u(cred.response.authenticatorData),
            signature: bufToB64u(cred.response.signature), userHandle: cred.response.userHandle ? bufToB64u(cred.response.userHandle) : undefined
          }
        };
        return api('passkey-login-verify', { token: r.token, response: resp });
      });
    }).then(function (r) { return signInWithCustomToken(r.customToken, 'PASSKEY'); })
      .then(function (s) { try { localStorage.setItem('mridak_passkey_' + s.uid, '1'); } catch (e) {} return afterSignIn(s); })
      .catch(function (e) { if (e && e.name === 'NotAllowedError') return; message(errText(e), true); })
      .then(function () { busy('authPasskeyBtn', false); });
  }

  function addPasskey() {
    if (state.busy || !state.signedIn) return;
    var s = state.signedIn, u = state.user || {};
    busy('authAddPasskeyBtn', true, 'पासकी बन रही है...');
    var label = u.mobileMasked ? (u.name + ' ' + u.mobileMasked) : (u.email || u.name || 'Mridak');
    api('passkey-reg-options', { label: label }, s.idToken).then(function (r) {
      var o = r.options;
      return navigator.credentials.create({
        publicKey: {
          challenge: b64uToBuf(o.challenge), rp: o.rp, timeout: o.timeout, attestation: o.attestation,
          user: { id: b64uToBuf(o.user.id), name: o.user.name, displayName: o.user.displayName },
          pubKeyCredParams: o.pubKeyCredParams, authenticatorSelection: o.authenticatorSelection,
          excludeCredentials: (o.excludeCredentials || []).map(function (c) { return { type: 'public-key', id: b64uToBuf(c.id), transports: c.transports }; })
        }
      }).then(function (cred) {
        var resp = {
          id: cred.id, rawId: bufToB64u(cred.rawId), type: cred.type, clientExtensionResults: cred.getClientExtensionResults ? cred.getClientExtensionResults() : {},
          authenticatorAttachment: cred.authenticatorAttachment || undefined,
          response: {
            clientDataJSON: bufToB64u(cred.response.clientDataJSON), attestationObject: bufToB64u(cred.response.attestationObject),
            transports: cred.response.getTransports ? cred.response.getTransports() : []
          }
        };
        return api('passkey-reg-verify', { token: r.token, response: resp, device: navigator.platform || '' }, s.idToken);
      });
    }).then(function () {
      try { localStorage.setItem('mridak_passkey_' + s.uid, '1'); } catch (e) {}
      busy('authAddPasskeyBtn', false);
      finish(state.newUser);
    }).catch(function (e) {
      busy('authAddPasskeyBtn', false);
      if (e && (e.name === 'NotAllowedError' || e.name === 'InvalidStateError')) { finish(state.newUser); return; }
      message(errText(e), true);
    });
  }
  function skipPasskey() { finish(state.newUser); }

  // ---------------------------------------------------------------- misc
  function forgotMpin() {
    var typed = ($('authMpinId') || {}).value || '', v = readVault();
    var other = isWebOrigin && !isWebView; // Google, email link and passkeys do not work inside the Android app
    show('Reset');
    resetStep(false);
    if ($('authResetId')) $('authResetId').value = typed || (v && v.id) || '';
    $('authResetOther').classList.toggle('hidden', !other);
    loadStatus().then(function (st) {
      if (st.emailOtp || !$('authScrReset') || $('authScrReset').classList.contains('hidden')) return;
      if (other) forgotOther(); else message('ईमेल पर कोड भेजने की सेवा अभी चालू नहीं है।', true);
    });
  }

  function useLegacyLogin() {
    var hub = $('authHub'), legacy = $('legacyDobLogin');
    if (hub) hub.classList.add('hidden');
    if (legacy) legacy.classList.remove('hidden');
    if (gc()) gc().setAuthMode('signin');
  }

  function errText(e) {
    var c = (e && (e.code || e.message)) || '';
    var d = (e && e.data) || {};
    var mins = d.retryAfter ? Math.max(1, Math.ceil(d.retryAfter / 60)) : 0;
    switch (c) {
      case 'MPIN_WRONG': return 'MPIN गलत है।' + (d.left != null ? ' ' + d.left + ' प्रयास बाकी।' : ' मोबाइल नंबर/ईमेल और MPIN जांचें।');
      case 'MPIN_LOCKED': return 'कई बार गलत MPIN डाला गया। ' + mins + ' मिनट बाद प्रयास करें, या "MPIN भूल गए?" से नया बनाएं।';
      case 'NO_RESET_EMAIL': return 'इस नंबर के खाते में ईमेल नहीं मिला, इसलिए कोड नहीं भेजा जा सका।';
      case 'EMAIL_NOT_CONFIGURED': return 'ईमेल पर कोड भेजने की सेवा अभी चालू नहीं है।';
      case 'NO_MPIN': return 'इस खाते में अभी MPIN नहीं है। पहले MPIN बनाएं।';
      case 'VAULT_WIPED': return 'कई बार गलत MPIN — इस फ़ोन से सहेजा MPIN हटा दिया गया है। कृपया मोबाइल नंबर/ईमेल व MPIN दोबारा डालें या दूसरे तरीके से लॉगिन करें।';
      case 'NO_SERVER_MPIN': return 'इस फ़ोन पर अभी MPIN सेट नहीं है। पहले Google से लॉगिन करें या नया खाता बनाएं।';
      case 'SESSION_REVOKED': return 'आपका लॉगिन सत्र समाप्त हो गया है। कृपया एक बार Google से लॉगिन करें (या "MPIN भूल गए?" दबाएं)।';
      case 'EMAIL_HAS_ACCOUNT': return 'इस ईमेल से पहले से खाता है (शायद Google से)। कृपया Google से लॉगिन करें।';
      case 'BAD_MOBILE': return 'कृपया सही 10 अंकों का मोबाइल नंबर डालें।';
      case 'BAD_EMAIL': return 'ईमेल पता सही नहीं है — सुधारें या खाली छोड़ दें।';
      case 'SIGNUP_OFFLINE': return 'खाता बनाने की सेवा अभी उपलब्ध नहीं है। कृपया थोड़ी देर बाद प्रयास करें।';
      case 'WEAK_MPIN': return 'यह MPIN बहुत आसान है। कृपया कोई दूसरा 4 अंकों का MPIN चुनें।';
      case 'MOBILE_TAKEN': return 'इस मोबाइल नंबर से खाता पहले से है। उसी के MPIN से लॉगिन करें। MPIN याद न हो तो "MPIN भूल गए?" दबाएं।';
      case 'EMAIL_TAKEN': return 'यह ईमेल किसी दूसरे खाते से जुड़ा है। उसी खाते से लॉगिन करें।';
      case 'WRONG_CODE': return 'कोड गलत है।' + (d.left != null ? ' ' + d.left + ' प्रयास बाकी।' : '');
      case 'CODE_EXPIRED': return 'कोड की समय-सीमा खत्म हो गई। "दोबारा भेजें" दबाएं।';
      case 'CODE_LOCKED': return 'कई बार गलत कोड डाला गया। कृपया नया कोड मंगाएं।';
      case 'WAIT': return 'कृपया ' + (d.retryAfter || 30) + ' सेकंड बाद दोबारा भेजें।';
      case 'TOO_MANY': return 'इस ईमेल पर बहुत अधिक कोड भेजे गए। ' + mins + ' मिनट बाद प्रयास करें।';
      case 'EMAIL_SEND_FAILED': return 'ईमेल नहीं भेजा जा सका। कृपया थोड़ी देर बाद प्रयास करें।';
      case 'PASSKEY_UNKNOWN': return 'यह पासकी इस खाते से नहीं जुड़ी है। दूसरे तरीके से लॉगिन करें।';
      case 'PASSKEY_INVALID': return 'पासकी की जांच नहीं हो सकी। कृपया दोबारा प्रयास करें।';
      case 'AUTH_NOT_CONFIGURED': return 'यह लॉगिन तरीका अभी चालू नहीं है। कृपया Google या ईमेल से लॉगिन करें।';
      case 'auth/operation-not-allowed': return 'यह लॉगिन तरीका अभी चालू नहीं है। कृपया दूसरा तरीका चुनें।';
      case 'auth/popup-blocked': return 'ब्राउज़र ने लॉगिन विंडो रोक दी। कृपया पॉप-अप की अनुमति देकर दोबारा दबाएं।';
      case 'auth/account-exists-with-different-credential': return 'यह ईमेल पहले से दूसरे तरीके (जैसे ईमेल कोड) से पंजीकृत है। उसी से लॉगिन करें।';
      case 'auth/quota-exceeded': case 'auth/QUOTA_EXCEEDED': return 'आज के ईमेल लिंक की सीमा पूरी हो गई। कृपया Google से लॉगिन करें या कल प्रयास करें।';
      case 'auth/invalid-action-code': case 'auth/expired-action-code': return 'यह ईमेल लिंक पुराना या इस्तेमाल हो चुका है। नया लिंक मंगाएं।';
      case 'auth/network-request-failed': case 'network': case 'Failed to fetch': return 'इंटरनेट कनेक्शन नहीं है। नेटवर्क जांचकर पुनः प्रयास करें।';
      case 'SDK_LOAD_FAILED': return 'लॉगिन सेवा लोड नहीं हो सकी। इंटरनेट जांचकर पुनः प्रयास करें।';
      default: return 'लॉगिन में समस्या आई। कृपया पुनः प्रयास करें।';
    }
  }

  // Show Google/Apple only when that provider is really enabled in Firebase
  var providerOk = { google: false, apple: false };
  function probeProviders() {
    ['google', 'apple'].forEach(function (p) {
      if (!PROVIDERS[p]) return;
      fetch('https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=' + encodeURIComponent(cfg().apiKey), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: p + '.com', continueUri: location.origin + '/' })
      }).then(function (r) { providerOk[p] = r.ok; applyCapabilities(); }).catch(function () {});
    });
  }

  function applyCapabilities() {
    var web = isWebOrigin && !isWebView;
    var toggle = function (id, on) { var el = $(id); if (el) el.classList.toggle('hidden', !on); };
    // Only methods that work here are shown
    var enable = function (id, on) { var el = $(id); if (el) { el.classList.toggle('hidden', !on); el.disabled = !on; } };
    enable('authGoogleBtn', web && providerOk.google);
    enable('authAppleBtn', web && providerOk.apple);
    enable('authPasskeyBtn', passkeysAvailable());
    // Email: server codes work everywhere; magic links need a normal browser
    var st = state.status || {};
    enable('authEmailBtn', !!st.emailOtp || (web && state.resetMpin));
    var lbl = $('authEmailSendLabel'); if (lbl) lbl.textContent = st.emailOtp ? 'कोड भेजें' : 'लॉगिन लिंक भेजें';
    toggle('authSignupGoogle', web && providerOk.google);
  }

  function init() {
    if (!$('authHub')) return;
    show('Login');
    renderLogin();
    applyCapabilities();
    var hasSession = false;
    try { hasSession = !!JSON.parse(localStorage.getItem(LEGACY_SESSION_KEY) || 'null'); } catch (e) {}
    handleMagicLinkReturn();
    // Sign-in code (~170 KB from Google) loads only when the login screen is opened,
    // or a few seconds after start for farmers who already have a session.
    if (hasSession || /[?&](oobCode|apiKey|mode)=/.test(location.search)) setTimeout(warmUp, 4000);
  }

  var warmed = false;
  function warmUp() {
    if (warmed) return;
    warmed = true;
    loadStatus();
    var hasSession = false;
    try { hasSession = !!JSON.parse(localStorage.getItem(LEGACY_SESSION_KEY) || 'null'); } catch (e) {}
    if (!hasSession && isWebOrigin && !isWebView) sdk().catch(function () {});
    if (isWebOrigin && !isWebView && navigator.onLine) probeProviders();
  }

  function signOut() {
    state.signedIn = null; state.user = null; state.vaultPin = null; state.resetMpin = false;
    try { if (window.firebase && window.firebase.apps.length) window.firebase.auth().signOut(); } catch (e) {}
    show('Login'); renderLogin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.KrishiAuth = { config: cfg,
    warmUp: warmUp, webConfig: cfg,
    show: show, mpinLogin: mpinLogin, forgetDevice: forgetDevice, forgotMpin: forgotMpin,
    google: function () { oauth('google'); }, apple: function () { oauth('apple'); },
    startEmail: startEmail, sendEmailCode: sendEmailCode, verifyEmailCode: verifyEmailCode,
    startSignup: startSignup, signupContinue: signupContinue, signupWithGoogle: signupWithGoogle,
    detectLocation: detectLocation, lookupPincode: lookupPincode, saveDetails: saveDetails,
    resetSend: resetSend, resetSave: resetSave, forgotOther: forgotOther, errText: errText, status: loadStatus,
    saveMpin: saveMpin, passkeyLogin: passkeyLogin, addPasskey: addPasskey, skipPasskey: skipPasskey,
    useLegacyLogin: useLegacyLogin, signOut: signOut, toggleIdKeyboard: toggleIdKeyboard, _state: state
  };
  // logoutCustomer() in google-cloud-client.js calls this name
  window.KrishiOtpAuth = { signOut: signOut };
})();
