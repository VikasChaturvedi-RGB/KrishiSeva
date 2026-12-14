// ============================================================================
// KRISHI SAHAYAK — GOOGLE ANALYTICS 4 (GA4) & FIREBASE ANALYTICS B2C MODULE
// 100% Always Free & Unlimited Events (Google Services First)
// Privacy-First (DPDP Act 2023 Compliant):
//   - Anonymizes IP & strips all PII (never sends phone numbers or farmer names)
//   - Tracks B2C product health: 22-language adoption, voice usage, leaf scans,
//     DIY bio-remedy views, fake-input purity checks, WhatsApp shares & 👍/👎 feedback
//   - Bridges seamlessly to Native Firebase Analytics when inside the Android App!
// ============================================================================

window.KRISHI_GA4_MEASUREMENT_ID =
  window.KRISHI_GA4_MEASUREMENT_ID ||
  localStorage.getItem('krishi_ga4_id') ||
  'G-0J2G9DJDY1'; // GA4 property behind GTM-MBCCK936 (used directly only if no GTM container is set)

// Google Tag Manager container (server-side taggable; GA4 tag is configured inside GTM)
window.KRISHI_GTM_CONTAINER_ID =
  window.KRISHI_GTM_CONTAINER_ID ||
  localStorage.getItem('krishi_gtm_id') ||
  'GTM-MBCCK936';

window.dataLayer = window.dataLayer || [];
function gtag() {
  window.dataLayer.push(arguments);
}
window.gtag = gtag;

window.KrishiAnalytics = {
  initialized: false,
  gtmLoaded: false,
  measurementId: window.KRISHI_GA4_MEASUREMENT_ID,
  containerId: window.KRISHI_GTM_CONTAINER_ID,

  // Loads the GTM container exactly once (the inline <head> snippet normally
  // does this already; this is the safety net for pages/WebViews that cache an
  // older shell, and it stays silent when offline).
  ensureGtmContainer() {
    if (this.gtmLoaded || !this.containerId || !/^GTM-/.test(this.containerId)) return;
    const already = Array.from(document.scripts).some(
      sc => sc.src && sc.src.indexOf('googletagmanager.com/gtm.js') !== -1
    );
    this.gtmLoaded = true;
    if (already || !navigator.onLine) return;
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(this.containerId)}`;
    document.head.appendChild(s);
  },

  usesGtm() {
    return Boolean(this.containerId && /^GTM-/.test(this.containerId));
  },

  isRealMeasurementId() {
    return Boolean(this.measurementId && /^G-[A-Z0-9]{6,}$/.test(this.measurementId) && this.measurementId !== 'G-KRISHIFREE');
  },

  init(customMeasurementId) {
    this.ensureGtmContainer();
    if (customMeasurementId && customMeasurementId.startsWith('G-')) {
      this.measurementId = customMeasurementId;
    }

    // Direct GA4 (gtag.js) is only used when there is NO GTM container — with GTM the
    // GA4 Google Tag lives inside the container, so configuring it here too would
    // double-count. The 'G-KRISHIFREE' placeholder is never configured.
    if (!this.initialized && navigator.onLine && this.isRealMeasurementId() && !this.usesGtm()) {
      this.initialized = true;
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(this.measurementId)}`;
      document.head.appendChild(s);

      gtag('js', new Date());
      gtag('config', this.measurementId, {
        anonymize_ip: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false, // Zero-selling / zero-ads B2C pledge!
        app_name: 'Krishi Sahayak B2C',
        app_version: '2.0.0-india-b2c',
        language: window.currentLanguage || 'hi'
      });
    }

    // Also pull Measurement ID dynamically from Cloud Run /v1/google-free/status if configured via env var
    const apiBase = typeof API_BASE !== 'undefined' ? API_BASE : '/v1';
    fetch(`${apiBase}/google-free/status`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        const remoteGaId = data?.services?.googleAnalytics?.measurementId;
        if (remoteGaId && remoteGaId.startsWith('G-') && remoteGaId !== this.measurementId && !this.usesGtm()) {
          localStorage.setItem('krishi_ga4_id', remoteGaId);
          this.initialized = false;
          this.init(remoteGaId);
        }
      })
      .catch(() => {});
  },

  trackEvent(eventName, params = {}) {
    // Strip any accidental PII keys before sending to Google Analytics
    const safeParams = Object.assign(
      {},
      {
        farmer_language: window.currentLanguage || 'hi',
        land_unit: window.KRISHI_LAND_UNIT || 'ACRE',
        platform_mode: window.AndroidBridge ? 'android_mlkit_hybrid' : 'pwa_web'
      },
      this.userState ? { farmer_state: this.userState } : {},
      params
    );
    delete safeParams.phone;
    delete safeParams.mobileNumber;
    delete safeParams.name;

    // 1. Native Android Firebase Analytics Bridge (100% Always Free & Offline-Queued!)
    if (window.AndroidBridge && typeof window.AndroidBridge.logAnalyticsEvent === 'function') {
      try {
        window.AndroidBridge.logAnalyticsEvent(eventName, JSON.stringify(safeParams));
      } catch (e) {}
    }

    // 2. Google Tag Manager dataLayer (named event so GTM triggers can fire)
    try {
      window.dataLayer.push(Object.assign({ event: eventName }, safeParams));
    } catch (e) {}

    // 3. GA4 event command. With GTM, the container's Google tag (G-0J2G9DJDY1)
    //    picks up gtag('event') commands from the dataLayer and sends them to GA4;
    //    plain {event: ...} pushes above are NOT forwarded unless a GA4 Event tag
    //    exists in GTM. Verified 2026-11-29. If you ever add a GA4 Event tag on
    //    custom events in GTM, remove this call to avoid double counting.
    if (this.usesGtm() || this.isRealMeasurementId()) {
      try {
        gtag('event', eventName, safeParams);
      } catch (e) {}
    }
  },

  // Tie GA4 activity to the signed-in farmer so reports can show users per state.
  // user_id is the Firebase uid (a random id — never the mobile number, email or name).
  // farmer_state is a user-scoped custom dimension (register it once in GA4 Admin).
  // opts.event: 'sign_up' | 'login' | undefined (just refresh the identity)
  identify(user, opts = {}) {
    if (!user || !user.uid) return;
    const st = String(user.state || '').slice(0, 60) || 'Unknown';
    const props = { farmer_state: st, signed_in: 'yes' };
    if (user.district) props.farmer_district = String(user.district).slice(0, 60);
    if (user.crop) props.farmer_crop = String(user.crop).replace(/^CROP_/, '').toUpperCase().slice(0, 30);
    const ha = Number(user.areaAcres || 0) / 2.471;
    if (ha > 0) props.land_class = ha <= 1 ? 'marginal' : ha <= 2 ? 'small' : ha <= 4 ? 'semi_medium' : ha <= 10 ? 'medium' : 'large';
    if (opts.event === 'sign_up') props.signup_month = new Date().toISOString().slice(0, 7);
    this.userId = user.uid;
    this.userState = st;
    try {
      gtag('set', 'user_id', user.uid);
      gtag('set', 'user_properties', props);
      window.dataLayer.push({ user_id: user.uid, farmer_state: st });
    } catch (e) {}
    if (opts.event) this.trackEvent(opts.event, { method: opts.method || 'MPIN' });
  },

  clearIdentity() {
    this.userId = null; this.userState = null;
    try { gtag('set', 'user_id', null); gtag('set', 'user_properties', { signed_in: 'no' }); } catch (e) {}
  },

  // Convenience wrapper used by the crop-fit, soil-atlas and AI-diagnosis modules
  trackTiming(eventName, startedAtMs, params = {}) {
    this.trackEvent(eventName, Object.assign({
      duration_ms: Math.max(0, Math.round(performance.now() - startedAtMs))
    }, params));
  }
};

