// ============================================================================
// MRIDAK — MOBILE NUMBER + SMS OTP LOGIN (Firebase Phone Auth)
// ----------------------------------------------------------------------------
// Firebase sends the SMS itself, so we need no SMS provider of our own.
//   1. Farmer types a mobile number → invisible reCAPTCHA → Firebase texts a code
//   2. Farmer types the 6-digit code → signed in (same uid every time for that number)
//   3. First time only: farm location (GPS or pincode) → farmers/{uid} in Firestore
// Then the session is saved by KrishiGoogleCloud.finishLogin(), exactly like the
// old mobile + date-of-birth login.
//
// Falls back to the mobile + date-of-birth form (#legacyDobLogin) when phone
// sign-in can't work: opened from a file / Android WebView without a web origin,
// no Firebase config, or Firebase says phone sign-in isn't enabled for the project.
// ============================================================================
(function () {
  'use strict';
  var SDK_VERSION = '10.14.1';
  var SDK_BASE = 'https://www.gstatic.com/firebasejs/' + SDK_VERSION + '/';
  var RESEND_SECONDS = 30;

  var sdkPromise = null;
  var verifier = null;
  var confirmation = null;
  var signedIn = null;      // { user, idToken, refreshToken, mobile }
  var pendingLocation = null;
  var resendTimer = null;
  var busy = false;

  function $(id) { return document.getElementById(id); }
  function gc() { return window.KrishiGoogleCloud || null; }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('SDK_LOAD_FAILED')); };
      document.head.appendChild(s);
    });
  }

  function getConfig() {
    var c = gc() && gc().firebaseConfig;
    if (c && c.apiKey) return Promise.resolve(c);
    return fetch('/__/firebase/init.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (cfg) { if (!cfg || !cfg.apiKey) throw new Error('NO_CONFIG'); return cfg; });
  }

  function loadSdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = getConfig().then(function (cfg) {
      return loadScript(SDK_BASE + 'firebase-app-compat.js')
        .then(function () { return loadScript(SDK_BASE + 'firebase-auth-compat.js'); })
        .then(function () {
          var fb = window.firebase;
          if (!fb.apps.length) fb.initializeApp(cfg);
          var auth = fb.auth();
          auth.languageCode = 'hi';
          // Our own session lives in localStorage; don't keep a second copy in IndexedDB
          return auth.setPersistence(fb.auth.Auth.Persistence.NONE).catch(function () {}).then(function () { return auth; });
        });
    });
    sdkPromise.catch(function () { sdkPromise = null; });
    return sdkPromise;
  }

  // ---------- UI helpers ----------
  function showStep(name) {
    ['Phone', 'Code', 'Profile'].forEach(function (s) {
      var el = $('otpStep' + s);
      if (el) el.classList.toggle('hidden', s !== name);
    });
  }

  function message(msg, isError) {
    var box = $('otpErrorBox');
    if (!box) return;
    if (!msg) { box.classList.add('hidden'); box.textContent = ''; return; }
    box.classList.remove('hidden');
    box.style.background = isError ? '#fef2f2' : '#f0fdf4';
    box.style.borderColor = isError ? '#fca5a5' : '#86efac';
    box.style.color = isError ? '#b91c1c' : '#166534';
    box.innerHTML = '<i class="fa-solid ' + (isError ? 'fa-circle-exclamation' : 'fa-circle-check') + '"></i> <span></span>';
    box.querySelector('span').textContent = msg;
  }

  function setBusy(btnId, on, busyText) {
    var btn = $(btnId);
    if (!btn) return;
    if (on) {
      btn.dataset.html = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>' + busyText + '</span>';
    } else {
      btn.disabled = false;
      if (btn.dataset.html) btn.innerHTML = btn.dataset.html;
    }
  }

  function startResendCountdown() {
    var btn = $('otpResendBtn');
    if (!btn) return;
    var left = RESEND_SECONDS;
    clearInterval(resendTimer);
    btn.disabled = true;
    btn.textContent = 'दोबारा भेजें (' + left + 's)';
    resendTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) { clearInterval(resendTimer); btn.disabled = false; btn.textContent = 'दोबारा भेजें'; return; }
      btn.textContent = 'दोबारा भेजें (' + left + 's)';
    }, 1000);
  }

  function useDobLogin(reason) {
    var otp = $('otpLoginBox'), legacy = $('legacyDobLogin');
    if (otp) otp.classList.add('hidden');
    if (legacy) legacy.classList.remove('hidden');
    if (reason && gc()) gc().showLoginMessage(reason, false);
  }

  function useOtpLogin() {
    var otp = $('otpLoginBox'), legacy = $('legacyDobLogin');
    if (otp) otp.classList.remove('hidden');
    if (legacy) legacy.classList.add('hidden');
  }

  function resetVerifier() {
    try { if (verifier) verifier.clear(); } catch (e) {}
    verifier = null;
    var holder = $('otpRecaptcha');
    if (holder) holder.innerHTML = '';
  }

  // Firebase errors that mean "phone sign-in can't run here" → use the DOB login instead
  var FALLBACK_CODES = {
    'auth/operation-not-allowed': 1, 'auth/billing-not-enabled': 1, 'auth/unauthorized-domain': 1,
    'auth/invalid-app-credential': 1, 'auth/app-not-authorized': 1, 'auth/operation-not-supported-in-this-environment': 1,
    'auth/internal-error': 1
  };

  function errorText(e) {
    var code = (e && e.code) || '';
    switch (code) {
      case 'auth/invalid-phone-number': return 'मोबाइल नंबर सही नहीं है। कृपया 10 अंकों का नंबर डालें।';
      case 'auth/too-many-requests': return 'बहुत अधिक प्रयास हुए। कृपया कुछ देर बाद पुनः प्रयास करें।';
      case 'auth/quota-exceeded': return 'आज के SMS की सीमा पूरी हो गई। कृपया बाद में प्रयास करें।';
      case 'auth/invalid-verification-code': return 'कोड गलत है। SMS में आया 6 अंकों का कोड दोबारा जांचें।';
      case 'auth/code-expired': return 'कोड की समय-सीमा खत्म हो गई। "दोबारा भेजें" दबाएं।';
      case 'auth/missing-verification-code': return 'कृपया SMS में आया 6 अंकों का कोड डालें।';
      case 'auth/network-request-failed': return 'इंटरनेट कनेक्शन नहीं है। नेटवर्क जांचकर पुनः प्रयास करें।';
      case 'auth/captcha-check-failed': return 'सुरक्षा जांच पूरी नहीं हुई। कृपया दोबारा प्रयास करें।';
      default: return 'OTP भेजने/जांचने में समस्या आई। कृपया पुनः प्रयास करें।';
    }
  }

  // ---------- Step 1: send the SMS ----------
  function sendCode(isResend) {
    if (busy) return;
    var mobile = String(($('otpMobileInput') || {}).value || '').replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      message('कृपया सही 10 अंकों का मोबाइल नंबर डालें (6, 7, 8 या 9 से शुरू)।', true);
      return;
    }
    message('');
    busy = true;
    var btnId = isResend ? 'otpResendBtn' : 'otpSendBtn';
    setBusy(btnId, true, 'भेजा जा रहा है...');
    loadSdk().then(function (auth) {
      resetVerifier();
      verifier = new window.firebase.auth.RecaptchaVerifier('otpRecaptcha', { size: 'invisible' });
      return auth.signInWithPhoneNumber('+91' + mobile, verifier);
    }).then(function (res) {
      confirmation = res;
      signedIn = { mobile: mobile };
      var sent = $('otpSentTo');
      if (sent) sent.textContent = '+91 ' + mobile.slice(0, 5) + ' ' + mobile.slice(5) + ' पर कोड भेजा गया है।';
      showStep('Code');
      startResendCountdown();
      var codeEl = $('otpCodeInput');
      if (codeEl) { codeEl.value = ''; codeEl.focus(); }
      if (isResend) message('नया कोड भेज दिया गया है।', false);
    }).catch(function (e) {
      resetVerifier();
      var code = (e && e.code) || (e && e.message) || '';
      if (FALLBACK_CODES[code] || code === 'NO_CONFIG' || code === 'SDK_LOAD_FAILED') {
        if (window.console) console.warn('[otp] phone sign-in unavailable, using DOB login:', code);
        useDobLogin('SMS लॉगिन अभी उपलब्ध नहीं है — कृपया मोबाइल नंबर व जन्मतिथि से लॉगिन करें।');
        var legacyMob = $('loginMobileInput');
        if (legacyMob && !legacyMob.value) legacyMob.value = mobile;
        return;
      }
      message(errorText(e), true);
    }).then(function () {
      busy = false;
      setBusy(btnId, false);
      if (isResend && confirmation) startResendCountdown();
    });
  }

  // ---------- Step 2: check the code ----------
  function verifyCode() {
    if (busy || !confirmation) return;
    var code = String(($('otpCodeInput') || {}).value || '').replace(/\D/g, '');
    if (code.length !== 6) { message('कृपया SMS में आया 6 अंकों का कोड डालें।', true); return; }
    message('');
    busy = true;
    setBusy('otpVerifyBtn', true, 'जांच हो रही है...');
    confirmation.confirm(code).then(function (cred) {
      var user = cred.user;
      return user.getIdToken().then(function (idToken) {
        signedIn = { user: user, uid: user.uid, idToken: idToken, refreshToken: user.refreshToken, mobile: signedIn.mobile };
        return fetchFarmer(signedIn.uid, idToken);
      });
    }).then(function (doc) {
      clearInterval(resendTimer);
      if (doc) return complete(profileFromDoc(doc), false);
      prefillFromDevice();
      showStep('Profile');
    }).catch(function (e) {
      message(errorText(e), true);
    }).then(function () {
      busy = false;
      setBusy('otpVerifyBtn', false);
    });
  }

  function changeNumber() {
    clearInterval(resendTimer);
    confirmation = null;
    resetVerifier();
    message('');
    showStep('Phone');
    var m = $('otpMobileInput');
    if (m) m.focus();
  }

  // ---------- Firestore (REST, same as the rest of the app) ----------
  function projectId() {
    var c = (gc() && gc().firebaseConfig) || (window.firebase && window.firebase.apps[0] && window.firebase.apps[0].options) || {};
    return c.projectId || 'kris-seva';
  }
  function docUrl(uid) {
    return 'https://firestore.googleapis.com/v1/projects/' + projectId() + '/databases/(default)/documents/farmers/' + encodeURIComponent(uid);
  }

  function fetchFarmer(uid, idToken) {
    return fetch(docUrl(uid), { headers: { Authorization: 'Bearer ' + idToken } })
      .then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw Object.assign(new Error('FIRESTORE_' + r.status), { code: 'auth/network-request-failed' });
        return r.json();
      });
  }

  function str(f, k) { return f[k] && f[k].stringValue ? f[k].stringValue : ''; }

  function baseUser(extra) {
    var m = signedIn.mobile;
    var fallbackName = 'किसान मित्र (+91-' + m.slice(-4) + ')';
    return Object.assign({
      uid: signedIn.uid, userId: signedIn.uid, mobileNumber: m, mobileMasked: '+91-XXXXXX' + m.slice(-4),
      name: fallbackName, fullName: fallbackName, authMethod: 'PHONE_OTP',
      areaAcres: 3.5, landUnit: 'ACRE', preferredLanguage: window.currentLanguage || 'hi', updatedAt: new Date().toISOString()
    }, extra);
  }

  function profileFromDoc(doc) {
    var f = doc.fields || {};
    var u = baseUser({});
    if (str(f, 'name')) { u.name = str(f, 'name'); u.fullName = u.name; }
    ['state', 'district', 'pincode', 'locationSource', 'landUnit'].forEach(function (k) { if (str(f, k)) u[k] = str(f, k); });
    if (str(f, 'crop')) u.crop = str(f, 'crop');
    if (str(f, 'language')) u.preferredLanguage = str(f, 'language');
    var a = f.areaAcres && (f.areaAcres.doubleValue != null ? f.areaAcres.doubleValue : f.areaAcres.integerValue);
    if (a != null) u.areaAcres = Number(a);
    if (!u.state) u.state = 'Madhya Pradesh';
    var reg = window.resolveMridakRegion ? window.resolveMridakRegion(u.state) : { defaultCrop: 'WHEAT' };
    if (!u.crop) u.crop = reg.defaultCrop;
    u.crops = [u.crop];
    return u;
  }

  // A farmer who used the old DOB login on this phone: offer their saved area
  function prefillFromDevice() {
    pendingLocation = null;
    try {
      var vault = JSON.parse(localStorage.getItem('mridak_device_accounts_v1') || '{}');
      var old = vault[signedIn.mobile] && vault[signedIn.mobile].user;
      if (old && old.state) {
        pendingLocation = { state: old.state, district: old.district || '', pincode: old.pincode || '', source: old.locationSource || 'DEVICE' };
        renderLocation('ok', pendingLocation);
        if (old.name && $('otpNameInput') && !/^किसान मित्र/.test(old.name)) $('otpNameInput').value = old.name;
        if (old.pincode && $('otpPincodeInput')) $('otpPincodeInput').value = old.pincode;
      }
    } catch (e) {}
  }

  // ---------- Step 3: farm location (first sign-in only) ----------
  function renderLocation(state, loc, msg) {
    if (gc()) gc().renderLocationBox('otpLocationResult', state, loc, msg);
  }

  function detectLocation() {
    if (!window.KrishiLocation) return;
    renderLocation('loading', null, 'आपकी लोकेशन पता की जा रही है...');
    window.KrishiLocation.detectFromGps().then(function (loc) {
      var typed = ($('otpPincodeInput') || {}).value || '';
      if (!loc.pincode && window.KrishiLocation.isValidPincode(typed)) loc.pincode = typed;
      if (loc.pincode && $('otpPincodeInput')) $('otpPincodeInput').value = loc.pincode;
      pendingLocation = loc;
      renderLocation('ok', loc);
    }).catch(function (e) {
      var code = e && e.message;
      renderLocation('error', null, code === 'GPS_DENIED'
        ? 'लोकेशन की अनुमति नहीं मिली। कृपया नीचे अपना 6 अंकों का पिन कोड डालें।'
        : code === 'OUTSIDE_INDIA'
          ? 'लोकेशन भारत के बाहर दिख रही है। कृपया अपने खेत का पिन कोड डालें।'
          : 'लोकेशन पता नहीं चल सकी (GPS/इंटरनेट)। कृपया नीचे पिन कोड डालें।');
      var p = $('otpPincodeInput'); if (p) p.focus();
    });
  }

  function lookupPincode(pin) {
    if (!window.KrishiLocation) return Promise.resolve();
    if (!window.KrishiLocation.isValidPincode(pin)) {
      renderLocation('error', null, 'पिन कोड 6 अंकों का होना चाहिए और 0 से शुरू नहीं होता।');
      return Promise.resolve();
    }
    renderLocation('loading', null, 'पिन कोड ' + pin + ' से क्षेत्र खोजा जा रहा है...');
    return window.KrishiLocation.lookupPincode(pin).then(function (loc) {
      if (!loc.state) throw new Error('PINCODE_NOT_FOUND');
      pendingLocation = loc;
      renderLocation('ok', loc);
    }).catch(function () {
      pendingLocation = null;
      renderLocation('error', null, 'पिन कोड ' + pin + ' नहीं मिला। कृपया दोबारा जांचें।');
    });
  }

  function completeProfile() {
    if (busy || !signedIn || !signedIn.uid) return;
    var typed = ($('otpPincodeInput') || {}).value || '';
    var ready = (!pendingLocation && typed.length === 6) ? lookupPincode(typed) : Promise.resolve();
    ready.then(function () {
      if (!pendingLocation || !pendingLocation.state) {
        message('कृपया GPS से लोकेशन लें या अपने खेत का 6 अंकों का पिन कोड डालें।', true);
        return;
      }
      message('');
      busy = true;
      setBusy('otpProfileBtn', true, 'खाता बन रहा है...');
      var loc = pendingLocation;
      var reg = window.resolveMridakRegion ? window.resolveMridakRegion(loc.state) : { uiValue: loc.state, defaultCrop: 'WHEAT' };
      var name = String(($('otpNameInput') || {}).value || '').trim().slice(0, 80);
      var crop = ($('otpCropSelect') || {}).value || reg.defaultCrop;
      var user = baseUser({
        state: loc.state, district: loc.district || '', pincode: loc.pincode || '',
        locationSource: loc.source === 'GPS' ? 'GPS' : (loc.pincode ? 'PINCODE' : 'MANUAL'),
        crop: crop, crops: [crop]
      });
      if (name) { user.name = name; user.fullName = name; }
      var fields = {
        uid: { stringValue: user.uid }, name: { stringValue: user.name }, mobileMasked: { stringValue: user.mobileMasked },
        authMethod: { stringValue: 'PHONE_OTP' }, state: { stringValue: user.state }, crop: { stringValue: crop },
        areaAcres: { doubleValue: 3.5 }, landUnit: { stringValue: 'ACRE' }, language: { stringValue: user.preferredLanguage },
        updatedAt: { stringValue: user.updatedAt }
      };
      ['district', 'pincode', 'locationSource'].forEach(function (k) { if (user[k]) fields[k] = { stringValue: String(user[k]) }; });
      return fetch('https://firestore.googleapis.com/v1/projects/' + projectId() + '/databases/(default)/documents/farmers?documentId=' + encodeURIComponent(user.uid), {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + signedIn.idToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fields })
      }).then(function (r) {
        // Profile also lives in this device's session; a failed cloud save is retried from the profile screen
        if (!r.ok && window.console) console.warn('[otp] farmer profile not saved to cloud:', r.status);
      }).catch(function () {}).then(function () { return complete(user, true); });
    }).then(function () {
      busy = false;
      setBusy('otpProfileBtn', false);
    });
  }

  function complete(user, isNewUser) {
    var g = gc();
    if (!g || typeof g.finishLogin !== 'function') { message('लॉगिन पूरा नहीं हो सका। कृपया पेज दोबारा खोलें।', true); return; }
    g.finishLogin({
      isNewUser: isNewUser, token: signedIn.idToken, firebaseIdToken: signedIn.idToken,
      firebaseRefreshToken: signedIn.refreshToken, user: user
    }, user.crop);
    // Fresh start for the next time the login screen shows
    confirmation = null; pendingLocation = null;
    if ($('otpCodeInput')) $('otpCodeInput').value = '';
    showStep('Phone');
    message('');
  }

  function signOut() {
    signedIn = null; confirmation = null;
    showStep('Phone');
    if ($('otpMobileInput')) $('otpMobileInput').value = '';
    try { if (window.firebase && window.firebase.apps.length) window.firebase.auth().signOut(); } catch (e) {}
  }

  // ---------- Pick OTP or DOB login on start ----------
  function init() {
    var webOrigin = /^https?:$/.test(location.protocol);
    if (!webOrigin || window.KRISHI_FORCE_DOB_LOGIN) { useDobLogin(); return; }
    useOtpLogin();
    showStep('Phone');
    // Warm the SDK only when the login screen is likely to be used
    var hasSession = false;
    try { hasSession = !!JSON.parse(localStorage.getItem('mridak_customer_session_v1') || 'null'); } catch (e) {}
    if (!hasSession) setTimeout(function () { loadSdk().catch(function () {}); }, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.KrishiOtpAuth = {
    sendCode: sendCode, verifyCode: verifyCode, changeNumber: changeNumber,
    detectLocation: detectLocation, lookupPincode: lookupPincode, completeProfile: completeProfile,
    signOut: signOut, useDobLogin: useDobLogin, useOtpLogin: useOtpLogin
  };
})();
