// ============================================================================
// MRIDAK — DPDP Act 2023 / DPDP Rules 2025: consent and data rights
//   • Usage statistics (Google Analytics) only after the farmer says yes; can be
//     switched off any time (withdrawal as easy as giving consent).
//   • Account consent: 18+ declaration and notice version, recorded on the
//     server (mandi-api/api/auth.js privacy-set) with time; asked only while
//     an account is being registered, never on an ordinary sign-in.
//   • Right of access: download everything stored for the account (account-data).
//   • Nominee (Section 14): name, relation and mobile, stored with the account.
//   • Grievance: opens the feedback screen as a "privacy" request with a reference number.
// Texts are Hindi in the source and translated by i18n-runtime.js.
// ============================================================================
(function () {
  'use strict';
  var VERSION = '2026-12-23';              // privacy notice version (privacy.html)
  var ANALYTICS = 'mridak_analytics_consent_v1';   // 'yes' | 'no'
  var ACCOUNT = 'mridak_privacy_consent_v1_';      // + uid → VERSION
  var PENDING = 'mridak_privacy_signup_ok';         // ticked on the sign-up screen

  function T(t) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(t) : t; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function session() { var g = window.KrishiGoogleCloud; return (g && g.customerSession && g.customerSession.authenticated && g.customerSession) || null; }
  function uid() { var s = session(); return (s && s.user && s.user.uid) || null; }
  function cloud() { var s = session(); return !!(s && s.firebaseRefreshToken && window.KrishiBackup); }

  // ---------------------------------------------------------------- sheet
  function sheet(id, title, icon, body) {
    close(id);
    var o = document.createElement('div');
    o.id = id; o.className = 'phone-modal-overlay pc-overlay';
    o.innerHTML = '<div class="phone-lang-sheet pc-sheet" role="dialog" aria-modal="true" aria-labelledby="' + id + 'T">' +
      '<div class="sheet-header"><div class="modal-handle-bar"></div><div class="modal-header-row">' +
      '<h2 id="' + id + 'T"><i class="fa-solid ' + icon + ' text-green"></i> <span>' + esc(T(title)) + '</span></h2>' +
      '<button type="button" class="btn-modal-close" data-close aria-label="' + esc(T('बंद करें')) + '"><i class="fa-solid fa-xmark"></i></button>' +
      '</div></div><div class="pc-body">' + body + '</div></div>';
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-close]')) close(id); });
    (document.getElementById('phoneViewport') || document.body).appendChild(o);
    return o;
  }
  function close(id) { var o = document.getElementById(id); if (o) o.remove(); }

  // ---------------------------------------------------------------- usage statistics
  function analyticsChoice() { return get(ANALYTICS); }
  function applyAnalytics() {
    var on = analyticsChoice() === 'yes';
    try { window.gtag && window.gtag('consent', 'update', { analytics_storage: on ? 'granted' : 'denied' }); } catch (e) {}
    paint();
  }
  function setAnalytics(on) {
    set(ANALYTICS, on ? 'yes' : 'no');
    applyAnalytics();
    close('pcAnalytics');
    if (on && window.KrishiAnalytics) window.KrishiAnalytics.trackEvent('analytics_consent', { choice: 'yes' });
  }
  // Asked once, a few seconds after the app opens, never over another sheet
  function askAnalytics() {
    if (analyticsChoice()) return;
    if (document.querySelector('.phone-modal-overlay:not(.hidden)')) { setTimeout(askAnalytics, 5000); return; }
    var o = sheet('pcAnalytics', 'ऐप सुधारने में मदद करें?', 'fa-chart-simple',
      '<p class="pc-p">' + esc(T('ऐप को बेहतर बनाने के लिए हमें आपके उपयोग की जानकारी का विश्लेषण (Analytics) करने की अनुमति दें। इसके लिए Google Analytics इस्तेमाल होता है।')) + '</p>' +
      '<ul class="pc-list"><li>' + esc(T('आपका नाम, मोबाइल नंबर या खेत का पता नहीं भेजा जाता।')) + '</li>' +
      '<li>' + esc(T('विज्ञापन के लिए कभी इस्तेमाल नहीं होता।')) + '</li>' +
      '<li>' + esc(T('"नहीं" चुनने पर भी पूरा ऐप चलता है। ऐप के नीचे "गोपनीयता विकल्प" से कभी भी बदल सकते हैं।')) + '</li></ul>' +
      '<div class="pc-two"><button type="button" class="btn btn-outline" data-a="no">' + esc(T('नहीं')) + '</button>' +
      '<button type="button" class="btn btn-outline" data-a="yes">' + esc(T('हाँ, अनुमति है')) + '</button></div>' +
      '<p class="pc-small"><a href="privacy.html">' + esc(T('गोपनीयता सूचना पढ़ें')) + '</a></p>');
    // Closing without choosing is not a "yes"
    o.querySelectorAll('[data-a]').forEach(function (b) { b.addEventListener('click', function () { setAnalytics(b.dataset.a === 'yes'); }); });
  }

  // ---------------------------------------------------------------- account consent
  function consentBody() {
    return '<p class="pc-p">' + esc(T('खाता बनाने पर ये बातें आपके खाते में रखी जाती हैं, ताकि नया फ़ोन लेने पर वापस मिलें:')) + '</p>' +
      '<ul class="pc-list"><li>' + esc(T('मोबाइल नंबर, ईमेल (अगर दिया), नाम')) + '</li>' +
      '<li>' + esc(T('खेत का राज्य, ज़िला, पिन कोड, फसलें और रकबा')) + '</li>' +
      '<li>' + esc(T('खर्च, उपज और बिक्री का हिसाब, जाँच के नतीजे (बिना फोटो), मृदा कार्ड')) + '</li></ul>' +
      '<p class="pc-p">' + esc(T('यह किसी को बेचा नहीं जाता। आप कभी भी डेटा डाउनलोड कर सकते हैं, सुधार सकते हैं या खाता हटाकर सहमति वापस ले सकते हैं।')) + '</p>' +
      '<label class="pc-check"><input type="checkbox" id="pcAdult"> <span>' + esc(T('मेरी उम्र 18 वर्ष या उससे अधिक है, और मैं इसके लिए सहमति देता/देती हूँ।')) + '</span></label>' +
      '<p class="pc-small"><a href="privacy.html">' + esc(T('पूरी गोपनीयता सूचना पढ़ें')) + '</a></p>';
  }
  function record() {
    return window.KrishiBackup.call('privacy-set', { consent: { version: VERSION, adult: true } }).then(function () { set(ACCOUNT + uid(), VERSION); paint(); });
  }
  // Called by auth-hub.js after a sign-in. Asked only when an account is being made:
  // the sign-up tick box is recorded silently; a new account made another way
  // (Google, email code) is asked once. Existing accounts are never asked here.
  function afterSignIn(isNew) {
    var u = uid(), ticked = get(PENDING) === '1';
    set(PENDING, null);
    if (!u || !cloud() || get(ACCOUNT + u) === VERSION) return;
    if (ticked) { record().catch(function () {}); return; }
    if (isNew === true) askAccountConsent();
  }
  function askAccountConsent() {
    var o = sheet('pcConsent', 'आपके खाते के लिए सहमति', 'fa-user-shield', consentBody() +
      '<div class="pc-msg" id="pcConsentMsg" role="alert"></div>' +
      '<button type="button" class="btn btn-primary btn-block" id="pcConsentOk">' + esc(T('सहमत हूँ, आगे बढ़ें')) + '</button>' +
      '<button type="button" class="btn btn-link btn-block" id="pcConsentNo">' + esc(T('सहमत नहीं हूँ')) + '</button>');
    o.querySelector('#pcConsentOk').addEventListener('click', function () {
      var m = o.querySelector('#pcConsentMsg');
      if (!o.querySelector('#pcAdult').checked) { m.textContent = T('आगे बढ़ने के लिए 18+ वाले बॉक्स पर निशान लगाएं। 18 से कम उम्र है तो माता-पिता के खाते से ऐप चलाएं।'); return; }
      record().then(function () { close('pcConsent'); }, function () { m.textContent = T('सहेज नहीं सके। इंटरनेट देखकर फिर कोशिश करें।'); });
    });
    o.querySelector('#pcConsentNo').addEventListener('click', function () {
      close('pcConsent');
      sheet('pcDecline', 'सहमति नहीं दी', 'fa-circle-info',
        '<p class="pc-p">' + esc(T('बिना खाते के भी पूरा ऐप चलता है; तब आपका डेटा सिर्फ़ इसी फ़ोन में रहेगा।')) + '</p>' +
        '<button type="button" class="btn btn-outline btn-block" id="pcOut">' + esc(T('लॉग आउट करें (फ़ोन का डेटा रहेगा)')) + '</button>' +
        '<button type="button" class="btn btn-link btn-block pc-danger" id="pcDel">' + esc(T('खाता और उसका डेटा हटाएं')) + '</button>');
      document.getElementById('pcOut').addEventListener('click', function () { close('pcDecline'); if (window.KrishiGoogleCloud) window.KrishiGoogleCloud.logoutCustomer(); });
      document.getElementById('pcDel').addEventListener('click', function () { close('pcDecline'); window.KrishiBackup.deleteAccount(); });
    });
  }

  // ---------------------------------------------------------------- right of access
  function downloadAccount() {
    if (!cloud()) { alert(T('खाते का डेटा देखने के लिए इंटरनेट चालू करके लॉगिन करें।')); return; }
    window.KrishiBackup.call('account-data', {}).then(function (d) {
      var name = 'mridak-account-data-' + new Date().toISOString().slice(0, 10) + '.json';
      var text = JSON.stringify(d, null, 2);
      if (window.KrishiFileSave && window.KrishiFileSave.save) return window.KrishiFileSave.save(name, text, 'application/json');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }, function () { alert(T('डेटा नहीं मिल सका। थोड़ी देर बाद फिर कोशिश करें।')); });
  }

  // ---------------------------------------------------------------- nominee
  function nominee() {
    if (!cloud()) { alert(T('नॉमिनी जोड़ने के लिए इंटरनेट चालू करके लॉगिन करें।')); return; }
    var o = sheet('pcNominee', 'नॉमिनी (उत्तराधिकारी)', 'fa-people-arrows',
      '<p class="pc-p">' + esc(T('आपकी मृत्यु या असमर्थता की स्थिति में यह व्यक्ति आपके खाते का डेटा मांग या हटवा सकेगा। (DPDP अधिनियम, धारा 14)')) + '</p>' +
      '<div id="pcNomNow" class="pc-small"></div>' +
      '<label class="login-field-label" for="pcNomName">' + esc(T('नाम')) + '</label><input class="form-control" id="pcNomName" maxlength="80">' +
      '<label class="login-field-label" for="pcNomRel">' + esc(T('आपसे रिश्ता')) + '</label><input class="form-control" id="pcNomRel" maxlength="40" placeholder="' + esc(T('जैसे बेटा, पत्नी, भाई')) + '">' +
      '<label class="login-field-label" for="pcNomMob">' + esc(T('मोबाइल नंबर')) + '</label><input class="form-control" id="pcNomMob" inputmode="numeric" maxlength="10">' +
      '<div class="pc-msg" id="pcNomMsg" role="alert"></div>' +
      '<button type="button" class="btn btn-primary btn-block" id="pcNomSave">' + esc(T('सहेजें')) + '</button>' +
      '<button type="button" class="btn btn-link btn-block pc-danger" id="pcNomDel" hidden>' + esc(T('नॉमिनी हटाएं')) + '</button>');
    var msg = function (t) { o.querySelector('#pcNomMsg').textContent = T(t); };
    window.KrishiBackup.call('privacy-get', {}).then(function (r) {
      if (!r.nominee) return;
      o.querySelector('#pcNomName').value = r.nominee.name; o.querySelector('#pcNomRel').value = r.nominee.relation; o.querySelector('#pcNomMob').value = r.nominee.mobile;
      o.querySelector('#pcNomNow').textContent = T('अभी का नॉमिनी:') + ' ' + r.nominee.name + ' (' + r.nominee.relation + ')';
      o.querySelector('#pcNomDel').hidden = false;
    }).catch(function () {});
    o.querySelector('#pcNomSave').addEventListener('click', function () {
      var n = { name: o.querySelector('#pcNomName').value.trim(), relation: o.querySelector('#pcNomRel').value.trim(), mobile: o.querySelector('#pcNomMob').value.replace(/\D/g, '') };
      if (n.name.length < 2 || !n.relation) { msg('नाम और रिश्ता लिखें।'); return; }
      if (!/^[6-9]\d{9}$/.test(n.mobile)) { msg('सही 10 अंकों का मोबाइल नंबर डालें।'); return; }
      window.KrishiBackup.call('privacy-set', { nominee: n }).then(function () { close('pcNominee'); alert(T('नॉमिनी सहेज लिया गया।')); }, function () { msg('सहेज नहीं सके। इंटरनेट देखकर फिर कोशिश करें।'); });
    });
    o.querySelector('#pcNomDel').addEventListener('click', function () {
      window.KrishiBackup.call('privacy-set', { nominee: null }).then(function () { close('pcNominee'); alert(T('नॉमिनी हटा दिया गया।')); }, function () { msg('हटा नहीं सके। थोड़ी देर बाद फिर कोशिश करें।'); });
    });
  }

  // ---------------------------------------------------------------- choices for everyone (also without an account)
  function openChoices() {
    var o = sheet('pcChoices', 'गोपनीयता विकल्प', 'fa-user-shield',
      '<p class="pc-p">' + esc(T('आपका डेटा, आपका फ़ैसला। यहाँ कभी भी बदलें।')) + '</p><div id="pcRightsSheet" class="pc-rights"></div>' +
      '<div class="pc-rows"><button type="button" class="btn btn-outline btn-sm" data-do="dl"><i class="fa-solid fa-download"></i> ' + esc(T('फ़ोन का डेटा डाउनलोड')) + '</button>' +
      '<button type="button" class="btn btn-outline btn-sm pc-danger" data-do="rm"><i class="fa-solid fa-trash-can"></i> ' + esc(T('फ़ोन का डेटा हटाएं')) + '</button></div>' +
      '<p class="pc-small"><a href="privacy.html">' + esc(T('पूरी गोपनीयता सूचना पढ़ें')) + '</a></p>');
    o.querySelector('[data-do="dl"]').addEventListener('click', function () { window.KrishiB2C && window.KrishiB2C.exportMyFarmData(); });
    o.querySelector('[data-do="rm"]').addEventListener('click', function () { window.KrishiB2C && window.KrishiB2C.deleteAllMyLocalData(); });
    paint();
  }

  // ---------------------------------------------------------------- the "my data" box in My Farm (and in the choices sheet)
  function paint() {
    ['pcRights', 'pcRightsSheet'].forEach(paintBox);
  }
  function paintBox(boxId) {
    var box = document.getElementById(boxId);
    if (!box) return;
    var on = analyticsChoice() === 'yes', acc = cloud();
    box.innerHTML =
      '<label class="pc-toggle"><span>' + esc(T('ऐप सुधारने के लिए उपयोग आँकड़े')) + '</span>' +
      '<input type="checkbox" class="pc-stats"' + (on ? ' checked' : '') + ' aria-label="' + esc(T('उपयोग आँकड़े')) + '"></label>' +
      '<div class="pc-rows">' +
      (acc ? '<button type="button" class="btn btn-outline btn-sm" data-do="acc"><i class="fa-solid fa-cloud-arrow-down"></i> ' + esc(T('खाते का पूरा डेटा')) + '</button>' +
             '<button type="button" class="btn btn-outline btn-sm" data-do="nom"><i class="fa-solid fa-people-arrows"></i> ' + esc(T('नॉमिनी')) + '</button>' : '') +
      '<button type="button" class="btn btn-outline btn-sm" data-do="ask"><i class="fa-solid fa-scale-balanced"></i> ' + esc(T('शिकायत / डेटा अनुरोध')) + '</button>' +
      '</div>';
    box.querySelector('.pc-stats').addEventListener('change', function (e) { setAnalytics(e.target.checked); });
    box.querySelectorAll('[data-do]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.do !== 'acc') close('pcChoices');
        if (b.dataset.do === 'acc') downloadAccount();
        else if (b.dataset.do === 'nom') nominee();
        else if (window.KrishiFeedback) window.KrishiFeedback.open('privacy');
      });
    });
  }

  applyAnalytics();
  window.addEventListener('load', function () { paint(); setTimeout(askAnalytics, 8000); });
  document.addEventListener('krishi:i18n', paint);
  window.KrishiPrivacy = {
    VERSION: VERSION, open: openChoices, afterSignIn: afterSignIn, askAccountConsent: askAccountConsent, setAnalytics: setAnalytics,
    analyticsChoice: analyticsChoice, downloadAccount: downloadAccount, nominee: nominee, paint: paint,
    signupConsent: function (ok) { set(PENDING, ok ? '1' : null); }
  };
})();
