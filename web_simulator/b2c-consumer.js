// ============================================================================
// KRISHI SAHAYAK — B2C CONSUMER EXPERIENCE ENGINE
// Built for Individual Farmers (Direct-to-Farmer B2C):
//   1. 15-Second Visual & Voice First-Open Onboarding (Language + State + Crops)
//   2. Personalized Morning Farm Brief & Crop-Stage Nudge
//   3. 1-Tap WhatsApp / Native Share Card ("साथी किसान की मदद करें")
//   4. Firebase Cloud Messaging (FCM — 100% Free) Weather/Mandi Alert Preferences
//   5. Consumer Micro-Feedback (👍 / 👎) & DPDP Self-Service Data Control (Export / Reset)
// ============================================================================

const B2C_CROPS = [
  { code: 'SOYBEAN', icon: '🌱', hi: 'सोयाबीन', en: 'Soybean' },
  { code: 'WHEAT', icon: '🌾', hi: 'गेहूँ', en: 'Wheat' },
  { code: 'PADDY', icon: '🌿', hi: 'धान', en: 'Paddy' },
  { code: 'COTTON', icon: '☁️', hi: 'कपास', en: 'Cotton' },
  { code: 'CHILLI', icon: '🌶️', hi: 'मिर्च', en: 'Chilli' },
  { code: 'TOMATO', icon: '🍅', hi: 'टमाटर', en: 'Tomato' },
  { code: 'BANANA', icon: '🍌', hi: 'केला', en: 'Banana' },
  { code: 'POTATO', icon: '🥔', hi: 'आलू', en: 'Potato' },
  { code: 'MAIZE', icon: '🌽', hi: 'मक्का', en: 'Maize' },
  { code: 'SUGARCANE', icon: '🎋', hi: 'गन्ना', en: 'Sugarcane' }
];

