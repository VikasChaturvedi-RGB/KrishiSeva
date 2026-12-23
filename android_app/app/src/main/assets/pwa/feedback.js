// ============================================================================
// MRIDAK — FEEDBACK, QUESTIONS & FEATURE REQUESTS
// Farmers write in any language; the message goes to mandi-api/api/feedback.js
// (Vercel) and is stored in an admin-only Firestore collection that only the
// app owner can read. No network? The message waits on the phone and is sent
// automatically when the internet returns.
// The screen's texts are Hindi in the source and translated by i18n-runtime.js.
// ============================================================================
(function () {
  'use strict';
  var API = 'https://mandi-api-black.vercel.app/api/feedback';
  var QUEUE_KEY = 'mridak_feedback_queue_v1';
  var TYPES = [
    { id: 'feedback', icon: 'fa-comment-dots', label: 'सुझाव / राय' },
    { id: 'question', icon: 'fa-circle-question', label: 'प्रश्न पूछें' },
    { id: 'feature', icon: 'fa-lightbulb', label: 'नई सुविधा चाहिए' },
    { id: 'problem', icon: 'fa-triangle-exclamation', label: 'कोई समस्या' },
    { id: 'privacy', icon: 'fa-scale-balanced', label: 'शिकायत / मेरा डेटा' }
  ];
  var HINT = {
    feedback: 'ऐप के बारे में आपकी राय — क्या अच्छा लगा, क्या बेहतर हो सकता है?',
    question: 'खेती या ऐप से जुड़ा अपना प्रश्न लिखें। जवाब चाहिए तो नीचे मोबाइल/ईमेल लिखें।',
    feature: 'कौन-सी नई सुविधा या जानकारी चाहिए? जितना विस्तार से लिखेंगे, उतना अच्छा।',
    problem: 'क्या गड़बड़ हुई? किस पेज पर, और क्या करते समय?',
    privacy: 'शिकायत, या अपने डेटा के बारे में अनुरोध (देखना, सुधारना, हटाना) लिखें। जवाब के लिए नीचे मोबाइल या ईमेल ज़रूर दें।'
  };
  var state = { type: 'feedback', rating: 0, sending: false };

  function $(id) { return document.getElementById(id); }
  function T(t) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(t) : t; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function readQueue() { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch (e) { return []; } }
  function writeQueue(q) { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-20))); } catch (e) {} }

  function idToken() {
    var s = window.KrishiGoogleCloud && window.KrishiGoogleCloud.customerSession;
    var t = s && (s.firebaseIdToken || s.token);
    return t && t.split('.').length === 3 ? t : '';
  }

  function post(item) {
    var headers = { 'Content-Type': 'application/json' };
    var t = idToken();
    if (t) headers.Authorization = 'Bearer ' + t;
    return fetch(API, { method: 'POST', headers: headers, body: JSON.stringify(item) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw Object.assign(new Error(d.error || ('HTTP ' + r.status)), { code: d.error, status: r.status }); return d; }); });
  }

  // Send anything that waited offline
  function flush() {
    var q = readQueue();
    if (!q.length || !navigator.onLine) return Promise.resolve();
    var item = q[0];
    return post(item).then(function () { writeQueue(readQueue().slice(1)); return flush(); }, function (e) {
      if (e.status === 400) { writeQueue(readQueue().slice(1)); return flush(); } // invalid — drop it
    });
  }

  // 👍/👎 under an advice: which crop and problem, nothing about the farmer
  function vote(where, good, about) {
    var c = context();
    var item = { type: 'helpful', message: (good ? 'yes' : 'no') + ' | ' + where + ' | ' + String(about).slice(0, 160), rating: good ? 5 : 1, lang: c.lang, state: c.state, district: c.district, crop: (window.currentCrop || c.crop), screen: where, appVersion: 'pwa' };
    post(item).catch(function (e) { if (e.status) return; var q = readQueue(); q.push(item); writeQueue(q); });
  }

  function message(text, ok) {
    var el = $('fbMsg');
    if (!el) return;
    el.className = 'fb-msg ' + (ok ? 'ok' : 'err');
    el.innerHTML = text;
  }

  function context() {
    var ctx = {};
    try { ctx = window.getFarmerContext ? window.getFarmerContext() : {}; } catch (e) { ctx = {}; }
    return { lang: window.currentLanguage || 'hi', state: ctx.exactState || ctx.stateLabelEn || '', district: ctx.district || '', crop: ctx.crop || '' };
  }

  function submit() {
    if (state.sending) return;
    var text = ($('fbText') || {}).value || '';
    if (text.trim().length < 5) { message('कृपया कम से कम एक वाक्य लिखें।'); return; }
    var c = context();
    var item = {
      type: state.type, message: text.trim(), rating: state.rating || null,
      contact: (($('fbContact') || {}).value || '').trim() || null,
      lang: c.lang, state: c.state, district: c.district, crop: c.crop,
      screen: state.fromScreen || null, appVersion: 'pwa'
    };
    if (state.type === 'privacy' && !item.contact) { message('जवाब भेजने के लिए मोबाइल नंबर या ईमेल लिखें।'); return; }
    if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent('feedback_sent', { feedback_type: state.type, has_rating: item.rating ? 'yes' : 'no' });
    var done = function (txt) {
      $('fbText').value = ''; if ($('fbContact')) $('fbContact').value = '';
      setRating(0); message(txt, true);
    };
    if (!navigator.onLine) {
      var q = readQueue(); q.push(item); writeQueue(q);
      done('<i class="fa-solid fa-wifi"></i> इंटरनेट नहीं है — आपका संदेश फ़ोन में सुरक्षित है और इंटरनेट आते ही अपने आप भेज दिया जाएगा।');
      return;
    }
    state.sending = true;
    var btn = $('fbSend'); if (btn) btn.disabled = true;
    post(item).then(function (r) {
      if (state.type === 'privacy' && r && r.id) {
        done('<i class="fa-solid fa-circle-check"></i> ' + esc(T('आपकी शिकायत/अनुरोध दर्ज हो गया। संदर्भ संख्या:')) + ' <b>' + esc(r.id.slice(0, 8).toUpperCase()) + '</b>. ' + esc(T('हम जल्द से जल्द, और 90 दिन के भीतर, जवाब देंगे।')));
        return;
      }
      done('<i class="fa-solid fa-circle-check"></i> धन्यवाद! आपका संदेश हमें मिल गया है। हम हर संदेश पढ़ते हैं।');
    }, function (e) {
      if (e.code === 'TOO_MANY') { message('आपने अभी बहुत संदेश भेजे हैं — कृपया एक घंटे बाद दोबारा भेजें।'); return; }
      if (e.code === 'TOO_SHORT') { message('कृपया कम से कम एक वाक्य लिखें।'); return; }
      var q = readQueue(); q.push(item); writeQueue(q);
      done('<i class="fa-solid fa-clock"></i> अभी भेज नहीं सके — संदेश फ़ोन में सुरक्षित है, थोड़ी देर में अपने आप भेज दिया जाएगा।');
    }).then(function () { state.sending = false; if (btn) btn.disabled = false; });
  }

  function setType(id) {
    state.type = id;
    document.querySelectorAll('#fbTypes button').forEach(function (b) { b.classList.toggle('active', b.dataset.type === id); b.setAttribute('aria-pressed', b.dataset.type === id ? 'true' : 'false'); });
    var t = $('fbText'); if (t) t.placeholder = window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(HINT[id]) : HINT[id];
    var r = $('fbRatingRow'); if (r) r.style.display = id === 'feedback' ? '' : 'none';
  }
  function setRating(n) {
    state.rating = n;
    document.querySelectorAll('#fbStars button').forEach(function (b) { var on = Number(b.dataset.n) <= n; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  }

  // Speak instead of typing (Chrome/Android: Web Speech API)
  function dictate() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { message('इस फ़ोन/ब्राउज़र में बोलकर लिखने की सुविधा नहीं है — कृपया टाइप करें।'); return; }
    var LOCALE = { hi: 'hi-IN', en: 'en-IN', mr: 'mr-IN', pa: 'pa-IN', gu: 'gu-IN', bn: 'bn-IN', te: 'te-IN', ta: 'ta-IN', kn: 'kn-IN', ml: 'ml-IN', or: 'or-IN', ne: 'ne-NP', as: 'as-IN' };
    var rec = new SR();
    rec.lang = LOCALE[window.currentLanguage] || 'hi-IN';
    rec.interimResults = false;
    var btn = $('fbMic'); if (btn) btn.classList.add('listening');
    rec.onresult = function (e) { var t = $('fbText'); t.value = (t.value ? t.value + ' ' : '') + e.results[0][0].transcript; };
    rec.onerror = function () { message('आवाज़ समझ नहीं आई — दोबारा बोलें या टाइप करें।'); };
    rec.onend = function () { if (btn) btn.classList.remove('listening'); };
    try { rec.start(); } catch (e) { if (btn) btn.classList.remove('listening'); }
  }

  function render(fromScreen) {
    var root = $('feedbackRoot');
    if (!root) return;
    if (fromScreen) state.fromScreen = fromScreen;
    if (!root.dataset.built) {
      root.dataset.built = '1';
      root.innerHTML =
        '<div class="fb-intro"><i class="fa-solid fa-hand-holding-heart"></i><span>आपकी राय से ही मृदक बेहतर बनता है। सुझाव दें, प्रश्न पूछें या नई सुविधा माँगें — किसी भी भाषा में लिखें या बोलें।</span></div>' +
        '<div class="fb-types" id="fbTypes" role="group" aria-label="संदेश का प्रकार">' + TYPES.map(function (t) {
          return '<button type="button" data-type="' + t.id + '"><i class="fa-solid ' + t.icon + '"></i><span>' + esc(t.label) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="fb-rating" id="fbRatingRow"><label>ऐप को कितने सितारे देंगे? (वैकल्पिक)</label><div class="fb-stars" id="fbStars">' +
        [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-n="' + n + '" aria-label="' + n + ' सितारे"><i class="fa-solid fa-star"></i></button>'; }).join('') + '</div></div>' +
        '<div class="form-group fb-text-wrap"><label for="fbText">आपका संदेश</label>' +
        '<textarea id="fbText" class="form-control fb-text" rows="5" maxlength="2000"></textarea>' +
        '<button type="button" id="fbMic" class="fb-mic"><i class="fa-solid fa-microphone"></i> बोलकर लिखें</button></div>' +
        '<div class="form-group"><label for="fbContact">जवाब चाहिए? मोबाइल या ईमेल (वैकल्पिक)</label>' +
        '<input type="text" id="fbContact" class="form-control" maxlength="120" autocomplete="off" placeholder="98XXXXXXXX / name@example.com"></div>' +
        '<button type="button" id="fbSend" class="btn btn-primary btn-block"><i class="fa-solid fa-paper-plane"></i> भेजें</button>' +
        '<p id="fbMsg" class="fb-msg" role="status" aria-live="polite"></p>' +
        '<p class="fb-privacy"><i class="fa-solid fa-lock"></i> आपका संदेश केवल मृदक टीम पढ़ती है — किसी को बेचा या साझा नहीं किया जाता। संदेश के साथ आपका राज्य, जिला, मुख्य फसल व भाषा जाती है ताकि हम सही जवाब दे सकें। फसल में तुरंत मदद के लिए किसान कॉल सेंटर 1800-180-1551 पर निःशुल्क कॉल करें।</p>';
      root.querySelector('#fbTypes').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setType(b.dataset.type); });
      root.querySelector('#fbStars').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setRating(Number(b.dataset.n) === state.rating ? 0 : Number(b.dataset.n)); });
      root.querySelector('#fbSend').addEventListener('click', submit);
      root.querySelector('#fbMic').addEventListener('click', dictate);
      setType(state.type);
    }
    var pending = readQueue().length;
    if (pending) message('<i class="fa-solid fa-clock"></i> ' + pending + ' संदेश भेजे जाने की प्रतीक्षा में — इंटरनेट आते ही अपने आप जाएंगे।', true);
    flush();
  }

  // Open the screen preset to a type, e.g. KrishiFeedback.open('feature')
  function open(type) {
    var from = (document.querySelector('.screen-view.active') || {}).id || '';
    if (typeof switchView === 'function') switchView('viewFeedback');
    render(from);
    if (type) setType(type);
  }

  window.addEventListener('online', function () { flush(); });
  if (document.readyState !== 'loading') setTimeout(flush, 4000); else document.addEventListener('DOMContentLoaded', function () { setTimeout(flush, 4000); });

  window.KrishiFeedback = { render: render, open: open, flush: flush, vote: vote };
})();
