// ============================================================================
// MRIDAK — किसान ई-मित्र: answers to typed or spoken questions
// 1. Common questions are answered on the phone from the app's own crop guide
//    (ICAR / state university data), live mandi prices and live weather. Works offline.
// 2. Anything else goes to the AI (mandi-api/api/ask.js) together with the guide's facts.
// 3. No internet or no safe answer → says so and gives the free helpline.
// Local answers are Hindi lines; i18n-runtime.js translates them.
// ============================================================================
(function () {
  'use strict';
  var API = 'https://mandi-api-black.vercel.app/api/ask';
  function T(s) { return window.KrishiI18n ? window.KrishiI18n.t(s) : s; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFC').replace(/[\u093C\u200C\u200D]/g, '').replace(/ँ/g, 'ं').replace(/क़/g, 'क').replace(/ज़/g, 'ज').replace(/फ़/g, 'फ').replace(/ड़/g, 'ड').replace(/ढ़/g, 'ढ'); }
  function words(s) { return norm(s).split(/[^\u0900-\u097Fa-z0-9]+/).filter(Boolean); }
  var loaded = null;
  function almanac() { return loaded; }
  function cropOf(code) { var a = almanac(); return (a && a.crops && a.crops[code]) || null; }

  // "धान में कितनी यूरिया?" → PADDY. Longest name first, whole words only ("चना" must not match inside "बनाना")
  function cropInQuestion(q, a) {
    a = a || almanac();
    if (!a) return null;
    var text = ' ' + words(q).join(' ') + ' ', names = [];
    Object.keys(a.crops).forEach(function (code) {
      var c = a.crops[code];
      [c.cropNameHi, c.cropNameEn].forEach(function (n) {
        String(n || '').split(/[()\/,]+/).forEach(function (x) {
          x = words(x).join(' ');
          if (x.length < 2) return;
          names.push([x, code]);
          if (/ा$/.test(x)) names.push([x.slice(0, -1) + 'े', code]); // केला → केले का, चना → चने में
          if (/o$/.test(x)) names.push([x + 'es', code]);
        });
      });
    });
    names.sort(function (x, y) { return y[0].length - x[0].length; });
    for (var i = 0; i < names.length; i++) if (text.indexOf(' ' + names[i][0] + ' ') >= 0 || text.indexOf(' ' + names[i][0] + 's ') >= 0) return names[i][1];
    return null;
  }

  function has(q, list) { return list.some(function (w) { return q.indexOf(w) >= 0; }); }
  var ANIMAL = ['गाय', 'भैंस', 'भैस', 'बकरी', 'बछड', 'बछिया', 'पशु', 'मुर्ग', 'दूध', 'भेड', 'थनैला', 'सूअर', 'मछली', ' cow', 'buffalo', 'goat', 'cattle', 'milk', 'poultry'].map(norm);
  var K = {
    weed: ['खरपतवार', 'निराई', 'घास', 'weed'], ill: ['रोग', 'बीमारी', 'इलाज', 'कीट', 'कीड', 'इल्ली', 'सूंडी', 'मक्खी', 'सड', 'सूख रह', 'मुरझा', 'धब्ब', 'पीला', 'पीली', 'disease', 'pest'],
    sow: ['बुवाई', 'बुआई', 'बोएं', 'बोयें', 'बोए', 'बोना', 'बोते', 'रोपाई', 'कब लगा', 'sowing', 'when to sow', 'plant'], seed: ['बीज दर', 'कितना बीज', 'बीज कितना', 'बीज की मात्रा', 'seed rate'],
    variety: ['किस्म', 'वैरायटी', 'वेराइटी', 'प्रजाति', 'variet'], water: ['सिंचाई', 'पानी', 'irrigat', 'water'], spray: ['मौसम', 'बारिश', 'स्प्रे', 'छिडकाव', 'weather', 'spray'],
    fert: ['खाद', 'यूरिया', 'डीएपी', 'डी.ए.पी', 'पोटाश', 'जिंक', 'उर्वरक', 'npk', 'urea', 'dap', 'fertili'], card: ['मृदा कार्ड', 'मिट्टी की जांच', 'मिट्टी जांच', 'soil card'],
    scheme: ['योजना', 'बीमा', 'सब्सिडी', 'अनुदान', 'पीएम', 'लोन', 'किसान क्रेडिट', 'kcc', 'scheme', 'insurance'], mandi: ['मंडी', 'भाव', 'रेट', 'कीमत', 'कहां बेच', 'mandi', 'price']
  };
  Object.keys(K).forEach(function (k) { K[k] = K[k].map(norm); });
  var WEAK = words('रोग कीट उत्तर भारत पत्ती पत्तियों पत्ता जड़ फल फूल फली तना पौधा बीज दाना सफेद काला काली लाल पीला भूरा हरा की का के व और इल्ली मक्खी');
  // Problem words → knowledge base of the photo check, when the crop's own list has no match
  var KB = [['RUST', ['रतुआ', 'गेरुई', 'गेरूई', 'rust']], ['BLAST', ['झोंका', 'ब्लास्ट', 'blast', 'गर्दन तोड']], ['BLIGHT', ['झुलसा', 'blight']], ['POWDERY_MILDEW', ['भभूतिया', 'चूर्णिल', 'powdery', 'सफेद पाउडर']],
    ['SIGATOKA', ['सिगाटोका', 'sigatoka']], ['MOSAIC_VIRUS', ['मोजेक', 'mosaic', 'वायरस', 'virus', 'पत्ती मरोड', 'leaf curl']], ['LEAF_SPOT', ['पत्ती धब्बा', 'धब्बे', 'leaf spot']], ['ZN_DEF', ['खैरा', 'जिंक की कमी']],
    ['FE_DEF', ['आयरन की कमी', 'लोहे की कमी']], ['N_DEF', ['नाइट्रोजन की कमी']], ['K_DEF', ['पोटाश की कमी']], ['P_DEF', ['फॉस्फोरस की कमी']], ['MG_DEF', ['मैग्नीशियम']], ['S_DEF', ['सल्फर की कमी', 'गंधक की कमी']]]
    .map(function (x) { return [x[0], x[1].map(norm)]; });

  function diseaseIn(q, ag) {
    var asked = words(q), best = null, top = 0;
    (ag.keyDiseases || []).forEach(function (d) {
      var score = 0;
      words(d.nameHi).forEach(function (w) { if (w.length > 1 && asked.some(function (x) { return x === w || (w.length > 3 && x.indexOf(w) === 0); })) score += WEAK.indexOf(w) >= 0 ? 0.5 : 1; });
      if (score > top) { top = score; best = d; }
    });
    return top >= 1 ? best : null;
  }
  var PHOTO = 'पक्की पहचान के लिए पत्ती की फोटो से जाँच करें।';
  var KCC = 'और मदद: किसान कॉल सेंटर 1800-180-1551 (मुफ़्त)।';

  // → { lines: [[piece, piece…], …], kind } or null when this is not a question the guide answers
  function localAnswer(query, ctx, deps) {
    deps = deps || {};
    var q = ' ' + words(query).join(' ') + ' ', a = deps.almanac || almanac();
    if (has(q, ANIMAL)) return null;
    var code = cropInQuestion(query, a) || ctx.crop, c = a && a.crops && a.crops[code], ag = (c && c.agronomy) || {}, name = c ? c.cropNameHi : ctx.cropLabelHi;
    var head = function (t) { return [name + ':', t]; };
    if (has(q, K.weed) && ag.weedControl) {
      var w = ag.weedControl, L = [head('खरपतवार की रोकथाम')];
      if (w.criticalHi) L.push(['सबसे ज़रूरी समय:', w.criticalHi]);
      if (w.cultureHi) L.push([w.cultureHi]);
      (w.herbicides || []).slice(0, 2).forEach(function (h) { L.push(['दवा:', h.product + ' —', h.dose + ';', h.timeHi]); });
      L.push(['दवा डालने से पहले डिब्बे का लेबल पढ़ें और अपनी फसल का नाम देख लें।']);
      return { kind: 'weed', crop: code, lines: L };
    }
    var d = diseaseIn(query, ag);
    if (d) return { kind: 'disease', crop: code, lines: [head(d.nameHi), [d.remedyHi], [PHOTO], [KCC]] };
    var know = deps.knowledge || (window.KrishiLeafVision && window.KrishiLeafVision.KNOWLEDGE) || {};
    var kb = KB.filter(function (x) { return know[x[0]] && has(q, x[1]); })[0];
    if (kb) {
      var k = know[kb[0]], spray = window.KrishiLeafVision && window.KrishiLeafVision.sprayStep ? window.KrishiLeafVision.sprayStep(kb[0], code, k.step3) : k.step3;
      return { kind: 'disease', crop: code, lines: [head(k.nameHi), ['पहचान:', k.seenHi]].concat([k.step1, k.step2, spray].filter(function (s) { return s && s.actionHi && s.isRecommended !== false; }).map(function (s) { return [s.titleHi + ':', s.actionHi]; }), [[PHOTO], [KCC]]) };
    }
    if (has(q, K.variety) && c && (c.varieties || []).length) {
      var mine = c.varieties.filter(function (v) { return (v.states || []).indexOf(ctx.exactState) >= 0; }), list = (mine.length ? mine : c.varieties).slice(0, 4);
      return { kind: 'variety', crop: code, lines: [head(mine.length ? 'आपके राज्य के लिए किस्में' : 'इन किस्मों को देखें; अपने ज़िले के लिए KVK से पूछ लें')].concat(list.map(function (v) {
        return ['• ' + v.name + ':', v.durationDays ? v.durationDays + ' दिन,' : '', v.noteHi || ''].filter(Boolean);
      }), [['पूरी सूची "फसल व किस्म" में है।']]) };
    }
    if (has(q, K.seed) && c && c.seedRatePerAcre) return { kind: 'seed', crop: code, lines: [head('बीज की मात्रा प्रति एकड़'), [window.KrishiCropText ? window.KrishiCropText.seed(c.seedRatePerAcre) : c.seedRatePerAcre]] };
    if (has(q, K.sow) && !has(q, K.fert) && c && c.sowingWindowHi) {
      return { kind: 'sowing', crop: code, lines: [head('बुवाई का समय'), [c.sowingWindowHi]].concat(c.seedRatePerAcre ? [['बीज प्रति एकड़:', window.KrishiCropText ? window.KrishiCropText.seed(c.seedRatePerAcre) : c.seedRatePerAcre]] : []) };
    }
    if (has(q, K.water) && !has(q, K.ill) && ag.waterHi) return { kind: 'water', crop: code, lines: [head('सिंचाई'), [ag.waterHi], ['मिट्टी में नमी देखकर ही पानी दें।']] };
    if (has(q, K.card)) {
      var sum = deps.soil ? deps.soil() : window.KrishiSoilCard ? window.KrishiSoilCard.summary() : '';
      return { kind: 'soilcard', lines: sum ? [['आपका मृदा कार्ड:', sum]] : [['आपका मृदा कार्ड अभी ऐप में नहीं है।'], ['होम में "मृदा कार्ड" खोलकर कार्ड के अंक लिखें। कार्ड नहीं है तो जाँच मुफ़्त होती है।']] };
    }
    if (has(q, K.fert) && !has(q, K.ill)) {
      if (!ag.npkKgPerAcre) return null;
      var plan = typeof fertiliserPlan === 'function' ? fertiliserPlan(ag, ctx.areaAcres, ctx.soilCard) : { lineHi: '', zincHi: '', adjusted: [] };
      return { kind: 'fertiliser', crop: code, lines: [head('खाद की मात्रा')].concat(plan.lineHi ? [[plan.lineHi]] : [[ag.npkKgPerAcre]], ag.fertiliserPlanHi ? [['एक एकड़ की योजना:', ag.fertiliserPlanHi]] : [],
        plan.zincHi ? [[plan.zincHi]] : [], [[ctx.soilCard ? 'यह मात्रा आपके मृदा कार्ड से मिलाई गई है।' : 'यह सामान्य सिफारिश है। मृदा कार्ड के अंक जोड़ेंगे तो मात्रा आपके खेत की होगी।']]) };
    }
    if (has(q, K.scheme)) {
      var st = typeof flagshipFor === 'function' ? flagshipFor(ctx) : null;
      return { kind: 'scheme', lines: [['मुख्य योजनाएं:'], ['• पीएम-किसान: ₹6,000 हर साल, 3 किस्तों में।'], ['• किसान क्रेडिट कार्ड: समय पर चुकाने पर 4% ब्याज। सीमा बैंक तय करता है।'], ['• फसल बीमा: नुकसान के 72 घंटे के भीतर 14447 पर बताएं।']].concat(st ? [['• ' + st.titleHi]] : [], [['कागज़ और आवेदन की जगह "सरकारी योजना" में है।']]) };
    }
    if (has(q, K.mandi)) {
      var M = window.KrishiMandiDaily, daily = M ? M.peek(ctx) : null, r = daily ? M.bestFor(daily, code, ctx.district) : null;
      if (!r) return { kind: 'mandi', crop: code, lines: [head('आज का भाव अभी ऐप में नहीं आया है।'), ['बेचने से पहले e-NAM या एगमार्कनेट देखें।']] };
      var inr = function (n) { return '₹' + Number(n).toLocaleString('en-IN'); };
      return { kind: 'mandi', crop: code, lines: [head('मंडी भाव'), [r.market + ' (' + r.district + '), ' + M.fmtDate(r.arrivalDate)], [inr(r.modalInrPerQtl) + ' / क्विंटल'], [inr(r.minInrPerQtl) + ' – ' + inr(r.maxInrPerQtl)], ['भाड़ा अलग। बाकी मंडियाँ "मंडी" में देखें।']] };
    }
    if (has(q, K.spray)) {
      var lw = window.KRISHI_LIVE_WEATHER;
      if (lw && typeof lw.temp === 'number' && Date.now() - (lw.asOf || 0) < 3 * 3600000 && window.KrishiWeather) {
        return { kind: 'spray', lines: [[window.KrishiWeather.sprayVerdict(lw).text], ['अभी:', lw.temp + '°C, ' + lw.humidity + '%, ' + lw.wind + ' km/h']].concat(lw.rain6h !== null ? [['अगले 6 घंटे में बारिश की संभावना:', lw.rain6h + '%']] : []) };
      }
      return { kind: 'spray', lines: [['लाइव मौसम अभी नहीं मिला।'], ['छिड़काव तभी करें जब अगले 6 घंटे बारिश न हो और हवा शांत हो। सुबह या शाम का समय अच्छा है।']] };
    }
    if (has(q, K.ill) && (ag.keyDiseases || []).length && (cropInQuestion(query, a) || words(query).length <= 4)) {
      return { kind: 'disease', crop: code, lines: [head('इन रोग-कीटों का खतरा रहता है')].concat(ag.keyDiseases.slice(0, 5).map(function (x) { return ['• ' + x.nameHi]; }), [['नाम लिखकर पूछें तो इलाज बताऊँगा।', PHOTO]]) };
    }
    return null;
  }

  // What the AI may rely on: the app's own guide for the crop (no pesticide names)
  function factsFor(code, ctx) {
    var c = cropOf(code), ag = (c && c.agronomy) || {};
    if (!c) return '';
    var w = ag.weedControl || {}, v = (c.varieties || []).filter(function (x) { return (x.states || []).indexOf(ctx.exactState) >= 0; });
    return ['Crop: ' + c.cropNameEn + ' / ' + c.cropNameHi, 'Sowing: ' + (c.sowingWindowHi || ''), 'Seed per acre: ' + (c.seedRatePerAcre || ''), 'N:P:K per acre: ' + (ag.npkKgPerAcre || ''), 'Fertiliser plan: ' + (ag.fertiliserPlanHi || ''),
      'Micronutrients: ' + (ag.mineralsHi || ''), 'Water: ' + (ag.waterHi || ''), 'Weeds: ' + (w.criticalHi || '') + '; ' + (w.cultureHi || ''), 'Main diseases and pests: ' + (ag.keyDiseases || []).map(function (d) { return d.nameHi; }).join(', '),
      'Varieties for the state: ' + v.slice(0, 8).map(function (x) { return x.name; }).join(', '), 'Rotation: ' + (c.rotationAdviceHi || ''), 'Soil card of this farmer: ' + ((window.KrishiSoilCard && window.KrishiSoilCard.summary()) || 'not entered')].join('\n').slice(0, 3400);
  }

  var lastQ = '', run = 0;
  function paint(html, spoken, again) {
    var el = document.getElementById('mitraAnswerText');
    if (!el) return;
    el.innerHTML = html;
    el.dataset.liveAnswered = '1';
    var more = document.getElementById('mitraMoreBtn');
    if (more) more.hidden = !again;
    if (spoken) { lastMitraSpokenText = spoken; speakVoiceText(spoken, window.currentLanguage); }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function linesHtml(lines) { return lines.map(function (l) { return '<span class="mt-line">' + l.map(function (p) { return '<span>' + esc(p) + '</span>'; }).join(' ') + '</span>'; }).join(''); }
  function spokenOf(lines) { return lines.map(function (l) { return l.map(T).join(' ').replace(/^• /, ''); }).join('\n'); }
  function showLines(lines, again) { paint(linesHtml(lines), spokenOf(lines), again); }

  function askAi(query, ctx) {
    var code = cropInQuestion(query) || ctx.crop, ctrl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 28000);
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl ? ctrl.signal : undefined,
      body: JSON.stringify({ q: query, lang: window.currentLanguage || 'hi', state: ctx.exactState || '', district: ctx.district || '', crop: (cropOf(code) || {}).cropNameEn || '', acres: ctx.farmSet ? ctx.areaAcres : null, facts: factsFor(code, ctx) }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (d) { clearTimeout(timer); return d && d.ok && d.answer ? d : { error: (d && d.error) || 'BUSY' }; }, function () { clearTimeout(timer); return { error: 'NETWORK' }; });
  }
  var NONE = { NO_ANSWER: 'इस सवाल का भरोसेमंद जवाब मेरे पास नहीं है।', TOO_MANY: 'अभी बहुत सवाल आ गए हैं। थोड़ी देर बाद पूछें।', NETWORK: 'इंटरनेट नहीं है, इसलिए इस सवाल का जवाब अभी नहीं मिल सका।' };

  async function ask(query, forceAi) {
    query = String(query || '').trim();
    if (!query) return;
    lastQ = query;
    var me = ++run, ctx = window.getFarmerContext();
    paint('<span>किसान ई-मित्र सोच रहा है...</span>', '', false);
    try { if (window.KrishiAreaIntel) loaded = (await window.KrishiAreaIntel.loadDatasets()).almanac; } catch (e) {}
    if (!forceAi && navigator.onLine && window.KrishiMandiDaily && has(' ' + words(query).join(' ') + ' ', K.mandi) && !window.KrishiMandiDaily.peek(ctx)) {
      try { await Promise.race([window.KrishiMandiDaily.loadForContext(ctx), new Promise(function (r) { setTimeout(r, 7000); })]); } catch (e) {}
    }
    if (me !== run) return;
    var local = forceAi ? null : localAnswer(query, ctx);
    if (local) { showLines(local.lines, navigator.onLine); track(local.kind); return; }
    var r = navigator.onLine ? await askAi(query, ctx) : { error: 'NETWORK' };
    if (me !== run) return;
    if (r.answer) {
      track('ai');
      var note = r.sure === 'LOW' ? 'यह पक्का नहीं है। KVK या 1800-180-1551 से पूछ लें।' : 'यह AI का जवाब है। बड़ा फ़ैसला KVK से पूछकर लें।';
      paint('<span class="mt-ai" data-no-i18n>' + r.answer.split('\n').map(function (l) { return '<span class="mt-line">' + esc(l) + '</span>'; }).join('') + '</span><small class="mt-note">' + note + '</small>', r.answer, false);
      return;
    }
    track('none');
    var animal = has(' ' + words(query).join(' ') + ' ', ANIMAL);
    showLines([[NONE[r.error] || 'अभी जवाब नहीं मिल सका। थोड़ी देर बाद पूछें।'], [animal ? 'पशु बीमार हो तो 1962 पर कॉल करें (पशु चिकित्सा, मुफ़्त)।' : KCC]], navigator.onLine && r.error !== 'NO_ANSWER');
  }
  function track(kind) { if (window.KrishiAnalytics) window.KrishiAnalytics.trackEvent('mitra_answer', { kind: kind }); }

  window.KrishiMitra = { ask: ask, more: function () { if (lastQ) ask(lastQ, true); }, _local: localAnswer, _crop: cropInQuestion };
})();
