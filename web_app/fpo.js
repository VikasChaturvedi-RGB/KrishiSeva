// ============================================================================
// MRIDAK — मेरा FPO (a tab of मेरी खेती, #viewDiary)
//   The organisation: dashboard, members, schemes, notices, settings.
//   A member: dashboard, dealings, schemes, notices, what the FPO can see.
// Needs an account and internet. The server decides who sees what
// (mandi-api/lib/fpo-core.js); this file only draws what it was given.
// Shared only if ticked: mobile, crops and area, harvest quantities, Farmer ID status.
// Never sent: expenses, sale money, the spray diary, the Farmer ID number itself.
// ============================================================================
(function () {
  'use strict';
  var FLAG = 'mridak_fpo_v1_'; // + uid → { on: [{ id, hash }], owner: bool }
  var S = fresh(null), pane = null, timer = null;
  function fresh(u) { return { uid: u, list: null, id: '', v: null, tab: 'dash', form: null, open: '', deals: {}, q: '', filter: 'all', busy: false, err: '', wait: false, preview: null, code: S ? S.code : '', adding: S ? S.adding : false }; }

  function U() { return window.KrishiSprayDiary.util; }
  function esc(s) { return U().esc(s); }
  function T(s) { return U().T(s); }
  function t(s) { return esc(T(s)); }
  function own(s) { return '<span data-no-i18n>' + esc(s) + '</span>'; }
  function paras(s) { return '<p class="fp-text" data-no-i18n>' + esc(s).replace(/\n/g, '<br>') + '</p>'; }
  function el(id) { return document.getElementById(id); }
  function val(id) { var e = el(id); return e ? e.value : ''; }
  function read(k) { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch (e) { return {}; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function session() { var g = window.KrishiGoogleCloud; return (g && g.customerSession && g.customerSession.authenticated && g.customerSession) || null; }
  function uid() { var s = session(); return (s && s.user && s.user.uid) || null; }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }
  function toast(m) { window.KrishiB2C.showToast(T(m)); }
  function n2(n) { return Number(Number(n || 0).toFixed(n >= 100 ? 0 : 2)).toLocaleString('en-IN'); }
  function inr(n) { return '₹' + Math.abs(Math.round(n || 0)).toLocaleString('en-IN'); }
  function date(d) { if (!d) return ''; try { return new Date(typeof d === 'number' ? d : d + 'T00:00:00+05:30').toLocaleDateString(window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }); } catch (e) { return String(d); } }
  function cropName(c) { return window.KrishiCrops ? window.KrishiCrops.icon(c) + ' ' + window.KrishiCrops.name(c) : c; }
  function ctx() { try { return window.getFarmerContext() || {}; } catch (e) { return {}; } }
  function staff() { return !!S.v && (S.v.role === 'owner' || S.v.role === 'staff'); }

  var FID = { none: 'नहीं बनी', applied: 'आवेदन किया है', have: 'बन गई है', problem: 'अटकी हुई है' };
  var STATE = { want: 'लेना चाहता/चाहती हूँ', applied: 'आवेदन कर दिया', got: 'लाभ मिल गया', stuck: 'अटका है, मदद चाहिए' };
  var STATE_FPO = { want: 'लेना चाहते हैं', applied: 'आवेदन किया', got: 'लाभ मिला', stuck: 'अटके हैं' };
  var KIND = { bought: 'FPO ने उपज खरीदी', paid: 'FPO ने पैसे दिए', input: 'FPO ने खाद/बीज उधार दिया', received: 'सदस्य ने पैसे दिए' };
  var NEWS = { notice: 'सूचना', meeting: 'बैठक', input: 'खाद-बीज आया', buy: 'खरीद शुरू' };
  var UNIT = { q: 'क्विंटल', kg: 'किलो', t: 'टन', nos: 'नग' };
  var ERR = {
    NO_TOKEN: 'इंटरनेट देखकर फिर कोशिश करें।', NO_SUCH_CODE: 'यह कोड नहीं मिला। FPO से सही कोड पूछें।', ALREADY_IN: 'आप इस FPO से पहले से जुड़े हैं।',
    CONSENT: 'आगे बढ़ने के लिए सहमति वाले बॉक्स पर निशान लगाएं।', BAD_NAME: 'नाम लिखें।', BAD_VILLAGE: 'गाँव का नाम लिखें।', MOB_UNTICKED: 'आपने मोबाइल नंबर लिखा है पर "मेरा मोबाइल नंबर" पर निशान नहीं है। FPO को दिखाना है तो निशान लगाएं, नहीं तो नंबर हटा दें।', BAD_PIN: 'FPO दफ़्तर का सही 6 अंकों का पिन कोड डालें।', BAD_MOBILE: 'सही 10 अंकों का मोबाइल नंबर डालें।',
    BAD_FPO_NAME: 'FPO का पूरा नाम लिखें।', BAD_PLACE: 'राज्य और ज़िला लिखें।', BAD_TITLE: 'शीर्षक लिखें।', BAD_URL: 'लिंक https:// से शुरू होना चाहिए।', BAD_DATE: 'सही तारीख चुनें। आने वाली तारीख नहीं चलेगी।',
    BAD_AMOUNT: 'रकम अंकों में लिखें, जैसे 1500। सीमा 1 करोड़ रुपये।', BAD_QTY: 'मात्रा अंकों में लिखें, जैसे 18.5', BAD_CROP: 'फसल चुनें।', FPO_FULL: 'इस FPO में और सदस्य या जानकारी की जगह नहीं है।',
    TOO_MANY_FPOS: 'इससे ज़्यादा FPO नहीं जोड़ सकते।', TOO_MANY_SCHEMES: '40 योजनाएं हो गई हैं। पहले कोई पुरानी हटाएं।', TOO_MANY_NEWS: '60 सूचनाएं हो गई हैं। पहले कोई पुरानी हटाएं।', TOO_MANY_DEALS: 'इस सदस्य का खाता भर गया है।',
    NOT_ALLOWED: 'यह काम करने की अनुमति नहीं है।', BALANCE_LEFT: 'इस सदस्य का हिसाब बाकी है। पहले हिसाब बराबर करें।', FPO_UNSETTLED: 'कुछ सदस्यों का हिसाब बाकी है। FPO हटाने से पहले सबका हिसाब बराबर करें।', CANCELLED: 'यह लेन-देन रद्द हो चुका है।', NO_ITEM: 'यह जानकारी अब मौजूद नहीं है।', NO_MEMBER: 'यह सदस्य अब मौजूद नहीं है।', TOO_MANY_REQUESTS: 'बहुत बार कोशिश हुई। एक घंटे बाद फिर करें।'
  };
  function errText(e) { return ERR[e && e.code] || 'यह काम नहीं हो सका। थोड़ी देर बाद फिर कोशिश करें।'; }

  // ------------------------------------------------------------------ server
  function call(op, body) { return window.KrishiBackup.call('fpo', Object.assign({ op: op }, body || {})); }
  // Every change returns the whole fresh view. after = what to do when it worked
  function go(op, body, after) {
    if (S.busy) return Promise.resolve(false);
    var mine = S; S.busy = true; S.err = ''; lock(true);
    return call(op, Object.assign({ id: S.id }, body || {})).then(function (r) {
      if (S !== mine) return false; // signed out meanwhile
      S.busy = false;
      if (r.gone) { left(); return true; }
      take(r);
      if (after) after(r);
      paint(); return true;
    }, function (e) {
      if (S !== mine) return false;
      S.busy = false; S.err = errText(e); lock(false);
      var box = el('fpErr'); if (box) { box.textContent = T(S.err); box.scrollIntoView({ block: 'center' }); } else window.alert(T(S.err));
      return false;
    });
  }
  function lock(on) { if (pane) pane.querySelectorAll('button').forEach(function (b) { b.disabled = on; }); }
  function take(r) {
    if (r.ledger) S.deals[r.ledger.mid] = r.ledger.deals;
    if (r.role) { S.v = r; S.id = r.org.id; if (r.deals) S.deals[r.me.mid] = r.deals; remember(); }
  }
  function remember() {
    var f = read(FLAG + S.uid), on = (f.on || []).filter(function (x) { return x.id !== S.id; }), was = (f.on || []).filter(function (x) { return x.id === S.id; })[0];
    on.push({ id: S.id, hash: was ? was.hash : '' });
    f.on = on; f.owner = (S.list || []).some(function (l) { return l.owner; }) || S.v.role === 'owner'; write(FLAG + S.uid, f);
  }
  function left() { var id = S.id, f = read(FLAG + S.uid); f.on = (f.on || []).filter(function (x) { return x.id !== id; }); f.owner = (S.list || []).some(function (l) { return l.owner && l.id !== id; }); write(FLAG + S.uid, f); var c = S.uid; S = fresh(c); toast('अब आप इस FPO में नहीं हैं।'); load(); }
  function load() {
    S.wait = true; S.err = ''; paint();
    var mine = S;
    call('list').then(function (r) {
      if (S !== mine) return null;
      S.list = r.list;
      var id = S.id || (r.list[0] && r.list[0].id);
      return id ? call('get', { id: id }) : null;
    }).then(function (r) {
      if (S !== mine) return;
      S.wait = false;
      if (r && r.gone) { var lost = S.id || S.list[0].id; S.id = ''; S.v = null; S.list = S.list.filter(function (l) { return l.id !== lost; }); if (S.list.length) return load(); }
      else if (r) take(r);
      paint(); push();
    }).catch(function (e) { if (S !== mine) return; S.wait = false; S.err = errText(e); paint(); });
  }

  // ------------------------------------------------------------------ what this phone shares
  // Until the farmer sets their farm the app shows an example one: that is never sent
  function snapshot(keep) {
    var c = ctx(), out = { acres: c.farmSet ? Number(c.areaAcres) || 0 : 0, crops: c.farmSet ? (c.crops || [c.crop]).filter(Boolean) : [], harvest: [], plan: (keep && keep.plan) || [], fid: (keep && keep.fid) || '', mobile: (keep && keep.mobile) || '' };
    var M = window.KrishiMyFarm, sum = M && M.summary(M.autoYear(U().today(), 'cost'));
    if (sum) Object.keys(sum.crops).forEach(function (k) { var x = sum.crops[k]; if (x.hKg) out.harvest.push({ crop: k, got: Number((x.hKg / 100).toFixed(2)), left: Number((Math.max(0, x.hKg - x.sKg) / 100).toFixed(2)) }); });
    return out;
  }
  function hash(s) { var h = 0, x = JSON.stringify(s); for (var i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) | 0; return String(h); }
  // Sends the farm and harvest again only if they changed since the last time
  function push() {
    var me = S.v && S.v.me;
    if (!me || !me.share || !(me.share.farm || me.share.harvest) || S.busy) return;
    var snap = snapshot(me), h = hash([me.share.farm && [snap.acres, snap.crops], me.share.harvest && snap.harvest]), f = read(FLAG + S.uid), row = (f.on || []).filter(function (x) { return x.id === S.id; })[0], mine = S;
    if (!row || row.hash === h) return;
    call('share', { id: S.id, share: me.share, snap: snap }).then(function (r) {
      if (S !== mine) return;
      row.hash = h; write(FLAG + S.uid, f);
      if (r.gone) return left();
      if (!S.busy) { take(r); if (!S.form) paint(); }
    }).catch(function () {});
  }
  // my-farm.js calls this after a harvest or sale is written
  function changed() {
    if (!uid() || !(read(FLAG + uid()).on || []).length) return;
    clearTimeout(timer); timer = setTimeout(function () { if (S.uid === uid() && S.v) push(); }, 12000);
  }

  // ------------------------------------------------------------------ small pieces
  function btn(act, label, cls, arg, icon) { return '<button type="button" class="btn ' + (cls || 'btn-secondary') + '" data-fp="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + '>' + (icon ? '<i class="fa-solid ' + icon + '" aria-hidden="true"></i> ' : '') + t(label) + '</button>'; }
  function link(act, label, arg, icon) { return '<button type="button" data-fp="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') + '>' + (icon ? '<i class="fa-solid ' + icon + '" aria-hidden="true"></i> ' : '') + t(label) + '</button>'; }
  function tile(label, value, act, arg, cls) { var tag = act ? 'button type="button" data-fp="' + act + '" data-arg="' + esc(arg || '') + '"' : 'div'; return '<' + tag + ' class="fp-tile ' + (cls || '') + '"><span>' + t(label) + '</span><b>' + value + '</b></' + (act ? 'button' : 'div') + '>'; }
  function field(id, label, v, attrs, wide) { return '<label' + (wide ? ' class="sd-wide"' : '') + '>' + t(label) + '<input id="' + id + '" value="' + esc(v == null ? '' : v) + '" ' + (attrs || 'type="text" maxlength="90"') + '></label>'; }
  function area(id, label, v, max) { return '<label class="sd-wide">' + t(label) + '<textarea id="' + id + '" rows="3" maxlength="' + max + '">' + esc(v || '') + '</textarea></label>'; }
  function select(id, label, opts, v) { return '<label>' + t(label) + '<select id="' + id + '">' + Object.keys(opts).map(function (k) { return '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + t(opts[k]) + '</option>'; }).join('') + '</select></label>'; }
  function form(save, inner, label) { return '<form class="sd-form fp-form" data-save="' + save + '" novalidate>' + inner + '<p class="sc-error" id="fpErr" role="alert"></p><div class="sd-actions"><button type="submit" class="btn btn-primary">' + t(label || 'सहेजें') + '</button>' + btn('close', 'रद्द करें') + '</div></form>'; }
  function tick(id, label, on, sub) { return '<label class="pc-check"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '> <span>' + t(label) + (sub ? '<small>' + t(sub) + '</small>' : '') + '</span></label>'; }
  function note(s) { return '<p class="sc-note">' + t(s) + '</p>'; }
  function empty(s) { return '<p class="sc-text">' + t(s) + '</p>'; }
  function head(title, act, label) { return '<div class="eco-card-header"><h5>' + t(title) + '</h5>' + (act && !S.form ? '<button type="button" class="hm-edit" data-fp="' + act + '">+ ' + t(label) + '</button>' : '') + '</div>'; }
  function balance(l, forFpo) {
    if (!l || !l.n) return '';
    if (!l.bal) return t('हिसाब बराबर');
    return (l.bal > 0 ? t(forFpo ? 'सदस्य को देना है' : 'FPO से लेना है') : t(forFpo ? 'सदस्य से लेना है' : 'FPO को देना है')) + ': <b>' + inr(l.bal) + '</b>';
  }
  function sharedPin() { try { return window.KrishiLocation && window.KrishiLocation.getPin(); } catch (e) { return null; } }
  var pinCache = {};
  function pinMsg(s) { var x = el('fpPinMsg'); if (x) x.textContent = s ? T(s) : ''; }
  function fillPlace(l) {
    var st = el('fpState'), d = el('fpDist'), po = el('fpPo');
    if (!po) return;
    if (st && l.state && st.querySelector('option[value="' + l.state.replace(/"/g, '') + '"]')) st.value = l.state;
    if (d && l.district) d.value = l.district;
    // India Post often gives the district itself as the "block": keep only a real block / taluka
    var dist = String(l.district || '').trim().toLowerCase(), was = po.dataset.was || '';
    var list = (l.offices || (l.postOffices || []).map(function (n) { return { name: n, block: '' }; })).map(function (x) {
      var b = String(x.block || '').trim(); return { name: String(x.name || '').trim(), block: b.toLowerCase() === dist ? '' : b };
    });
    po.innerHTML = '<option value="">' + t('डाकघर चुनें') + '</option>' + list.map(function (x) { return '<option value="' + esc(x.name) + '" data-block="' + esc(x.block) + '"' + (x.name === was ? ' selected' : '') + ' data-no-i18n>' + esc(x.name) + (x.block && x.block !== x.name ? ' (' + esc(x.block) + ')' : '') + '</option>'; }).join('');
    if (list.length === 1) po.value = list[0].name;
    pinMsg(list.length ? '' : 'डाकघर की सूची नहीं मिली। राज्य और ज़िला देख लें।');
  }
  function pinLookup() {
    var pin = val('fpPin').replace(/\D/g, ''), po = el('fpPo');
    if (!po) return;
    if (!/^[1-9]\d{5}$/.test(pin)) { po.innerHTML = '<option value="">' + t('पहले पिन कोड डालें') + '</option>'; pinMsg(''); return; }
    if (pinCache[pin]) return fillPlace(pinCache[pin]);
    pinMsg('पिन कोड से जगह ढूँढ रहे हैं…');
    window.KrishiLocation.lookupPincode(pin).then(function (l) {
      if (val('fpPin').replace(/\D/g, '') !== pin) return;
      if (l && l.source === 'INDIA_POST') pinCache[pin] = l;
      if (l) fillPlace(l);
      if (!l || l.source !== 'INDIA_POST') pinMsg('इंटरनेट धीमा है: राज्य भर दिया है, ज़िला खुद लिखें।');
    }).catch(function () { if (val('fpPin').replace(/\D/g, '') === pin) { pinMsg('यह पिन कोड नहीं मिला। दोबारा देखें।'); po.innerHTML = '<option value="">' + t('पहले पिन कोड डालें') + '</option>'; } });
  }
  function stateOptions(sel) {
    var m = (window.KrishiLocation && window.KrishiLocation.STATE_HI) || {};
    return '<option value="">' + t('राज्य चुनें') + '</option>' + Object.keys(m).map(function (k) { return '<option value="' + esc(k) + '"' + (k === sel ? ' selected' : '') + '>' + t(m[k]) + '</option>'; }).join('');
  }
  function place(o) {
    var m = (window.KrishiLocation && window.KrishiLocation.STATE_HI) || {}, bits = [];
    if (o.po) bits.push(own(o.po));
    if (o.block && o.block !== o.po && o.block.toLowerCase() !== String(o.district || '').toLowerCase()) bits.push(t('ब्लॉक') + ' ' + own(o.block));
    bits.push(own(o.district), t(m[o.state] || o.state));
    return bits.join(', ') + (o.pin ? ' – ' + own(o.pin) : '');
  }
  // The account's own name, not the automatic "किसान मित्र (+91-1234)" made at sign-up
  function realName(n) { n = String(n || '').trim(); return /^किसान मित्र\b|\+91|\d{4}/.test(n) ? '' : n; }
  function callLink(m) { return m ? '<a class="fp-call" href="tel:+91' + esc(m) + '"><i class="fa-solid fa-phone" aria-hidden="true"></i> <span data-no-i18n>' + esc(m) + '</span></a>' : ''; }

  // ------------------------------------------------------------------ no FPO yet
  function start() {
    if (S.form && S.form.k === 'create') return orgForm(null);
    if (S.preview) return joinForm();
    return '<h5 class="mf-h">' + t('अपने FPO से जुड़ें') + '</h5>' +
      '<p class="sc-text">' + t('किसान उत्पादक संगठन (FPO) की योजनाएं, सूचनाएं और आपके साथ हुआ लेन-देन यहीं दिखेगा।') + '</p>' +
      '<form class="fp-code" data-save="preview" novalidate><label for="fpCode">' + t('FPO से मिला कोड') + '</label><div><input id="fpCode" type="text" maxlength="12" autocapitalize="characters" autocomplete="off" spellcheck="false" value="' + esc(S.code || '') + '"><button type="submit" class="btn btn-primary">' + t('देखें') + '</button></div><p class="sc-error" id="fpErr" role="alert"></p></form>' +
      '<div class="fp-or"><b>' + t('क्या आप FPO चलाते हैं?') + '</b><p>' + t('सदस्यों, उपज, लेन-देन और योजनाओं का हिसाब एक जगह रखें।') + '</p>' + btn('create', 'अपना FPO जोड़ें', 'btn-secondary') + '</div>' +
      (S.list && S.list.length ? btn('close', 'वापस', 'btn-link') : '');
  }
  function orgForm(o) {
    var c = ctx(), k = (o && o.contact) || {}, u = (session() || {}).user || {};
    return '<h5 class="mf-h">' + t(o ? 'FPO की जानकारी बदलें' : 'अपना FPO जोड़ें') + '</h5>' + form(o ? 'org' : 'create', '<div class="sd-grid">' +
      field('fpName', 'FPO का पूरा नाम', o && o.name, 'type="text" maxlength="90"', true) +
      field('fpPin', 'FPO दफ़्तर का पिन कोड', o ? o.pin || '' : (sharedPin() || {}).pin || '', 'type="tel" inputmode="numeric" maxlength="6" autocomplete="postal-code"') +
      '<label>' + t('डाकघर') + '<select id="fpPo" data-was="' + esc(o ? o.po || '' : '') + '" data-block="' + esc(o ? o.block || '' : '') + '">' + (o && o.po ? '<option value="' + esc(o.po) + '" data-block="' + esc(o.block || '') + '" selected data-no-i18n>' + esc(o.po) + '</option>' : '<option value="">' + t('पहले पिन कोड डालें') + '</option>') + '</select></label>' +
      '<p class="sc-note sd-wide" id="fpPinMsg" aria-live="polite"></p>' +
      '<label>' + t('राज्य') + '<select id="fpState">' + stateOptions(o ? o.state : c.exactState) + '</select></label>' + field('fpDist', 'ज़िला', o ? o.district : c.district || '', 'type="text" maxlength="60"') +
      field('fpReg', 'पंजीकरण नंबर (अगर हो)', o && o.reg, 'type="text" maxlength="40"', true) +
      field('fpCName', 'संपर्क व्यक्ति', o ? k.name : realName(u.name), 'type="text" maxlength="60"') + field('fpCMob', 'संपर्क मोबाइल', k.mobile, 'type="tel" inputmode="numeric" maxlength="14"') + '</div>' +
      note('संपर्क नाम और मोबाइल FPO के सभी सदस्यों को दिखेगा।') +
      (o ? '' : tick('fpAgree', 'मैं इस FPO की ओर से काम करने के लिए अधिकृत हूँ। सदस्यों की जानकारी केवल FPO के काम में लूँगा/लूँगी और किसी को नहीं दूँगा/दूँगी।')), o ? 'बदलाव सहेजें' : 'FPO जोड़ें');
  }
  function shareTicks(s) {
    return '<fieldset class="fp-share"><legend>' + t('FPO क्या देख सके? आप चुनें:') + '</legend>' +
      tick('fpSMob', 'मेरा मोबाइल नंबर', s.mobile, 'ताकि FPO फ़ोन कर सके') + tick('fpSFarm', 'फसलें और रकबा', s.farm, 'खाद-बीज की ज़रूरत निकालने के लिए') +
      tick('fpSHarv', 'उपज की मात्रा और बिकना बाकी', s.harvest, 'साथ मिलकर बेचने के लिए') + tick('fpSFid', 'किसान आईडी (Farmer ID) की स्थिति', s.fid, 'केवल बनी है या अटकी है, नंबर नहीं') + '</fieldset>' +
      '<p class="fp-safe"><i class="fa-solid fa-lock" aria-hidden="true"></i> ' + t('खर्च, बिक्री की रकम और छिड़काव डायरी FPO को कभी नहीं दिखती।') + '</p>';
  }
  function joinForm() {
    var p = S.preview, u = (session() || {}).user || {};
    return '<div class="fp-org"><b data-no-i18n>' + esc(p.name) + '</b><p>' + place(p) + '</p><p>' + t('संपर्क व्यक्ति') + ': ' + own(p.contact.name) + '</p></div>' +
      '<p class="fp-warn">' + t('मृदक ने इस FPO की जाँच नहीं की है। जिन्हें आप जानते हैं, उसी FPO से जुड़ें। OTP, आधार नंबर या बैंक की जानकारी किसी को न दें।') + '</p>' +
      form('join', '<div class="sd-grid">' + field('fpName', 'आपका नाम', realName(u.name), 'type="text" maxlength="60"') + field('fpVill', 'गाँव', '', 'type="text" maxlength="60"') + field('fpMob', 'मोबाइल नंबर (FPO को दिखेगा)', '', 'type="tel" inputmode="numeric" maxlength="14"', true) + '</div>' +
        shareTicks({}) + tick('fpAgree', 'मैं 18 वर्ष या उससे अधिक का/की हूँ, और ऊपर चुनी हुई जानकारी, नाम और गाँव इस FPO को दिखाने के लिए सहमत हूँ।', false, 'कभी भी बदल सकते हैं या FPO छोड़ सकते हैं। आपसे हुए लेन-देन का हिसाब FPO के खाते में रहेगा।'), 'जुड़ने का अनुरोध भेजें');
  }

  // ------------------------------------------------------------------ dashboards
  function dashStaff() {
    var x = S.v.totals, m = S.v.members, wait = m.filter(function (a) { return a.status === 'pending'; }).length, stuck = 0;
    m.forEach(function (a) { Object.keys(a.sch || {}).forEach(function (k) { if (a.sch[k].s === 'stuck') stuck++; }); });
    var todo = [];
    if (wait) todo.push(['filter', 'pending', wait, 'जुड़ने के अनुरोध']);
    if (x.wrong) todo.push(['filter', 'wrong', x.wrong, 'लेन-देन पर सदस्य ने गलत बताया']);
    if (x.fid.problem) todo.push(['filter', 'fid', x.fid.problem, 'सदस्यों की किसान आईडी अटकी है']);
    if (stuck) todo.push(['tab', 'schemes', stuck, 'योजना में मदद चाहिए']);
    var h = (todo.length ? '<h5 class="mf-h">' + t('अभी ध्यान दें') + '</h5><div class="fp-todo">' + todo.map(function (a) { return '<button type="button" data-fp="' + a[0] + '" data-arg="' + a[1] + '"><b>' + a[2] + '</b><span>' + t(a[3]) + '</span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>'; }).join('') + '</div>' : '') +
      '<div class="fp-tiles">' + tile('किसान सदस्य', x.farmers, 'filter', 'active') + tile('कुल रकबा (एकड़)', n2(x.acres)) + tile('सदस्यों को देना है', inr(x.owe), 'filter', 'owe') + tile('सदस्यों से लेना है', inr(x.due), 'filter', 'due') + '</div>';
    if (!x.farmers) h += '<div class="fp-or"><b>' + t('पहला कदम: सदस्यों को जोड़ें') + '</b><p>' + t('कोड WhatsApp पर भेजें। किसान कोड डालकर अनुरोध भेजेंगे और आप मंज़ूरी देंगे।') + '</p>' + btn('invite', 'WhatsApp पर भेजें', 'btn-primary', null, 'fa-share-nodes') + '</div>';
    if (x.crops.length) {
      h += '<h5 class="mf-h">' + t('सदस्यों की फसलें') + '</h5>' + x.crops.map(function (c) {
        var li = function (k, v) { return '<li><span>' + t(k) + '</span><b>' + v + '</b></li>'; }, q = ' ' + t('क्विंटल');
        return '<article class="sc-row mf-crop"><div class="sc-name">' + esc(cropName(c.crop)) + '</div><ul>' + li('किसान', c.farmers) + (c.plan ? li('आने वाली उपज', n2(c.plan) + q) + li('सबसे पहले', esc(date(c.next))) : '') + (c.got ? li('कटी हुई उपज', n2(c.got) + q) + li('बिकना बाकी', n2(c.left) + q) : '') + '</ul></article>';
      }).join('') + note('यह जोड़ केवल उन सदस्यों का है जिन्होंने अपनी जानकारी दिखाई है।');
    }
    if (x.farmers) {
      h += '<h5 class="mf-h">' + t('किसान आईडी की स्थिति') + '</h5><ul class="mf-cats">' + [['have', FID.have], ['applied', FID.applied], ['problem', FID.problem], ['none', FID.none], ['unknown', 'नहीं बताया']].filter(function (a) { return x.fid[a[0]]; }).map(function (a) {
        return '<li><span>' + t(a[1]) + '</span><b>' + x.fid[a[0]] + '</b><i style="width:' + Math.max(2, Math.round(x.fid[a[0]] / x.farmers * 100)) + '%"></i></li>'; }).join('') + '</ul>';
    }
    if (x.boughtQ || x.bought) h += '<p class="sc-note">' + t('अब तक सदस्यों से खरीदी उपज') + ': <b>' + (x.boughtQ ? n2(x.boughtQ) + ' ' + t('क्विंटल') + ', ' : '') + inr(x.bought) + '</b></p>';
    return h;
  }
  function dashMember() {
    var v = S.v, o = v.org, x = v.totals, l = v.me.led, unseen = (v.deals || []).filter(function (d) { return !d.off && !d.mark; }).length, open = v.schemes.filter(live).length, news = v.news[0];
    return '<div class="fp-tiles">' + '<button type="button" class="fp-tile wide' + (l && l.bal > 0 ? ' good' : '') + '" data-fp="tab" data-arg="deals"><span>' + t('FPO के साथ मेरा हिसाब') + '</span><em>' + (balance(l) || t('अभी कोई लेन-देन नहीं')) + '</em></button>' +
      tile('जाँचने के लिए लेन-देन', unseen, 'tab', 'deals') + tile('चालू योजनाएं', open, 'tab', 'schemes') + '</div>' +
      (news ? '<h5 class="mf-h">' + t('नई सूचना') + '</h5>' + newsRow(news, false) : '') +
      '<h5 class="mf-h">' + t('मेरे FPO की जानकारी') + '</h5><div class="fp-org"><b data-no-i18n>' + esc(o.name) + '</b><p>' + place(o) + '</p>' + (o.reg ? '<p>' + t('पंजीकरण नंबर') + ': ' + own(o.reg) + '</p>' : '') +
      '<p>' + t('संपर्क व्यक्ति') + ': ' + own(o.contact.name) + ' ' + callLink(o.contact.mobile) + '</p><p>' + t('चलाने वाले') + ': ' + own(v.team.map(function (a) { return a.name; }).join(', ')) + '</p></div>' +
      '<div class="fp-tiles">' + tile('किसान सदस्य', x.farmers) + (x.acres != null ? tile('कुल रकबा (एकड़)', n2(x.acres)) + tile('सदस्यों से खरीदी (क्विंटल)', n2(x.boughtQ)) + tile('खरीद की रकम', inr(x.bought)) : '') + '</div>' +
      (x.crops && x.crops.length ? '<p class="sc-note">' + t('मुख्य फसलें') + ': ' + x.crops.slice(0, 5).map(function (c) { return esc(cropName(c.crop)) + ' (' + c.farmers + ')'; }).join(', ') + '</p>' : '') +
      (x.acres == null ? note('FPO का कुल जोड़ 5 किसान होने पर दिखेगा, ताकि किसी एक की जानकारी पता न चले।') : '');
  }

  // ------------------------------------------------------------------ members (organisation)
  var FILTER = {
    all: ['सभी', function (m) { return m.status !== 'left'; }], pending: ['अनुरोध', function (m) { return m.status === 'pending'; }], active: ['जुड़े हुए', function (m) { return m.status === 'active'; }],
    owe: ['देना है', function (m) { return m.led && m.led.bal > 0; }], due: ['लेना है', function (m) { return m.led && m.led.bal < 0; }], wrong: ['गलत बताया', function (m) { return m.led && m.led.wrong; }], fid: ['आईडी अटकी', function (m) { return m.fid === 'problem'; }], left: ['छोड़ चुके', function (m) { return m.status === 'left'; }]
  };
  function membersHtml() {
    var all = S.v.members, q = S.q.trim().toLowerCase();
    var list = all.filter(FILTER[S.filter][1]).filter(function (m) { return !q || (m.name + ' ' + m.village + ' ' + (m.mobile || '')).toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return (b.status === 'pending') - (a.status === 'pending') || a.name.localeCompare(b.name); });
    return head('सदस्य') + '<div class="sd-kinds">' + Object.keys(FILTER).filter(function (k) { return k === 'all' || k === S.filter || all.some(FILTER[k][1]); }).map(function (k) {
      return '<button type="button" class="fp-chip' + (k === S.filter ? ' on' : '') + '" data-fp="filter" data-arg="' + k + '" aria-pressed="' + (k === S.filter) + '">' + t(FILTER[k][0]) + ' ' + all.filter(FILTER[k][1]).length + '</button>'; }).join('') + '</div>' +
      (all.length > 8 ? '<input class="form-control fp-search" id="fpSearch" type="search" placeholder="' + t('नाम या गाँव से खोजें') + '" aria-label="' + t('नाम या गाँव से खोजें') + '" value="' + esc(S.q) + '">' : '') +
      (list.length ? list.map(memberRow).join('') : empty('इसमें कोई सदस्य नहीं।')) + '<div class="sc-actions">' + btn('invite', 'नए सदस्य को बुलाएं', 'btn-primary', null, 'fa-share-nodes') + '</div>';
  }
  function memberRow(m) {
    var on = S.open === m.mid, sub = [m.village ? own(m.village) : '', m.farm && m.farm.acres ? n2(m.farm.acres) + ' ' + t('एकड़') : ''].filter(Boolean).join(' • ');
    var tag = m.status === 'pending' ? '<span class="sd-tag wait">' + t('अनुरोध') + '</span>' : m.status === 'left' ? '<span class="sd-tag due">' + t('छोड़ चुके') + '</span>' : m.role !== 'member' ? '<span class="sd-tag done">' + t(m.role === 'owner' ? 'मुख्य प्रबंधक' : 'प्रबंधक') + '</span>' : '';
    var h = '<article class="fp-mem"><button type="button" class="fp-mem-h" data-fp="open" data-arg="' + esc(m.mid) + '" aria-expanded="' + on + '"><span><b>' + (m.name ? own(m.name) : t('खाता हटाया गया')) + ' ' + tag + '</b><small>' + sub + '</small>' + (m.led ? '<small>' + balance(m.led, true) + (m.led.wrong ? ' <span class="sd-tag due">' + t('गलत बताया') + '</span>' : '') + '</small>' : '') + '</span><i class="fa-solid fa-chevron-' + (on ? 'up' : 'down') + '" aria-hidden="true"></i></button>';
    if (m.status === 'pending') h += (m.mobile ? '<p class="fp-line">' + callLink(m.mobile) + '</p>' : '') + '<div class="sd-actions">' + btn('approve', 'मंज़ूर करें', 'btn-primary', m.mid) + btn('remove', 'मना करें', 'btn-secondary', m.mid) + '</div>';
    else if (on) h += memberMore(m);
    return h + '</article>';
  }
  function memberMore(m) {
    var h = '<div class="fp-more">', li = function (k, v) { return '<li><span>' + t(k) + '</span><b>' + v + '</b></li>'; }, q = ' ' + t('क्विंटल');
    if (m.status === 'active') {
      h += '<ul class="fp-facts">' + (m.mobile ? li('मोबाइल', callLink(m.mobile)) : '') + (m.farm && m.farm.crops.length ? li('फसलें', m.farm.crops.map(function (c) { return esc(cropName(c)); }).join(', ')) : '') +
        (m.fid ? li('किसान आईडी', t(FID[m.fid])) : '') + (m.plan || []).map(function (p) { return li('आने वाली उपज', esc(cropName(p.crop)) + ' ' + n2(p.q) + q + ', ' + esc(date(p.when))); }).join('') +
        (m.harvest || []).map(function (p) { return li('कटी हुई उपज', esc(cropName(p.crop)) + ' ' + n2(p.got) + q + ' (' + t('बिकना बाकी') + ' ' + n2(p.left) + ')'); }).join('') + '</ul>' + (m.snapAt ? '<p class="fp-line"><small>' + t('सदस्य ने जानकारी भेजी') + ': ' + esc(date(m.snapAt)) + '</small></p>' : '');
      if (!m.mobile && !m.farm && !m.harvest && !('fid' in m)) h += note('इस सदस्य ने नाम और गाँव के अलावा कुछ नहीं दिखाया है।');
    }
    h += '<h5 class="mf-h">' + t('लेन-देन') + '</h5>' + (S.form && S.form.k === 'deal' ? dealForm(S.form.row) : '<div class="sc-actions">' + btn('deal', '+ लेन-देन लिखें', 'btn-primary', m.mid) + '</div>') + dealsList(S.deals[m.mid], true);
    if (m.status === 'left') h += '<div class="sd-row-actions">' + link('remove', 'रिकॉर्ड हटाएं', m.mid, 'fa-trash') + '</div>';
    else if (m.mid !== S.v.me.mid && m.role !== 'owner') {
      h += '<div class="sd-row-actions fp-admin">' + (S.v.role === 'owner' ? link(m.role === 'staff' ? 'unstaff' : 'staff', m.role === 'staff' ? 'प्रबंधक से हटाएं' : 'प्रबंधक बनाएं', m.mid, 'fa-user-gear') : '') +
        (S.v.role === 'owner' && m.role === 'staff' ? link('owner', 'मुख्य प्रबंधक बनाएं', m.mid, 'fa-key') : '') + (m.role === 'member' || S.v.role === 'owner' ? link('remove', 'FPO से हटाएं', m.mid, 'fa-user-minus') : '') + '</div>';
    }
    return h + '</div>';
  }

  // ------------------------------------------------------------------ dealings
  function dealForm(d) {
    d = d || {};
    var k = S.form.kind || d.kind || 'bought';
    return form('deal', '<div class="sd-grid"><label class="sd-wide">' + t('क्या हुआ?') + '<select id="fpKind">' + Object.keys(KIND).map(function (x) { return '<option value="' + x + '"' + (x === k ? ' selected' : '') + '>' + t(KIND[x]) + '</option>'; }).join('') + '</select></label>' +
      field('fpDate', 'तारीख', d.date || U().today(), 'type="date" max="' + U().today() + '"') + field('fpAmt', 'रकम (₹)', d.amount, 'type="text" inputmode="decimal" maxlength="12"') +
      (k === 'bought' ? '<label class="sd-wide">' + t('फसल') + '<select id="fpCrop"><option value="">' + t('फसल चुनें') + '</option>' + window.KrishiSprayDiary.cropOptions(d.crop || '') + '</select></label>' + field('fpQty', 'मात्रा', d.qty, 'type="text" inputmode="decimal" maxlength="10"') + select('fpUnit', 'इकाई', UNIT, d.unit || 'q') : '') +
      field('fpNote', 'नोट', d.note, 'type="text" maxlength="140"', true) + '</div>' + note('यह सदस्य को भी दिखेगा, और वह इसे सही या गलत बता सकेगा।'), d.id ? 'बदलाव सहेजें' : 'लिखें');
  }
  function dealsList(rows, forFpo) {
    if (!rows) return empty('लेन-देन खुल रहा है…');
    if (!rows.length) return empty('अभी कोई लेन-देन नहीं लिखा गया।');
    return rows.map(function (d) {
      var tag = d.off ? '<span class="sd-tag due">' + t('रद्द') + '</span>' : d.mark === 'ok' ? '<span class="sd-tag done">' + t('सदस्य ने सही बताया') + '</span>' : d.mark === 'wrong' ? '<span class="sd-tag due">' + t('सदस्य ने गलत बताया') + '</span>' : '<span class="sd-tag wait">' + t('सदस्य ने अभी नहीं जाँचा') + '</span>';
      var mine = S.form && S.form.k === 'wrong' && S.form.id === d.id;
      return '<article class="fp-deal' + (d.off ? ' off' : '') + '"><div class="sd-top"><b>' + t(KIND[d.kind]) + '</b><strong>' + inr(d.amount) + '</strong></div><p>' + [esc(date(d.date)), d.qty ? esc(cropName(d.crop)) + ' ' + n2(d.qty) + ' ' + t(UNIT[d.unit]) : ''].filter(Boolean).join(' • ') + '</p>' +
        (d.was && d.was !== d.amount ? '<p>' + t('पहले लिखा था') + ': ' + inr(d.was) + '</p>' : '') + (d.note ? paras(d.note) : '') + '<div class="sd-tags">' + tag + '</div>' + (d.markNote ? '<p>' + t('सदस्य ने लिखा') + ': ' + own(d.markNote) + '</p>' : '') +
        (d.off ? '' : mine ? form('wrong', '<div class="sd-grid">' + field('fpNote', 'क्या गलत है?', '', 'type="text" maxlength="140"', true) + '</div>', 'FPO को बताएं')
          : '<div class="sd-row-actions">' + (forFpo ? link('dealEdit', 'बदलें', d.id, 'fa-pen') + link('dealOff', 'रद्द करें', d.id, 'fa-ban') : (d.mark === 'ok' ? '' : link('dealOk', 'सही है', d.id, 'fa-check')) + (d.mark === 'wrong' ? '' : link('dealWrong', 'गलत है', d.id, 'fa-xmark'))) + '</div>') + '</article>';
    }).join('');
  }
  function myDeals() {
    var l = S.v.me.led;
    return head('FPO के साथ मेरा लेन-देन') + (l && l.n ? '<div class="mf-net ' + (l.bal >= 0 ? 'gain' : 'loss') + '"><span>' + balance(l) + '</span></div>' : '') + note('यह हिसाब FPO लिखता है। हर एंट्री देखकर "सही है" या "गलत है" दबाएं।') + dealsList(S.v.deals, false);
  }

  // ------------------------------------------------------------------ schemes
  function live(s) { return s.open !== false && (!s.last || s.last >= U().today()); }
  function schemeForm(s) {
    s = s || {};
    return form('scheme', '<div class="sd-grid">' + field('fpTitle', 'योजना का नाम', s.title, 'type="text" maxlength="120"', true) + area('fpBen', 'क्या लाभ मिलेगा', s.benefit, 300) + area('fpWho', 'कौन ले सकता है', s.who, 300) +
      field('fpDocs', 'ज़रूरी कागज़', s.docs, 'type="text" maxlength="200"', true) + field('fpLast', 'आखिरी तारीख', s.last, 'type="date"') + select('fpOpen', 'अभी चालू है?', { yes: 'हाँ', no: 'नहीं, बंद है' }, s.open === false ? 'no' : 'yes') +
      field('fpUrl', 'सरकारी वेबसाइट का लिंक', s.url, 'type="url" inputmode="url" maxlength="300" placeholder="https://"', true) + '</div>', s.id ? 'बदलाव सहेजें' : 'योजना जोड़ें');
  }
  function schemesHtml() {
    var adm = staff(), list = S.v.schemes.slice().sort(function (a, b) { return live(b) - live(a) || (a.last || '9').localeCompare(b.last || '9'); });
    return head('FPO की योजनाएं', adm ? 'scheme' : '', 'नई योजना') + (S.form && S.form.k === 'scheme' ? schemeForm(S.form.row) : '') +
      (list.length ? list.map(function (s) { return schemeRow(s, adm); }).join('') : S.form ? '' : empty(adm ? 'अभी कोई योजना नहीं जोड़ी। पहली योजना जोड़ें, सभी सदस्यों को दिखेगी।' : 'FPO ने अभी कोई योजना नहीं जोड़ी।')) +
      note('ये योजनाएं आपके FPO ने लिखी हैं, मृदक ने नहीं जाँची। आवेदन से पहले सरकारी दफ़्तर या वेबसाइट से पक्का करें।') + '<button type="button" class="al-link" data-fp="gov">' + t('केंद्र और राज्य की सरकारी योजनाएं देखें') + '</button>';
  }
  function schemeRow(s, adm) {
    var host = ''; try { host = new URL(s.url).hostname; } catch (e) {}
    var h = '<article class="sc-row fp-scheme"><div class="sc-name">' + own(s.title) + ' ' + (live(s) ? '' : '<span class="sd-tag due">' + t('बंद') + '</span>') + '</div>' + (s.last ? '<p class="fp-line"><b>' + t('आखिरी तारीख') + ': ' + esc(date(s.last)) + '</b></p>' : '') +
      (s.benefit ? paras(s.benefit) : '') + (s.who ? '<p class="fp-line"><b>' + t('कौन ले सकता है') + '</b></p>' + paras(s.who) : '') + (s.docs ? '<p class="fp-line"><b>' + t('ज़रूरी कागज़') + ':</b> ' + own(s.docs) + '</p>' : '') +
      (host ? '<p class="fp-line"><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer nofollow"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> ' + own(host) + '</a></p>' : '');
    var mine = (S.v.me.sch || {})[s.id];
    if (!adm) {
      h += '<label class="fp-state">' + t('मेरी स्थिति') + '<select data-state="' + esc(s.id) + '"><option value="">' + t('चुनें') + '</option>' + Object.keys(STATE).map(function (k) { return '<option value="' + k + '"' + (mine && mine.s === k ? ' selected' : '') + '>' + t(STATE[k]) + '</option>'; }).join('') + '</select></label>' + (mine && mine.by === 'fpo' ? note('यह स्थिति FPO ने लिखी है।') : '');
      return h + '</article>';
    }
    var by = {}, on = S.open === 's' + s.id, act = S.v.members.filter(function (m) { return m.status === 'active'; });
    act.forEach(function (m) { var x = (m.sch || {})[s.id]; if (x) (by[x.s] = by[x.s] || []).push(m); });
    h += '<div class="sd-tags">' + Object.keys(STATE_FPO).map(function (k) { return by[k] ? '<span class="sd-tag ' + (k === 'got' ? 'done' : k === 'stuck' ? 'due' : 'wait') + '">' + t(STATE_FPO[k]) + ' ' + by[k].length + '</span>' : ''; }).join('') + '</div>';
    if (on) h += '<div class="fp-who">' + act.map(function (m) { var x = (m.sch || {})[s.id]; return '<label><span>' + own(m.name) + (m.village ? '<small data-no-i18n>' + esc(m.village) + '</small>' : '') + '</span><select data-state="' + esc(s.id) + '" data-mid="' + esc(m.mid) + '"><option value="">—</option>' + Object.keys(STATE_FPO).map(function (k) { return '<option value="' + k + '"' + (x && x.s === k ? ' selected' : '') + '>' + t(STATE_FPO[k]) + '</option>'; }).join('') + '</select></label>'; }).join('') + '</div>';
    return h + '<div class="sd-row-actions">' + link('open', on ? 'सदस्य छिपाएं' : 'सदस्यों की स्थिति', 's' + s.id, 'fa-users') + link('schemeEdit', 'बदलें', s.id, 'fa-pen') + link('schemeDel', 'हटाएं', s.id, 'fa-trash') + '</div></article>';
  }

  // ------------------------------------------------------------------ notices
  function newsForm(x) {
    x = x || {};
    return form('news', '<div class="sd-grid">' + select('fpKind', 'किस बारे में', NEWS, x.kind) + field('fpOn', 'किस दिन (अगर हो)', x.on, 'type="date"') + field('fpTitle', 'शीर्षक', x.title, 'type="text" maxlength="120"', true) + area('fpBody', 'पूरी बात', x.body, 500) + '</div>', x.id ? 'बदलाव सहेजें' : 'सदस्यों को दिखाएं');
  }
  function newsRow(x, adm) {
    return '<article class="sc-row fp-news"><div class="sd-tags"><span class="sd-tag">' + t(NEWS[x.kind]) + '</span></div><div class="sc-name">' + own(x.title) + '</div>' + (x.on ? '<p class="fp-line"><b>' + esc(date(x.on)) + '</b></p>' : '') + (x.body ? paras(x.body) : '') + '<p class="fp-line"><small>' + (x.by ? own(x.by) + ' • ' : '') + esc(date(x.at)) + '</small></p>' +
      (adm ? '<div class="sd-row-actions">' + link('newsEdit', 'बदलें', x.id, 'fa-pen') + link('newsDel', 'हटाएं', x.id, 'fa-trash') + '</div>' : '') + '</article>';
  }
  function newsHtml() {
    var adm = staff();
    return head('सूचनाएं', adm ? 'news' : '', 'नई सूचना') + (S.form && S.form.k === 'news' ? newsForm(S.form.row) : '') + (S.v.news.length ? S.v.news.map(function (x) { return newsRow(x, adm); }).join('') : S.form ? '' : empty('अभी कोई सूचना नहीं।')) + (adm ? note('सूचना सदस्य को ऐप खोलने पर दिखती है। ज़रूरी बात फ़ोन या WhatsApp पर भी बताएं।') : '');
  }

  // ------------------------------------------------------------------ settings
  function settings() {
    var o = S.v.org, boss = S.v.role === 'owner';
    if (S.form && S.form.k === 'org') return orgForm(o);
    return head('सदस्य जोड़ने का कोड') + '<div class="fp-codebox"><b data-no-i18n>' + esc(o.code) + '</b><div class="sc-actions">' + btn('invite', 'WhatsApp पर भेजें', 'btn-primary', null, 'fa-share-nodes') + btn('newCode', 'नया कोड बनाएं') + '</div></div>' + note('कोड से केवल अनुरोध आता है। मंज़ूरी आप देते हैं।') +
      '<h5 class="mf-h">' + t('FPO की जानकारी') + '</h5><div class="fp-org"><b data-no-i18n>' + esc(o.name) + '</b><p>' + place(o) + '</p><p>' + own(o.contact.name) + ' ' + callLink(o.contact.mobile) + '</p></div><div class="sc-actions">' + btn('orgEdit', 'जानकारी बदलें') + '</div>' +
      '<h5 class="mf-h">' + t('प्रबंधक') + '</h5><p class="sc-text">' + S.v.team.map(function (a) { return own(a.name) + ' (' + t(a.role === 'owner' ? 'मुख्य प्रबंधक' : 'प्रबंधक') + ')'; }).join(', ') + '</p>' + note('किसी सदस्य को प्रबंधक बनाने के लिए "सदस्य" में उनका नाम खोलें। प्रबंधक सब कुछ देख और बदल सकते हैं।') +
      '<h5 class="mf-h">' + t('मेरी जानकारी') + '</h5>' + mineBody() +
      (boss ? '<details class="mf-data"><summary>' + t('FPO हटाएं') + '</summary><p class="sc-text">' + t('सभी सदस्य, लेन-देन, योजनाएं और सूचनाएं हमेशा के लिए मिट जाएंगी। FPO किसी और को देना हो तो पहले उन्हें मुख्य प्रबंधक बनाएं।') + '</p>' + btn('destroy', 'FPO हमेशा के लिए हटाएं', 'btn-secondary mf-danger') + '</details>' : '');
  }
  // What the FPO sees about me
  function mineBody() {
    var m = S.v.me, s = m.share || {};
    if (S.form && S.form.k === 'share') return shareForm(m);
    var li = function (k, v) { return '<li><span>' + t(k) + '</span><b>' + v + '</b></li>'; }, no = '<span class="fp-no">' + t('नहीं दिखाया') + '</span>', q = ' ' + t('क्विंटल');
    return '<p class="sc-text">' + t('FPO के प्रबंधक आपके बारे में केवल यह देखते हैं:') + '</p><ul class="fp-facts">' + li('नाम', own(m.name)) + (m.village ? li('गाँव', own(m.village)) : '') + li('मोबाइल', s.mobile ? own(m.mobile) : no) +
      li('फसलें और रकबा', s.farm ? (m.farm.crops.map(function (c) { return esc(cropName(c)); }).join(', ') || '—') + (m.farm.acres ? ', ' + n2(m.farm.acres) + ' ' + t('एकड़') : '') : no) +
      li('कटी हुई उपज', s.harvest ? (m.harvest.map(function (h) { return esc(cropName(h.crop)) + ' ' + n2(h.got) + q; }).join(', ') || '—') : no) + (s.harvest ? li('आने वाली उपज', m.plan.map(function (p) { return esc(cropName(p.crop)) + ' ' + n2(p.q) + q + ', ' + esc(date(p.when)); }).join('; ') || '—') : '') +
      li('किसान आईडी', s.fid ? t(FID[m.fid] || 'नहीं बताया') : no) + '</ul><p class="fp-safe"><i class="fa-solid fa-lock" aria-hidden="true"></i> ' + t('खर्च, बिक्री की रकम और छिड़काव डायरी FPO को कभी नहीं दिखती।') + '</p><div class="sc-actions">' + btn('share', 'बदलें कि क्या दिखे', 'btn-primary') + '</div>';
  }
  function planRow(p, i) { return '<div class="sd-grid fp-plan">' + '<label class="sd-wide">' + t('फसल') + '<select id="fpP' + i + 'c"><option value="">' + t('फसल चुनें') + '</option>' + window.KrishiSprayDiary.cropOptions(p.crop || '') + '</select></label>' + field('fpP' + i + 'q', 'अंदाज़न उपज (क्विंटल)', p.q, 'type="text" inputmode="decimal" maxlength="10"') + field('fpP' + i + 'd', 'कटाई कब', p.when, 'type="date" min="' + U().today() + '"') + '</div>'; }
  function shareForm(m) {
    var plan = (m.plan || []).slice(0, 3); while (plan.length < 3) plan.push({});
    return form('share', '<div class="sd-grid">' + field('fpName', 'आपका नाम', m.name, 'type="text" maxlength="60"') + field('fpVill', 'गाँव', m.village, 'type="text" maxlength="60"') + field('fpMob', 'मोबाइल नंबर (FPO को दिखेगा)', m.mobile, 'type="tel" inputmode="numeric" maxlength="14"', true) + '</div>' + shareTicks(m.share || {}) +
      '<div class="sd-grid"><label class="sd-wide">' + t('किसान आईडी (Farmer ID) की स्थिति') + '<select id="fpFid"><option value="">' + t('चुनें') + '</option>' + Object.keys(FID).map(function (k) { return '<option value="' + k + '"' + (m.fid === k ? ' selected' : '') + '>' + t(FID[k]) + '</option>'; }).join('') + '</select></label></div>' +
      '<details class="mf-data"' + ((m.plan || []).length ? ' open' : '') + '><summary>' + t('आने वाली उपज बताएं') + '</summary>' + plan.map(planRow).join('') + '</details>');
  }
  function mineHtml() {
    return head('मेरी जानकारी') + mineBody() + (S.v.role === 'member' && !S.form ? '<details class="mf-data"><summary>' + t('FPO छोड़ें') + '</summary><p class="sc-text">' + t('आपकी दिखाई हुई जानकारी तुरंत हट जाएगी। अगर FPO से लेन-देन हुआ है, तो आपका नाम और वह हिसाब FPO के खाते में रहेगा।') + '</p>' + btn('leave', 'FPO छोड़ें', 'btn-secondary mf-danger') + '</details>' : '');
  }

  // ------------------------------------------------------------------ drawing
  var TABS = { staff: [['dash', 'डैशबोर्ड'], ['members', 'सदस्य'], ['schemes', 'योजनाएं'], ['news', 'सूचना'], ['set', 'सेटिंग']], member: [['dash', 'डैशबोर्ड'], ['deals', 'लेन-देन'], ['schemes', 'योजनाएं'], ['news', 'सूचना'], ['mine', 'मेरी जानकारी']] };
  function html() {
    var s = session();
    if (!s) return '<h5 class="mf-h">' + t('मेरा FPO') + '</h5><p class="sc-text">' + t('FPO और सदस्य एक-दूसरे की जानकारी देख सकें, इसके लिए मुफ़्त खाता चाहिए।') + '</p><div class="sc-actions">' + btn('signup', 'खाता बनाएं', 'btn-primary') + btn('signin', 'लॉगिन करें') + '</div>';
    if (window.KrishiBackup.status() === 'local') return empty('यह लॉगिन केवल इस फ़ोन पर है। FPO के लिए इंटरनेट चालू करके फिर से लॉगिन करें।');
    if (S.wait) return '<p class="sc-text" role="status">' + t('FPO की जानकारी खुल रही है…') + '</p>';
    if (S.err && !S.v && !S.list) return '<p class="sc-error" role="alert">' + t(S.err) + '</p>' + btn('reload', 'फिर कोशिश करें', 'btn-primary');
    if (!S.v || S.adding) return start();
    var v = S.v, top = '<div class="fp-top"><div><b data-no-i18n>' + esc(v.org.name) + '</b><small>' + place(v.org) + '</small></div><button type="button" class="hm-edit" data-fp="reload" aria-label="' + t('ताज़ा करें') + '"><i class="fa-solid fa-rotate" aria-hidden="true"></i></button></div>' +
      '<div class="fp-switch">' + (S.list && S.list.length > 1 ? '<label>' + t('FPO बदलें') + ' <select id="fpPick" data-no-i18n>' + S.list.map(function (l) { return '<option value="' + esc(l.id) + '"' + (l.id === S.id ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select></label>' : '') + '<button type="button" class="al-link" data-fp="another">+ ' + t('दूसरा FPO') + '</button></div>';
    if (v.role === 'pending') return top + '<div class="fp-or"><b>' + t('आपका अनुरोध भेज दिया गया है') + '</b><p>' + t('FPO की मंज़ूरी के बाद योजनाएं और लेन-देन यहाँ दिखेंगे। तब तक FPO को केवल आपका नाम, गाँव और (अगर चुना) मोबाइल दिखता है।') + '</p>' + btn('leave', 'अनुरोध वापस लें') + '</div>';
    var set = TABS[staff() ? 'staff' : 'member'], body = { dash: staff() ? dashStaff : dashMember, members: membersHtml, deals: myDeals, schemes: schemesHtml, news: newsHtml, set: settings, mine: mineHtml };
    if (!set.some(function (x) { return x[0] === S.tab; })) S.tab = 'dash';
    return top + '<nav class="fp-tabs" aria-label="' + t('FPO के हिस्से') + '">' + set.map(function (x) { return '<button type="button" data-fp="tab" data-arg="' + x[0] + '"' + (x[0] === S.tab ? ' class="on" aria-current="page"' : '') + '>' + t(x[1]) + '</button>'; }).join('') + '</nav>' + body[S.tab]();
  }
  function shown() { return pane && document.querySelector('#viewDiary [data-diary="fpo"].active'); }
  function paint() { if (shown()) { pane.innerHTML = html(); if (el('fpPin') && val('fpPin')) pinLookup(); var on = pane.querySelector('.fp-tabs .on'); if (on && on.parentNode.scrollWidth > on.parentNode.clientWidth) on.parentNode.scrollLeft = on.offsetLeft - 60; } }
  // While a join request waits, look again (quietly) when the tab is opened or the app comes back,
  // at most once every 20 seconds, so the farmer sees the approval without tapping refresh.
  var checkedAt = 0;
  function recheck() {
    if (!S.v || S.v.role !== 'pending' || S.busy || S.wait || !shown() || Date.now() - checkedAt < 20000) return;
    checkedAt = Date.now();
    var mine = S;
    call('get', { id: S.id }).then(function (r) {
      if (S !== mine || !r) return;
      if (r.gone) { left(); return; }
      var was = S.v.role; take(r);
      if (S.v.role !== was && S.v.role !== 'pending') { S.tab = 'dash'; paint(); toast('FPO ने आपको सदस्य बना लिया है।'); }
    }).catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') recheck(); });
  // Called by my-farm.js whenever the tab is drawn
  function render(p) {
    if (pane !== p) { pane = p; p.addEventListener('click', onClick); p.addEventListener('submit', onSubmit); p.addEventListener('change', onChange); p.addEventListener('input', onInput); }
    if (S.uid !== uid()) S = fresh(uid());
    if (S.uid && !S.list && !S.wait && window.KrishiBackup.status() !== 'local') { checkedAt = Date.now(); return load(); }
    paint(); recheck();
  }
  function toForm() { var f = pane.querySelector('.fp-form'); if (f) { f.scrollIntoView({ block: 'start' }); var i = f.querySelector('input:not([type=checkbox]):not([type=date]),select'); if (i) i.focus({ preventScroll: true }); } }
  function show(f) { S.form = f; S.err = ''; paint(); toForm(); }
  function item(list, id) { return (list || []).filter(function (x) { return x.id === id; })[0]; }
  function invite() {
    var o = S.v.org, text = T('हमारे FPO से मृदक ऐप पर जुड़ें') + ': ' + o.name + '\n' + T('कोड') + ': ' + o.code + '\nhttps://mridak.com/#fpo=' + o.code;
    track('fpo_invite_shared', {});
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  var CLICK = {
    reload: function () { S.form = null; S.deals = {}; load(); }, tab: function (a) { S.tab = a; S.form = null; S.open = ''; paint(); }, close: function () { S.form = null; S.preview = null; S.adding = false; S.err = ''; paint(); },
    signup: function () { window.KrishiMyFarm.signUp(); }, signin: function () { window.KrishiMyFarm.signIn(); }, gov: function () { window.switchView('viewSchemes'); },
    another: function () { S.adding = true; S.form = null; paint(); }, create: function () { show({ k: 'create' }); },
    filter: function (a) { S.tab = 'members'; S.filter = FILTER[a] ? a : 'all'; S.form = null; S.open = ''; paint(); }, invite: invite,
    open: function (a) {
      S.open = S.open === a ? '' : a; S.form = null; paint();
      if (S.open && staff() && S.v.members.some(function (m) { return m.mid === a && m.status !== 'pending'; }) && !S.deals[a]) {
        var mine = S; call('deals', { id: S.id, mid: a }).then(function (r) { if (S !== mine) return; S.deals[a] = r.deals || []; if (!S.form) paint(); }, function (e) { if (S === mine) window.alert(T(errText(e))); });
      }
    },
    approve: function (a) { go('member', { mid: a, what: 'approve' }, function () { toast('सदस्य जुड़ गया।'); }); },
    remove: function (a) { if (window.confirm(T('इस सदस्य को हटाएं? उनकी दिखाई हुई जानकारी मिट जाएगी।'))) go('member', { mid: a, what: 'remove' }, function () { S.open = ''; }); },
    staff: function (a) { if (window.confirm(T('प्रबंधक सभी सदस्यों की जानकारी देख और बदल सकेंगे। प्रबंधक बनाएं?'))) go('member', { mid: a, what: 'staff' }); }, unstaff: function (a) { go('member', { mid: a, what: 'unstaff' }); },
    owner: function (a) { if (window.confirm(T('FPO का पूरा नियंत्रण इन्हें मिल जाएगा और आप प्रबंधक रहेंगे। आगे बढ़ें?'))) go('member', { mid: a, what: 'owner' }); },
    deal: function (a) { show({ k: 'deal', mid: a }); }, dealEdit: function (a) { show({ k: 'deal', mid: S.open, row: item(S.deals[S.open], a) }); },
    dealOff: function (a) { if (window.confirm(T('यह लेन-देन रद्द करें? यह "रद्द" लिखकर दोनों को दिखता रहेगा।'))) go('deal-cancel', { mid: S.open, itemId: a }); },
    dealOk: function (a) { go('deal-mark', { mid: S.v.me.mid, itemId: a, mark: 'ok' }); }, dealWrong: function (a) { show({ k: 'wrong', id: a }); },
    scheme: function () { show({ k: 'scheme' }); }, schemeEdit: function (a) { show({ k: 'scheme', row: item(S.v.schemes, a) }); }, schemeDel: function (a) { if (window.confirm(T('यह योजना हटाएं? सदस्यों की लिखी स्थिति भी मिट जाएगी।'))) go('scheme-del', { itemId: a }); },
    news: function () { show({ k: 'news' }); }, newsEdit: function (a) { show({ k: 'news', row: item(S.v.news, a) }); }, newsDel: function (a) { if (window.confirm(T('यह सूचना हटाएं?'))) go('news-del', { itemId: a }); },
    orgEdit: function () { show({ k: 'org' }); }, newCode: function () { if (window.confirm(T('नया कोड बनाएं? पुराना कोड काम नहीं करेगा।'))) go('org', { newCode: true }); }, share: function () { show({ k: 'share' }); },
    leave: function () { if (window.confirm(T('क्या आप यह FPO छोड़ना चाहते हैं?'))) go('leave'); },
    destroy: function () { if (window.confirm(T('FPO और उसका सारा हिसाब हमेशा के लिए मिटाएं? यह वापस नहीं आ सकता।')) && window.confirm(T('पक्का हटाना है?'))) go('delete', { confirm: 'DELETE' }); }
  };
  function onClick(e) { var b = e.target.closest('[data-fp]'); if (b && !S.busy && CLICK[b.dataset.fp]) CLICK[b.dataset.fp](b.dataset.arg); }
  function say(code, id) { S.err = ERR[code]; var x = el('fpErr'); if (x) x.textContent = T(S.err); var f = el(id); if (f) f.focus(); return false; }
  function checked(id) { return !!(el(id) && el(id).checked); }
  function shareBody(keep) {
    var share = { mobile: checked('fpSMob'), farm: checked('fpSFarm'), harvest: checked('fpSHarv'), fid: checked('fpSFid') }, snap = snapshot(keep);
    snap.mobile = val('fpMob');
    if (el('fpFid')) snap.fid = val('fpFid');
    if (el('fpP0c')) { snap.plan = []; for (var i = 0; i < 3; i++) { var q = U().num(val('fpP' + i + 'q'), 100000); if (val('fpP' + i + 'c') || q !== null || val('fpP' + i + 'd')) snap.plan.push({ crop: val('fpP' + i + 'c'), q: q, when: val('fpP' + i + 'd') }); } }
    return { name: val('fpName'), village: val('fpVill'), share: share, snap: snap };
  }
  var SAVE = {
    preview: function () { S.code = val('fpCode').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!S.code) return say('NO_SUCH_CODE', 'fpCode'); return go('preview', { code: S.code }, function (r) { if (r.joined) { S.err = ERR.ALREADY_IN; toast(S.err); } else { S.preview = r.org; } }); },
    create: function () { if (badPin()) return say('BAD_PIN', 'fpPin'); if (!checked('fpAgree')) return say('CONSENT', 'fpAgree'); return go('create', Object.assign(orgBody(), { agree: true }), function (r) { track('fpo_created', {}); joined(r); }); },
    org: function () { if (val('fpPin') && badPin()) return say('BAD_PIN', 'fpPin'); return go('org', orgBody(), done); },
    join: function () {
      var b = shareBody(null);
      if (b.share.mobile && !b.snap.mobile) return say('BAD_MOBILE', 'fpMob');
      if (!b.share.mobile && b.snap.mobile) return say('MOB_UNTICKED', 'fpSMob');
      if (!checked('fpAgree')) return say('CONSENT', 'fpAgree');
      return go('join', Object.assign(b, { code: S.code, agree: true, version: window.KrishiPrivacy ? window.KrishiPrivacy.VERSION : '' }), function (r) { track('fpo_join_requested', {}); joined(r); });
    },
    share: function () {
      var b = shareBody(S.v.me), half = b.snap.plan.filter(function (p) { return !p.crop || !(p.q > 0) || !p.when; })[0];
      if (!b.share.mobile && b.snap.mobile) return say('MOB_UNTICKED', 'fpSMob');
      if (b.share.harvest && half) return say(!half.crop ? 'BAD_CROP' : !(half.q > 0) ? 'BAD_QTY' : 'BAD_DATE', '');
      if (S.v.role !== 'member' && !b.village) delete b.village;
      return go('share', b, done);
    },
    deal: function () {
      var k = val('fpKind'), amt = U().num(val('fpAmt'), 10000000), b = { mid: S.form.mid, itemId: S.form.row && S.form.row.id, kind: k, date: val('fpDate'), amount: amt, note: val('fpNote') };
      if (!(amt > 0)) return say('BAD_AMOUNT', 'fpAmt');
      if (k === 'bought') { b.crop = val('fpCrop'); b.qty = U().num(val('fpQty'), 100000); b.unit = val('fpUnit'); if (!b.crop) return say('BAD_CROP', 'fpCrop'); if (!(b.qty > 0)) return say('BAD_QTY', 'fpQty'); }
      return go('deal-save', b, done);
    },
    wrong: function () { return go('deal-mark', { mid: S.v.me.mid, itemId: S.form.id, mark: 'wrong', note: val('fpNote') }, done); },
    scheme: function () { return go('scheme-save', { itemId: S.form.row && S.form.row.id, title: val('fpTitle'), benefit: val('fpBen'), who: val('fpWho'), docs: val('fpDocs'), last: val('fpLast'), url: val('fpUrl').trim(), open: val('fpOpen') !== 'no' }, done); },
    news: function () { return go('news-save', { itemId: S.form.row && S.form.row.id, kind: val('fpKind'), on: val('fpOn'), title: val('fpTitle'), body: val('fpBody') }, done); }
  };
  function orgBody() {
    var po = el('fpPo'), opt = po && po.selectedOptions && po.selectedOptions[0];
    return { name: val('fpName'), pin: val('fpPin').replace(/\D/g, ''), po: val('fpPo'), block: (opt && opt.dataset.block) || '', state: val('fpState'), district: val('fpDist'), reg: val('fpReg'), contactName: val('fpCName'), contactMobile: val('fpCMob') };
  }
  function badPin() { return !/^[1-9]\d{5}$/.test(val('fpPin').replace(/\D/g, '')); }
  function done() { S.form = null; toast('सहेज लिया गया।'); }
  function joined(r) { S.form = null; S.preview = null; S.adding = false; S.code = ''; S.tab = 'dash'; S.list = (S.list || []).concat({ id: r.org.id, name: r.org.name, owner: r.role === 'owner' }); remember(); }
  function onSubmit(e) { e.preventDefault(); var k = e.target.dataset.save; if (k && SAVE[k] && !S.busy) SAVE[k](); }
  function onChange(e) {
    var x = e.target;
    if (x.id === 'fpPick') { S.id = x.value; S.v = null; S.deals = {}; S.tab = 'dash'; S.open = ''; S.form = null; load(); }
    else if (x.dataset.state) go('scheme-state', { itemId: x.dataset.state, mid: x.dataset.mid, state: x.value }, function () { toast('सहेज लिया गया।'); }).then(function (ok) { if (!ok) paint(); });
    else if (x.id === 'fpKind' && S.form && S.form.k === 'deal') { // produce needs crop and quantity, the others do not
      S.form.kind = x.value; S.form.row = Object.assign({}, S.form.row, { date: val('fpDate'), amount: val('fpAmt'), note: val('fpNote') }, el('fpCrop') ? { crop: val('fpCrop'), qty: val('fpQty'), unit: val('fpUnit') } : {});
      paint();
    }
  }
  function onInput(e) {
    if (e.target.id === 'fpPin') { var d = e.target.value.replace(/\D/g, '').slice(0, 6); if (d !== e.target.value) e.target.value = d; pinLookup(); return; }
    if (e.target.id === 'fpMob') { var box = el('fpSMob'); if (box) box.checked = !!e.target.value.trim(); return; }
    if (e.target.id !== 'fpSearch') return; S.q = e.target.value; var at = e.target.selectionStart; paint(); var i = el('fpSearch'); if (i) { i.focus(); try { i.setSelectionRange(at, at); } catch (x) {} } }

  // Invite link: mridak.com/#fpo=CODE
  function openCode(code) { S.code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); S.adding = !!S.code; window.openDiaryTab('fpo'); }

  window.KrishiFpo = { render: render, changed: changed, openCode: openCode, busyForm: function () { return !!(pane && pane.querySelector('form')); }, ownsAny: function () { return !!(uid() && read(FLAG + uid()).owner); } };
})();
