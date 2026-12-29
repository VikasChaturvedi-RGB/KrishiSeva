// ============================================================================
// MRIDAK — FARMER LOCATION RESOLVER (pincode / GPS → state + district)
// ----------------------------------------------------------------------------
// Farmers never pick a "state" from a list. We find their area from:
//   1. GPS (navigator.geolocation) → free BigDataCloud client reverse-geocode
//      (no key; only the rounded lat/long is sent, nothing about the farmer).
//   2. 6-digit pincode → free India Post API (api.postalpincode.in) → district,
//      state and post offices.
//   3. Offline: pincode prefix → state (India Post postal-circle table), so a
//      farmer with no network still gets the right state's guidance.
// Coordinates are never stored; only pincode / district / state are kept.
// UMD: window.KrishiLocation in the PWA, require()-able from Node for tests.
// ============================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KrishiLocation = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // India Post: first 2 digits of the PIN → postal circle (state). 3-digit
  // overrides cover circles that share a 2-digit prefix.
  var PIN2 = {
    11: 'Delhi', 12: 'Haryana', 13: 'Haryana', 14: 'Punjab', 15: 'Punjab', 16: 'Punjab',
    17: 'Himachal Pradesh', 18: 'Jammu and Kashmir', 19: 'Jammu and Kashmir',
    20: 'Uttar Pradesh', 21: 'Uttar Pradesh', 22: 'Uttar Pradesh', 23: 'Uttar Pradesh',
    24: 'Uttar Pradesh', 25: 'Uttar Pradesh', 26: 'Uttar Pradesh', 27: 'Uttar Pradesh', 28: 'Uttar Pradesh',
    30: 'Rajasthan', 31: 'Rajasthan', 32: 'Rajasthan', 33: 'Rajasthan', 34: 'Rajasthan',
    36: 'Gujarat', 37: 'Gujarat', 38: 'Gujarat', 39: 'Gujarat',
    40: 'Maharashtra', 41: 'Maharashtra', 42: 'Maharashtra', 43: 'Maharashtra', 44: 'Maharashtra',
    45: 'Madhya Pradesh', 46: 'Madhya Pradesh', 47: 'Madhya Pradesh', 48: 'Madhya Pradesh', 49: 'Chhattisgarh',
    50: 'Telangana', 51: 'Andhra Pradesh', 52: 'Andhra Pradesh', 53: 'Andhra Pradesh',
    56: 'Karnataka', 57: 'Karnataka', 58: 'Karnataka', 59: 'Karnataka',
    60: 'Tamil Nadu', 61: 'Tamil Nadu', 62: 'Tamil Nadu', 63: 'Tamil Nadu', 64: 'Tamil Nadu', 65: 'Tamil Nadu', 66: 'Tamil Nadu',
    67: 'Kerala', 68: 'Kerala', 69: 'Kerala',
    70: 'West Bengal', 71: 'West Bengal', 72: 'West Bengal', 73: 'West Bengal', 74: 'West Bengal',
    75: 'Odisha', 76: 'Odisha', 77: 'Odisha', 78: 'Assam', 79: 'Assam',
    80: 'Bihar', 81: 'Bihar', 82: 'Jharkhand', 83: 'Jharkhand', 84: 'Bihar', 85: 'Bihar'
  };
  var PIN3 = {
    // Uttarakhand sits inside the UP prefixes
    248: 'Uttarakhand', 249: 'Uttarakhand', 263: 'Uttarakhand',
    194: 'Ladakh', 821: 'Bihar', 823: 'Bihar', 824: 'Bihar',
    403: 'Goa',
    // Jharkhand / Bihar split (81x)
    814: 'Jharkhand', 815: 'Jharkhand', 816: 'Jharkhand',
    // Chhattisgarh / MP split (49x): 490-497 CG
    490: 'Chhattisgarh', 491: 'Chhattisgarh', 492: 'Chhattisgarh', 493: 'Chhattisgarh',
    494: 'Chhattisgarh', 495: 'Chhattisgarh', 496: 'Chhattisgarh', 497: 'Chhattisgarh',
    // North-east circle (79x) is Assam except these
    790: 'Arunachal Pradesh', 791: 'Arunachal Pradesh', 792: 'Arunachal Pradesh',
    793: 'Meghalaya', 794: 'Meghalaya', 795: 'Manipur', 796: 'Mizoram', 797: 'Nagaland', 798: 'Nagaland', 799: 'Tripura',
    737: 'Sikkim', 682: 'Kerala', 744: 'Andaman and Nicobar Islands'
  };

  // Prefixes shared by two states, checked against India Post (Dec 2026)
  var SPLIT = [
    [/^(24471|246[0-4]|2476|26230[89]|262310|26240[1-5]|262[56])/, 'Uttarakhand'],
    [/^6050/, 'Puducherry'], [/^(1600[0-4]|16010[12])/, 'Chandigarh'], [/^813208/, 'Jharkhand']
  ];

  var STATE_HI = {
    'Uttar Pradesh': 'उत्तर प्रदेश', 'Bihar': 'बिहार', 'Madhya Pradesh': 'मध्य प्रदेश', 'Maharashtra': 'महाराष्ट्र',
    'Punjab': 'पंजाब', 'Haryana': 'हरियाणा', 'Rajasthan': 'राजस्थान', 'Gujarat': 'गुजरात',
    'West Bengal': 'पश्चिम बंगाल', 'Odisha': 'ओडिशा', 'Assam': 'असम', 'Chhattisgarh': 'छत्तीसगढ़',
    'Jharkhand': 'झारखंड', 'Karnataka': 'कर्नाटक', 'Telangana': 'तेलंगाना', 'Andhra Pradesh': 'आंध्र प्रदेश',
    'Tamil Nadu': 'तमिलनाडु', 'Kerala': 'केरल', 'Himachal Pradesh': 'हिमाचल प्रदेश', 'Uttarakhand': 'उत्तराखंड',
    'Delhi': 'दिल्ली', 'Jammu and Kashmir': 'जम्मू-कश्मीर', 'Goa': 'गोवा', 'Ladakh': 'लद्दाख', 'Manipur': 'मणिपुर', 'Meghalaya': 'मेघालय',
    'Mizoram': 'मिज़ोरम', 'Nagaland': 'नागालैंड', 'Sikkim': 'सिक्किम', 'Tripura': 'त्रिपुरा', 'Arunachal Pradesh': 'अरुणाचल प्रदेश',
    'Puducherry': 'पुदुचेरी', 'Chandigarh': 'चंडीगढ़', 'Andaman and Nicobar Islands': 'अंडमान व निकोबार', 'Lakshadweep': 'लक्षद्वीप',
    'Dadra and Nagar Haveli and Daman and Diu': 'दादरा नगर हवेली व दमन दीव'
  };

  function isValidPincode(pin) {
    return /^[1-9][0-9]{5}$/.test(String(pin || '').trim());
  }

  function stateFromPincode(pin) {
    if (!isValidPincode(pin)) return null;
    var s = String(pin);
    for (var i = 0; i < SPLIT.length; i++) if (SPLIT[i][0].test(s)) return SPLIT[i][1];
    return PIN3[Number(s.slice(0, 3))] || PIN2[Number(s.slice(0, 2))] || null;
  }

  function normaliseState(name) {
    var n = String(name || '').replace(/\s+/g, ' ').trim();
    if (/^orissa$/i.test(n)) return 'Odisha';
    if (/ladakh/i.test(n)) return 'Ladakh';
    if (/jammu/i.test(n)) return 'Jammu and Kashmir';
    if (/^chh?att?isgarh$/i.test(n)) return 'Chhattisgarh'; // India Post writes "Chattisgarh"
    if (/^andaman/i.test(n)) return 'Andaman and Nicobar Islands';
    if (/pondicherry|puducherry/i.test(n)) return 'Puducherry';
    if (/dadra|daman/i.test(n)) return 'Dadra and Nagar Haveli and Daman and Diu';
    if (/^uttaranchal$/i.test(n)) return 'Uttarakhand';
    if (/^tamilnadu$/i.test(n)) return 'Tamil Nadu';
    if (/^nct of delhi|^delhi/i.test(n)) return 'Delhi';
    return n;
  }

  function cleanDistrict(name) {
    return String(name || '').replace(/\s+district$/i, '').replace(/\s+/g, ' ').trim();
  }

  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })
    ]);
  }

  // 6-digit pincode → { pincode, state, stateHi, district, postOffices[], source }
  function lookupPincode(pin, fetchImpl) {
    var f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    pin = String(pin || '').trim();
    if (!isValidPincode(pin)) return Promise.reject(new Error('INVALID_PINCODE'));
    var offlineState = stateFromPincode(pin);
    var offline = {
      pincode: pin, state: offlineState, stateHi: STATE_HI[offlineState] || offlineState,
      district: '', postOffices: [], source: 'OFFLINE_PREFIX'
    };
    if (!f) return Promise.resolve(offline);
    return withTimeout(f('https://api.postalpincode.in/pincode/' + pin), 8000)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var rec = Array.isArray(d) ? d[0] : null;
        if (!rec || rec.Status !== 'Success' || !rec.PostOffice || !rec.PostOffice.length) {
          if (rec && rec.Status === 'Error') throw new Error('PINCODE_NOT_FOUND');
          return offline;
        }
        var po = rec.PostOffice;
        var state = normaliseState(/^194/.test(pin) ? 'Ladakh' : po[0].State);
        return {
          pincode: pin,
          state: state,
          stateHi: STATE_HI[state] || state,
          district: cleanDistrict(po[0].District),
          postOffices: po.map(function (p) { return p.Name; }).slice(0, 25),
          // block = taluka / tehsil / mandal, as India Post gives it ('NA' when unknown)
          offices: po.slice(0, 25).map(function (p) { var b = String(p.Block || '').trim(); return { name: p.Name, block: /^(na|n\.a\.?)$/i.test(b) ? '' : b }; }),
          source: 'INDIA_POST'
        };
      })
      .catch(function (e) {
        if (e && e.message === 'PINCODE_NOT_FOUND') throw e;
        return offline; // network down → still give the right state
      });
  }

  function getGpsPosition() {
    return new Promise(function (resolve, reject) {
      if (typeof navigator === 'undefined' || !navigator.geolocation) return reject(new Error('GPS_UNSUPPORTED'));
      navigator.geolocation.getCurrentPosition(
        function (pos) { resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }); },
        function (err) { reject(new Error(err && err.code === 1 ? 'GPS_DENIED' : 'GPS_UNAVAILABLE')); },
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 }
      );
    });
  }

  // GPS → { state, stateHi, district, pincode?, source: 'GPS' }
  function detectFromGps(fetchImpl) {
    var f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    return getGpsPosition().then(function (p) {
      // ~1 km precision is plenty for district-level guidance
      var lat = p.lat.toFixed(2), lon = p.lon.toFixed(2);
      if (!f) throw new Error('OFFLINE');
      return withTimeout(f('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lon + '&localityLanguage=en'), 10000)
        .then(function (r) { if (!r.ok) throw new Error('REVERSE_GEOCODE_FAILED'); return r.json(); })
        .then(function (d) {
          if (!d || d.countryCode !== 'IN') throw new Error('OUTSIDE_INDIA');
          var admin = (d.localityInfo && d.localityInfo.administrative) || [];
          var districtRow = admin.filter(function (a) { return a.adminLevel === 5; })[0] ||
            admin.filter(function (a) { return /district/i.test(a.name || ''); })[0];
          var state = normaliseState(d.principalSubdivision);
          var pin = isValidPincode(d.postcode) ? String(d.postcode) : '';
          return {
            pincode: pin,
            state: state,
            stateHi: STATE_HI[state] || state,
            district: cleanDistrict(districtRow ? districtRow.name : (d.city || d.locality || '')),
            postOffices: [],
            source: 'GPS'
          };
        });
    });
  }

  function describe(loc, lang) {
    if (!loc || !loc.state) return '';
    var en = lang === 'en';
    var parts = [];
    if (loc.district) parts.push(loc.district);
    parts.push(en ? loc.state : (loc.stateHi || loc.state));
    if (loc.pincode) parts.push((en ? 'PIN ' : 'पिन ') + loc.pincode);
    return parts.join(', ');
  }

  // One PIN code for the whole app: whichever screen the farmer typed it on last, every other
  // screen starts from it until they change it. { pin, state, district, at }
  var PIN_KEY = 'mridak_pin_v1';
  function readKey(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function getPin() {
    var p = readKey(PIN_KEY);
    if (p && isValidPincode(p.pin)) return p;
    var a = readKey('krishi_area_ctx_v1'), f = readKey('krishi_farmer_profile_v2');
    var pin = (a && a.pincode) || (f && f.pincode) || '';
    return isValidPincode(pin) ? { pin: String(pin), state: (a && a.state) || (f && f.state) || '', district: (a && a.district) || (f && f.district) || '' } : null;
  }
  function setPin(pin, loc) {
    pin = String(pin || '').trim();
    if (!isValidPincode(pin)) return;
    var old = readKey(PIN_KEY) || {};
    var rec = { pin: pin, state: (loc && loc.state) || (old.pin === pin ? old.state : '') || stateFromPincode(pin) || '', district: (loc && loc.district) || (old.pin === pin ? old.district : '') || '', at: Date.now() };
    try { localStorage.setItem(PIN_KEY, JSON.stringify(rec)); } catch (e) { /* private mode */ }
    if (old.pin !== pin) { try { window.dispatchEvent(new CustomEvent('krishi:pin', { detail: rec })); } catch (e) { /* old browser */ } }
    // a PIN without its district yet: look it up once so every screen shows the same place
    if (!rec.district && !loc && typeof fetch === 'function') {
      lookupPincode(pin).then(function (l) { var cur = readKey(PIN_KEY); if (cur && cur.pin === pin && l) setPin(pin, l); }).catch(function () { /* offline */ });
    }
  }

  return {
    getPin: getPin,
    setPin: setPin,
    isValidPincode: isValidPincode,
    stateFromPincode: stateFromPincode,
    lookupPincode: lookupPincode,
    detectFromGps: detectFromGps,
    describe: describe,
    STATE_HI: STATE_HI
  };
});
