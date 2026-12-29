// ============================================================================
// MRIDAK — मेरी खेती (the farmer's own section, #viewDiary)
//   हिसाब  — season summary: cost, sales, profit, yield per acre, crop by crop
//   डायरी  — sprays & fertiliser (spray-diary.js, never leaves the phone)
//   खर्च   — farm costs
//   उपज    — harvest and sale records
//   मेरा FPO — the farmer's organisation (fpo.js), only with an account
// Costs, harvests and sales live on the phone under the farmer's id and are copied to
// the account when signed in (farm-backup.js). Everything works without an account.
// ============================================================================
(function () {
  'use strict';
  var EXP = 'krishi_private_farm_diary_v1_', YLD = 'mridak_yield_v1_';
  var MAX_INR = 10000000, MAX_QTY = 100000;
  var owner = null, tab = 'sum', year = null;             // year = first calendar year of the crop year shown
  var form = { cost: null, yield: null };   // null = closed, {} = new, entry = editing
  var all = { cost: false, yield: false };

  var CATS = ['बीज / पौध', 'खाद', 'दवा', 'मज़दूरी', 'जुताई / मशीन', 'सिंचाई / बिजली', 'कटाई / मड़ाई', 'ढुलाई', 'ज़मीन का किराया', 'अन्य'];
  // kg per unit; null = counted, cannot be turned into weight
  var UNITS = { q: { hi: 'क्विंटल', kg: 100 }, kg: { hi: 'किलो', kg: 1 }, t: { hi: 'टन', kg: 1000 }, nos: { hi: 'नग', kg: null } };

  function $(id) { return document.getElementById(id); }
  function U() { return window.KrishiSprayDiary.util; }
  function esc(s) { return U().esc(s); }
  function T(s) { return U().T(s); }
  function inr(n) { return (n < 0 ? '−' : '') + '₹' + Math.abs(Math.round(n)).toLocaleString('en-IN'); }
  function n2(n) { return Number(n.toFixed(n >= 100 ? 0 : 2)).toLocaleString('en-IN'); }
  function uid() { try { var s = session(); return (s && s.user && s.user.uid) || window.getFarmerContext().uid || 'default'; } catch (e) { return 'default'; } }
  function session() { var g = window.KrishiGoogleCloud; return (g && g.isCustomerLoggedIn && g.isCustomerLoggedIn() && g.customerSession) || null; }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }

  function load(prefix) {
    try {
      var v = JSON.parse(localStorage.getItem(prefix + uid()) || '[]');
      // ids d1–d3 are examples that old versions saved
      return Array.isArray(v) ? v.filter(function (e) { return e && e.id && /^\d{4}-\d{2}-\d{2}/.test(e.date || '') && !/^d[123]$/.test(e.id); }) : [];
    } catch (e) { return []; }
  }
  function store(prefix, list) {
    list.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    try { localStorage.setItem(prefix + uid(), JSON.stringify(list)); } catch (e) {
      window.alert(T('फ़ोन में जगह नहीं बची, इसलिए यह नहीं लिखा गया। पुरानी फोटो या ऐप हटाकर फिर कोशिश करें।'));
      return false;
    }
    if (window.KrishiBackup) window.KrishiBackup.touch();
    if (window.KrishiFpo) window.KrishiFpo.changed();
    return true;
  }
  function costs() { return load(EXP); }
  function yields() { return load(YLD); }

  // ------------------------------------------------------------------ crop year (June to May)
  // In June the old crop is still being cut and sold while money already goes into the new one.
  function autoYear(date, kind) {
    var y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
    return m > 6 || (m === 6 && kind === 'cost') ? y : y - 1;
  }
  function yearOf(e, kind) { return Number(e.yr) || autoYear(e.date, kind); }
  function yearName(y) { return y + '–' + String(y + 1).slice(2); }
  function thisYear() { return autoYear(U().today(), 'cost'); }
  // Stored grain is often sold months later: a sale belongs to that crop's latest harvest
  function saleYear(crop, date) {
    var h = yields().filter(function (e) { return e.kind === 'harvest' && e.crop === crop && e.date <= date; })[0];
    return h ? yearOf(h, 'yield') : autoYear(date, 'yield');
  }

  function kg(e) { var u = UNITS[e.unit]; return u && u.kg ? e.qty * u.kg : 0; }

  // Everything the summary shows, for one crop year
  function summary(y) {
    var out = { cost: 0, saved: 0, income: 0, spray: 0, crops: {}, cats: {}, shared: 0, sales: 0, any: false };
    function crop(c) { return out.crops[c] || (out.crops[c] = { code: c, cost: 0, income: 0, sales: 0, hKg: 0, hNos: 0, sKg: 0, sNos: 0, area: 0 }); }
    function spend(c, cat, amt) {
      out.cost += amt; out.cats[cat] = (out.cats[cat] || 0) + amt;
      if (c) crop(c).cost += amt; else out.shared += amt;
    }
    costs().forEach(function (e) {
      if (yearOf(e, 'cost') !== y) return;
      out.any = true;
      var amt = Number(e.amountInr) || 0;
      if (e.type === 'SAVING') out.saved += amt; else spend(e.crop, e.categoryHi || 'अन्य', amt);
    });
    sprayList().forEach(function (e) {
      if (!(Number(e.cost) > 0) || autoYear(e.date, 'cost') !== y) return;
      out.any = true; out.spray += Number(e.cost); spend(e.crop, e.kind === 'fert' ? 'खाद' : e.kind === 'other' ? 'अन्य' : e.kind === 'weed' ? 'खरपतवार नियंत्रण' : 'दवा', Number(e.cost));
    });
    yields().forEach(function (e) {
      if (yearOf(e, 'yield') !== y) return;
      out.any = true;
      var c = crop(e.crop);
      if (e.kind === 'harvest') {
        c.hKg += kg(e); if (e.unit === 'nos') c.hNos += e.qty;
        c.area = Math.max(c.area, Number(e.area) || 0); // several pickings come from the same land
      } else {
        c.sKg += kg(e); if (e.unit === 'nos') c.sNos += e.qty;
        c.income += e.amount; c.sales++; out.income += e.amount; out.sales++;
      }
    });
    return out;
  }
  function sprayList() { return window.KrishiSprayDiary.list(); }
  function years() {
    var s = {}; s[thisYear()] = 1;
    costs().forEach(function (e) { s[yearOf(e, 'cost')] = 1; });
    yields().forEach(function (e) { s[yearOf(e, 'yield')] = 1; });
    sprayList().forEach(function (e) { if (e.cost) s[autoYear(e.date, 'cost')] = 1; });
    return Object.keys(s).map(Number).sort(function (a, b) { return b - a; });
  }

  // ------------------------------------------------------------------ shared bits of UI
  function cropName(c) { return c && window.KrishiCrops ? window.KrishiCrops.name(c) : (c || ''); }
  function cropLabel(c) { return c ? (window.KrishiCrops ? window.KrishiCrops.icon(c) + ' ' : '') + cropName(c) : ''; }
  function yearSelect(id, kind, val) {
    var y = thisYear();
    return '<label>' + esc(T('किस फसल साल का?')) + '<select id="' + id + '"><option value="">' + esc(T('तारीख के हिसाब से')) + '</option>' +
      [y, y - 1, y - 2].concat(val && [y, y - 1, y - 2].indexOf(val) < 0 ? [val] : []).map(function (v) { return '<option value="' + v + '"' + (val === v ? ' selected' : '') + '>' + yearName(v) + '</option>'; }).join('') + '</select></label>';
  }
  function dateField(id, v) { return '<label>' + esc(T('तारीख')) + '<input type="date" id="' + id + '" required min="2000-01-01" max="' + U().today() + '" value="' + esc(v || U().today()) + '"></label>'; }
  function input(id, label, v, attrs, wide) { return '<label' + (wide ? ' class="sd-wide"' : '') + '>' + esc(T(label)) + '<input type="text" id="' + id + '" value="' + esc(v == null ? '' : v) + '" ' + attrs + '></label>'; }
  function actions(what, editing) {
    return '<p class="sc-error" id="mf' + what + 'Err" role="alert"></p><div class="sd-actions"><button type="submit" class="btn btn-primary">' + esc(T(editing ? 'बदलाव सहेजें' : 'लिखें')) + '</button>' +
      '<button type="button" class="btn btn-secondary" onclick="KrishiMyFarm.close(\'' + what + '\')">' + esc(T('रद्द करें')) + '</button></div>';
  }
  function rowActions(what, id) {
    return '<div class="sd-row-actions"><button type="button" onclick="KrishiMyFarm.edit(\'' + what + '\',\'' + esc(id) + '\')"><i class="fa-solid fa-pen"></i> ' + esc(T('बदलें')) + '</button>' +
      '<button type="button" onclick="KrishiMyFarm.remove(\'' + what + '\',\'' + esc(id) + '\')"><i class="fa-solid fa-trash"></i> ' + esc(T('हटाएं')) + '</button></div>';
  }
  function more(what, n) { return n > 8 ? '<button type="button" class="al-link sd-more" onclick="KrishiMyFarm.toggleAll(\'' + what + '\')">' + esc(T(all[what] ? 'कम दिखाएं' : 'सभी देखें')) + ' (' + n + ')</button>' : ''; }
  function head(title, btn, what) {
    return '<div class="eco-card-header"><h5>' + esc(T(title)) + '</h5>' + (form[what] ? '' : '<button type="button" class="hm-edit" onclick="KrishiMyFarm.add(\'' + what + '\')">+ ' + esc(T(btn)) + '</button>') + '</div>';
  }
  function note(t) { return '<p class="sc-note">' + esc(T(t)) + '</p>'; }

  // ------------------------------------------------------------------ account strip
  // A redraw (backup finished, language changed) must not wipe an email or code being typed
  function paintAccount(acc) {
    var old = acc.querySelector('.mf-mail input'), typed = old && old.value, focused = old && document.activeElement === old;
    acc.innerHTML = accountHtml();
    var now = old && document.getElementById(old.id);
    if (now) { now.value = typed; if (focused) now.focus(); }
  }
  function accountHtml() {
    var s = session();
    if (!s) {
      return '<div class="mf-acc"><div><b>' + esc(T('अपना खाता बनाएं')) + '</b><p>' + esc(T('फ़ोन बदले या खोए, तो भी खर्च और उपज का हिसाब वापस मिलेगा। खाता मुफ़्त है और ज़रूरी नहीं।')) + '</p></div>' +
        '<div class="mf-acc-btns"><button type="button" class="btn btn-primary" onclick="KrishiMyFarm.signUp()">' + esc(T('खाता बनाएं')) + '</button>' +
        '<button type="button" class="btn btn-secondary" onclick="KrishiMyFarm.signIn()">' + esc(T('लॉगिन करें')) + '</button></div></div>';
    }
    var u = s.user || {}, st = window.KrishiBackup ? window.KrishiBackup.status() : 'local';
    var line = st === 'done' ? 'खर्च और उपज का बैकअप हो गया है।' : st === 'local' ? 'यह लॉगिन केवल इस फ़ोन पर है। बैकअप के लिए इंटरनेट चालू करके फिर से लॉगिन करें।' : 'बैकअप बाकी है। इंटरनेट मिलते ही अपने आप होगा।';
    return '<div class="mf-acc"><div><b data-no-i18n>' + esc(u.name || u.mobileMasked || T('किसान मित्र')) + '</b><p>' + esc(T(line)) + '</p></div>' +
      '<div class="mf-acc-btns"><button type="button" class="btn btn-secondary" onclick="switchView(\'viewAuth\')">' + esc(T('खाता और खेत')) + '</button>' +
      (st === 'local' || u.email || mailSaved(u.uid) ? '' : '<button type="button" class="btn btn-secondary" onclick="KrishiMyFarm.mail()">' + esc(T('ईमेल जोड़ें')) + '</button>') + '</div>' + mailHtml() + '</div>';
  }

  // Account made with a mobile number only: an email lets the farmer get a code when the MPIN is forgotten
  var mail = null; // { step, to, msg, bad, busy }
  function mailSaved(uid) { try { return localStorage.getItem('mridak_mail_' + uid) === '1'; } catch (e) { return false; } }
  function mailHtml() {
    if (!mail || !session()) { mail = null; return ''; }
    var msg = mail.msg ? '<p class="mf-mail-msg' + (mail.bad ? ' bad' : '') + '" role="status">' + esc(T(mail.msg)) + '</p>' : '', off = mail.busy ? ' disabled' : '';
    if (mail.step === 'done') return '<div class="mf-mail">' + msg + '</div>';
    if (mail.step === 'code') return '<div class="mf-mail"><label for="mfMailCode"><span data-no-i18n>' + esc(mail.to) + '</span> ' + esc(T('पर आया 6 अंकों का कोड')) + '</label><input id="mfMailCode" class="form-control" inputmode="numeric" maxlength="6" autocomplete="one-time-code">' +
      '<button type="button" class="btn btn-primary"' + off + ' onclick="KrishiMyFarm.mailVerify()">' + esc(T('ईमेल जोड़ें')) + '</button><button type="button" class="al-link" onclick="KrishiMyFarm.mail()">' + esc(T('ईमेल बदलें')) + '</button>' + msg + '</div>';
    return '<div class="mf-mail"><label for="mfMailTo">' + esc(T('ईमेल लिखें। MPIN भूल गए तो कोड इसी पर आएगा।')) + '</label><input id="mfMailTo" class="form-control" type="email" inputmode="email" autocomplete="email" maxlength="120" placeholder="naam@gmail.com" value="' + esc(mail.to || '') + '">' +
      '<button type="button" class="btn btn-primary"' + off + ' onclick="KrishiMyFarm.mailSend()">' + esc(T('कोड भेजें')) + '</button>' + msg + '</div>';
  }
  function mailGo(action, body, next, after) {
    mail.busy = true; mail.msg = ''; render();
    window.KrishiBackup.call(action, body).then(function () { if (after) after(); mail = next; render(); }, function (e) {
      if (!mail) return;
      mail.busy = false; mail.bad = true;
      mail.msg = e && e.code && e.code !== 'NO_TOKEN' ? window.KrishiAuth.errText(e) : 'इंटरनेट देखकर फिर कोशिश करें।'; render();
    });
  }
  function openMail() { mail = { step: 'to', to: (mail && mail.to) || '' }; render(); var i = document.getElementById('mfMailTo'); if (i) i.focus(); }
  function mailSend() {
    if (!mail || mail.busy) return;
    var to = document.getElementById('mfMailTo').value.trim().toLowerCase();
    mail.to = to;
    if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(to)) { mail.msg = 'ईमेल पता सही नहीं है।'; mail.bad = true; render(); return; }
    mailGo('mail-add-send', { email: to }, { step: 'code', to: to });
  }
  function mailVerify() {
    if (!mail || mail.busy) return;
    var code = document.getElementById('mfMailCode').value.replace(/\D/g, ''), id = session().user.uid;
    if (code.length !== 6) { mail.msg = 'कृपया ईमेल में आया 6 अंकों का कोड डालें।'; mail.bad = true; render(); return; }
    mailGo('mail-add-verify', { email: mail.to, code: code }, { step: 'done', msg: 'ईमेल जुड़ गया। MPIN भूल गए तो कोड इसी पर आएगा।' }, function () { try { localStorage.setItem('mridak_mail_' + id, '1'); } catch (e) {} });
  }

  // ------------------------------------------------------------------ हिसाब
  function sumHtml() {
    var ys = years();
    if (ys.indexOf(year) < 0) year = ys[0];
    var s = summary(year), rem = window.KrishiSprayDiary.remindersHtml();
    var net = s.income - s.cost, codes = Object.keys(s.crops);
    var html = (rem ? rem + '<button type="button" class="al-link" onclick="openDiaryTab(\'spray\')">' + esc(T('डायरी खोलें')) + '</button>' : '') +
      '<label class="mf-year">' + esc(T('फसल साल (जून से मई)')) + '<select onchange="KrishiMyFarm.setYear(this.value)">' + ys.map(function (y) { return '<option value="' + y + '"' + (y === year ? ' selected' : '') + '>' + yearName(y) + '</option>'; }).join('') + '</select></label>';
    if (!s.any) {
      html += '<p class="sc-text">' + esc(T('इस साल का हिसाब अभी खाली है। खर्च, कटाई और बिक्री लिखते जाएं, बचत अपने आप निकलेगी।')) + '</p>';
    } else {
      html += '<div class="mf-totals"><div><span>' + esc(T('कुल खर्च')) + '</span><b>' + inr(s.cost) + '</b></div><div><span>' + esc(T('बिक्री से मिले')) + '</span><b>' + (s.sales ? inr(s.income) : '—') + '</b></div></div>' +
        (s.sales && s.cost ? '<div class="mf-net ' + (net < 0 ? 'loss' : 'gain') + '"><span>' + esc(T(net < 0 ? 'अभी तक घाटा' : 'अभी तक बचत')) + '</span><b>' + inr(Math.abs(net)) + '</b></div>'
          : note(s.sales ? 'इस साल का खर्च भी लिखें, तभी असली बचत दिखेगी।' : 'बिक्री लिखने पर बचत या घाटा दिखेगा।'));
      if (s.saved) html += '<p class="sc-note">' + esc(T('आपकी लिखी बचत')) + ': <b>' + inr(s.saved) + '</b>. ' + esc(T('यह ऊपर के जोड़ में शामिल नहीं है।')) + '</p>';
    }
    html += '<div class="sc-actions"><button type="button" class="btn btn-primary" onclick="KrishiMyFarm.add(\'cost\')">+ ' + esc(T('खर्च')) + '</button>' +
      '<button type="button" class="btn btn-primary" onclick="KrishiMyFarm.add(\'yield\',\'harvest\')">+ ' + esc(T('कटाई')) + '</button>' +
      '<button type="button" class="btn btn-primary" onclick="KrishiMyFarm.add(\'yield\',\'sale\')">+ ' + esc(T('बिक्री')) + '</button></div>';
    if (codes.length) {
      html += '<h5 class="mf-h">' + esc(T('फसल के हिसाब से')) + '</h5>' + codes.sort(function (a, b) { return (s.crops[b].income + s.crops[b].cost) - (s.crops[a].income + s.crops[a].cost); }).map(function (c) { return cropHtml(s.crops[c]); }).join('');
      if (s.shared) html += '<p class="sc-note">' + esc(T('बिना फसल चुने लिखा खर्च')) + ': <b>' + inr(s.shared) + '</b>. ' + esc(T('यह किसी एक फसल में नहीं जोड़ा गया।')) + '</p>';
    }
    var cats = Object.keys(s.cats).sort(function (a, b) { return s.cats[b] - s.cats[a]; });
    if (cats.length) {
      html += '<h5 class="mf-h">' + esc(T('पैसा कहाँ लगा')) + '</h5><ul class="mf-cats">' + cats.map(function (c) {
        return '<li><span' + (CATS.indexOf(c) < 0 ? ' data-no-i18n' : '') + '>' + esc(T(c)) + '</span><b>' + inr(s.cats[c]) + '</b><i style="width:' + Math.max(2, Math.round(s.cats[c] / s.cost * 100)) + '%"></i></li>';
      }).join('') + '</ul>';
      if (s.spray) html += '<p class="sc-note">' + esc(T('इसमें छिड़काव डायरी में लिखा खर्च भी है')) + ': <b>' + inr(s.spray) + '</b></p>';
    }
    if (s.any) html += '<div class="sd-foot"><button type="button" class="al-link" onclick="KrishiMyFarm.share()"><i class="fa-solid fa-share-nodes"></i> ' + esc(T('हिसाब भेजें')) + '</button></div>';
    html += '<details class="mf-data"><summary>' + esc(T('मेरा डेटा')) + '</summary><div class="sc-actions"><button type="button" class="btn btn-secondary" onclick="KrishiB2C.exportMyFarmData()">' + esc(T('डेटा डाउनलोड')) + '</button>' +
      '<button type="button" class="btn btn-secondary mf-danger" onclick="KrishiB2C.deleteAllMyLocalData()">' + esc(T('इस फ़ोन से डेटा हटाएं')) + '</button></div></details>';
    return html;
  }
  function cropHtml(c) {
    var lines = [];
    function li(k, v) { lines.push('<li><span>' + esc(T(k)) + '</span><b>' + v + '</b></li>'); }
    var q = c.hKg / 100, perKg = c.hKg > 0 && c.hKg < 100;
    if (c.hKg) li('उपज', perKg ? n2(c.hKg) + ' ' + esc(T('किलो')) : n2(q) + ' ' + esc(T('क्विंटल')));
    if (c.hNos) li('उपज (नग)', n2(c.hNos));
    if (c.hKg && c.area) li('प्रति एकड़ उपज', n2(q / c.area) + ' ' + esc(T('क्विंटल')));
    if (c.cost) li('खर्च', inr(c.cost));
    if (c.sales) li('बिक्री से मिले', inr(c.income));
    if (c.sales && c.cost) li(c.income < c.cost ? 'अभी तक घाटा' : 'अभी तक बचत', inr(Math.abs(c.income - c.cost)));
    if (c.sales && c.sKg) li('औसत भाव मिला (प्रति क्विंटल)', c.sNos ? '—' : inr(c.income / (c.sKg / 100)));
    if (c.cost && q >= 1) li('एक क्विंटल पर लागत', inr(c.cost / q));
    if (c.hKg && c.hKg > c.sKg) li('बिकना बाकी', n2((c.hKg - c.sKg) / 100) + ' ' + esc(T('क्विंटल')));
    var over = (c.hKg && c.sKg > c.hKg * 1.001) || (c.hNos && c.sNos > c.hNos);
    return '<article class="sc-row mf-crop"><div class="sc-name">' + esc(cropLabel(c.code)) + '</div><ul>' + lines.join('') + '</ul>' +
      (over ? '<p class="sc-error">' + esc(T('बिक्री, लिखी हुई उपज से ज़्यादा है। कोई कटाई लिखना रह गई हो तो जोड़ें।')) + '</p>' : '') + '</article>';
  }

  // ------------------------------------------------------------------ खर्च
  function costForm() {
    var e = form.cost, edit = !!e.id, cat = e.categoryHi || '';
    var own = cat && CATS.indexOf(cat) < 0;
    return '<form class="sd-form" onsubmit="KrishiMyFarm.saveCost(event)" novalidate><div class="sd-grid">' +
      dateField('mfcDate', e.date) +
      input('mfcAmt', 'रकम (₹)', e.amountInr, 'inputmode="decimal" maxlength="12" required placeholder="850"') +
      '<label>' + esc(T('किस काम का')) + '<select id="mfcCat">' + (own ? '<option value="' + esc(cat) + '" selected data-no-i18n>' + esc(cat) + '</option>' : '') + CATS.map(function (c) { return '<option value="' + esc(c) + '"' + (c === cat ? ' selected' : '') + '>' + esc(T(c)) + '</option>'; }).join('') + '</select></label>' +
      '<label>' + esc(T('फसल')) + '<select id="mfcCrop"><option value="">' + esc(T('पूरे खेत का')) + '</option>' + window.KrishiSprayDiary.cropOptions(edit ? e.crop || '' : null) + '</select></label>' +
      input('mfcNote', 'नोट', e.noteHi, 'maxlength="140"', true) + yearSelect('mfcYr', 'cost', e.yr) + '</div>' +
      note('छिड़काव डायरी में लिखा खर्च अपने आप जुड़ता है। उसे यहाँ दोबारा न लिखें।') + actions('cost', edit) + '</form>';
  }
  function costHtml() {
    var list = costs(), shown = all.cost ? list : list.slice(0, 8);
    return head('खेती का खर्च', 'नया खर्च', 'cost') + (form.cost ? costForm() : '') +
      (list.length ? shown.map(function (e) {
        var sav = e.type === 'SAVING';
        return '<article class="sd-entry"><div class="sd-b"><div class="sd-top"><b' + (CATS.indexOf(e.categoryHi) < 0 ? ' data-no-i18n' : '') + '>' + esc(T(e.categoryHi || 'अन्य')) + (sav ? ' (' + esc(T('बचत')) + ')' : '') + '</b><strong>' + inr(Number(e.amountInr) || 0) + '</strong></div>' +
          '<p>' + [esc(longDate(e.date)), e.crop ? esc(cropLabel(e.crop)) : ''].filter(Boolean).join(' • ') + '</p>' + (e.noteHi ? '<small data-no-i18n>' + esc(e.noteHi) + '</small>' : '') + rowActions('cost', e.id) + '</div></article>';
      }).join('') + more('cost', list.length) : form.cost ? '' : '<p class="sc-text">' + esc(T('अभी कोई खर्च नहीं लिखा। बीज, खाद, मज़दूरी का पहला खर्च लिखें।')) + '</p>');
  }
  function longDate(d) { try { return new Date(d.slice(0, 10) + 'T00:00:00+05:30').toLocaleDateString(window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }); } catch (e) { return d.slice(0, 10); } }

  function bad(what, msg, id) {
    var el = $('mf' + what + 'Err'); if (el) el.textContent = T(msg);
    var f = $(id); if (f) f.focus();
    return false;
  }
  function goodDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '2000-01-01' && v <= U().today(); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function put(prefix, e) {
    var list = load(prefix).filter(function (x) { return x.id !== e.id; });
    e.at = Date.now(); // the newer copy wins when two phones meet
    list.push(e);
    return store(prefix, list);
  }

  function saveCost(ev) {
    ev.preventDefault();
    if (!form.cost) return; // second tap
    var was = form.cost, amt = U().num($('mfcAmt').value, MAX_INR), date = $('mfcDate').value;
    if (!goodDate(date)) return bad('cost', 'सही तारीख चुनें। आने वाली तारीख नहीं चलेगी।', 'mfcDate');
    if (!(amt > 0)) return bad('cost', 'रकम अंकों में लिखें, जैसे 1500। सीमा 1 करोड़ रुपये।', 'mfcAmt');
    var e = { id: was.id || newId('e'), date: date, type: was.type === 'SAVING' ? 'SAVING' : 'EXPENSE', categoryHi: U().txt($('mfcCat').value, 100), amountInr: amt, noteHi: U().txt($('mfcNote').value, 140) };
    if ($('mfcCrop').value) e.crop = $('mfcCrop').value;
    if ($('mfcYr').value) e.yr = Number($('mfcYr').value);
    if (!put(EXP, e)) return;
    track(was.id ? 'farm_cost_edited' : 'farm_cost_added', { crop: e.crop || '' });
    form.cost = null; year = yearOf(e, 'cost'); saved();
  }

  // ------------------------------------------------------------------ उपज व बिक्री
  function yieldForm() {
    var e = form.yield, edit = !!e.id, sale = e.kind === 'sale';
    var area = e.area, ctx = {};
    if (!edit && !sale) { try { ctx = window.getFarmerContext(); if (ctx.farmSet && (ctx.crops || []).length === 1) area = ctx.areaAcres; } catch (x) {} }
    return '<form class="sd-form" onsubmit="KrishiMyFarm.saveYield(event)" novalidate><div class="sd-kinds" role="group">' +
      [['harvest', 'कटाई / तुड़ाई'], ['sale', 'बिक्री']].map(function (k) {
        return '<label class="sd-kind"><input type="radio" name="mfyKind" value="' + k[0] + '"' + (e.kind === k[0] ? ' checked' : '') + (edit ? ' disabled' : '') + ' onchange="KrishiMyFarm.add(\'yield\',this.value)"><span>' + esc(T(k[1])) + '</span></label>';
      }).join('') + '</div><div class="sd-grid">' + dateField('mfyDate', e.date) +
      '<label>' + esc(T('फसल')) + '<select id="mfyCrop" required><option value="">' + esc(T('फसल चुनें')) + '</option>' + window.KrishiSprayDiary.cropOptions(edit ? e.crop : null) + '</select></label>' +
      input('mfyQty', sale ? 'कितना बेचा' : 'कितनी उपज मिली', e.qty, 'inputmode="decimal" maxlength="10" required placeholder="18.5"' + (sale ? ' oninput="KrishiMyFarm.calc(this)"' : '')) +
      '<label>' + esc(T('इकाई')) + '<select id="mfyUnit"' + (sale ? ' onchange="KrishiMyFarm.calc(this)"' : '') + '>' + Object.keys(UNITS).map(function (u) { return '<option value="' + u + '"' + ((e.unit || 'q') === u ? ' selected' : '') + '>' + esc(T(UNITS[u].hi)) + '</option>'; }).join('') + '</select></label>' +
      (sale
        ? input('mfyRate', 'भाव (₹ प्रति क्विंटल या नग)', edit ? rateOf(e) : '', 'inputmode="decimal" maxlength="10" placeholder="2425" oninput="KrishiMyFarm.calc(this)"') +
          input('mfyAmt', 'हाथ में मिले (₹)', e.amount, 'inputmode="decimal" maxlength="12" required oninput="KrishiMyFarm.calc(this)"') +
          input('mfyBuyer', 'कहाँ / किसे बेचा', e.buyer, 'maxlength="60"', true)
        : input('mfyArea', 'कितने एकड़ से', area, 'inputmode="decimal" maxlength="6" placeholder="2.5"')) +
      (sale ? '' : yearSelect('mfyYr', 'yield', e.yr)) + input('mfyNote', 'नोट', e.note, 'maxlength="140"', true) + (sale ? yearSelect('mfyYr', 'yield', e.yr) : '') + '</div>' +
      (sale ? note('भाव लिखेंगे तो रकम अपने आप भरेगी। तुलाई या आढ़त कटी हो तो मिली हुई रकम लिखें।') : note('एक ही खेत की कई तुड़ाई हो तो हर बार वही एकड़ लिखें।')) + actions('yield', edit) + '</form>';
  }
  function per(unit) { return unit === 'nos' ? 1 : UNITS[unit].kg / 100; } // → quintals (or pieces)
  function rateOf(e) { var q = e.qty * per(e.unit); return q > 0 ? Number((e.amount / q).toFixed(2)) : ''; }
  var lastTyped = 'rate';
  // Rate fills the amount; an amount typed by the farmer (after deductions) is kept and gives the real rate
  function calc(el) {
    var q = U().num($('mfyQty').value, MAX_QTY), unit = $('mfyUnit').value;
    if (el.id === 'mfyRate') lastTyped = 'rate'; else if (el.id === 'mfyAmt') lastTyped = 'amt';
    if (!(q > 0)) return;
    var r = U().num($('mfyRate').value, MAX_INR), a = U().num($('mfyAmt').value, MAX_INR);
    if (lastTyped === 'rate') { if (r > 0) $('mfyAmt').value = Math.round(q * per(unit) * r); }
    else if (a > 0) $('mfyRate').value = Number((a / (q * per(unit))).toFixed(2));
  }
  function saveYield(ev) {
    ev.preventDefault();
    if (!form.yield) return;
    var was = form.yield, sale = was.kind === 'sale', date = $('mfyDate').value, qty = U().num($('mfyQty').value, MAX_QTY);
    if (!goodDate(date)) return bad('yield', 'सही तारीख चुनें। आने वाली तारीख नहीं चलेगी।', 'mfyDate');
    if (!$('mfyCrop').value) return bad('yield', 'फसल चुनें।', 'mfyCrop');
    if (!(qty > 0)) return bad('yield', 'मात्रा अंकों में लिखें, जैसे 18.5', 'mfyQty');
    var e = { id: was.id || newId('y'), kind: was.kind, date: date, crop: $('mfyCrop').value, qty: qty, unit: $('mfyUnit').value, note: U().txt($('mfyNote').value, 140) };
    if (sale) {
      var amt = U().num($('mfyAmt').value, MAX_INR);
      if (!(amt > 0)) return bad('yield', 'रकम अंकों में लिखें, जैसे 1500। सीमा 1 करोड़ रुपये।', 'mfyAmt');
      e.amount = amt; e.buyer = U().txt($('mfyBuyer').value, 60);
    } else {
      var area = U().num($('mfyArea').value, 10000);
      if (area !== null && !(area > 0)) return bad('yield', 'एकड़ अंकों में लिखें, जैसे 2.5', 'mfyArea');
      if (area) e.area = area;
    }
    e.yr = Number($('mfyYr').value) || (sale ? saleYear(e.crop, date) : 0);
    if (!e.yr) delete e.yr;
    if (!put(YLD, e)) return;
    track(was.id ? 'farm_yield_edited' : 'farm_yield_added', { kind: e.kind, crop: e.crop });
    form.yield = null; year = yearOf(e, 'yield'); saved();
  }
  function yieldHtml() {
    var list = yields(), shown = all.yield ? list : list.slice(0, 8);
    return head('उपज और बिक्री', 'नया लिखें', 'yield') + (form.yield ? yieldForm() : '') +
      (list.length ? shown.map(function (e) {
        var sale = e.kind === 'sale', u = UNITS[e.unit] || UNITS.q, r = sale && rateOf(e);
        return '<article class="sd-entry"><div class="sd-b"><div class="sd-top"><b>' + esc(cropLabel(e.crop)) + ' <span class="sd-tag ' + (sale ? 'done' : 'wait') + '">' + esc(T(sale ? 'बिक्री' : 'कटाई')) + '</span></b><strong>' + (sale ? inr(e.amount) : n2(e.qty) + ' ' + esc(T(u.hi))) + '</strong></div>' +
          '<p>' + [esc(longDate(e.date)), sale ? n2(e.qty) + ' ' + esc(T(u.hi)) : '', r ? inr(r) + ' ' + esc(T(e.unit === 'nos' ? 'प्रति नग' : 'प्रति क्विंटल')) : '', e.area ? n2(e.area) + ' ' + esc(T('एकड़')) : ''].filter(Boolean).join(' • ') + '</p>' +
          (e.buyer || e.note ? '<small data-no-i18n>' + esc([e.buyer, e.note].filter(Boolean).join(' • ')) + '</small>' : '') + rowActions('yield', e.id) + '</div></article>';
      }).join('') + more('yield', list.length) : form.yield ? '' : '<p class="sc-text">' + esc(T('अभी कोई कटाई या बिक्री नहीं लिखी। कटाई के बाद उपज और बेचने पर रकम लिखें।')) + '</p>');
  }

  // ------------------------------------------------------------------ actions
  function add(what, kind) {
    if (what === 'yield') {
      var typed = $('mfyQty') && form.yield && !form.yield.id ? { date: $('mfyDate').value, qty: $('mfyQty').value, crop: $('mfyCrop').value, unit: $('mfyUnit').value } : null; // harvest ⇄ sale keeps what was typed
      form.yield = { kind: kind === 'sale' ? 'sale' : 'harvest' }; lastTyped = 'rate';
      window.openDiaryTab('yield');
      if (typed) { $('mfyDate').value = typed.date; $('mfyQty').value = typed.qty; $('mfyCrop').value = typed.crop; $('mfyUnit').value = typed.unit; }
    } else { form.cost = {}; window.openDiaryTab('cost'); }
    toForm();
  }
  function edit(what, id) {
    form[what] = (what === 'cost' ? costs() : yields()).filter(function (e) { return e.id === id; })[0] || null;
    lastTyped = 'amt'; render(); toForm();
  }
  function remove(what, id) {
    if (!window.confirm(T('यह लिखा हुआ हिसाब हटाएं?'))) return;
    var p = what === 'cost' ? EXP : YLD;
    if (!store(p, load(p).filter(function (e) { return e.id !== id; }))) return;
    if (window.KrishiBackup) window.KrishiBackup.forget(id);
    if (form[what] && form[what].id === id) form[what] = null;
    render();
  }
  function saved() {
    render();
    window.KrishiB2C.showToast(T('लिख लिया गया।'));
    var t = document.querySelector('#viewDiary .diary-tabs'); if (t) t.scrollIntoView({ block: 'start' });
  }
  function toForm() { setTimeout(function () { var f = document.querySelector('#myFarmPane .sd-form'); if (f) f.scrollIntoView({ block: 'start' }); }, 80); }
  function back() { if (typeof pendingProtectedView !== 'undefined') pendingProtectedView = 'viewDiary'; } // after signing in, return here
  function share() {
    var s = summary(year), L = [T('मेरी खेती का हिसाब') + ' ' + yearName(year), T('कुल खर्च') + ': ' + inr(s.cost)];
    if (s.sales) L.push(T('बिक्री से मिले') + ': ' + inr(s.income));
    if (s.sales && s.cost) L.push(T(s.income < s.cost ? 'अभी तक घाटा' : 'अभी तक बचत') + ': ' + inr(Math.abs(s.income - s.cost)));
    Object.keys(s.crops).forEach(function (k) {
      var c = s.crops[k];
      L.push(cropName(k) + ': ' + [c.hKg ? T('उपज') + ' ' + n2(c.hKg / 100) + ' ' + T('क्विंटल') : '', c.cost ? T('खर्च') + ' ' + inr(c.cost) : '', c.sales ? T('बिक्री') + ' ' + inr(c.income) : ''].filter(Boolean).join(', '));
    });
    var text = L.join('\n');
    track('farm_summary_shared', {});
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { window.KrishiB2C.showToast(T('हिसाब कॉपी हो गया। WhatsApp में चिपकाएं।')); }, function () { window.alert(text); });
  }

  function setTab(t) { tab = t; render(); }
  function render() {
    var pane = $('myFarmPane'), acc = $('myFarmAccount');
    if (!pane || !acc) return;
    if (owner !== uid()) { owner = uid(); form.cost = form.yield = null; year = null; } // signed in or out: never carry one farmer's form to another
    paintAccount(acc);
    pane.hidden = tab === 'spray';
    if (tab === 'spray') return;
    if (tab === 'fpo') { window.KrishiFpo.render(pane); return; }
    pane.innerHTML = tab === 'cost' ? costHtml() : tab === 'yield' ? yieldHtml() : sumHtml();
  }
  // Re-drawing must not wipe a half-filled form (language files and backups arrive at any moment)
  function refresh() { if ($('myFarmPane') && !document.querySelector('#myFarmPane .sd-form') && !(tab === 'fpo' && window.KrishiFpo.busyForm())) render(); else if ($('myFarmAccount')) paintAccount($('myFarmAccount')); }

  window.KrishiMyFarm = {
    mail: openMail, mailSend: mailSend, mailVerify: mailVerify, setTab: setTab, render: render, refresh: refresh, add: add, edit: edit, remove: remove, calc: calc, saveCost: saveCost, saveYield: saveYield, share: share,
    close: function (w) { form[w] = null; render(); }, toggleAll: function (w) { all[w] = !all[w]; render(); }, setYear: function (y) { year = Number(y); render(); },
    signUp: function () { back(); window.KrishiGuest.signUp(); }, signIn: function () { back(); switchView('viewAuth'); },
    summary: summary, autoYear: autoYear
  };
  document.addEventListener('krishi:i18n', refresh);
})();
