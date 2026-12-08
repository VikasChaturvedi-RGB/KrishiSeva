// ============================================================================
// MRIDAK — CROP CATALOG (all crops, one list)
// Data: crop-catalog-data.js (generated from the crop almanac). This file:
//   • adds every crop to MRIDAK_CROP_META (names + icons used across the app)
//   • fills every crop picker (sign-up, login, profile, mandi filter, crop fit,
//     onboarding) with the full list, grouped (अनाज, दलहन, सब्ज़ियाँ, फल…)
// Hindi text here is translated by i18n-runtime.js like the rest of the app.
// ============================================================================
(function () {
  'use strict';
  var CAT = window.MRIDAK_CROP_CATALOG || [];
  var GROUPS = window.MRIDAK_CROP_GROUPS || {};

  // 1. Names/icons for crops the older code does not know yet
  var meta = window.MRIDAK_CROP_META = window.MRIDAK_CROP_META || {};
  CAT.forEach(function (c) {
    if (!meta[c.code]) meta[c.code] = { hi: c.hi, fullHi: c.hi, en: c.en, icon: c.icon, step1ShortHi: '' };
  });

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }

  // <optgroup>s with every crop not already in `skip`
  function optionsHtml(selected, skip, withEn) {
    skip = skip || {};
    var html = '';
    Object.keys(GROUPS).forEach(function (g) {
      var list = CAT.filter(function (c) { return c.group === g && !skip[c.code]; });
      if (!list.length) return;
      html += '<optgroup label="' + esc(GROUPS[g].hi) + '">' + list.map(function (c) {
        return '<option value="' + c.code + '"' + (c.code === selected ? ' selected' : '') + '>' + esc(c.hi) + (withEn ? ' (' + esc(c.en) + ')' : '') + '</option>';
      }).join('') + '</optgroup>';
    });
    return html;
  }

  // 2. Add the missing crops to an existing <select>, keeping its first options
  function extendSelect(id, withEn) {
    var sel = document.getElementById(id);
    if (!sel || sel.dataset.allCrops) return;
    sel.dataset.allCrops = '1';
    var have = {};
    Array.prototype.forEach.call(sel.options, function (o) { if (o.value) have[o.value] = 1; });
    sel.insertAdjacentHTML('beforeend', optionsHtml(sel.value, have, withEn));
  }

  // 3. "More crops" picker after a row of crop chips
  function moreCropsSelect(barId, onPick) {
    var bar = document.getElementById(barId);
    if (!bar || bar.querySelector('.crop-more-select')) return;
    var have = {};
    Array.prototype.forEach.call(bar.querySelectorAll('[onclick]'), function (b) {
      var m = /'([A-Z_]+)'/.exec(b.getAttribute('onclick') || '');
      if (m) have[m[1]] = 1;
    });
    var sel = document.createElement('select');
    sel.className = 'crop-more-select';
    sel.setAttribute('aria-label', 'अन्य फसलें');
    sel.innerHTML = '<option value="">+ अन्य फसलें</option>' + optionsHtml('', have, false);
    sel.addEventListener('change', function () { if (sel.value) onPick(sel.value, sel); });
    // Tapping one of the chips clears this picker
    bar.addEventListener('click', function (e) { if (e.target.closest('.crop-chip')) { sel.value = ''; sel.classList.remove('active'); } });
    bar.appendChild(sel);
  }

  function init() {
    ['authDetCrop', 'loginCropSelect', 'profileCropSelect'].forEach(function (id) { extendSelect(id, id !== 'authDetCrop'); });
    moreCropsSelect('mandiCropBar', function (code, sel) {
      if (typeof filterMandiByCrop === 'function') filterMandiByCrop(code, null);
      sel.classList.add('active');
    });
  }

  window.KrishiCrops = {
    list: CAT, groups: GROUPS, optionsHtml: optionsHtml, extendSelect: extendSelect,
    name: function (code) { var m = meta[code]; return m ? m.hi : code; },
    icon: function (code) { var m = meta[code]; return m ? m.icon : '🌱'; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
