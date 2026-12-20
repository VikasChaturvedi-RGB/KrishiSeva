// ============================================================================
// MRIDAK — SPRAY & INPUT DIARY (छिड़काव व खाद डायरी)
// What was sprayed / applied, when, how much and at what cost — on the phone
// only (localStorage), so guests can use it and nothing personal leaves the
// device. Two reminders come out of every entry:
//   • repeat due   — "दोबारा छिड़काव: <date>" (entry.repeatDays)
//   • safe harvest — "कटाई/तुड़ाई <date> के बाद" (entry.waitDays, the label's
//                    waiting period / PHI) — until that date passes
// Reminders appear on the diary card and in the Alerts bell (type 'diary').
// ============================================================================
(function () {
  'use strict';
  var KEY = 'mridak_spray_diary_v1';
  var MAX = 1000;
  var state = { editing: null, prefill: null, showAll: false };

  var KINDS = [
    { id: 'spray', icon: 'fa-spray-can-sparkles', label: 'दवा छिड़काव' },
    { id: 'bio', icon: 'fa-leaf', label: 'जैविक छिड़काव' },
    { id: 'fert', icon: 'fa-sack-xmark', label: 'खाद' },
    { id: 'weed', icon: 'fa-scissors', label: 'खरपतवार नियंत्रण' },
    { id: 'other', icon: 'fa-pen', label: 'अन्य काम' }
  ];
  var KIND = {}; KINDS.forEach(function (k) { KIND[k.id] = k; });
  var UNITS = ['ml/लीटर', 'ग्राम/लीटर', 'ml/एकड़', 'ग्राम/एकड़', 'किलो/एकड़', 'लीटर/एकड़', 'बोरी/एकड़'];

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T(s) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(String(s)) : String(s); }
  function track(n, p) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent(n, p || {}); }
  function today() { return new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10); } // the date in India
  function addDays(iso, n) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + Number(n || 0)); return d.toISOString().slice(0, 10); }
  function diff(a, b) { return Math.round((Date.parse(a) - Date.parse(b)) / 86400000); } // a − b in days
  function fmt(iso) {
    try { return new Date(iso + 'T00:00:00+05:30').toLocaleDateString((window.mridakDateLocale ? window.mridakDateLocale() : 'hi-IN'), { day: 'numeric', month: 'short' }); } catch (e) { return iso; }
  }
  // "1,500" "₹1500" "१५००" "2.5" → number. Blank → null. Anything else → NaN, so the form can say so.
  function num(v, max) {
    var t = String(v == null ? '' : v).replace(/[०-९]/g, function (d) { return '०१२३४५६७८९'.indexOf(d); }).replace(/[₹\s]|rs\.?|रु\.?|रुपये|\/-/gi, '');
    if (!t) return null;
    t = /^\d{1,3}(,\d{2,3})*,\d{3}(\.\d+)?$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
    return /^\d+(\.\d+)?$/.test(t) && Number(t) <= max ? Number(t) : NaN;
  }
  function txt(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001F<>]/g, '').trim().slice(0, n); }

  function read() { try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter(function (e) { return e && e.id && e.date; }) : []; } catch (e) { return []; } }
  function write(list) {
    if (list.length > MAX) { window.alert(T('डायरी भर गई है। नया लिखने से पहले कुछ पुराने काम हटाएं।')); return false; }
    list.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0); });
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { window.alert(T('फ़ोन में जगह नहीं बची, इसलिए डायरी सहेजी नहीं गई। पुरानी फोटो या ऐप हटाकर फिर कोशिश करें।')); return false; }
    if (window.KrishiAlerts) window.KrishiAlerts.refresh();
    return true;
  }

  function farmerCrops() {
    var p = window.KrishiPersona ? window.KrishiPersona.profile() : null;
    var ctx = {}; try { ctx = window.getFarmerContext ? window.getFarmerContext() : {}; } catch (e) {}
    return ((p && p.crops) || (ctx.crops || [ctx.crop])).filter(Boolean);
  }
  function cropName(c) { return c && window.KrishiCrops ? window.KrishiCrops.name(c) : (c || ''); }
  function cropIcon(c) { return c && window.KrishiCrops ? window.KrishiCrops.icon(c) : '🌱'; }

  // ------------------------------------------------------------------ reminders
  function remindersFor(e, t) {
    var out = [];
    if (e.repeatDays && !e.repeatDone) {
      var due = addDays(e.date, e.repeatDays), d = diff(due, t);
      if (d <= 3 && d >= -7) out.push({ kind: 'repeat', date: due, days: d, entry: e });
    }
    if (e.waitDays) {
      var safe = addDays(e.date, e.waitDays), s = diff(safe, t);
      if (s > 0) out.push({ kind: 'harvest', date: safe, days: s, entry: e });
    }
    return out;
  }
  function reminders() {
    var t = today();
    var all = read().reduce(function (acc, e) { return acc.concat(remindersFor(e, t)); }, []);
    // Harvest: only the latest safe date per crop matters (a newer spray pushes it later)
    var latest = {};
    all.forEach(function (r) { if (r.kind === 'harvest') { var k = r.entry.crop || '-'; if (!latest[k] || r.date > latest[k].date) latest[k] = r; } });
    return all.filter(function (r) { return r.kind !== 'harvest' || latest[r.entry.crop || '-'] === r; })
      .sort(function (a, b) { return a.days - b.days; });
  }
  function reminderText(r) {
    var e = r.entry, what = (e.product || T(KIND[e.kind] ? KIND[e.kind].label : '')) + (e.crop ? ' • ' + cropName(e.crop) : '');
    if (r.kind === 'repeat') {
      var when = r.days < 0 ? T('दिन से बाकी') : r.days === 0 ? T('आज') : r.days === 1 ? T('कल') : fmt(r.date);
      return { title: T('दोबारा छिड़काव') + ': ' + (r.days < 0 ? (-r.days) + ' ' + when : when), body: what };
    }
    return { title: T('कटाई/तुड़ाई') + ' ' + fmt(r.date) + ' ' + T('के बाद ही करें') + ' (' + r.days + ' ' + T('दिन बाकी') + ')', body: what + ' — ' + T('दवा का असर खत्म होने का इंतज़ार') };
  }

  // Alerts bell items
  function alertItems() {
    return reminders().map(function (r) {
      var t = reminderText(r), e = r.entry;
      return {
        id: 'diary-' + e.id + '-' + r.kind + '-' + r.date, type: 'diary', sev: r.kind === 'repeat' && r.days <= 0 ? 'high' : 'medium',
        date: today(), crops: e.crop ? [e.crop] : [], titleHi: t.title, bodyHi: t.body, view: 'viewDiary'
      };
    });
  }

  // ------------------------------------------------------------------ UI
  // The farmer's own crops first, then the whole list. sel: crop code, '' = none, null = the farmer's only crop
  function cropOptions(sel) {
    var crops = farmerCrops();
    if (sel === null) sel = crops.length === 1 ? crops[0] : '';
    if (sel && crops.indexOf(sel) < 0) crops = [sel].concat(crops);
    return crops.map(function (c) { return '<option value="' + esc(c) + '"' + (sel === c ? ' selected' : '') + '>' + cropIcon(c) + ' ' + esc(cropName(c)) + '</option>'; }).join('') +
      (window.KrishiCrops && window.KrishiCrops.optionsHtml ? window.KrishiCrops.optionsHtml(null, crops.reduce(function (m, c) { m[c] = 1; return m; }, {})) : '');
  }
  function formHtml() {
    var e = state.editing || state.prefill || {};
    var cropOpts = cropOptions(state.editing ? e.crop || '' : (e.crop || farmerCrops()[0]));
    return '<form class="sd-form" onsubmit="KrishiSprayDiary.save(event)">' +
      '<div class="sd-kinds">' + KINDS.map(function (k) {
        return '<label class="sd-kind"><input type="radio" name="sdKind" value="' + k.id + '"' + ((e.kind || 'spray') === k.id ? ' checked' : '') + '><span><i class="fa-solid ' + k.icon + '"></i> ' + esc(T(k.label)) + '</span></label>';
      }).join('') + '</div>' +
      '<div class="sd-grid">' +
        '<label>' + esc(T('तारीख')) + '<input type="date" id="sdDate" required max="' + addDays(today(), 1) + '" value="' + esc(e.date || today()) + '"></label>' +
        '<label>' + esc(T('फसल')) + '<select id="sdCrop"><option value="">—</option>' + cropOpts + '</select></label>' +
        '<label class="sd-wide">' + esc(T('दवा / खाद का नाम')) + '<input type="text" id="sdProduct" maxlength="80" required placeholder="' + esc(T('जैसे: नीम तेल, यूरिया, डब्बे पर लिखा नाम')) + '" value="' + esc(e.product || '') + '"></label>' +
        '<label class="sd-wide">' + esc(T('किसलिए')) + '<input type="text" id="sdPurpose" maxlength="80" placeholder="' + esc(T('जैसे: रतुआ रोग, इल्ली, बढ़वार')) + '" value="' + esc(e.purpose || '') + '"></label>' +
        '<label>' + esc(T('मात्रा')) + '<span class="sd-dose"><input type="text" inputmode="decimal" id="sdDose" maxlength="10" value="' + esc(e.dose || '') + '"><select id="sdUnit">' + UNITS.map(function (u) { return '<option' + (e.unit === u ? ' selected' : '') + '>' + esc(T(u)) + '</option>'; }).join('') + '</select></span></label>' +
        '<label>' + esc(T('रकबा (एकड़)')) + '<input type="text" inputmode="decimal" id="sdArea" maxlength="6" value="' + esc(e.area == null ? '' : e.area) + '"></label>' +
        '<label>' + esc(T('खर्च (₹)')) + '<input type="text" inputmode="numeric" id="sdCost" maxlength="7" value="' + esc(e.cost == null ? '' : e.cost) + '"></label>' +
        '<label>' + esc(T('दोबारा कितने दिन बाद?')) + '<input type="number" id="sdRepeat" min="0" max="90" placeholder="' + esc(T('ज़रूरत न हो तो खाली')) + '" value="' + esc(e.repeatDays || '') + '"></label>' +
        '<label class="sd-wide">' + esc(T('कटाई से पहले इंतज़ार (दिन)')) + '<input type="number" id="sdWait" min="0" max="120" placeholder="' + esc(T('डब्बे/पर्चे पर लिखा “प्रतीक्षा अवधि”')) + '" value="' + esc(e.waitDays || '') + '"><small>' + esc(T('दवा के लेबल पर लिखी प्रतीक्षा अवधि (PHI) — इतने दिन से पहले फसल न काटें/तोड़ें।')) + '</small></label>' +
        '<label class="sd-wide">' + esc(T('नोट')) + '<input type="text" id="sdNote" maxlength="140" value="' + esc(e.note || '') + '"></label>' +
      '</div>' +
      '<div class="sd-actions"><button type="submit" class="btn btn-primary"><i class="fa-solid fa-floppy-disk"></i> ' + esc(T(state.editing ? 'बदलाव सहेजें' : 'डायरी में लिखें')) + '</button>' +
      '<button type="button" class="btn btn-secondary" onclick="KrishiSprayDiary.closeForm()">' + esc(T('रद्द करें')) + '</button></div>' +
      '<p class="sd-note"><i class="fa-solid fa-triangle-exclamation"></i> ' + esc(T('दवा केवल लेबल पर लिखी मात्रा में डालें; मास्क-दस्ताने पहनें, हवा के रुख के साथ छिड़कें।')) + '</p>' +
    '</form>';
  }

  function entryHtml(e) {
    var k = KIND[e.kind] || KIND.other, t = today();
    var tags = [];
    if (e.repeatDays) {
      var due = addDays(e.date, e.repeatDays);
      tags.push(e.repeatDone ? '<span class="sd-tag done"><i class="fa-solid fa-check"></i> ' + esc(T('दोबारा हो गया')) + '</span>'
        : '<span class="sd-tag' + (diff(due, t) <= 0 ? ' due' : '') + '"><i class="fa-solid fa-rotate"></i> ' + esc(T('दोबारा')) + ': ' + esc(fmt(due)) + '</span>');
    }
    if (e.waitDays) {
      var safe = addDays(e.date, e.waitDays), left = diff(safe, t);
      tags.push('<span class="sd-tag' + (left > 0 ? ' wait' : ' done') + '"><i class="fa-solid fa-wheat-awn"></i> ' + esc(T(left > 0 ? 'कटाई' : 'कटाई सुरक्षित')) + (left > 0 ? ': ' + esc(fmt(safe)) + ' ' + esc(T('के बाद')) : '') + '</span>');
    }
    var dose = e.dose ? e.dose + ' ' + T(e.unit || '') : '';
    return '<article class="sd-entry">' +
      '<span class="sd-ic k-' + esc(e.kind) + '"><i class="fa-solid ' + k.icon + '"></i></span>' +
      '<div class="sd-b"><div class="sd-top"><b>' + esc(e.product || T(k.label)) + '</b><span>' + esc(fmt(e.date)) + '</span></div>' +
      '<p>' + [e.crop ? cropIcon(e.crop) + ' ' + esc(cropName(e.crop)) : '', e.purpose ? esc(e.purpose) : '', dose ? esc(dose) : '', e.area ? esc(e.area) + ' ' + esc(T('एकड़')) : '', e.cost ? '₹' + Number(e.cost).toLocaleString('en-IN') : ''].filter(Boolean).join(' • ') + '</p>' +
      (e.note ? '<small>' + esc(e.note) + '</small>' : '') +
      (tags.length ? '<div class="sd-tags">' + tags.join('') + '</div>' : '') +
      '<div class="sd-row-actions">' +
        (e.repeatDays && !e.repeatDone ? '<button type="button" onclick="KrishiSprayDiary.repeatNow(\'' + esc(e.id) + '\')"><i class="fa-solid fa-rotate"></i> ' + esc(T('दोबारा किया')) + '</button>' : '') +
        '<button type="button" onclick="KrishiSprayDiary.edit(\'' + esc(e.id) + '\')"><i class="fa-solid fa-pen"></i> ' + esc(T('बदलें')) + '</button>' +
        '<button type="button" onclick="KrishiSprayDiary.remove(\'' + esc(e.id) + '\')"><i class="fa-solid fa-trash"></i> ' + esc(T('हटाएं')) + '</button>' +
      '</div></div></article>';
  }

  function summaryHtml(list) {
    var year = today().slice(0, 4), since = addDays(today(), -180);
    var recent = list.filter(function (e) { return e.date >= since; });
    if (!recent.length) return '';
    var cost = recent.reduce(function (s, e) { return s + (Number(e.cost) || 0); }, 0);
    var sprays = recent.filter(function (e) { return e.kind === 'spray' || e.kind === 'bio'; }).length;
    return '<div class="sd-summary"><span><b>' + recent.length + '</b> ' + esc(T('काम')) + '</span><span><b>' + sprays + '</b> ' + esc(T('छिड़काव')) + '</span>' +
      (cost ? '<span><b>₹' + cost.toLocaleString('en-IN') + '</b> ' + esc(T('खर्च')) + '</span>' : '') + '<small>' + esc(T('पिछले 6 महीने')) + '</small></div>';
  }

  function remindersHtml() {
    var rem = reminders();
    return rem.length ? '<div class="sd-reminders">' + rem.slice(0, 4).map(function (r) {
      var t = reminderText(r);
      return '<div class="sd-rem ' + r.kind + (r.kind === 'repeat' && r.days <= 0 ? ' urgent' : '') + '"><i class="fa-solid ' + (r.kind === 'repeat' ? 'fa-bell' : 'fa-hourglass-half') + '"></i><div><b>' + esc(t.title) + '</b><small>' + esc(t.body) + '</small></div></div>';
    }).join('') + '</div>' : '';
  }

  function render() {
    var root = $('sprayDiaryRoot');
    if (!root) return;
    var list = read();
    var formOpen = !!(state.editing || state.prefill || state.formOpen);
    var shown = state.showAll ? list : list.slice(0, 5);
    root.innerHTML =
      '<div class="eco-card-header"><h5><i class="fa-solid fa-book-open text-green"></i> <span>' + esc(T('छिड़काव व खाद डायरी')) + '</span></h5>' +
      (formOpen ? '' : '<button type="button" class="hm-edit" onclick="KrishiSprayDiary.openForm()">+ ' + esc(T('नया लिखें')) + '</button>') + '</div>' +
      remindersHtml() +
      (formOpen ? formHtml() : '') +
      summaryHtml(list) +
      (list.length ? shown.map(entryHtml).join('') +
        (list.length > 5 ? '<button type="button" class="al-link sd-more" onclick="KrishiSprayDiary.toggleAll()">' + esc(T(state.showAll ? 'कम दिखाएं' : 'सभी देखें')) + ' (' + list.length + ')</button>' : '') +
        '<div class="sd-foot"><button type="button" class="al-link" onclick="KrishiSprayDiary.share()"><i class="fa-solid fa-share-nodes"></i> ' + esc(T('डायरी भेजें (KVK/दुकान)')) + '</button></div><p class="sc-note">' + esc(T('छिड़काव डायरी केवल इस फ़ोन में रहती है, खाते के बैकअप में नहीं जाती।')) + '</p>'
        : (formOpen ? '' : '<p class="eco-desc-text">' + esc(T('हर छिड़काव और खाद यहाँ लिखें: कब दोबारा करना है और कटाई कब सुरक्षित है, इसकी याद ऐप दिलाएगा। डायरी केवल आपके फ़ोन में रहती है।')) + '</p>'));
  }

  function val(id) { var el = $(id); return el ? el.value : ''; }
  function save(ev) {
    if (ev) ev.preventDefault();
    var kindEl = document.querySelector('input[name="sdKind"]:checked');
    var date = val('sdDate');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '2000-01-01') { window.alert(T('सही तारीख चुनें।')); return; }
    var product = txt(val('sdProduct'), 80);
    if (!product) { var p = $('sdProduct'); if (p) p.focus(); return; }
    var bad = [['sdArea', 10000], ['sdCost', 10000000], ['sdRepeat', 90], ['sdWait', 120]].filter(function (x) { return num(val(x[0]), x[1]) !== num(val(x[0]), x[1]); })[0]; // NaN
    if (bad) { window.alert(T('यह संख्या समझ नहीं आई। केवल अंक लिखें, जैसे 1500 या 2.5')); $(bad[0]).focus(); return; }
    var list = read();
    var base = state.editing ? list.filter(function (x) { return x.id === state.editing.id; })[0] : null;
    var e = Object.assign(base || { id: 'sd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), createdAt: Date.now() }, {
      kind: kindEl && KIND[kindEl.value] ? kindEl.value : 'spray', date: date, crop: txt(val('sdCrop'), 30) || null,
      product: product, purpose: txt(val('sdPurpose'), 80), dose: txt(val('sdDose'), 10), unit: txt(val('sdUnit'), 20),
      area: num(val('sdArea'), 10000), cost: num(val('sdCost'), 10000000),
      repeatDays: num(val('sdRepeat'), 90) || null, waitDays: num(val('sdWait'), 120) || null, note: txt(val('sdNote'), 140),
      updatedAt: Date.now()
    });
    if (base && base.date !== date) e.repeatDone = false;
    if (!base) list.unshift(e);
    if (!write(list)) return; // the form stays open with what was typed
    track(base ? 'spray_diary_edited' : 'spray_diary_added', { kind: e.kind, crop: e.crop || '', has_repeat: e.repeatDays ? 'yes' : 'no', has_wait: e.waitDays ? 'yes' : 'no', from: state.prefill ? 'diagnosis' : 'diary' });
    state.editing = null; state.prefill = null; state.formOpen = false;
    render();
  }

  var lastRepeat = 0;
  function repeatNow(id) {
    var list = read(), e = list.filter(function (x) { return x.id === id; })[0];
    if (!e || e.repeatDone || Date.now() - lastRepeat < 1200) return; // the new entry's button lands under the finger
    lastRepeat = Date.now();
    e.repeatDone = true;
    // the repeat is a new spray: same product, today's date, same repeat & waiting period
    list.unshift(Object.assign({}, e, { id: 'sd' + Date.now().toString(36), date: today(), repeatDone: false, createdAt: Date.now(), note: '' }));
    if (!write(list)) return;
    render();
    track('spray_diary_repeated', { kind: e.kind });
  }
  function remove(id) {
    if (!window.confirm(T('यह लिखा हुआ काम डायरी से हटाएं?'))) return;
    write(read().filter(function (x) { return x.id !== id; })); render();
  }
  function edit(id) { state.editing = read().filter(function (x) { return x.id === id; })[0] || null; state.prefill = null; render(); scrollToForm(); }
  function openForm() { state.formOpen = true; state.editing = null; render(); scrollToForm(); }
  function closeForm() { state.formOpen = false; state.editing = null; state.prefill = null; render(); }
  function scrollToForm() { setTimeout(function () { var f = document.querySelector('#sprayDiaryRoot .sd-form'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); }

  function share() {
    var lines = read().slice(0, 30).map(function (e) {
      return [e.date, e.crop ? cropName(e.crop) : '', e.product, e.purpose, e.dose ? e.dose + ' ' + T(e.unit || '') : '', e.area ? e.area + ' ' + T('एकड़') : '', e.cost ? '₹' + e.cost : ''].filter(Boolean).join(' | ');
    });
    var text = T('मेरी छिड़काव व खाद डायरी') + ' (' + (window.mridakShareUrl ? window.mridakShareUrl().replace('https://', '') : 'mridak.com') + ')\n' + lines.join('\n');
    track('spray_diary_shared', { entries: lines.length });
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { window.alert(T('डायरी कॉपी हो गई — WhatsApp/SMS में चिपकाएं।')); });
  }

  function open(prefill) {
    state.prefill = prefill || null; state.editing = null; state.formOpen = !!prefill;
    openDiaryTab('spray');
    render();
    if (prefill) scrollToForm();
  }

  // Result screen: "write in diary" with crop + problem filled in
  function offerFromResult(result) {
    var anchor = $('rxOutbreakNote') || $('rxScientificName');
    if (!anchor || !result || !result.local) return;
    var el = $('rxDiaryOffer');
    if (!el) { el = document.createElement('div'); el.id = 'rxDiaryOffer'; el.className = 'rx-diary-offer'; anchor.insertAdjacentElement('afterend', el); }
    var code = result.local.code;
    if (!code || code === 'HEALTHY' || code === 'UNCERTAIN') { el.hidden = true; return; }
    el.hidden = false;
    state.lastResult = { crop: result.crop || null, purpose: txt(String(result.local.nameHi || '').replace(/<[^>]*>/g, ''), 80), kind: /_DEF$/.test(code) ? 'fert' : 'spray' };
    el.innerHTML = '<button type="button" class="btn btn-secondary btn-block" onclick="KrishiSprayDiary.fromLastResult()"><i class="fa-solid fa-book-open"></i> ' + esc(T('इलाज करें तो डायरी में लिखें')) + '</button>';
  }
  function fromLastResult() { open(Object.assign({ date: today() }, state.lastResult || {})); track('spray_diary_from_diagnosis', {}); }

  window.KrishiSprayDiary = {
    render: render, save: save, edit: edit, remove: remove, repeatNow: repeatNow, openForm: openForm, closeForm: closeForm,
    share: share, open: open, offerFromResult: offerFromResult, fromLastResult: fromLastResult, alertItems: alertItems,
    list: read, cropOptions: cropOptions, remindersHtml: remindersHtml, util: { esc: esc, T: T, num: num, txt: txt, today: today },
    reminders: reminders, toggleAll: function () { state.showAll = !state.showAll; render(); }, _remindersFor: remindersFor
  };

  function init() {
    render();
    if (location.hash === '#diary') setTimeout(function () { open(); }, 600);
    document.addEventListener('krishi:i18n', render);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