window.KrishiB2C = {
  selectedCrops: JSON.parse(localStorage.getItem('krishi_b2c_crops') || '[]'),

  init() {
    this.renderCropChipsInOnboarding();
    this.updatePersonalizedDailyBrief();

    // Show quick crop picker ONLY after customer is logged in (never over top of the Mobile+DOB login gate)
    const isLoggedIn = window.KrishiGoogleCloud && typeof window.KrishiGoogleCloud.isCustomerLoggedIn === 'function'
      ? window.KrishiGoogleCloud.isCustomerLoggedIn()
      : false;
    if (isLoggedIn && !localStorage.getItem('krishi_b2c_onboarded_v1')) {
      const modal = document.getElementById('b2cOnboardingModal');
      if (modal) modal.classList.remove('hidden');
    }
  },

  renderCropChipsInOnboarding() {
    const box = document.getElementById('b2cCropMultiGrid');
    if (!box) return;
    const isEn = (window.currentLanguage || 'hi') === 'en';
    const shown = {};
    B2C_CROPS.forEach(c => { shown[c.code] = 1; });
    const extra = this.selectedCrops.filter(c => !shown[c]);
    box.innerHTML = B2C_CROPS.concat(extra.map(code => ({ code, icon: window.KrishiCrops ? window.KrishiCrops.icon(code) : '🌱', hi: window.KrishiCrops ? window.KrishiCrops.name(code) : code, en: code }))).map(c => {
      const active = this.selectedCrops.includes(c.code);
      return `
        <button type="button" class="b2c-crop-pill ${active ? 'active' : ''}" onclick="window.KrishiB2C.toggleOnboardingCrop('${c.code}', this)">
          <span>${c.icon}</span>
          <span data-translatable="true">${isEn ? c.en : c.hi}</span>
        </button>
      `;
    }).join('') + (window.KrishiCrops ? `
        <select class="b2c-more-crops crop-more-select" aria-label="अन्य फसलें" onchange="if (this.value) { window.KrishiB2C.toggleOnboardingCrop(this.value); window.KrishiB2C.renderCropChipsInOnboarding(); }">
          <option value="">+ अन्य फसलें (कुल ${window.KrishiCrops.list.length})</option>${window.KrishiCrops.optionsHtml('', Object.assign({}, shown, Object.fromEntries(this.selectedCrops.map(c => [c, 1]))))}
        </select>` : '');
  },

  toggleOnboardingCrop(cropCode, btn) {
    if (this.selectedCrops.includes(cropCode)) {
      {
        this.selectedCrops = this.selectedCrops.filter(x => x !== cropCode);
      }
    } else {
      this.selectedCrops.push(cropCode);
    }
    localStorage.setItem('krishi_b2c_crops', JSON.stringify(this.selectedCrops));
    if (btn) btn.classList.toggle('active', this.selectedCrops.includes(cropCode));
  },

  completeQuickOnboarding() {
    const stateSel = document.getElementById('b2cOnboardState');
    // Guest setup sheet (guest-mode.js) finds the exact state + district from GPS / PIN code
    const loc = window.KrishiGuest && window.KrishiGuest.pendingLocation ? window.KrishiGuest.pendingLocation() : null;
    const chosenState = (loc && loc.state) || (stateSel && stateSel.value) || '';
    const say = (t, el) => { this.showToast(window.KrishiI18n ? window.KrishiI18n.t(t) : t); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    if (!chosenState) { say('पहले अपना राज्य चुनें या पिन कोड लिखें।', stateSel); return; }
    if (!this.selectedCrops.length) { say('कम से कम एक फसल चुनें।', document.querySelector('.b2c-crop-grid')); return; }
    const areaBox = document.getElementById('guestArea'), area = window.mridakAcres(areaBox && areaBox.value);
    if (area !== area) { say(window.MRIDAK_ACRES_HELP, areaBox); areaBox.focus({ preventScroll: true }); return; }
    const locFields = loc ? { district: loc.district || '', pincode: loc.pincode || '', locationSource: loc.source || '' } : {};
    const primaryCrop = this.selectedCrops[0] || (window.resolveMridakRegion ? window.resolveMridakRegion(chosenState).defaultCrop : 'WHEAT');
    const nowIso = new Date().toISOString();

    const existing = JSON.parse(localStorage.getItem('krishi_farmer_profile_v2') || '{}');
    const updated = Object.assign({
      name: 'किसान मित्र',
      areaAcres: 1,
      landUnit: window.KRISHI_LAND_UNIT || 'ACRE'
    }, existing, {
      state: chosenState,
      crop: primaryCrop,
      crops: this.selectedCrops,
      language: window.currentLanguage || 'hi',
      updatedAt: nowIso
    }, locFields, area ? { areaAcres: area } : {});

    localStorage.setItem('krishi_farmer_profile_v2', JSON.stringify(updated));
    localStorage.setItem('krishi_b2c_onboarded_v1', 'true');

    // Keep customerSession & deviceVault in sync so hydrateSavedFarmProfile never reverts state!
    if (window.KrishiGoogleCloud && window.KrishiGoogleCloud.customerSession?.user) {
      window.KrishiGoogleCloud.customerSession.user = Object.assign(
        {},
        window.KrishiGoogleCloud.customerSession.user,
        {
          state: chosenState,
          crop: primaryCrop,
          crops: this.selectedCrops,
          updatedAt: nowIso
        },
        locFields
      );
      localStorage.setItem('mridak_customer_session_v1', JSON.stringify(window.KrishiGoogleCloud.customerSession));
      const mob = window.KrishiGoogleCloud.customerSession.user.mobileNumber;
      if (mob) {
        const dv = JSON.parse(localStorage.getItem('mridak_device_accounts_v1') || '{}');
        if (dv[mob]) {
          dv[mob].user = window.KrishiGoogleCloud.customerSession.user;
          localStorage.setItem('mridak_device_accounts_v1', JSON.stringify(dv));
        }
      }
      const apiBase = typeof API_BASE !== 'undefined' ? API_BASE : '/v1';
      if (window.KrishiGoogleCloud.customerSession.token && !window.KrishiGoogleCloud.customerSession.firebaseIdToken) {
        fetch(`${apiBase}/auth/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${window.KrishiGoogleCloud.customerSession.token}`
          },
          body: JSON.stringify({ state: chosenState, crop: primaryCrop, crops: this.selectedCrops })
        }).catch(() => {});
      }
    }

    const mitraAns = document.getElementById('mitraAnswerText');
    if (mitraAns) delete mitraAns.dataset.liveAnswered;
    const mitraIn = document.getElementById('mitraQueryInput');
    if (mitraIn) delete mitraIn.dataset.userEdited;

    if (typeof currentCrop !== 'undefined') currentCrop = primaryCrop;
    if (typeof window.syncAllModulesToFarmerContext === 'function') {
      window.syncAllModulesToFarmerContext();
    } else if (window.KrishiGoogleCloud) {
      window.KrishiGoogleCloud.hydrateSavedFarmProfile();
    }
    this.updatePersonalizedDailyBrief();

    const modal = document.getElementById('b2cOnboardingModal');
    if (modal) modal.classList.add('hidden');
    if (window.KrishiPersona) window.KrishiPersona.renderHome();
    if (window.KrishiGuest) window.KrishiGuest.paintHome();
    // Weather first: the alerts use its place, and must not keep the old district's forecast
    Promise.resolve(window.KrishiWeather ? window.KrishiWeather.refresh(true) : null).catch(() => null)
      .then(() => { if (window.KrishiAlerts) window.KrishiAlerts.refresh(true); });
    if (typeof reRenderActiveScreen === 'function') reRenderActiveScreen();
    if (typeof loadDiagnosisHistory === 'function') loadDiagnosisHistory();
    this.showToast(`✅ क्षेत्र व फसल अपडेट: ${window.getFarmerContext ? window.getFarmerContext().stateLabelHi : chosenState}`);
  },

  dismissOnboarding() {
    localStorage.setItem('krishi_b2c_onboarded_v1', 'true');
    const modal = document.getElementById('b2cOnboardingModal');
    if (modal) modal.classList.add('hidden');
  },

  updatePersonalizedDailyBrief() {
    const el = document.getElementById('b2cDailyCropTag');
    if (!el) return;
    const isEn = (window.currentLanguage || 'hi') === 'en';
    const labels = this.selectedCrops.map(code => {
      const found = B2C_CROPS.find(c => c.code === code);
      if (found) return `${found.icon} ${isEn ? found.en : found.hi}`;
      const m = (window.MRIDAK_CROP_META || {})[code]; // any of the 163 catalog crops
      return m ? `${m.icon} ${isEn ? m.en : m.hi}` : code;
    });
    el.innerHTML = labels.join(' • ');
  },

  // 1-Tap B2C Viral Sharing (Web Share API -> Android Native Bridge -> WhatsApp Deep Link)
  async shareGuidanceCard(contextType) {
    const isEn = (window.currentLanguage || 'hi') === 'en';
    let title = '🌾 मृदक (Mridak.com) — निःशुल्क किसान मार्गदर्शन';
    let body = '';

    if (contextType === 'rx') {
      const dTitle = document.getElementById('rxDiseaseTitle')?.innerText || 'फसल पोषण सलाह';
      const s1 = document.getElementById('step1ActionText')?.innerText || '';
      const s2 = document.getElementById('step2ActionText')?.innerText || '';
      body = `🌿 *${dTitle}*\n✅ उपाय 1: ${s1}\n🌱 उपाय 2: ${s2}\n\n(मृदक Mridak.com — 100% निःशुल्क, कोई बिक्री नहीं • 20 भारतीय भाषाएं)`;
    } else if (contextType === 'mandi') {
      const banner = document.getElementById('mandiBestNetBanner')?.innerText || 'आज का मंडी भाव';
      body = `📊 *मंडी व MSP मार्गदर्शन*\n${banner}\n\n(मृदक Mridak.com — निःशुल्क किसान ऐप)`;
    } else {
      body = isEn
        ? '🌾 Try Mridak (mridak.com) — 100% Free, Ad-Free Farmer Guide in 20 Indian Languages (Leaf Scan, DIY Jeevamrut, Fake Fertilizer Test & Mandi Guide):'
        : '🌾 किसान मित्रों के लिए 100% निःशुल्क "मृदक (Mridak.com)" ऐप — 20 भाषाओं में बोलकर पत्ती जांच, जीवामृत विधि, नकली खाद पहचान व मंडी मार्गदर्शन पाएं:';
    }

    // The link opens (and previews) in the farmer's language; never the Android app's private address
    const shareUrl = window.mridakShareUrl ? window.mridakShareUrl() : 'https://mridak.com';
    if (window.KrishiI18n) { title = window.KrishiI18n.t(title); body = window.KrishiI18n.t(body); }

    if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
      window.AndroidBridge.shareText(`${body}\n${shareUrl}`);
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({ title, text: body, url: shareUrl });
        return;
      } catch (e) {}
    }

    // Fallback directly to WhatsApp consumer share intent
    const waUrl = `https://wa.me/?text=${encodeURIComponent(body + '\n' + shareUrl)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  },

  // B2C Consumer Helpful Micro-Feedback (No PII, helps improve guidance quality)
  recordHelpfulFeedback(itemType, isHelpful, btnEl) {
    const row = document.getElementById('rxHelpfulRow') || (btnEl && btnEl.parentElement);
    if (window.KrishiFeedback) window.KrishiFeedback.vote(itemType, isHelpful, (document.getElementById('rxDiseaseTitle') || {}).innerText || '');
    if (!row) return;
    if (!this._helpfulHtml) this._helpfulHtml = row.innerHTML;
    row.innerHTML = isHelpful
      ? '<span class="rx-voted">🙏 धन्यवाद! आपकी राय हम तक पहुँच गई।</span>'
      : '<span class="rx-voted">क्या गलत लगा? बताएं, हम सुधारेंगे।</span><button type="button" class="acc-pill-btn" onclick="KrishiFeedback.open(\'problem\')">लिखें</button><a class="acc-pill-btn" href="tel:18001801551">📞 1800-180-1551</a>';
  },
  // A new advice gets its own 👍/👎 again
  resetHelpful() {
    const row = document.getElementById('rxHelpfulRow');
    if (row && this._helpfulHtml) row.innerHTML = this._helpfulHtml;
  },

  // DPDP Act 2023 Consumer Data Portability & Right to Erasure
  exportMyFarmData() {
    const pick = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch (e) { return d; } };
    // Only this farmer's records: another farmer may have signed in on the same phone
    const me = window.KrishiGoogleCloud?.customerSession?.user?.uid || window.getFarmerContext().uid;
    const all = (prefix) => pick(`${prefix}_${me}`, []);
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'मृदक (Mridak)',
      profile: pick('krishi_farmer_profile_v2', {}),
      crops: this.selectedCrops,
      soilCard: pick('mridak_soil_card_v1', null),
      sprayDiary: pick('mridak_spray_diary_v1', []),
      expenseDiary: all('krishi_private_farm_diary_v1').filter((e) => e && !/^d[123]$/.test(e.id)),
      yieldAndSales: all('mridak_yield_v1'),
      scanHistory: all('agriscan_search_history'),
      weatherPlace: pick('mridak_weather_geo_v2', null),
      settings: { language: localStorage.getItem('agriscan_language'), landUnit: localStorage.getItem('krishi_land_unit'), alerts: pick('mridak_alert_prefs_v1', {}) }
    };
    const T = window.KrishiI18n ? window.KrishiI18n.t : (x) => x;
    const how = window.KrishiFiles.save(`mridak-my-farm-data-${payload.exportedAt.slice(0, 10)}.json`, 'application/json', new TextEncoder().encode(JSON.stringify(payload, null, 2)));
    this.showToast(T(how === 'unsupported' ? 'डेटा डाउनलोड के लिए ऐप अपडेट करें।' : 'आपका डेटा तैयार है।'));
  },

  showToast(message) {
    let toast = document.getElementById('krishiB2cToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'krishiB2cToast';
      toast.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);max-width:90vw;background:#14532d;color:#fff;padding:10px 16px;border-radius:12px;font-size:var(--t-s);font-weight:600;z-index:1200;box-shadow:0 8px 24px rgba(0,0,0,0.28);transition:opacity 0.25s ease;';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.opacity = '1';
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      if (toast) toast.style.opacity = '0';
    }, 3500);
  },

  deleteAllMyLocalData() {
    const isEn = (window.currentLanguage || 'hi') === 'en';
    const ok = confirm(isEn
      ? 'Delete all saved farm profile, scan history, and diary entries from this device?'
      : 'इस फ़ोन से खेत का विवरण, जाँच इतिहास, मृदा कार्ड, डायरी, खर्च और उपज का हिसाब हटाएं? खाता है तो वह बना रहेगा।');
    if (!ok) return;
    this.eraseThisPhone();
  },

  eraseThisPhone() {
    const left = window.KrishiAlerts ? window.KrishiAlerts.leaveLive() : Promise.resolve(); // reads its record before it is erased
    // Everything this app ever saved here, not a fixed list: new features must not be forgotten
    Object.keys(localStorage).filter(k => /^(krishi_|mridak_|agriscan_)/.test(k)).forEach(k => localStorage.removeItem(k));
    try { sessionStorage.clear(); } catch (e) {}
    if (window.caches) caches.delete('mridak-alerts-ctx').catch(() => {});
    Promise.race([left, new Promise((done) => setTimeout(done, 4000))]).then(() => window.location.reload());
  }
};

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => window.KrishiB2C.init(), 80);
});
