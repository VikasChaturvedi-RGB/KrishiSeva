// ============================================================================
// MRIDAK — account backup (only for farmers who signed in)
// Expenses, harvest and sale records, photo-check results (without photos) and the soil card are kept on the
// phone first and copied to the farmer's account (mandi-api/api/auth.js, backup-sync),
// so a new phone gets them back after sign-in. The spray diary never leaves the phone.
// Also: deleting the account and everything stored for it.
// ============================================================================
(function () {
  'use strict';
  var API = 'https://mandi-api-black.vercel.app/api/auth?a=';
  var EXP = 'krishi_private_farm_diary_v1_', YLD = 'mridak_yield_v1_', SCAN = 'agriscan_search_history_', GONE = 'mridak_backup_deleted_v1_', STATE = 'mridak_backup_state_v1';
  var timer = null, running = null, applying = false, changes = 0, sentAt = 0;
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function session() { var g = window.KrishiGoogleCloud; return (g && g.customerSession && g.customerSession.authenticated && g.customerSession) || null; }
  function uid() { var s = session(); return (s && s.user && s.user.uid) || null; }
  function expiry(t) { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch (e) { return 0; } }
  // A cloud backup needs a real Firebase session; an offline-only login has none
  function canSync() { var s = session(); return !!(s && s.user && s.user.uid && s.firebaseRefreshToken); }
  function token() {
    var s = session(), g = window.KrishiGoogleCloud;
    if (!s) return Promise.resolve('');
    if (s.firebaseIdToken && expiry(s.firebaseIdToken) > Date.now() + 60000) return Promise.resolve(s.firebaseIdToken);
    return Promise.resolve(g.refreshFirebaseIdToken(s.firebaseRefreshToken)).then(function () { var t = (session() || {}).firebaseIdToken; return t && expiry(t) > Date.now() ? t : ''; });
  }
  function call(action, body) {
    return token().then(function (t) {
      if (!t) throw Object.assign(new Error('NO_TOKEN'), { code: 'NO_TOKEN' });
      return fetch(API + action, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw Object.assign(new Error(d.error || 'HTTP_' + r.status), { code: d.error, status: r.status }); return d; }); });
    });
  }

  function collect(u) {
    var st = read(STATE, {});
    return {
      expenses: read(EXP + u, []).slice(0, 1000), yields: read(YLD + u, []).slice(0, 600),
      scans: read(SCAN + u, []).slice(0, 100).map(function (s) { var c = Object.assign({}, s); delete c.imageUrl; return c; }),
      deleted: read(GONE + u, []), soilCard: window.KrishiSoilCard ? window.KrishiSoilCard.get() : null, soilCardRemovedAt: st.soilGone || 0
    };
  }
  function apply(u, d) {
    applying = true;
    try {
      // Anything written while the request was on its way stays
      var merge = function (key, list, keep) {
        var local = read(key, []), seen = {};
        list.forEach(function (e) { seen[e.id] = 1; });
        var gone = read(GONE + u, []), by = {}; local.forEach(function (e) { by[e.id] = e; });
        var out = list.filter(function (e) { return gone.indexOf(e.id) < 0; }).map(function (e) { return by[e.id] && (by[e.id].at || 0) >= (e.at || 0) ? by[e.id] : keep(e); })
          .concat(local.filter(function (e) { return !seen[e.id] && (d.deleted || []).indexOf(e.id) < 0; }));
        out.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
        write(key, out);
      };
      merge(EXP + u, d.expenses || [], function (e) { return e; });
      if (d.yields) merge(YLD + u, d.yields, function (e) { return e; });
      merge(SCAN + u, d.scans || [], function (e) { return Object.assign({ imageUrl: '' }, e); });
      var SC = window.KrishiSoilCard, mine = SC && SC.get();
      if (SC && d.soilCard && (!mine || (d.soilCard.at || 0) > (mine.at || 0))) SC.set(d.soilCard);
    } finally { applying = false; }
    if (window.KrishiMyFarm) window.KrishiMyFarm.refresh();
    if (typeof loadDiagnosisHistory === 'function') loadDiagnosisHistory();
  }

  function sync() {
    var u = uid();
    if (!canSync() || !navigator.onLine) return Promise.resolve(false);
    if (running) return running.then(function (x) { return changes !== sentAt ? sync() : x; }); // something changed meanwhile: send again
    var mine = sentAt = changes;
    running = call('backup-sync', { data: collect(u) }).then(function (r) {
      if (uid() !== u) return false; // signed out meanwhile
      apply(u, r.data || {});
      var st = read(STATE, {}); st.at = Date.now(); st.uid = u; st.dirty = changes !== mine; write(STATE, st);
      paint();
      return true;
    }).catch(function (e) { console.warn('[backup]', e.code || e.message); paint(); return false; }).then(function (x) { running = null; return x; });
    return running;
  }
  // Called after every change; waits a little so that several edits go together
  function touch() {
    if (applying || !uid()) return;
    changes++;
    var st = read(STATE, {}); st.dirty = true; write(STATE, st);
    clearTimeout(timer); timer = setTimeout(sync, 8000);
    paint();
  }
  function forget(id) {
    var u = uid();
    if (!u || !id) return;
    var g = read(GONE + u, []); if (g.indexOf(id) < 0) g.unshift(id);
    write(GONE + u, g.slice(0, 300));
    touch();
  }

  // A guest's own entries move into the account they create. Only from the anonymous guest id:
  // another farmer's data on a shared phone is never mixed in.
  function adoptGuest(from, to) {
    if (!from || !to || from === to) return;
    [EXP, YLD, SCAN].forEach(function (p) {
      var g = read(p + from, []);
      if (!g.length) return;
      var have = read(p + to, []), ids = {}; have.forEach(function (e) { ids[e.id] = 1; });
      if (write(p + to, have.concat(g.filter(function (e) { return e && e.id && !ids[e.id]; })))) localStorage.removeItem(p + from);
    });
  }

  // 'done' | 'pending' | 'local' (signed in on this phone only)
  function status() {
    var st = read(STATE, {});
    return !canSync() ? 'local' : st.uid === uid() && st.at && !st.dirty ? 'done' : 'pending';
  }
  // Several farmers may use one phone. The spray diary, soil card and farm of the one who signs out are
  // put away under their own id, and come back only when that farmer signs in again.
  var OWN = ['mridak_spray_diary_v1', 'mridak_soil_card_v1'], AWAY = 'mridak_away_v1_', PROFILE = 'krishi_farmer_profile_v2';
  function leave(u, user) {
    if (!u) return;
    var box = read(AWAY + u, {});
    OWN.forEach(function (k) { var v = localStorage.getItem(k); if (v) box[k] = v; else delete box[k]; });
    if (user) box.user = user;
    if (!write(AWAY + u, box)) return false; // phone full: nothing is removed
    OWN.forEach(function (k) { localStorage.removeItem(k); });
    var p = read(PROFILE, {}); // the area and crops stay so that the app keeps working; the person does not
    ['uid', 'userId', 'name', 'fullName', 'mobileNumber', 'mobileMasked', 'email', 'dobHash'].forEach(function (k) { delete p[k]; });
    write(PROFILE, p); localStorage.removeItem(STATE);
    return true;
  }
  // Returns the farm this phone last knew for the farmer, if it is newer than the sign-in copy
  function enter(u, user) {
    var st = read(STATE, {});
    if (st.uid && st.uid !== u) leave(st.uid);
    var box = read(AWAY + u, null);
    if (!box) return user;
    var mine = [], guest = read(OWN[0], []);
    try { mine = JSON.parse(box[OWN[0]] || '[]'); } catch (e) {}
    if (mine.length) write(OWN[0], mine.concat(Array.isArray(guest) ? guest : []));
    if (box[OWN[1]] && !localStorage.getItem(OWN[1])) localStorage.setItem(OWN[1], box[OWN[1]]);
    localStorage.removeItem(AWAY + u);
    var old = box.user;
    if (!old || !(String(old.updatedAt) > String(user.updatedAt || ''))) return user;
    var out = Object.assign({}, user);
    ['name', 'fullName', 'state', 'district', 'pincode', 'locationSource', 'crop', 'crops', 'areaAcres', 'landUnit', 'updatedAt'].forEach(function (k) { if (old[k] != null) out[k] = old[k]; });
    return out;
  }

  function paint() {
    if (window.KrishiMyFarm) window.KrishiMyFarm.refresh();
    var box = document.getElementById('cloudAccountBox');
    if (!box) return;
    var s = session();
    box.hidden = !s;
    if (!s) return;
    var how = status(), ok = how !== 'local', line = document.getElementById('cloudBackupLine');
    line.textContent = !ok ? 'यह लॉगिन केवल इस फ़ोन पर है। बैकअप के लिए इंटरनेट चालू करके फिर से लॉगिन करें।'
      : how === 'done' ? 'खर्च, उपज, जाँच के नतीजे और मृदा कार्ड का बैकअप हो गया है।' : 'बैकअप बाकी है। इंटरनेट मिलते ही अपने आप होगा।';
    document.getElementById('cloudDeleteBtn').hidden = !ok;
  }

  function deleteAccount() {
    var T = function (t) { return window.KrishiI18n ? window.KrishiI18n.t(t) : t; };
    if (!navigator.onLine) { alert(T('खाता हटाने के लिए इंटरनेट चाहिए।')); return; }
    if (!window.confirm(T('खाता हमेशा के लिए हटाएं? लॉगिन, खेत का विवरण और बैकअप मिट जाएगा। यह वापस नहीं आ सकता।'))) return;
    if (window.KrishiFpo && window.KrishiFpo.ownsAny() && !window.confirm(T('आप एक FPO के मुख्य प्रबंधक हैं। कोई दूसरा प्रबंधक है तो FPO उन्हें मिल जाएगा, नहीं तो FPO और उसका सारा हिसाब भी मिट जाएगा। आगे बढ़ें?'))) return;
    if (!window.confirm(T('पक्का हटाना है? इस फ़ोन का डेटा भी मिट जाएगा।'))) return;
    var btn = document.getElementById('cloudDeleteBtn'); if (btn) btn.disabled = true;
    call('account-delete', { confirm: 'DELETE' }).then(function () {
      alert(T('खाता और उसका सारा डेटा हटा दिया गया है।'));
      window.KrishiB2C.eraseThisPhone();
    }, function (e) {
      if (btn) btn.disabled = false;
      if (e.code === 'FPO_UNSETTLED') { alert(T('आप एक FPO के अकेले प्रबंधक हैं और कुछ सदस्यों का हिसाब बाकी है। पहले हिसाब बराबर करें या किसी सदस्य को प्रबंधक बनाएं, फिर खाता हटाएं।')); return; }
      alert(T('खाता नहीं हट सका। थोड़ी देर बाद फिर कोशिश करें।') + (e.code ? ' (' + e.code + ')' : ''));
    });
  }

  document.addEventListener('krishi:soilcard', function () {
    if (applying) return;
    if (window.KrishiSoilCard && !window.KrishiSoilCard.get()) { var st = read(STATE, {}); st.soilGone = Date.now(); write(STATE, st); }
    touch();
  });
  window.addEventListener('online', function () { if (uid() && read(STATE, {}).dirty) setTimeout(sync, 3000); });
  window.addEventListener('load', function () { setTimeout(function () { var st = read(STATE, {}); if (uid() && (st.dirty || st.uid !== uid() || Date.now() - (st.at || 0) > 86400000)) sync(); paint(); }, 6000); });
  window.KrishiBackup = { call: call, leave: leave, enter: enter, status: status, sync: sync, touch: touch, forget: forget, adoptGuest: adoptGuest, paint: paint, deleteAccount: deleteAccount };
})();