// Auto-instrument core B2C farmer journeys without Invasive Hooks
document.addEventListener('DOMContentLoaded', () => {
  window.KrishiAnalytics.init();
  try {
    const sess = JSON.parse(localStorage.getItem('mridak_customer_session_v1') || 'null');
    if (sess && sess.authenticated && sess.user) window.KrishiAnalytics.identify(sess.user);
  } catch (e) {}
  window.KrishiAnalytics.trackEvent('b2c_app_open', {
    entry_hash: window.location.hash || '#home'
  });

  // Hook screen switches, language switches, voice companion & WhatsApp shares
  const origSelectLang = window.selectPhoneLanguage;
  if (typeof origSelectLang === 'function') {
    window.selectPhoneLanguage = function(langCode, byUser) {
      origSelectLang(langCode, byUser); // byUser === false: set from the location, not the farmer's own choice
      window.KrishiAnalytics.trackEvent('language_selected', { selected_lang: langCode });
    };
  }

  const origSwitchView = window.switchView;
  if (typeof origSwitchView === 'function') {
    window.switchView = function(viewId, pushHistory) {
      origSwitchView(viewId, pushHistory);
      window.KrishiAnalytics.trackEvent('screen_view', { screen_name: viewId });
    };
  }

  if (window.KrishiB2C) {
    const origShare = window.KrishiB2C.shareGuidanceCard.bind(window.KrishiB2C);
    window.KrishiB2C.shareGuidanceCard = async function(contextType) {
      window.KrishiAnalytics.trackEvent('b2c_whatsapp_share', { content_type: contextType });
      return origShare(contextType);
    };

    const origFeedback = window.KrishiB2C.recordHelpfulFeedback.bind(window.KrishiB2C);
    window.KrishiB2C.recordHelpfulFeedback = function(itemType, isHelpful, btnEl) {
      window.KrishiAnalytics.trackEvent('guidance_helpfulness_vote', {
        item_type: itemType,
        helpful: isHelpful ? 'yes' : 'no'
      });
      return origFeedback(itemType, isHelpful, btnEl);
    };
  }
});
