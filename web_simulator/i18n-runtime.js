// ============================================================================
// MRIDAK — WHOLE-APP TRANSLATION RUNTIME (works offline once a pack is loaded)
// ----------------------------------------------------------------------------
// The app's content is written in Hindi. For any other language this script
// loads i18n/<lang>.json (built by scripts/i18n/translate_packs.mjs) and
// translates every Hindi text node, placeholder/title/aria-label, alert and
// spoken text — including content rendered later (MutationObserver).
// Switching back to Hindi restores the original text exactly.
// normalise() and hashKey() MUST match scripts/i18n/i18n-common.mjs.
// ============================================================================
(function () {
  'use strict';
  var DEVA = /[ऀ-ॿ]/;
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1, PRE: 1 };

  var packs = {};
  var activeLang = 'hi';
  var exact = null;      // hash → translation
  var templates = [];    // [{ re, tgt }]
  var nodes = new Map(); // Text node → { src, out }
  var attrNodes = new Map(); // Element → { attr: { src, out } }
  var observer = null;
  var applying = false;
  var pending = new Set();
  var flushTimer = null;

  function normalise(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function hashKey(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function compile(pack) {
    exact = pack.strings || {};
    templates = (pack.templates || []).map(function (t) {
      var src = normalise(t[0]);
      // literal text between placeholders must exist, else the pattern matches anything
      var literal = src.replace(/\{\d+\}/g, '').trim();
      if (literal.length < 2) return null;
      var order = [];
      var re = '^' + escRe(src).replace(/\\\{(\d+)\\\}/g, function (_, n) { order.push(+n); return '(.+?)'; }) + '$';
      return { re: new RegExp(re), order: order, tgt: t[1] };
    }).filter(Boolean)
      // longer (more specific) templates first
      .sort(function (a, b) { return b.re.source.length - a.re.source.length; });
  }

  // Translate one string (null if no translation). Captured template values that
  // are themselves Hindi (crop names, districts) are translated recursively.
  function translate(text, depth) {
    if (!exact || !text) return null;
    var n = normalise(text);
    if (!n || !DEVA.test(n)) return null;
    var hit = exact[hashKey(n)];
    if (hit) return hit;
    if ((depth || 0) > 1) return null;
    for (var i = 0; i < templates.length; i++) {
      var m = templates[i].re.exec(n);
      if (!m) continue;
      var vals = {};
      templates[i].order.forEach(function (ph, idx) {
        var v = m[idx + 1];
        vals[ph] = translate(v, (depth || 0) + 1) || v;
      });
      return templates[i].tgt.replace(/\{(\d+)\}/g, function (_, k) { return vals[k] != null ? vals[k] : ''; });
    }
    return depth ? null : translateSegments(n);
  }

  // Text glued together from a label + value ("नमी: 51% | हवा: 3 km/h", "अनुमानित बचत: ₹1350/एकड़",
  // "…स्प्रे करें →"): translate each known label/piece, keep numbers and separators.
  var SEP = /(\s*[|•→—]\s*|:\s+|\s*\n\s*)/;
  function lookupPiece(p) {
    var n = normalise(p);
    if (!n || !DEVA.test(n)) return null;
    var hit = exact[hashKey(n)];
    if (hit) return hit;
    hit = exact[hashKey(n + ':')];                 // "नमी" written as "नमी:" in the source
    if (hit) return hit.replace(/\s*[:：]\s*$/, '');
    var lead = /^[^\p{L}\p{N}₹(]+/u.exec(n);       // "📅 1–25 नवम्बर": emoji + known text
    if (lead) { hit = exact[hashKey(n.slice(lead[0].length))]; if (hit) return lead[0] + hit; }
    var br = /^(.+?) \(([^()]+)\)$/.exec(n);        // "गेहूँ (रबी)": both parts known
    if (br) {
      var p1 = exact[hashKey(br[1])], p2 = DEVA.test(br[2]) ? exact[hashKey(br[2])] : br[2];
      if (p1 && p2) return p1 + ' (' + p2 + ')';
    }
    return null;
  }
  function translateSegments(n) {
    var whole = lookupPiece(n);
    if (whole) return whole;
    var parts = n.split(SEP);
    if (parts.length < 2) return null;
    var changed = false;
    var out = parts.map(function (p, i) {
      if (i % 2 === 1) return p;                    // separator
      var t = lookupPiece(p);
      if (t) { changed = true; return keepSpacing(p, t); }
      return p;
    });
    return changed ? out.join('') : null;
  }

  function keepSpacing(orig, out) {
    var lead = (/^\s*/.exec(orig) || [''])[0];
    var trail = (/\s*$/.exec(orig) || [''])[0];
    return lead + out + trail;
  }

  function skipNode(el) {
    for (var p = el; p && p.nodeType === 1; p = p.parentNode) {
      if (SKIP[p.tagName] || p.isContentEditable || (p.hasAttribute && p.hasAttribute('data-no-i18n'))) return true;
    }
    return false;
  }

  function handleText(node) {
    var val = node.nodeValue;
    if (!val || !DEVA.test(val)) {
      return;
    }
    var rec = nodes.get(node);
    if (rec && val === rec.out) return;            // already ours
    var src = val;                                  // new or app-changed text
    var out = translate(src);
    if (out == null) { nodes.delete(node); return; }
    out = keepSpacing(src, out);
    nodes.set(node, { src: src, out: out });
    if (nodes.size > pruneAt) prune();
    if (val !== out) node.nodeValue = out;
  }

  function handleAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      var val = el.getAttribute && el.getAttribute(a);
      if (!val || !DEVA.test(val)) continue;
      var rec = attrNodes.get(el) || {};
      if (rec[a] && rec[a].out === val) continue;
      var out = translate(val);
      if (out == null) continue;
      rec[a] = { src: val, out: out };
      attrNodes.set(el, rec);
      el.setAttribute(a, out);
    }
  }

  function walk(root) {
    if (!root || activeLang === 'hi' || !exact) return;
    if (root.nodeType === 3) { if (root.parentNode && !skipNode(root.parentNode)) handleText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1 && skipNode(root)) return;
    if (root.nodeType === 1) handleAttrs(root);
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.nodeType === 1) return SKIP[n.tagName] || n.isContentEditable || n.hasAttribute('data-no-i18n') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        return DEVA.test(n.nodeValue || '') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    var n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) handleText(n); else handleAttrs(n);
    }
  }

  function flush() {
    flushTimer = null;
    applying = true;
    pending.forEach(function (n) { if (n.isConnected) walk(n); });
    pending.clear();
    applying = false;
  }

  function startObserver() {
    if (observer || typeof MutationObserver !== 'function') return;
    observer = new MutationObserver(function (muts) {
      if (applying) return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'characterData') pending.add(m.target);
        else if (m.type === 'attributes') pending.add(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) pending.add(m.addedNodes[j]);
      }
      if (!flushTimer) flushTimer = setTimeout(flush, 30);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function stopObserver() { if (observer) { observer.disconnect(); observer = null; } }

  function restoreHindi() {
    applying = true;
    nodes.forEach(function (rec, node) { if (node.isConnected && node.nodeValue === rec.out) node.nodeValue = rec.src; });
    attrNodes.forEach(function (rec, el) {
      Object.keys(rec).forEach(function (a) { if (el.getAttribute(a) === rec[a].out) el.setAttribute(a, rec[a].src); });
    });
    nodes.clear(); attrNodes.clear();
    applying = false;
  }

  function loadViaScript(lang) {
    return new Promise(function (resolve, reject) {
      var g = window.KRISHI_I18N_PACKS || {};
      if (g[lang]) return resolve(g[lang]);
      var s = document.createElement('script');
      s.src = 'i18n/' + lang + '.js';
      s.onload = function () { var p = (window.KRISHI_I18N_PACKS || {})[lang]; p ? resolve(p) : reject(new Error('missing')); };
      s.onerror = function () { reject(new Error('no pack')); };
      document.head.appendChild(s);
    });
  }

  function loadPack(lang) {
    if (packs[lang]) return Promise.resolve(packs[lang]);
    // no-cache: ask the site whether the file changed, else new translations show up an hour late
    var p = (location.protocol === 'file:' || typeof fetch !== 'function')
      ? loadViaScript(lang)
      : fetch('i18n/' + lang + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .catch(function () { return loadViaScript(lang); });
    return p.then(function (pk) { packs[lang] = pk; return pk; });
  }

  // Cards that build themselves from translated text re-render on this event
  function changed() { try { document.dispatchEvent(new Event('krishi:i18n')); } catch (e) {} }

  var applySeq = 0;
  // Screens are redrawn often; without this every removed text stayed in memory
  var pruneAt = 4000;
  function prune() {
    nodes.forEach(function (v, n) { if (!n.isConnected) nodes.delete(n); });
    attrNodes.forEach(function (v, e) { if (!e.isConnected) attrNodes.delete(e); });
    pruneAt = Math.max(4000, nodes.size * 2);
  }

  function apply(lang) {
    var seq = ++applySeq;
    if (!lang || lang === 'hi') {
      activeLang = 'hi'; stopObserver(); restoreHindi(); exact = null; templates = [];
      changed();
      document.documentElement.removeAttribute('data-i18n-pack');
      return Promise.resolve(false);
    }
    return loadPack(lang).then(function (pack) {
      if (seq !== applySeq) return false;      // a newer switch won
      restoreHindi();                          // start from the Hindi originals
      activeLang = lang;
      compile(pack);
      applying = true; walk(document.body); applying = false;
      startObserver();
      document.documentElement.setAttribute('data-i18n-pack', lang + ':' + (pack.count || 0));
      changed();
      return true;
    }).catch(function () {
      // No pack for this language yet — leave Hindi text as it is
      activeLang = lang; exact = null; stopObserver();
      return false;
    });
  }

  // For text that never reaches the DOM (speech, alert(), toasts built off-screen)
  function t(text) {
    if (activeLang === 'hi' || !exact || !text) return text;
    var whole = translate(text);
    if (whole) return keepSpacing(String(text), whole);
    // Translate line by line / sentence by sentence where possible
    return String(text).split(/(\n+)/).map(function (part) { return translate(part) || part; }).join('');
  }

  var nativeAlert = window.alert ? window.alert.bind(window) : null;
  if (nativeAlert) window.alert = function (msg) { return nativeAlert(t(String(msg))); };

  window.KrishiI18n = { apply: apply, t: t, translate: translate, loadPack: loadPack, get lang() { return activeLang; } };
})();
