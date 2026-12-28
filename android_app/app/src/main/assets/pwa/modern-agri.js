// ============================================================================
// MRIDAK — आधुनिक खेती (Modern agriculture)
//   1. सलाहकार (planner): PIN, land, water, labour, money, goal → nearest markets (farmer picks)
//      → every one of Mridak's 163 crops ranked for this farm, with official cost norms (CACP /
//      MIDH), yield, today's price from the chosen markets, varieties and matching techniques,
//      and a downloadable project report (a "नमूना / SAMPLE" mark on every page).
//   2. आधुनिक तकनीकें: protected cultivation, precision irrigation, drones, soilless, genome-edited
//      varieties, fish, mushroom… how each is done, official cost and subsidy, honest warnings.
// Data: data/modern-agri.json (scripts/modern, refreshed monthly), data/district-centres.json,
// mridak.com/mandi/history.json (daily prices). Nothing is guessed: a missing figure says so.
// ============================================================================
(function () {
  'use strict';
  var SITE = /(^|\.)mridak\.com$/.test(location.hostname) ? '' : 'https://mridak.com';
  var PLANS_KEY = 'mridak_modern_plans_v1';
  function T(s) { return window.KrishiI18n && window.KrishiI18n.t ? window.KrishiI18n.t(s) : s; }
  function isEn() { return (window.currentLanguage || 'hi') === 'en'; }
  function L(hi, en) { return isEn() ? en : T(hi); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function inr(n) {
    n = Math.round(n);
    if (Math.abs(n) >= 1e7) return '₹' + (n / 1e7).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + L(' करोड़', ' crore');
    if (Math.abs(n) >= 1e5) return '₹' + (n / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + L(' लाख', ' lakh');
    return '₹' + n.toLocaleString('en-IN');
  }
  function rng(a, b) { return Math.round(a) === Math.round(b) ? inr(a) : inr(a) + '–' + inr(b); }
  function num(n, d) { return Number(n).toLocaleString('en-IN', { maximumFractionDigits: d == null ? 1 : d }); }
  function getJSON(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  // ---------------------------------------------------------------- state
  var S = {
    tab: 'plan', data: null, centres: null, hist: null, loading: null,
    form: { pin: '', acres: '', own: 'own', water: 0, labour: 0, budget: 0, goal: 'steady', types: 'all' },
    loc: null, markets: [], chosen: {}, ranked: null, showAll: false, open: null, query: '', techCat: 'all', msg: ''
  };
  function load() {
    if (S.loading) return S.loading;
    S.loading = Promise.all([
      getJSON('data/modern-agri.json'),
      getJSON('data/district-centres.json').catch(function () { return {}; }),
      getJSON(SITE + '/mandi/history.json').catch(function () { return null; })
    ]).then(function (r) { S.data = r[0]; S.centres = r[1]; S.hist = r[2]; })
      .catch(function (e) { S.loading = null; throw e; });
    return S.loading;
  }

  // ---------------------------------------------------------------- places & markets
  var ST_ALIAS = { 'Chattisgarh': 'Chhattisgarh', 'NCT of Delhi': 'Delhi', 'Orissa': 'Odisha', 'Pondicherry': 'Puducherry', 'Uttrakhand': 'Uttarakhand' };
  function stName(s) { return ST_ALIAS[s] || s; }
  function norm(s) {
    s = String(s || '').toLowerCase().replace(/\b(district|dist\.?|zila|zilla)\b/g, '');
    [['aa', 'a'], ['ee', 'i'], ['oo', 'u'], ['w', 'v'], ['sh', 's'], ['kh', 'k'], ['th', 't'], ['dh', 'd'], ['bh', 'b'], ['ph', 'p'], ['gh', 'g'], ['ch', 'c'], ['y', 'i'], ['z', 'j']]
      .forEach(function (p) { s = s.split(p[0]).join(p[1]); });
    return s.replace(/[^a-z]/g, '');
  }
  function centreOf(state, district) {
    var m = (S.centres || {})[stName(state)];
    if (!m || !district) return null;
    if (m[district]) return m[district];
    var n = norm(district), keys = Object.keys(m), i;
    for (i = 0; i < keys.length; i++) if (norm(keys[i]) === n) return m[keys[i]];
    for (i = 0; i < keys.length; i++) { var k = norm(keys[i]); if (n.length > 4 && k.length > 4 && (k.indexOf(n) === 0 || n.indexOf(k) === 0)) return m[keys[i]]; }
    return null;
  }
  function km(a, b) {
    var R = 6371, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
    var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  // every market in the price file: {id, market, district, state, at:[lat,lon]|null, prices:{CODE:[modal, date]}}
  function marketIndex() {
    if (S._mi) return S._mi;
    var idx = {};
    Object.keys(S.hist || {}).forEach(function (st0) {
      var st = stName(st0), byCom = S.hist[st0];
      Object.keys(byCom).forEach(function (code) {
        (byCom[code].markets || []).forEach(function (m) {
          var id = st + '|' + m[0];
          var x = idx[id] || (idx[id] = { id: id, market: m[0], district: m[1], state: st, at: centreOf(st, m[1]), prices: {} });
          if (m[4] > 0 && (!x.prices[code] || m[6] > x.prices[code][1])) x.prices[code] = [m[4], m[6]];
        });
      });
    });
    S._mi = Object.keys(idx).map(function (k) { return idx[k]; });
    return S._mi;
  }
  function nearestMarkets(loc) {
    var me = centreOf(loc.state, loc.district), all = marketIndex();
    var list = all.map(function (m) {
      return { m: m, d: me && m.at ? km(me, m.at) : null, same: norm(m.district) === norm(loc.district), inState: m.state === stName(loc.state) };
    }).filter(function (x) { return x.d != null ? x.d < 250 : x.inState; });
    list.sort(function (a, b) {
      if (a.d != null && b.d != null) return a.d - b.d;
      if (a.d != null) return -1; if (b.d != null) return 1;
      return (b.same - a.same) || (Object.keys(b.m.prices).length - Object.keys(a.m.prices).length);
    });
    return { me: me, list: list.slice(0, 12) };
  }

  // ---------------------------------------------------------------- scoring
  var NEED = { IRRIGATED: 3, LIMITED_IRRIGATION: 2, RAINFED_OK: 1 };
  var FIELD = ['CEREAL', 'MILLET', 'PULSE', 'OILSEED', 'CASH'], HORTI = ['VEGETABLE', 'FRUIT', 'SPICE', 'PLANTATION', 'EXOTIC'];
  var BUDGET = [0, 50000, 500000, Infinity];
  var SEASON_MONTHS = { KHARIF: [5, 6], RABI: [9, 10, 11], ZAID: [1, 2, 3] };
  function upcoming(seasons) {
    var m = new Date(Date.now() + 5.5 * 3600e3).getUTCMonth();
    return (seasons || []).some(function (s) {
      if (s === 'PERENNIAL') return true;
      return (SEASON_MONTHS[s] || []).some(function (x) { return ((x - m + 12) % 12) <= 3; });
    });
  }
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; }
  function priceFor(code) {
    function histOf(state) { var k = Object.keys(S.hist || {}).filter(function (x) { return stName(x) === state; })[0]; return k && S.hist[k][code]; }
    var chosen = marketIndex().filter(function (m) { return S.chosen[m.id] && m.prices[code]; });
    if (chosen.length) {
      var h0 = histOf(chosen[0].state);
      chosen = chosen.filter(function (m) { var h1 = histOf(m.state); return !h0 || !h1 || h1.com === h0.com; });
      return withIndia({ p: median(chosen.map(function (m) { return m.prices[code][0]; })), date: chosen.map(function (m) { return m.prices[code][1]; }).sort().pop(), where: chosen.map(function (m) { return m.market; }).join(', '), kind: 'market', com: h0 && h0.com });
    }
    var h = S.loc && histOf(stName(S.loc.state));
    if (h && h.median) return withIndia({ p: h.median, date: h.date, where: S.loc.state, kind: 'state', com: h.com });
    function withIndia(x) {
      var meds = [];
      Object.keys(S.hist || {}).forEach(function (k) { var y = S.hist[k][code]; if (y && y.median && (!x.com || y.com === x.com)) meds.push(y.median); });
      if (meds.length >= 3) x.india = median(meds);
      return x;
    }
    // all-India: only states quoting the same commodity (e.g. "Peas Wet" and "Peas(Dry)" are not mixed)
    var by = {};
    Object.keys(S.hist || {}).forEach(function (k) { var x = S.hist[k][code]; if (x && x.median) { var g = by[x.com] || (by[x.com] = { meds: [], dt: '' }); g.meds.push(x.median); if (x.date > g.dt) g.dt = x.date; } });
    var best = Object.keys(by).sort(function (a, b) { return by[b].meds.length - by[a].meds.length; })[0];
    if (best && by[best].meds.length >= 2) return { p: median(by[best].meds), date: by[best].dt, where: L('पूरा भारत', 'All India'), kind: 'india', n: by[best].meds.length, com: best };
    return null;
  }
  // which yield goes with the market's commodity: "Cowpea(Veg)" → green pods, "Dry Chillies" → dry, …
  function yieldForCom(c, com) {
    var y = c.yields || {};
    if (/veg|wet|green|leaves|pod/i.test(com || '')) return y.fresh || (c.group === 'VEGETABLE' ? y.plain : null) || null;
    if (/dry|seed/i.test(com || '')) return y.dry || y.plain || null;
    return y.plain || null;
  }
  function soilNames(c) { var m = S.data.soils || {}; return (c.soils || []).map(function (k) { return m[k] ? (isEn() ? m[k][1] : m[k][0]) : k.replace(/_/g, ' ').toLowerCase(); }).join(', '); }
  function costPerAcre(c) {
    if (!c.cost) return null;
    if (c.cost.basis === 'CACP') return c.yieldQ ? [c.cost.perQtl * c.yieldQ[0], c.cost.perQtl * c.yieldQ[1]] : null;
    return [c.cost.perAcre, c.cost.perAcre];
  }
  function planFor(code) {
    var d = S.data, c = d.crops[code], f = S.form, st = S.loc ? stName(S.loc.state) : '';
    var acres = Math.max(0.1, Number(f.acres) || 1);
    var good = [], warn = [], score;
    var fit = d.fit[st] && d.fit[st][code];
    var stateVars = c.varieties.filter(function (v) { return v.st.indexOf(st) >= 0; });
    if (fit) { score = fit[0]; good.push(L('आपके राज्य की सुझाई फसलों में', 'Recommended for your state') + (fit[1] ? ': ' + fit[1] : '')); }
    else if (stateVars.length) { score = 70; good.push(L('आपके राज्य के लिए किस्में जारी हैं', 'Varieties released for your state')); }
    else { score = 50; warn.push(L('आपके राज्य के लिए अलग से किस्म नहीं मिली — KVK से पूछें', 'No variety listed for your state — ask the KVK')); }
    var need = NEED[c.water] || 2;
    if (f.water) {
      if (f.water >= need) { score += 6; good.push(L('पानी की ज़रूरत आपके पानी से पूरी होती है', 'Your water is enough')); }
      else if (need - f.water >= 2) { score -= 45; warn.push(L('बहुत पानी चाहिए — आपके पास केवल बारिश का पानी है', 'Needs assured irrigation — you have rain only')); }
      else { score -= 18; warn.push(L('इसे आपके पानी से ज़्यादा पानी चाहिए; ड्रिप/तालाब से ही संभव', 'Needs more water than you have; only with drip or a farm pond')); }
    }
    if (f.labour) {
      if (c.labour > f.labour) { score -= 10 * (c.labour - f.labour); warn.push(L('इसमें ज़्यादा मज़दूर लगते हैं', 'Needs more labour than you have')); }
      else good.push(L('आपके मज़दूरों से संभव', 'Workable with your labour'));
    }
    var cpa = costPerAcre(c), cost = cpa ? [cpa[0] * acres, cpa[1] * acres] : null;
    if (f.budget && cost) {
      if (cost[0] > BUDGET[f.budget]) { score -= 15; warn.push(L('शुरुआती पूँजी आपके बजट से ज़्यादा', 'Start-up money is above your budget')); }
      else good.push(L('आपके बजट में', 'Within your budget'));
    }
    var price = priceFor(code), income = null, net = null, yq = price ? yieldForCom(c, price.com) : null;
    // a market far above the all-India median is often a retail/farmers' market: plan on the median
    var pp = price && price.p;
    if (price && price.india && price.p > 1.4 * price.india) { pp = price.india; price.planned = pp; warn.push(L('इस मंडी का भाव देश के औसत से बहुत ऊँचा है (खुदरा/किसान बाज़ार हो सकता है); आमदनी देश के औसत भाव ', 'This market\'s price is far above the all-India median (may be a retail market); income uses the all-India median of ') + inr(pp) + L(' से जोड़ी गई', '')); }
    if (price && yq) {
      income = [yq[0] * pp * acres, yq[1] * pp * acres];
      if (c.cost && c.cost.basis === 'CACP' && yq === (c.yields || {}).plain) net = [(pp - c.cost.perQtl) * yq[0] * acres, (pp - c.cost.perQtl) * yq[1] * acres];
    }
    if ((c.seasons || []).indexOf('PERENNIAL') >= 0) warn.push(L('बहुवर्षीय फसल: पूरी उपज कुछ साल बाद', 'Perennial: full yield only after some years') + (c.duration && !/^\d/.test(c.duration) ? ' (' + c.duration + ')' : '') + L('; शुरुआती सालों का ख़र्च अलग से जोड़ें', '; plan for the early years\' costs'));
    if (price && price.kind === 'market') { score += 6; good.push(L('आपकी चुनी मंडी में बिकती है', 'Traded in the market you chose')); }
    else if (!price) { score -= 4; warn.push(L('पास की मंडियों में भाव दर्ज नहीं — बेचने की जगह पहले तय करें', 'No price recorded nearby — find a buyer first')); }
    if (f.goal === 'steady') {
      if (c.cost && c.cost.basis === 'CACP') { score += 8; good.push(L('सरकारी समर्थन मूल्य (MSP) वाली फसल', 'Crop with a government MSP')); }
      if (c.group === 'FLOWER' || c.group === 'EXOTIC') score -= 6;
    } else {
      if (HORTI.indexOf(c.group) >= 0 || c.group === 'FLOWER') score += 6;
      if (income && income[1] / acres > 150000) score += 6;
    }
    if (upcoming(c.seasons)) { score += 6; good.push(L('आने वाले मौसम में बुवाई का समय', 'Sowing season is coming up')); }
    if (net && net[1] < 0) { score -= 10; warn.push(L('आज के भाव पर लागत से कम आमदनी', 'At today\'s price income is below cost')); }
    return { code: code, c: c, score: Math.max(1, Math.min(99, Math.round(score))), good: good, warn: warn, cost: cost, cpa: cpa, price: price, income: income, net: net, acres: acres, stateVars: stateVars };
  }
  function typeOk(c) {
    var t = S.form.types;
    return t === 'all' || (t === 'field' && FIELD.indexOf(c.group) >= 0) || (t === 'horti' && HORTI.indexOf(c.group) >= 0) || (t === 'flower' && c.group === 'FLOWER');
  }
  function rankAll() {
    var d = S.data;
    S.ranked = Object.keys(d.crops).filter(function (k) { return typeOk(d.crops[k]); }).map(planFor)
      .sort(function (a, b) { return b.score - a.score || ((b.income ? b.income[1] : 0) - (a.income ? a.income[1] : 0)); });
  }

  // ---------------------------------------------------------------- views
  function root() { return document.getElementById('modernRoot'); }
  function render() {
    var el = root(); if (!el) return;
    if (!S.data) {
      el.innerHTML = '<div class="mg-load"><i class="fa-solid fa-spinner fa-spin"></i> ' + L('जानकारी लोड हो रही है…', 'Loading…') + '</div>';
      load().then(render).catch(function () { el.innerHTML = '<div class="mg-load">' + L('जानकारी नहीं खुली। इंटरनेट जाँचकर दोबारा खोलें।', 'Could not load. Check the internet and try again.') + '</div>'; });
      return;
    }
    el.innerHTML = hero() + (S.tab === 'plan' ? planView() : techView());
  }
  function hero() {
    return '<div class="mg-hero"><div class="mg-hero-t"><span class="mg-badge">' + L('नया', 'New') + '</span><h2>' + L('आधुनिक खेती', 'Modern farming') + '</h2>' +
      '<p>' + L('अपनी ज़मीन, पानी और पूँजी के हिसाब से सबसे सही फसल, तकनीक, लागत व कमाई — सरकारी मानकों से', 'The right crop, technique, cost and income for your land, water and money — from official norms') + '</p></div>' +
      '<div class="mg-tabs" role="tablist">' +
      '<button role="tab" class="' + (S.tab === 'plan' ? 'on' : '') + '" onclick="KrishiModern.tab(\'plan\')"><i class="fa-solid fa-calculator"></i> ' + L('सलाहकार / योजना', 'Planner') + '</button>' +
      '<button role="tab" class="' + (S.tab === 'tech' ? 'on' : '') + '" onclick="KrishiModern.tab(\'tech\')"><i class="fa-solid fa-microchip"></i> ' + L('आधुनिक तकनीकें', 'Modern techniques') + '</button></div></div>';
  }
  function chips(name, opts) {
    return '<div class="mg-chips">' + opts.map(function (o) {
      return '<button type="button" class="mg-chip' + (String(S.form[name]) === String(o[0]) ? ' on' : '') + '" onclick="KrishiModern.set(\'' + name + '\',\'' + o[0] + '\')">' + o[1] + '</button>';
    }).join('') + '</div>';
  }
  function step(n, icon, title, body) { return '<div class="mg-step"><div class="mg-step-h"><span>' + n + '</span><i class="fa-solid ' + icon + '"></i> ' + title + '</div>' + body + '</div>'; }
  function planView() {
    var f = S.form;
    var form = '<div class="mg-card mg-form">' +
      step(1, 'fa-location-dot', L('आपका पिन कोड', 'Your PIN code'), '<input id="mgPin" class="mg-in" inputmode="numeric" maxlength="6" placeholder="' + L('जैसे 276303', 'e.g. 276303') + '" value="' + esc(f.pin) + '" oninput="KrishiModern.set(\'pin\',this.value,1)">') +
      step(2, 'fa-vector-square', L('ज़मीन', 'Land'), '<div class="mg-row"><input class="mg-in mg-acre" inputmode="decimal" placeholder="2" value="' + esc(f.acres) + '" oninput="KrishiModern.set(\'acres\',this.value,1)"><span>' + L('एकड़', 'acres') + '</span></div>' +
        chips('own', [['own', L('अपनी ज़मीन', 'Own land')], ['lease', L('पट्टे/किराये की', 'Leased')]])) +
      step(3, 'fa-droplet', L('पानी कितना है?', 'Water available'), chips('water', [[1, '🌧️ ' + L('केवल बारिश', 'Rain only')], [2, '💧 ' + L('सीमित (कुछ सिंचाई)', 'Limited irrigation')], [3, '🚰 ' + L('पूरे साल पक्का पानी', 'Assured all year')]])) +
      step(4, 'fa-people-group', L('मज़दूर', 'Labour'), chips('labour', [[1, L('केवल परिवार', 'Family only')], [2, L('कुछ मज़दूर मिल जाते हैं', 'Some hired help')], [3, L('भरपूर मज़दूर', 'Plenty')]])) +
      step(5, 'fa-indian-rupee-sign', L('कितना पैसा लगा सकते हैं?', 'Money you can invest'), chips('budget', [[1, L('₹50,000 तक', 'Up to ₹50,000')], [2, L('₹50,000 – 5 लाख', '₹50,000 – 5 lakh')], [3, L('₹5 लाख से ज़्यादा', 'Above ₹5 lakh')]])) +
      step(6, 'fa-bullseye', L('आपका लक्ष्य', 'Your goal'), chips('goal', [['steady', '🛡️ ' + L('पक्की, कम जोखिम वाली आमदनी', 'Steady, low-risk income')], ['high', '🚀 ' + L('ज़्यादा कमाई (ज़्यादा जोखिम)', 'Higher income, higher risk')]])) +
      step(7, 'fa-seedling', L('किस तरह की खेती?', 'Type of farming'), chips('types', [['all', L('सभी', 'All')], ['field', '🌾 ' + L('खेत की फसल', 'Field crops')], ['horti', '🥭 ' + L('सब्ज़ी, फल, मसाले', 'Vegetables, fruit, spices')], ['flower', '🌸 ' + L('फूल', 'Flowers')]])) +
      (S.msg ? '<p class="mg-msg">' + esc(S.msg) + '</p>' : '') +
      '<button type="button" class="mg-go" onclick="KrishiModern.find()"><i class="fa-solid fa-magnifying-glass-location"></i> ' + L('पास की मंडी खोजें और योजना बनाएँ', 'Find nearby markets and plan') + '</button></div>';
    return form + marketsView() + resultsView() + savedView();
  }
  function marketsView() {
    if (!S.loc) return '';
    var nm = S.markets, me = nm.me;
    var h = '<div class="mg-card"><h3 class="mg-h"><i class="fa-solid fa-store"></i> ' + L('आपके पास की मंडियाँ', 'Markets near you') + '</h3>' +
      '<p class="mg-sub">📍 ' + esc([S.loc.district, S.loc.stateHi || S.loc.state].filter(Boolean).join(', ')) + ' • ' + L('जहाँ आप आसानी से उपज भेज सकें, वे मंडियाँ चुनें', 'Pick the markets you can easily send produce to') + '</p>';
    if (!nm.list.length) return h + '<p class="mg-sub">' + L('आपके इलाके की मंडी का भाव अभी दर्ज नहीं। राज्य/देश के औसत भाव से योजना बनेगी।', 'No market price recorded near you yet; state or all-India prices will be used.') + '</p></div>';
    function mk(x, i) {
      var on = !!S.chosen[x.m.id], n = Object.keys(x.m.prices).length;
      return '<button type="button" class="mg-mkt' + (on ? ' on' : '') + '" onclick="KrishiModern.pickAt(' + i + ')">' +
        '<i class="fa-solid ' + (on ? 'fa-circle-check' : 'fa-circle') + '"></i><span><b>' + esc(x.m.market) + '</b><small>' + esc(x.m.district) + (x.m.state !== stName(S.loc.state) ? ', ' + esc(x.m.state) : '') + ' • ' + n + (n === 1 ? L(' फसल का भाव', ' crop priced') : L(' फसलों के भाव', ' crops priced')) + '</small></span>' +
        '<em>' + (x.same ? L('आपका ज़िला', 'Your district') : x.d != null ? '~' + Math.round(x.d) + ' km' : '') + '</em></button>';
    }
    var first = nm.list.slice(0, 5), rest = nm.list.slice(5);
    h += '<div class="mg-mkts">' + first.map(mk).join('') + '</div>' +
      (rest.length ? '<details class="mg-moremk"' + (rest.some(function (x) { return S.chosen[x.m.id]; }) ? ' open' : '') + '><summary>' + L('और मंडियाँ', 'More markets') + ' (' + rest.length + ')</summary><div class="mg-mkts">' + rest.map(function (x, i) { return mk(x, i + 5); }).join('') + '</div></details>' : '') +
      (S.liveNote ? '<p class="mg-note"><i class="fa-solid fa-spinner fa-spin"></i> ' + esc(S.liveNote) + '</p>' : '') +
      '<p class="mg-note">' + (me ? L('दूरी ज़िला मुख्यालय से सीधी दूरी (लगभग) है; सड़क से ज़्यादा होगी।', 'Distance is straight-line between district centres; by road it is more.') : L('आपके ज़िले की स्थिति नहीं मिली, इसलिए दूरी नहीं दिखा सकते।', 'Your district location was not found, so distance is not shown.')) + ' ' + L('भाव: एगमार्कनेट (data.gov.in) — वही ताज़ा भाव जो मंडी स्क्रीन पर हैं।', 'Prices: Agmarknet (data.gov.in) — the same latest prices as the Mandi screen.') + '</p></div>';
    return h;
  }
  function levelBadge(score) {
    var t = score >= 75 ? ['good', L('बहुत उपयुक्त', 'Great fit')] : score >= 58 ? ['ok', L('उपयुक्त', 'Good fit')] : ['low', L('सोच-समझकर', 'Think carefully')];
    return '<span class="mg-fit ' + t[0] + '">' + score + '% • ' + t[1] + '</span>';
  }
  var SEASON = { KHARIF: ['खरीफ', 'Kharif'], RABI: ['रबी', 'Rabi'], ZAID: ['ज़ायद', 'Zaid'], PERENNIAL: ['बहुवर्षीय', 'Perennial'] };
  var WATER = { IRRIGATED: ['💧💧💧 ज़्यादा पानी', '💧💧💧 High water'], LIMITED_IRRIGATION: ['💧💧 मध्यम पानी', '💧💧 Medium water'], RAINFED_OK: ['💧 कम पानी', '💧 Low water'] };
  function resultsView() {
    if (!S.ranked) return '';
    var list = S.ranked, q = S.query.trim().toLowerCase();
    if (q) list = list.filter(function (p) { return (p.c.hi + ' ' + p.c.en).toLowerCase().indexOf(q) >= 0; });
    var show = S.showAll || q ? list : list.slice(0, 10);
    return '<div class="mg-card"><h3 class="mg-h"><i class="fa-solid fa-ranking-star"></i> ' + L('आपके खेत के लिए फसलें', 'Crops for your farm') + '</h3>' +
      '<p class="mg-sub">' + L('सभी ', 'All ') + S.ranked.length + L(' फसलें आपके पानी, मज़दूर, पूँजी, मंडी और मौसम के हिसाब से क्रम में। किसी पर टैप करें।', ' crops ranked for your water, labour, money, market and season. Tap one.') + '</p>' +
      '<input class="mg-in mg-search" placeholder="🔎 ' + L('कोई भी फसल खोजें…', 'Search any crop…') + '" value="' + esc(S.query) + '" oninput="KrishiModern.search(this.value)">' +
      '<div class="mg-list">' + show.map(cropCard).join('') + '</div>' +
      (!S.showAll && !q && list.length > 10 ? '<button type="button" class="mg-more" onclick="KrishiModern.more()">' + L('बाकी ', 'Show all ') + (list.length - 10) + L(' फसलें भी दिखाएँ', ' more crops') + '</button>' : '') + '</div>';
  }
  function cropCard(p) {
    var c = p.c, open = S.open === p.code;
    var h = '<div class="mg-crop' + (open ? ' open' : '') + '"><button type="button" class="mg-crop-h" onclick="KrishiModern.toggle(\'' + p.code + '\')">' +
      '<span class="mg-ico">' + (c.icon || '🌱') + '</span><span class="mg-ct"><span class="mg-top"><b>' + esc(isEn() ? c.en : c.hi) + '</b>' + levelBadge(p.score) + '</span><small>' +
      (c.seasons || []).map(function (s) { return SEASON[s] ? L(SEASON[s][0], SEASON[s][1]) : s; }).join(' / ') + ' • ' + (WATER[c.water] ? L(WATER[c.water][0], WATER[c.water][1]) : '') + '</small>' +
      (p.income ? '<small class="mg-inc">' + L('अनुमानित कुल आमदनी ', 'Est. gross income ') + rng(p.income[0], p.income[1]) + '</small>' : '') + '</span><i class="fa-solid fa-chevron-down mg-chev"></i></button>';
    if (open) h += cropDetail(p);
    return h + '</div>';
  }
  function moneyRows(p) {
    var c = p.c, A = p.acres, rows = [];
    var a = num(A) + L(' एकड़', ' acres');
    if (c.cost && c.cost.basis === 'CACP') {
      if (p.cost) rows.push([L('खेती का ख़र्च', 'Cost of cultivation') + ' (' + a + ')', rng(p.cost[0], p.cost[1]), L('CACP लागत ₹', 'CACP cost ₹') + num(c.cost.perQtl, 0) + L('/क्विंटल × उपज; परिवार की मज़दूरी का मूल्य शामिल, ज़मीन का किराया व ब्याज अलग', '/qtl × yield; includes the value of family labour, excludes land rent and interest')]);
      else rows.push([L('लागत', 'Cost'), '₹' + num(c.cost.perQtl, 0) + L('/क्विंटल', '/qtl'), L('CACP उत्पादन लागत', 'CACP cost of production')]);
    } else if (c.cost) {
      rows.push([L('शुरुआती लागत का सरकारी मानक', 'Official start-up cost norm') + ' (' + a + ')', inr(c.cost.perAcre * A), (isEn() ? c.cost.en : c.cost.hi) + ' — MIDH 2025' + (c.cost.approx ? L(' (इसी वर्ग का मानक)', ' (norm for this category)') : '') +
        (c.cost.hdPerAcre ? L('; सघन बाग ', '; high density ') + inr(c.cost.hdPerAcre) + L('/एकड़', '/acre') : '') + (c.cost.uhdPerAcre ? L(', अति-सघन ', ', ultra-high density ') + inr(c.cost.uhdPerAcre) + L('/एकड़', '/acre') : '') +
        (c.cost.tcPerAcre ? L('; टिशू कल्चर पौध से ', '; with tissue-culture plants ') + inr(c.cost.tcPerAcre) + L('/एकड़', '/acre') : '') +
        (c.cost.protectedPerM2 ? L('; पॉलीहाउस में पौध व खेती ₹', '; inside a polyhouse ₹') + c.cost.protectedPerM2 + L('/m² अलग', '/m² extra') : '')]);
    } else rows.push([L('लागत', 'Cost'), L('सरकारी आँकड़ा नहीं', 'No official figure'), L('KVK या राज्य कृषि/बागवानी विभाग से लागत पूछें', 'Ask the KVK or state agriculture/horticulture department')]);
    var yq = (p.price && yieldForCom(c, p.price.com)) || c.yieldQ;
    if (yq) rows.push([L('उपज', 'Yield') + ' (' + a + ')', num(yq[0] * A) + '–' + num(yq[1] * A) + L(' क्विंटल', ' qtl'), num(yq[0]) + '–' + num(yq[1]) + L(' क्विंटल/एकड़ (उन्नत किस्मों की)', ' qtl/acre (improved varieties)') + (p.price && p.price.com ? ' • ' + esc(p.price.com) : '')]);
    else if (c.yieldText) rows.push([L('उपज', 'Yield'), esc(c.yieldText), L('प्रति एकड़ (किस्म के अनुसार)', 'per acre (by variety)')]);
    if (p.price) rows.push([L('भाव', 'Price'), inr(p.price.p) + L('/क्विंटल', '/qtl'), (p.price.kind === 'market' ? L('आपकी मंडी: ', 'Your market: ') : p.price.kind === 'state' ? L('राज्य का औसत: ', 'State median: ') : L('देश का औसत: ', 'All-India median: ')) + esc(p.price.where) + ' • ' + esc(p.price.date) + L(' • आज का भाव है; कटाई के महीने में भाव अलग होगा', ' • today\'s price; it will differ in the harvest month')]);
    else rows.push([L('भाव', 'Price'), L('दर्ज नहीं', 'Not recorded'), L('खरीदार/मंडी से भाव पहले पूछें', 'Ask a buyer or market first')]);
    if (p.income) rows.push([L('कुल आमदनी (अनुमान)', 'Gross income (estimate)'), rng(p.income[0], p.income[1]), L('उपज × भाव', 'yield × price') + (p.price.planned ? L(' (देश का औसत भाव ', ' (all-India median ') + inr(p.price.planned) + ')' : '')]);
    if (p.net) rows.push([L('शुद्ध बचत (अनुमान)', 'Net (estimate)'), rng(p.net[0], p.net[1]), L('आमदनी − CACP लागत' + (S.form.own === 'lease' ? '; पट्टे का किराया और घटाएँ' : ''), 'income − CACP cost' + (S.form.own === 'lease' ? '; also subtract the lease rent' : ''))]);
    return rows;
  }
  function techsFor(p) {
    var ids = p.c.techs || [], T2 = S.data.techniques, b = S.form.budget || 3;
    return ids.map(function (id) { return T2.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean)
      .sort(function (a, z) { return (a.need.budget > b) - (z.need.budget > b) || ({ proven: 0, growing: 1, new: 2, caution: 3 }[a.level] - { proven: 0, growing: 1, new: 2, caution: 3 }[z.level]); });
  }
  function cropDetail(p) {
    var c = p.c;
    var h = '<div class="mg-det">';
    h += '<ul class="mg-why">' + p.good.map(function (g) { return '<li class="g">✓ ' + esc(g) + '</li>'; }).join('') + p.warn.map(function (w) { return '<li class="w">⚠ ' + esc(w) + '</li>'; }).join('') + '</ul>';
    h += '<div class="mg-money">' + moneyRows(p).map(function (r) { return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b><small>' + r[2] + '</small></div>'; }).join('') + '</div>';
    h += '<div class="mg-facts">' +
      (c.sowHi ? '<span>🗓️ ' + esc(isEn() ? c.sowEn || c.sowHi : c.sowHi) + '</span>' : '') +
      (c.duration ? '<span>⏱️ ' + esc(c.duration) + (/^\d/.test(c.duration) ? L(' दिन', ' days') : '') + '</span>' : '') +
      (c.seedRate ? '<span>🌱 ' + esc(c.seedRate) + L(' बीज/पौध प्रति एकड़', ' seed per acre') + '</span>' : '') +
      ((c.soils || []).length ? '<span>🟫 ' + esc(soilNames(c)) + '</span>' : '') + '</div>';
    var vars = p.stateVars.length ? p.stateVars : c.varieties;
    h += '<h4>' + L('किस्में', 'Varieties') + (p.stateVars.length ? L(' (आपके राज्य के लिए)', ' (for your state)') : L(' (दूसरे राज्यों के लिए जारी — KVK से पूछें)', ' (released for other states — ask the KVK)')) + '</h4><div class="mg-vars">' +
      vars.slice(0, 4).map(function (v) { return '<div><b>' + esc(v.n) + '</b><small>' + esc(v.by) + (v.y && v.y !== '—' ? ' • ' + esc(v.y) + L(' क्विं/एकड़', ' qtl/acre') : '') + '</small></div>'; }).join('') + '</div>';
    var ts = techsFor(p);
    if (ts.length) h += '<h4>' + L('आधुनिक तकनीक जो इसमें काम आएगी', 'Modern techniques for this crop') + '</h4><div class="mg-tchips">' +
      ts.slice(0, 6).map(function (t) { return '<button type="button" class="mg-tchip ' + t.level + '" onclick="KrishiModern.tech(\'' + t.id + '\')">' + t.icon + ' ' + esc(isEn() ? t.en : t.hi) + '</button>'; }).join('') + '</div>';
    h += '<div class="mg-acts"><button type="button" class="mg-go" onclick="KrishiModern.report(\'' + p.code + '\')"><i class="fa-solid fa-file-pdf"></i> ' + L('प्रोजेक्ट रिपोर्ट (PDF)', 'Project report (PDF)') + '</button>' +
      '<a class="mg-link" href="' + SITE + '/crops/' + esc(c.slug) + '" target="_blank" rel="noopener"><i class="fa-solid fa-book-open"></i> ' + L('पूरी खेती गाइड', 'Full crop guide') + '</a>' +
      (window.KrishiSoilGap ? '<button type="button" class="mg-link" onclick="KrishiSoilGap.open(\'' + p.code + '\',\'' + esc(S.form.pin || '') + '\')"><i class="fa-solid fa-flask-vial"></i> ' + L('खाद की मात्रा (ज़िले की मिट्टी से)', 'Fertilizer dose (district soil)') + '</button>' : '') + '</div>';
    h += '<p class="mg-note">' + L('ये अनुमान सरकारी मानकों व मंडी भाव पर आधारित हैं, मुनाफ़े की गारंटी नहीं। पैसा लगाने से पहले KVK, बागवानी विभाग व बैंक से जाँच करें।', 'Estimates from official norms and market prices, not a promise of profit. Check with the KVK, horticulture department and bank before investing.') + '</p>';
    return h + '</div>';
  }
  function savedView() {
    var list = saved();
    if (!list.length) return '';
    return '<div class="mg-card"><h3 class="mg-h"><i class="fa-solid fa-folder-open"></i> ' + L('मेरी सहेजी योजनाएँ', 'My saved plans') + '</h3><div class="mg-saved">' +
      list.map(function (x, i) {
        return '<div><span><b>' + esc(x.icon || '🌱') + ' ' + esc(isEn() ? x.en : x.hi) + '</b><small>' + esc(x.place) + ' • ' + num(x.form.acres || 1) + L(' एकड़', ' acres') + ' • ' + esc(x.at) + '</small></span>' +
          '<button type="button" onclick="KrishiModern.restore(' + i + ')">' + L('खोलें', 'Open') + '</button><button type="button" class="x" aria-label="' + L('हटाएँ', 'Remove') + '" onclick="KrishiModern.unsave(' + i + ')">✕</button></div>';
      }).join('') + '</div></div>';
  }
  var LEVEL = { proven: ['आज़माई हुई', 'Proven'], growing: ['तेज़ी से बढ़ रही', 'Growing fast'], new: ['नई', 'New'], caution: ['सावधानी', 'Caution'] };
  function techView() {
    var d = S.data, cat = S.techCat;
    var h = '<div class="mg-cats">' + [{ id: 'all', icon: '✨', hi: 'सभी', en: 'All' }].concat(d.cats).map(function (c) {
      return '<button type="button" class="mg-chip' + (cat === c.id ? ' on' : '') + '" onclick="KrishiModern.cat(\'' + c.id + '\')">' + c.icon + ' ' + esc(isEn() ? c.en : c.hi) + '</button>';
    }).join('') + '</div>';
    d.cats.filter(function (c) { return cat === 'all' || cat === c.id; }).forEach(function (c) {
      var ts = d.techniques.filter(function (t) { return t.cat === c.id; });
      if (!ts.length) return;
      h += '<h3 class="mg-sec">' + c.icon + ' ' + esc(isEn() ? c.en : c.hi) + '</h3><div class="mg-tgrid">' + ts.map(techCard).join('') + '</div>';
    });
    return h + '<p class="mg-note">' + L('लागत व अनुदान: MIDH 2025, PMKSY-PDMC 2023, PMMSY, SMAM, PM-KUSUM व ICAR — हर महीने स्रोत दोबारा जाँचे जाते हैं। अनुदान राज्य के अनुसार बदलता है; आवेदन से पहले ज़िला बागवानी/कृषि अधिकारी से पुष्टि करें।', 'Costs and subsidies: MIDH 2025, PMKSY-PDMC 2023, PMMSY, SMAM, PM-KUSUM and ICAR — sources re-checked every month. Subsidy varies by state; confirm with the district horticulture/agriculture officer before applying.') + '</p>';
  }
  function techCard(t) {
    var src = (t.src || []).map(function (k) { return S.data.sources[k]; }).filter(Boolean);
    var lv = LEVEL[t.level] || LEVEL.proven, open = S.open === 't:' + t.id;
    return '<div class="mg-tech ' + t.level + (open ? ' open' : '') + '" id="mgT_' + t.id + '"><button type="button" class="mg-tech-h" onclick="KrishiModern.toggle(\'t:' + t.id + '\')">' +
      '<span class="mg-tico">' + t.icon + '</span><span class="mg-ct"><b>' + esc(isEn() ? t.en : t.hi) + '</b><small>' + esc(t.what) + '</small></span><span class="mg-lv ' + t.level + '">' + L(lv[0], lv[1]) + '</span></button>' +
      (open ? '<div class="mg-det">' +
        '<h4>' + L('कैसे करें', 'How it is done') + '</h4><ol>' + t.how.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
        (t.suits ? '<p><b>' + L('किन फसलों में', 'Suits') + ':</b> ' + esc(t.suits) + '</p>' : '') +
        '<div class="mg-money">' +
        (t.cost && t.cost.hi ? '<div><span>' + L('लागत', 'Cost') + '</span><b>' + esc(t.cost.hi) + '</b></div>' : '') +
        (t.subsidy ? '<div><span>' + L('अनुदान', 'Subsidy') + '</span><b>' + esc(t.subsidy) + '</b></div>' : '') + '</div>' +
        (t.watch ? '<p class="mg-warn">⚠ ' + esc(t.watch) + '</p>' : '') +
        (src.length ? '<p class="mg-src">' + L('स्रोत: ', 'Source: ') + src.map(function (s) {
          var ck = s.checked;
          return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(isEn() ? s.titleEn : s.titleHi) + ' (' + esc(s.year) + ')</a>' +
            (ck && ck.changed ? ' <em class="mg-chg">' + L('स्रोत बदला — आँकड़े दोबारा जाँचे जा रहे हैं', 'source updated — figures being re-checked') + '</em>' : ck && ck.date ? ' <small>' + L('जाँचा ', 'checked ') + esc(ck.date) + '</small>' : '');
        }).join('; ') + '</p>' : '') + '</div>' : '') + '</div>';
  }

  // ---------------------------------------------------------------- report (PDF)
  function report(code) {
    var p = planFor(code), c = p.c, f = S.form, en = isEn();
    if (!window.KrishiFiles || !window.KrishiFiles.makePdf) return alert(L('रिपोर्ट बनाने का हिस्सा अभी लोड नहीं हुआ।', 'The report maker has not loaded yet.'));
    var today = new Date().toLocaleDateString(en ? 'en-IN' : 'hi-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    var W = { 1: L('केवल बारिश', 'Rain only'), 2: L('सीमित सिंचाई', 'Limited irrigation'), 3: L('पूरे साल पक्का पानी', 'Assured all year') };
    var LB = { 1: L('केवल परिवार', 'Family only'), 2: L('कुछ मज़दूर', 'Some hired help'), 3: L('भरपूर', 'Plenty') };
    var BG = { 1: L('₹50,000 तक', 'Up to ₹50,000'), 2: L('₹50,000 – 5 लाख', '₹50,000 – 5 lakh'), 3: L('₹5 लाख से ज़्यादा', 'Above ₹5 lakh') };
    var B = [], P = function (t, s) { B.push({ t: t, s: s }); };
    P('h1', L('मृदक परियोजना रिपोर्ट: ', 'Mridak project report: ') + (en ? c.en : c.hi + ' (' + c.en + ')'));
    P('small', L('नमूना रिपोर्ट • बनाई गई ', 'Sample report • made on ') + today + ' • mridak.com');
    P('small', L('यह सरकारी मानकों और मंडी भाव पर आधारित अनुमान है, मुनाफ़े की गारंटी नहीं। पैसा लगाने या कर्ज़ लेने से पहले KVK, बागवानी/कृषि विभाग और बैंक से जाँच करें।', 'Estimates from official norms and market prices, not a promise of profit. Check with the KVK, the horticulture/agriculture department and the bank before investing or borrowing.'));
    B.push({ t: 'line' });
    P('h2', L('1. किसान व खेत', '1. Farmer and farm'));
    P('p', L('स्थान: ', 'Place: ') + [S.loc && S.loc.district, S.loc && (en ? S.loc.state : S.loc.stateHi || S.loc.state)].filter(Boolean).join(', ') + (f.pin ? ' • PIN ' + f.pin : ''));
    P('p', L('ज़मीन: ', 'Land: ') + num(p.acres) + L(' एकड़', ' acres') + ' (' + (f.own === 'lease' ? L('पट्टे की', 'leased') : L('अपनी', 'own')) + ')' + (f.water ? L(' • पानी: ', ' • Water: ') + W[f.water] : '') + (f.labour ? L(' • मज़दूर: ', ' • Labour: ') + LB[f.labour] : '') + (f.budget ? L(' • पूँजी: ', ' • Money: ') + BG[f.budget] : ''));
    P('p', L('उपयुक्तता: ', 'Fit: ') + p.score + '%');
    p.good.forEach(function (g) { P('small', '✓ ' + g); });
    p.warn.forEach(function (w) { P('small', '⚠ ' + w); });
    P('h2', L('2. मंडी', '2. Market'));
    var ch = marketIndex().filter(function (m) { return S.chosen[m.id]; });
    var me = S.loc && centreOf(S.loc.state, S.loc.district);
    if (ch.length) ch.forEach(function (m) { P('p', '• ' + m.market + ', ' + m.district + (norm(m.district) === norm(S.loc.district) ? L(' — आपका ज़िला', ' — your district') : me && m.at ? ' — ~' + Math.round(km(me, m.at)) + L(' किमी सीधी दूरी', ' km straight-line') : '') + (m.prices[code] ? L(' — आज का भाव ', ' — price ') + inr(m.prices[code][0]) + L('/क्विंटल (', '/qtl (') + m.prices[code][1] + ')' : L(' — इस फसल का भाव दर्ज नहीं', ' — no price for this crop'))); });
    else P('p', L('कोई मंडी नहीं चुनी गई।', 'No market chosen.'));
    if (p.price) P('small', L('योजना में भाव: ', 'Price used: ') + inr(p.price.p) + L('/क्विंटल — ', '/qtl — ') + p.price.where + ', ' + p.price.date + L(' (एगमार्कनेट, data.gov.in)', ' (Agmarknet, data.gov.in)'));
    P('h2', L('3. फसल योजना', '3. Crop plan'));
    P('p', L('मौसम: ', 'Season: ') + (c.seasons || []).map(function (s) { return SEASON[s] ? L(SEASON[s][0], SEASON[s][1]) : s; }).join(' / ') + (c.sowHi ? L(' • बुवाई: ', ' • Sowing: ') + (en ? c.sowEn || c.sowHi : c.sowHi) : ''));
    if (c.duration) P('p', L('अवधि: ', 'Duration: ') + c.duration + (/^\d/.test(c.duration) ? L(' दिन', ' days') : ''));
    if (c.seedRate) P('p', L('बीज/पौध दर: ', 'Seed rate: ') + c.seedRate + L(' प्रति एकड़', ' per acre'));
    if ((c.soils || []).length) P('p', L('उपयुक्त मिट्टी: ', 'Suitable soil: ') + soilNames(c) + (c.ph ? ' • pH ' + c.ph : ''));
    P('p', L('पानी की ज़रूरत: ', 'Water need: ') + (WATER[c.water] ? L(WATER[c.water][0], WATER[c.water][1]).replace(/💧/g, '') : ''));
    var vars = p.stateVars.length ? p.stateVars : c.varieties;
    P('p', L('किस्में', 'Varieties') + (p.stateVars.length ? '' : L(' (दूसरे राज्यों के लिए जारी)', ' (released for other states)')) + ':');
    vars.slice(0, 5).forEach(function (v) { P('small', '• ' + v.n + ' — ' + v.by + (v.d ? ', ' + v.d : '') + (v.y && v.y !== '—' ? ', ' + v.y + L(' क्विं/एकड़', ' qtl/acre') : '')); });
    P('h2', L('4. अनुमानित लागत व आमदनी', '4. Estimated cost and income'));
    moneyRows(p).forEach(function (r) { P('p', r[0] + ': ' + r[1]); P('small', r[2]); });
    var ts = techsFor(p).slice(0, 6);
    if (ts.length) {
      P('h2', L('5. आधुनिक तकनीकें', '5. Modern techniques'));
      ts.forEach(function (t) { P('p', t.icon + ' ' + (en ? t.en : t.hi) + ' (' + L(LEVEL[t.level][0], LEVEL[t.level][1]) + ')'); if (t.cost && t.cost.hi) P('small', L('लागत: ', 'Cost: ') + t.cost.hi); if (t.subsidy) P('small', L('अनुदान: ', 'Subsidy: ') + t.subsidy); if (t.watch) P('small', '⚠ ' + t.watch); });
    }
    P('h2', L('6. आगे क्या करें', '6. Next steps'));
    [L('मिट्टी व पानी की जाँच कराएँ (सॉयल हेल्थ कार्ड)।', 'Get soil and water tested (Soil Health Card).'),
      L('इस रिपोर्ट के साथ अपने KVK या ज़िला बागवानी/कृषि अधिकारी से मिलें; अनुदान का आवेदन वहीं से।', 'Meet your KVK or district horticulture/agriculture officer with this report; subsidies are applied for there.'),
      L('बीज/पौध केवल सरकारी संस्था या प्रमाणित नर्सरी से लें।', 'Buy seed or plants only from government bodies or certified nurseries.'),
      L('बेचने के लिए मंडी या ख़रीदार पहले तय करें।', 'Fix the market or buyer before sowing.'),
      L('पूँजी के लिए किसान क्रेडिट कार्ड (KCC) या बैंक से बात करें।', 'For money, talk to your bank about a Kisan Credit Card (KCC).'),
      L('किसान कॉल सेंटर: 1800-180-1551 (मुफ़्त)।', 'Kisan Call Centre: 1800-180-1551 (free).')].forEach(function (x) { P('p', '• ' + x); });
    B.push({ t: 'line' });
    P('h2', L('स्रोत', 'Sources'));
    var keys = {}; if (c.cost) keys[c.cost.src] = 1; ts.forEach(function (t) { (t.src || []).forEach(function (k) { keys[k] = 1; }); });
    Object.keys(keys).forEach(function (k) { var s = S.data.sources[k]; if (s) P('small', '• ' + (en ? s.titleEn : s.titleHi) + ' (' + s.org + ', ' + s.year + ') — ' + s.url); });
    P('small', L('• मंडी भाव: एगमार्कनेट, data.gov.in • किस्में: ICAR व राज्य कृषि विश्वविद्यालय (मृदक फसल सूची)', '• Market prices: Agmarknet, data.gov.in • Varieties: ICAR and state agricultural universities (Mridak crop list)'));
    var bytes = window.KrishiFiles.makePdf(B, { watermark: en ? 'SAMPLE' : 'नमूना • SAMPLE' });
    var how = window.KrishiFiles.save('mridak-' + c.slug + '-report.pdf', 'application/pdf', bytes);
    if (how === 'unsupported') alert(L('रिपोर्ट सहेजने के लिए ऐप अपडेट करें।', 'Update the app to save the report.'));
    savePlan(p);
  }

  // ---------------------------------------------------------------- saved plans (this phone only)
  function saved() { try { return JSON.parse(localStorage.getItem(PLANS_KEY) || '[]'); } catch (e) { return []; } }
  function savePlan(p) {
    var list = saved().filter(function (x) { return !(x.code === p.code && x.form.pin === S.form.pin); });
    list.unshift({ code: p.code, hi: p.c.hi, en: p.c.en, icon: p.c.icon, form: Object.assign({}, S.form), chosen: Object.keys(S.chosen), loc: S.loc,
      place: [S.loc && S.loc.district, S.loc && (S.loc.stateHi || S.loc.state)].filter(Boolean).join(', '), at: new Date().toISOString().slice(0, 10) });
    try { localStorage.setItem(PLANS_KEY, JSON.stringify(list.slice(0, 10))); } catch (e) { /* storage full */ }
    render();
  }

  // ---------------------------------------------------------------- actions
  function prefill() {
    if (S._pre) return; S._pre = true;
    try {
      var ctx = window.getFarmerContext ? window.getFarmerContext() : null;
      var sp = window.KrishiLocation && window.KrishiLocation.getPin ? window.KrishiLocation.getPin() : null;
      if (sp) S.form.pin = sp.pin; else if (ctx && /^\d{6}$/.test(ctx.pincode || '')) S.form.pin = ctx.pincode;
      if (ctx && ctx.areaAcres) S.form.acres = String(ctx.areaAcres);
    } catch (e) { /* no profile */ }
  }
  // The Mandi screen's own loader (live price server + our daily file, newest wins) for the farmer's
  // state and the states of nearby markets, so the planner always shows the same latest price.
  function histKey(state) { return Object.keys(S.hist || {}).filter(function (k) { return stName(k) === stName(state); })[0] || state; }
  function overlay(state, d) {
    if (!d || !d.crops) return 0;
    S.hist = S.hist || {};
    var key = histKey(state), st = S.hist[key] || (S.hist[key] = {}), n = 0;
    Object.keys(d.crops).forEach(function (code) {
      var c = d.crops[code], old = st[code];
      if (!c || !(c.markets || []).length || (old && old.date >= c.latestArrivalDate && old.markets.length >= c.markets.length)) return;
      st[code] = { date: c.latestArrivalDate, com: c.com || (old && old.com), median: c.median || (old && old.median), count: c.count, days: c.days || (old && old.days) || [],
        markets: c.markets.map(function (m) { return [m.market, m.district, m.variety, m.minInrPerQtl, m.modalInrPerQtl, m.maxInrPerQtl, m.arrivalDate]; }) };
      n++;
    });
    return n;
  }
  function refreshLive(loc) {
    var MD = window.KrishiMandiDaily;
    if (!MD || !MD.load) return Promise.resolve(0);
    var states = {}; states[stName(loc.state)] = 1;
    (S.markets.list || []).forEach(function (x) { states[x.m.state] = 1; });
    var list = Object.keys(states).slice(0, 4);
    return Promise.all(list.map(function (st) { return MD.load(st).then(function (d) { return overlay(st, d); }).catch(function () { return 0; }); }))
      .then(function (r) { return r.reduce(function (a, b) { return a + b; }, 0); });
  }
  function find() {
    var pin = String(S.form.pin || '').trim();
    if (!/^[1-9]\d{5}$/.test(pin)) { S.msg = L('6 अंकों का सही पिन कोड लिखें।', 'Enter a valid 6-digit PIN code.'); return render(); }
    S.msg = L('पिन से इलाका खोज रहे हैं…', 'Finding your area…'); render();
    var KL = window.KrishiLocation;
    (KL && KL.lookupPincode ? KL.lookupPincode(pin) : Promise.reject(new Error('NO_RESOLVER'))).then(function (loc) {
      if (KL.setPin) KL.setPin(pin, loc);
      S.msg = ''; S.loc = loc; S._mi = null;
      S.markets = nearestMarkets(loc); S.chosen = {};
      S.markets.list.slice(0, 2).forEach(function (x) { S.chosen[x.m.id] = 1; });
      rankAll(); S.open = S.ranked[0] && S.ranked[0].code; S.showAll = false;
      S.liveNote = L('मंडी सर्वर से आज के ताज़ा भाव देख रहे हैं…', 'Checking the market server for the latest prices…');
      render();
      var el = root() && root().querySelector('.mg-mkts'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      refreshLive(loc).then(function (n) {
        S.liveNote = '';
        if (S.loc !== loc) return;
        if (n) {
          var keep = S.chosen; S._mi = null; S.markets = nearestMarkets(loc);
          var ids = {}; S.markets.list.forEach(function (x) { ids[x.m.id] = 1; });
          S.chosen = {}; Object.keys(keep).forEach(function (id) { if (ids[id]) S.chosen[id] = 1; });
          if (!Object.keys(S.chosen).length) S.markets.list.slice(0, 2).forEach(function (x) { S.chosen[x.m.id] = 1; });
          rankAll();
        }
        render();
      });
    }).catch(function (e) {
      S.msg = e && e.message === 'PINCODE_NOT_FOUND' ? L('यह पिन कोड नहीं मिला। दोबारा जाँचें।', 'PIN code not found. Please check.') : L('इलाका नहीं मिला — इंटरनेट जाँचें।', 'Could not find the area — check the internet.');
      render();
    });
  }
  // PIN changed on another screen → start from it here too
  window.addEventListener('krishi:pin', function (e) {
    var p = e && e.detail && e.detail.pin; if (!p || p === S.form.pin) return;
    S.form.pin = p; S.loc = null; S._mi = null;
  });
  window.KrishiModern = {
    open: function () { prefill(); render(); },
    tab: function (t) { S.tab = t; S.open = null; render(); },
    set: function (k, v, quiet) { S.form[k] = /^(water|labour|budget)$/.test(k) ? Number(v) : v; if (S.ranked && !quiet) rankAll(); if (!quiet) render(); else if (S.ranked && k === 'acres') { rankAll(); var r = root().querySelector('.mg-list'); if (r) r.innerHTML = (S.showAll ? S.ranked : S.ranked.slice(0, 10)).map(cropCard).join(''); } },
    find: find,
    pickAt: function (i) { var x = S.markets.list[i]; if (!x) return; var id = x.m.id; if (S.chosen[id]) delete S.chosen[id]; else S.chosen[id] = 1; rankAll(); render(); },
    toggle: function (code) { S.open = S.open === code ? null : code; render(); },
    more: function () { S.showAll = true; render(); },
    search: function (q) { S.query = q; var el = root().querySelector('.mg-list'); if (!el) return; var list = S.ranked.filter(function (p) { return (p.c.hi + ' ' + p.c.en).toLowerCase().indexOf(q.trim().toLowerCase()) >= 0; }); el.innerHTML = (q.trim() || S.showAll ? list : list.slice(0, 10)).map(cropCard).join(''); },
    cat: function (c) { S.techCat = c; render(); },
    tech: function (id) { S.tab = 'tech'; S.techCat = 'all'; S.open = 't:' + id; render(); var el = document.getElementById('mgT_' + id); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    report: report,
    restore: function (i) {
      var x = saved()[i]; if (!x) return;
      S.form = Object.assign({}, S.form, x.form); S.loc = x.loc; S._mi = null; S.chosen = {};
      (x.chosen || []).forEach(function (id) { S.chosen[id] = 1; });
      S.markets = x.loc ? nearestMarkets(x.loc) : { list: [] }; rankAll(); S.open = x.code; S.tab = 'plan'; render();
      if (x.loc) refreshLive(x.loc).then(function (n) { if (n && S.loc === x.loc) { S._mi = null; S.markets = nearestMarkets(x.loc); rankAll(); render(); } });
    },
    unsave: function (i) { var l = saved(); l.splice(i, 1); try { localStorage.setItem(PLANS_KEY, JSON.stringify(l)); } catch (e) { /* ignore */ } render(); },
    _test: { overlay: overlay, S: S, planFor: planFor, priceFor: priceFor, nearestMarkets: nearestMarkets, centreOf: centreOf, load: load }
  };
})();
