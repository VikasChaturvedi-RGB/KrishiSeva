// ============================================================================
// MRIDAK — राज्य गाइड: one state at a time, from the app's own data
// Soils and shortages: soil-zone atlas (ICAR-IISS, NBSS&LUP). Crops, diseases: crop
// almanac (ICAR / state universities). Scheme: the state's own entry in app.js.
// States without a full entry show only what is known about them, and say so.
// ============================================================================
(function () {
  'use strict';
  // Widely documented basics for states the atlas does not cover yet
  var BASIC = {
    'Kerala': ['लाल-लैटेराइट मिट्टी, अम्लीय (pH कम)', 'नारियल, रबर, धान, केला, काली मिर्च, इलायची', 'अम्लीय मिट्टी में चूना मिट्टी की जाँच के अनुसार डालें। भारी बारिश में पानी के निकास की नालियाँ साफ़ रखें।'],
    'Himachal Pradesh': ['पहाड़ी दोमट मिट्टी, ढलान पर कटाव', 'सेब, मक्का, गेहूँ, आलू, मटर, टमाटर', 'ढलान पर मेड़ और सीढ़ीदार खेत से मिट्टी बचाएं। फूल के समय ओले से बचाव की जाली काम आती है।'],
    'Uttarakhand': ['पहाड़ में पतली दोमट, तराई में उपजाऊ जलोढ़', 'धान, गेहूँ, मंडुआ, झंगोरा, आलू, सेब, राजमा', 'पहाड़ में कटाव रोकने की मेड़ और तराई में पानी का निकास ज़रूरी है।'],
    'Jammu and Kashmir': ['घाटी में करेवा और दोमट, जम्मू में जलोढ़', 'सेब, धान, मक्का, गेहूँ, केसर, अखरोट', 'बाग में पाले और ओले की चेतावनी पर नज़र रखें।'],
    'Ladakh': ['ठंडा रेगिस्तान, रेतीली मिट्टी', 'जौ, खुबानी, मटर, आलू', 'पानी कम है, इसलिए टपक सिंचाई और पाले से बचाव ज़रूरी है।'],
    'Goa': ['लैटेराइट मिट्टी, अम्लीय', 'धान, काजू, नारियल, सुपारी, आम', 'अम्लीय मिट्टी में चूना जाँच के अनुसार। तटीय खेत में खारे पानी को मेड़ से रोकें।'],
    'Tripura': ['लाल-पीली मिट्टी, अम्लीय', 'धान, अनानास, रबर, कटहल, आलू', 'ढलान पर कटाव रोकें और भारी बारिश में निकास रखें।'],
    'Meghalaya': ['लाल दोमट, बहुत अम्लीय', 'धान, आलू, मक्का, अदरक, हल्दी, अनानास', 'अदरक और आलू में जड़ सड़न से बचाव के लिए निकास अच्छा रखें।'],
    'Manipur': ['घाटी में चिकनी दोमट, पहाड़ में लाल मिट्टी', 'धान, मक्का, अनानास, मिर्च, सरसों', 'धान के बाद नमी में दलहन या सरसों ली जा सकती है।'],
    'Mizoram': ['पहाड़ी लाल-पीली मिट्टी, अम्लीय', 'धान, अदरक, हल्दी, संतरा, केला', 'ढलान पर कटाव रोकना सबसे ज़रूरी है।'],
    'Nagaland': ['पहाड़ी अम्लीय मिट्टी', 'धान, मक्का, बाजरा, राजमा, अदरक', 'ढलान पर सीढ़ीदार खेत और ढकाव फसल से मिट्टी बचाएं।'],
    'Arunachal Pradesh': ['पहाड़ी अम्लीय दोमट', 'धान, मक्का, बाजरा, कीवी, संतरा, इलायची', 'भारी बारिश में कटाव और निकास पर ध्यान दें।'],
    'Sikkim': ['पहाड़ी अम्लीय दोमट', 'बड़ी इलायची, मक्का, अदरक, संतरा, कुट्टू', 'पूरा राज्य जैविक खेती करता है, इसलिए रासायनिक दवा और खाद यहाँ नहीं चलती।'],
    'Delhi': ['यमुना की जलोढ़ मिट्टी', 'गेहूँ, सब्ज़ियाँ, फूल, बाजरा', 'भूजल खारा हो तो सिंचाई से पहले पानी की जाँच करवाएं।'],
    'Puducherry': ['तटीय जलोढ़ और लाल मिट्टी', 'धान, गन्ना, मूँगफली, नारियल', 'तटीय खेत में खारेपन की जाँच करवाएं।']
  };
  var picked = '', shown = null;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nameHi(st) { var m = (window.KrishiLocation && window.KrishiLocation.STATE_HI) || {}; return m[st] || st; }
  function season(a) {
    var m = new Date(Date.now() + 5.5 * 3600000).getUTCMonth() + 1, w = a.seasonWindows;
    return ['RABI', 'KHARIF', 'ZAID'].filter(function (s) { return (w[s].growingMonths || []).indexOf(m) >= 0; })[0] || 'KHARIF';
  }
  function section(icon, title, body, open) { return '<details class="sg-section"' + (open ? ' open' : '') + '><summary><span class="sg-ico ' + icon[1] + '"><i class="fa-solid ' + icon[0] + '"></i></span> <span>' + esc(title) + '</span></summary>' + body + '</details>'; }

  function render() {
    var box = $('stateChallengeDetailBox');
    if (!box) return;
    var ctx = window.getFarmerContext(), st = picked || ctx.exactState || 'Madhya Pradesh';
    var sel = $('stateGuideSelect');
    if (sel) {
      var all = Object.keys((window.KrishiLocation && window.KrishiLocation.STATE_HI) || {});
      if (sel.options.length !== all.length) sel.innerHTML = all.map(function (s) { return '<option value="' + esc(s) + '">' + esc(nameHi(s)) + '</option>'; }).join('');
      sel.value = st;
    }
    box.innerHTML = '<p class="eco-desc-text">लोड हो रहा है...</p>';
    window.KrishiAreaIntel.loadDatasets().then(function (d) {
      if (st !== (picked || ctx.exactState || 'Madhya Pradesh')) return;
      draw(box, st, d.atlas, d.almanac);
    }).catch(function () { box.innerHTML = '<p class="eco-desc-text">जानकारी अभी नहीं खुल सकी। इंटरनेट जाँचें।</p>'; });
  }
  function draw(box, st, atlas, a) {
    var full = atlas.states[st], fit = a.stateSuitability[st], b = BASIC[st], html = '';
    var scheme = typeof flagshipFor === 'function' ? flagshipFor({ exactState: st, stateLabelHi: nameHi(st) }) : null;
    shown = { st: st, lines: [] };
    html += '<div class="state-challenge-hero"><h4>' + esc(nameHi(st)) + '</h4>' + (b && !full ? '<div class="sg-crops"><span>मुख्य फसलें:</span> <strong>' + esc(b[1]) + '</strong></div>' : '') + '</div>';
    if (fit) {
      var s = season(a), rows = (fit.seasons[s] || []).filter(function (r) { return r.fitScore > 60; }).sort(function (x, y) { return y.fitScore - x.fitScore; }).slice(0, 5);
      var crop = function (c) { return (a.crops[c] || {}).cropNameHi || c; };
      html += section(['fa-seedling', ''], 'इस मौसम की मुख्य फसलें', '<ul class="sg-list">' + rows.map(function (r) { return '<li><b>' + esc(crop(r.crop)) + '</b><p>' + esc(r.reasonHi) + '</p></li>'; }).join('') + '</ul><button type="button" class="acc-pill-btn" onclick="switchView(\'viewCropFit\')">किस्में देखें</button>', true);
      shown.lines.push('इस मौसम की मुख्य फसलें: ' + rows.map(function (r) { return crop(r.crop); }).join(', '));
      var dis = [];
      rows.slice(0, 4).forEach(function (r) { (((a.crops[r.crop] || {}).agronomy || {}).keyDiseases || []).slice(0, 2).forEach(function (x) { dis.push([crop(r.crop), x.nameHi]); }); });
      if (dis.length) html += section(['fa-bug', 'red'], 'इन रोग-कीटों पर नज़र रखें', '<ul class="sg-list">' + dis.map(function (x) { return '<li><b>' + esc(x[0]) + '</b>: <span>' + esc(x[1]) + '</span></li>'; }).join('') + '</ul>');
    }
    if (full) {
      var P = window.KrishiAreaEngine.soilProfile(atlas, { state: st, acres: 1 }, new Date());
      html += section(['fa-mountain-sun', 'amber'], 'मिट्टी', '<ul class="sg-list">' + P.dominantSoils.map(function (x) { return '<li><b>' + esc(x.nameHi) + '</b> <small>' + x.sharePct + '%</small><p>' + esc(x.regionsHi) + '</p></li>'; }).join('') + '</ul><p><strong>क्या करें:</strong> <span>' + esc(P.primarySoil.managementHi) + '</span></p>', !fit);
      html += section(['fa-flask', 'amber'], 'मिट्टी में किसकी कमी आम है', '<ul class="sg-list">' + P.deficiencies.slice(0, 4).map(function (x) { return '<li><b>' + esc(x.nameHi) + '</b> <small>~' + x.approxPctSamplesDeficient + '%</small><p>' + esc(x.hotspotsHi) + '</p></li>'; }).join('') + '</ul><p class="sg-note">यह राज्य का औसत है। अपने खेत का हाल मृदा कार्ड से जानें।</p>');
      shown.lines.push(P.primarySoil.managementHi);
    } else if (b) {
      html += section(['fa-mountain-sun', 'amber'], 'मिट्टी और सावधानी', '<p><strong>' + esc(b[0]) + '</strong></p><p>' + esc(b[2]) + '</p>', true);
      shown.lines.push(b[2]);
    }
    if (st === 'Punjab') html += section(['fa-ban', 'red'], 'बासमती में रोक वाली दवाएँ', '<p>पंजाब सरकार बासमती पर कुछ कीटनाशकों की बिक्री और छिड़काव हर साल कुछ समय के लिए रोकती है। सूची बदलती है, इसलिए छिड़काव से पहले ज़िला कृषि कार्यालय या 1800-180-1551 से पूछें।</p>');
    if (scheme) html += section(['fa-landmark', 'blue'], 'राज्य की योजना', '<p><strong>' + esc(scheme.titleHi) + '</strong></p><p>' + esc(scheme.descHi) + '</p><button type="button" class="acc-pill-btn" onclick="openEcosystemView(\'viewSchemes\')">सभी योजनाएं</button>');
    if (!full && !fit) html += '<p class="sg-note">इस राज्य की ज़िलेवार मिट्टी और फसल की पूरी जानकारी अभी ऐप में नहीं है। नज़दीकी KVK या 1800-180-1551 से पूछें।</p>';
    box.innerHTML = html;
  }
  window.KrishiStateGuide = {
    render: render, pick: function (s) { picked = s; render(); }, BASIC: BASIC,
    speak: function () { var T = window.KrishiI18n ? window.KrishiI18n.t : function (x) { return x; }; if (shown) speakVoiceText([nameHi(shown.st)].concat(shown.lines).map(T).join('। ')); }
  };
})();
