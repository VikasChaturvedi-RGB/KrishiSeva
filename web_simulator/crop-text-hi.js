// ============================================================================
// MRIDAK — Hindi for the short English phrases in the crop almanac
// (seed rate, duration, yield). Used by the app and by the public crop pages
// (scripts/seo/build_crop_pages.mjs), so both always say the same thing.
// A unit is added only to a bare number: "Bearing from year 3" never becomes days.
// ============================================================================
(function (root) {
  'use strict';
  var R = [ // longest / most specific first
    [/8–10 t FFB\/acre\/year \(mature, irrigated\)/g, '8–10 टन फल-गुच्छे/एकड़/वर्ष (तैयार सिंचित बाग)'],
    [/~?([\d–]+) kg dry rubber\/acre\/year/gi, 'लगभग $1 kg सूखा रबर/एकड़/वर्ष'], [/([\d–]+) kg oil(?: per acre|\/acre\/year)/gi, '$1 kg तेल/एकड़'],
    [/([\d–]+) nuts\/palm\/year/gi, '$1 फल/पेड़/वर्ष'], [/([\d–]+) kg chali\/palm/gi, '$1 kg सूखी सुपारी/पेड़'], [/([\d–]+) kg nuts\/tree/gi, '$1 kg काजू/पेड़'],
    [/([\d–]+) stems\/m²\/year/gi, '$1 डंडियाँ/वर्ग मीटर/वर्ष'], [/([\d–]+) (?:flowers)\/plant\/year/gi, '$1 फूल/पौधा/वर्ष'], [/([\d–]+) spikes\/plant\/year/gi, '$1 फूल-डंडियाँ/पौधा/वर्ष'],
    [/([\d.–]+) lakh spikes\/acre/gi, '$1 लाख फूल-डंडियाँ/एकड़'], [/([\d.–]+) lakh stems/gi, '$1 लाख डंडियाँ/एकड़'], [/([\d–]+) thousand spikes/gi, '$1 हज़ार फूल-डंडियाँ/एकड़'],
    [/Year-round loose flowers/gi, 'पूरे साल खुले फूल'],
    [/Bearing from year ([\d–]+)/gi, '$1 साल बाद फल'], [/Fruits? from year ([\d–]+)/gi, '$1 साल बाद फल'], [/Fruits from ([\d–]+) months/gi, '$1 महीने बाद फल'],
    [/Flowers from year ([\d–]+)/gi, '$1 साल बाद फूल'], [/Flowers from ([\d–]+) months/gi, '$1 महीने बाद फूल'], [/Spikes from ([\d–]+) months/gi, '$1 महीने बाद फूल-डंडियाँ'],
    [/Flowering in ([\d–]+) days/gi, '$1 दिन में फूल'], [/Plucking from year ([\d–]+)/gi, '$1 साल बाद पत्ती-तुड़ाई'], [/Tapping from year ([\d–]+)/gi, '$1 साल बाद रबर निकालना'],
    [/([\d–]+) months to first pods/gi, '$1 महीने में पहली फलियाँ'], [/([\d–]+) months to fruit/gi, '$1 महीने में फल'], [/([\d–]+) days to first fruit/gi, '$1 दिन में पहला फल'],
    [/([\d–]+) to first pick\b/gi, '$1 दिन में पहली तुड़ाई'], [/([\d–]+) months/gi, '$1 महीने'], [/([\d–]+) cuts/gi, '$1 कटाई'],
    [/\(nursery to harvest\)/gi, '(नर्सरी से कटाई)'], [/\(multiple pickings\)/gi, '(कई तुड़ाई)'], [/\(first picking\)/gi, '(पहली तुड़ाई तक)'], [/\(first harvest\)/gi, '(पहली कटाई तक)'], [/\(after transplant\)/gi, '(रोपाई के बाद)'],
    [/\(to flower\)/gi, '(फूल आने तक)'], [/\(to spike\)/gi, '(फूल-डंडी आने तक)'], [/\(mature fruit\)/gi, '(पका फल)'], [/\(grafted\)/gi, '(कलमी)'], [/\(standard\)/gi, '(सामान्य)'], [/\(leaf\)/gi, '(पत्ती)'],
    [/\(made tea, per acre\)/gi, '(तैयार चाय)'], [/\(clean coffee, per acre\)/gi, '(साफ़ कॉफ़ी)'], [/\(dry, per acre\)/gi, '(सूखा)'], [/\(dry flowers\)/gi, '(सूखे फूल)'], [/\(loose flowers\)/gi, '(खुले फूल)'], [/\(flowers\)/gi, '(फूल)'],
    [/\(green fodder\)/gi, '(हरा चारा)'], [/\(fodder\)/gi, '(चारे हेतु)'], [/\(green pods?\)/gi, '(हरी फली)'], [/\(green leaves\)/gi, '(हरी पत्ती)'], [/\(green\)/gi, '(हरी)'], [/\(dry\)/gi, '(सूखी)'], [/\(fresh\)/gi, '(ताज़ा)'], [/\(pods\)/gi, '(फली)'], [/\(fibre\)/gi, '(रेशा)'], [/\(high density\)/gi, '(सघन बाग)'],
    [/^Early\b/g, 'अगेती'], [/^Mid-late\b/g, 'मध्यम-पछेती']
  ];
  var SEED = [
    [/high[- ]density(?: planting)?/gi, 'सघन रोपाई'], [/hybrid seed/gi, 'हाइब्रिड बीज'], [/tissue[- ]culture/gi, 'टिशू कल्चर'], [/three-bud setts/gi, 'तीन आँख के टुकड़े'], [/seed tubers/gi, 'बीज कंद'], [/rooted (?:cuttings|suckers)/gi, 'जड़ वाली कलमें'],
    [/bottle gourd/gi, 'लौकी'], [/bold seed/gi, 'मोटा बीज'], [/green manure/gi, 'हरी खाद'], [/line sow(?:ing|n)/gi, 'कतार में बुवाई'], [/direct(?:[- ](?:sown|seeded|sowing|seeding))?/gi, 'सीधी बुवाई'], [/timely sown/gi, 'समय पर बुवाई'], [/late sown/gi, 'पछेती'],
    [/nursery transplant/gi, 'रोपाई'], [/stem cuttings/gi, 'तने की कलमें'], [/shade[- ]net/gi, 'शेड नेट'], [/, ?1\.5 inch deep on ridges/gi, ''], [/grain variety/gi, 'दाना किस्म'], [/raised beds/gi, 'उठी क्यारी'], [/double row/gi, 'दोहरी कतार'], [/split standard/gi, 'विभाजित'], [/male plants?/gi, 'नर पौधे'], [/female plants?/gi, 'मादा पौधे'], [/small corms/gi, 'छोटे कंद'], [/for first cut/gi, 'पहली कटाई हेतु'], [/mix with sand/gi, 'रेत मिलाकर'], [/bunch type/gi, 'गुच्छा किस्म'],
    [/\(1 male : (\d+) female\)/gi, '(1 नर : $1 मादा)'], [/1 male : (\d+) female/gi, '1 नर : $1 मादा'], [/small seed/gi, 'छोटा दाना'], [/\(bold\)/gi, '(मोटा दाना)'], [/split seed/gi, 'दो भाग किया बीज'], [/triangle/gi, 'तिकोनी रोपाई'], [/Standard ~/g, 'सामान्य ~'], [/air-layers/gi, 'गूटी पौधे'], [/on T-bar/gi, 'टी-बार'], [/\(OP\)/g, '(सामान्य किस्म)'], [/ at (?=\d)/g, ', दूरी '],
    [/\(?\bper acre\)?/gi, ''], [/plants/gi, 'पौधे'], [/nursery/gi, 'नर्सरी'], [/\btray\b/gi, 'ट्रे'], [/cuttings/gi, 'कलमें'], [/suckers/gi, 'सकर'], [/rhizomes?/gi, 'प्रकंद'], [/grafts|grafted/gi, 'कलमी पौधे'], [/budded/gi, 'चश्मा चढ़े'], [/seedlings/gi, 'पौध'], [/polyhouse/gi, 'पॉलीहाउस'], [/bulbs/gi, 'कंद'], [/cormels/gi, 'छोटे कंद'], [/corms?/gi, 'कंद'], [/tubers/gi, 'कंद'], [/pieces|bits/gi, 'टुकड़े'], [/cloves/gi, 'कलियाँ'], [/runners/gi, 'रनर'], [/air layers/gi, 'गूटी पौधे'], [/vines?/gi, 'बेल'], [/standards/gi, 'सहारा पेड़'], [/posts/gi, 'खंभे'], [/kernels/gi, 'दाना बीज'], [/lakh/gi, 'लाख'],
    [/hybrid/gi, 'हाइब्रिड'], [/open[- ]field/gi, 'खुला खेत'], [/open/gi, 'खुला खेत'], [/transplanted|transplant/gi, 'रोपाई'], [/irrigated/gi, 'सिंचित'], [/rainfed/gi, 'असिंचित'], [/sole/gi, 'अकेली फसल'], [/intercrop/gi, 'मिश्रित फसल'], [/kharif/gi, 'खरीफ'], [/summer/gi, 'गर्मी'], [/rainy/gi, 'बरसात'], [/\bdesi\b/gi, 'देसी'], [/kabuli/gi, 'काबुली'], [/\bDSR\b/g, 'सीधी बुवाई'], [/\butera\b/gi, 'उतेरा'], [/\bHDPS\b/g, 'सघन बुवाई'], [/\bfine\b/gi, 'महीन'], [/\bbush\b/gi, 'झाड़ीदार'], [/melon/gi, 'खरबूजा'], [/okra/gi, 'भिंडी'], [/mustard/gi, 'सरसों'], [/vegetable/gi, 'सब्ज़ी'], [/garden/gi, 'बगीचा'], [/trellis|pergola/gi, 'मचान'], [/\btall\b/gi, 'लंबी'], [/\bdwarf\b/gi, 'बौनी'], [/arabica/gi, 'अरेबिका'], [/robusta/gi, 'रोबस्टा'], [/\bqtl\b/gi, 'क्विंटल'], [/\bgrain\b/gi, 'दाना'], [/\bfodder\b/gi, 'चारा'], [/\bpond\b/gi, 'तालाब'], [/\bpots?\b/gi, 'गमले'], [/\bbenches\b/gi, 'बेंच'], [/\bbeds\b/gi, 'क्यारी'], [/\bfield\b/gi, 'खेत'], [/\brows?\b/gi, 'कतार'], [/\broots\b/gi, 'जड़ें'], [/\bseeds?\b/gi, 'बीज'], [/\beach\b/gi, 'प्रत्येक'], [/\bwith\b/gi, 'के साथ'], [/\bfor\b/gi, 'हेतु'], [/\bstem\b/gi, 'तना'], [/\bvariety\b/gi, 'किस्म'], [/\bsmall\b/gi, 'छोटे'], [/\bhigh\b/gi, 'अधिक'], [/\blate\b/gi, 'देर'], [/\bculture\b/gi, '']
  ];
  function run(list, s) { s = String(s == null ? '' : s).trim(); list.forEach(function (r) { s = s.replace(r[0], r[1]); }); return s.replace(/\(\s+/g, '(').replace(/\s+([),])/g, '$1').replace(/\(\)/g, '').replace(/\s{2,}/g, ' ').replace(/\s*,\s*$/, '').trim(); }
  var NUM = /^[0-9–\-\s.]+$/;
  var api = {
    seed: function (s) { return run(SEED, s); },
    days: function (s) { s = String(s == null ? '' : s).trim(); if (!s || s === '—') return ''; return NUM.test(s) ? s + ' दिन' : run(R, s).replace(/^([0-9–]+) \((नर्सरी|कई|पहली|रोपाई|फूल|पका|हरी|चारे|सूखी|ताज़ा)/, '$1 दिन ($2'); },
    yield: function (s) { s = String(s == null ? '' : s).trim(); if (!s || s === '—') return ''; return NUM.test(s) ? s + ' क्विंटल/एकड़' : run(R, s).replace(/^([0-9.–]+) \(/, '$1 क्विंटल/एकड़ ('); },
    // Several varieties → one honest line: number range where numbers are bare, else the phrases
    summary: function (vals, kind) {
      var bare = [], other = [];
      vals.forEach(function (v) { v = String(v == null ? '' : v).trim(); if (!v || v === '—') return; if (NUM.test(v)) bare.push(v); else { var t = api[kind](v); if (other.indexOf(t) < 0) other.push(t); } });
      var out = [];
      if (bare.length) { var n = bare.join(' ').match(/\d+(?:\.\d+)?/g).map(Number), lo = Math.min.apply(null, n), hi = Math.max.apply(null, n); out.push(api[kind](lo === hi ? String(lo) : lo + '–' + hi)); }
      // "3–4 साल बाद फल" + "5 साल बाद फल" → "3–5 साल बाद फल"
      var groups = {}, order = [];
      other.forEach(function (t) {
        var m = /^(लगभग )?([\d.]+)(?:–([\d.]+))?(\s.+)$/.exec(t), key = m ? (m[1] || '') + '#' + m[4] : t;
        if (!groups[key]) { groups[key] = m ? { pre: m[1] || '', lo: Infinity, hi: -Infinity, rest: m[4] } : { text: t }; order.push(key); }
        if (m) { groups[key].lo = Math.min(groups[key].lo, Number(m[2])); groups[key].hi = Math.max(groups[key].hi, Number(m[3] || m[2])); }
      });
      other = order.map(function (k) { var g = groups[k]; return g.text || g.pre + (g.lo === g.hi ? g.lo : g.lo + '–' + g.hi) + g.rest; });
      return out.concat(other.slice(0, bare.length ? 2 : 3)).join(' • ');
    }
  };
  root.KrishiCropText = api;
})(typeof self !== 'undefined' ? self : globalThis);
