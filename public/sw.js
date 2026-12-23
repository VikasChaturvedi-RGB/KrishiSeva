// Krishi Sahayak - Offline-First Google-First PWA Service Worker
// CACHE_NAME is re-stamped by scripts/build_pwa.mjs with a content hash on every
// build, so installed apps pick up new code and the monthly datasets automatically.
<<<<<<< HEAD
const CACHE_NAME = 'mridak-krishi-sahayak-pwa-c362846e98';
=======
const CACHE_NAME = 'mridak-krishi-sahayak-pwa-5a3563d533';
>>>>>>> ee24241b79e06515add0fe82466fd903751555dc
importScripts('./alerts-rules.js');

const STATIC_ASSETS = [
  './',
  './style.css',
  './cards.css', './typography.css',
  './locales22.js',
  './i18n-runtime.js',
  './guidance-modules.js',
  './google-cloud-client.js',
  './crop-catalog-data.js',
  './crop-catalog.js',
  './alerts-rules.js',
  './outbreak-radar.js',
  './spray-diary.js',
  './variety-finder.js',
  './home-modes.js',
  './farm-tech.js', './farm-tech-data.js', './farm-tech-photos.js',
  './images/farm-tech/home-m-s.webp', './images/farm-tech/home-w-s.webp', './images/farm-tech/home-a-s.webp',
  './crop-text-hi.js',
  './modes.css',
  './alerts.js',
  './guest-mode.js',
  './b2c-consumer.js',
  './ga4-analytics.js',
  './leaf-vision-engine.js',
  './location-resolver.js',
  './auth-hub.js',
  './fertilizer-guide.js',
  './agri-news.js',
  './personalise.js',
  './feedback.js',
  './privacy-center.js',
  './weather-live.js',
  './mandi-daily.js',
  './sitemap.xml',
  './ai-diagnosis-pipeline.js',
  './area-intelligence-engine.js',
  './area-intelligence.js',
  './soil-card.js',
  './file-save.js',
  './farm-backup.js',
  './my-farm.js',
  './mitra.js',
  './state-guide.js',
  './app.js',
  './data/home-watch.json',
  './data/crop-variety-almanac.json',
  './data/soil-zone-atlas.json',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/qr-download.svg',
  './icons/icon-192.svg',
  './icons/icon-512.svg'
];

// NOTE: diagnosis no longer needs a canned offline answer — the on-device
// KrishiLeafVision engine analyses the real photo without any network.

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // cache: 'reload' bypasses the browser HTTP cache (hosting sends max-age=3600),
      // so a new version never precaches a stale copy of last deploy's files
      .then((cache) => cache.addAll(STATIC_ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((k) => (k !== CACHE_NAME && k !== 'mridak-alerts-ctx' ? caches.delete(k) : Promise.resolve())))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Let native browser networking handle binary APK downloads, Firebase init & auth POST calls directly
  if (url.pathname.endsWith('.apk') || url.pathname.startsWith('/__/firebase/') || url.pathname.startsWith('/v1/auth/')) {
    return;
  }

  if (url.pathname.startsWith('/v1/')) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (event.request.method === 'GET' && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          // 503 (not a fake 200) so the app knows to use its on-device engines/data
          return new Response(JSON.stringify({
            offline: true,
            zeroCostOfflineMode: true,
            message: 'ऑफ़लाइन मोड सक्रिय है — आपके फोन पर सुरक्षित कृषि मार्गदर्शन दिखाया जा रहा है।'
          }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' }
          });
        })
    );
    return;
  }

  // Monthly-refreshed datasets: network-first so a new month's advice shows at once
  if (url.pathname.includes('/data/') && /\.(json|js)$/.test(url.pathname)) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        }
        return networkRes;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            // A page under a folder (/crops/wheat) cannot be drawn from the saved home page:
            // its relative files would be looked for in /crops/. Go to the app itself instead.
            const home = new URL(self.registration.scope).pathname;
            if (url.pathname !== home && url.pathname.slice(home.length).includes('/')) return Response.redirect(self.registration.scope, 302);
            return caches.match('./');
          }
          return undefined;
        })
      )
  );
});

// Background Sync: when connectivity returns, ask open app windows to upload the
// diagnoses (and diary entries) completed on-device while offline (queue lives in the page).
// 'sync-offline-diagnoses' is the tag used by earlier releases — still honoured.
self.addEventListener('sync', (event) => {
  if (event.tag !== 'krishi-diagnosis-sync' && event.tag !== 'sync-offline-diagnoses') return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      clients.forEach((c) => {
        c.postMessage({ type: 'KRISHI_SYNC_DIAGNOSES' });
        c.postMessage({ type: 'OFFLINE_QUEUE_SYNCED' });
      });
    })
  );
});

// ---------------------------------------------------------------------------
// Alerts: tap a notification → open the app on the Alerts screen
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || (self.registration.scope + '#alerts');
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) { if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
      return self.clients.openWindow(url);
    })
  );
});

// Android Chrome (installed app): check crop weather about twice a day even when
// the app is closed. The page stores location, crops and choices in a small cache entry.
// Live alert: the server found a new official warning or outbreak for this district
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    const msg = event.data && event.data.json().data;
    const cache = await caches.open('mridak-alerts-ctx');
    const url = self.registration.scope + 'alerts-ctx';
    const res = await cache.match(url);
    if (!msg || !res) return;
    const ctx = await res.json();
    const R = self.MridakAlertRules;
    const forecast = msg.t === 'wx' && ctx.lat ? await fetch(R.forecastUrl(ctx.lat, ctx.lon), { signal: AbortSignal.timeout(6000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
    const out = R.live(ctx, msg, Date.now(), true, forecast);
    for (const n of out.notes) {
      await self.registration.showNotification(n.title, { body: n.body, tag: n.id, silent: !!n.silent, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: self.registration.scope + '#alerts' } });
    }
    ctx.told = out.told;
    await cache.put(url, new Response(JSON.stringify(ctx), { headers: { 'Content-Type': 'application/json' } }));
  })().catch(() => {}));
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag !== 'mridak-alerts') return;
  event.waitUntil((async () => {
    const cache = await caches.open('mridak-alerts-ctx');
    const res = await cache.match(self.registration.scope + 'alerts-ctx');
    if (!res) return;
    const ctx = await res.json();
    if (!ctx.lat || !ctx.on) return;
    const R = self.MridakAlertRules;
    const json = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [forecast, official] = await Promise.all([json(R.forecastUrl(ctx.lat, ctx.lon)), json(R.WARNINGS_URL)]);
    const out = R.background(ctx, forecast, official && official.warnings, Date.now());
    for (const n of out.notes) {
      await self.registration.showNotification(n.title, { body: n.body, tag: n.id, silent: !!n.silent, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: self.registration.scope + '#alerts' } });
    }
    ctx.told = out.told;
    await cache.put(self.registration.scope + 'alerts-ctx', new Response(JSON.stringify(ctx), { headers: { 'Content-Type': 'application/json' } }));
  })().catch(() => {}));
});
