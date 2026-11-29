/* ============================================================
   Service Worker — إدارة الوقت والمهام
   - CACHE_NAME يطابق APP_VERSION وpackage.json.
   - تثبيت الملفات الأساسية ذري: لا ينشط الإصدار الجديد إذا تعذر تخزين الواجهة أو manifest.
   - الأيقونات ملفات اختيارية؛ فشل أيقونة لا يمنع التحديث.
   - لا تُحذف ذاكرة الإصدار السابق إلا بعد نجاح تثبيت المرشح وتنشيطه.
   - fetch: network-first للتنقل، cache-first للأصول.
   ============================================================ */

const CACHE_NAME = 'timetasks-cache-v2.9.1';

const CORE_ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json'
];

const OPTIONAL_ASSETS_TO_CACHE = [
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './favicon-16.png'
];

// Complete asset inventory retained for audits and regression checks.
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './favicon-16.png'
];

self.addEventListener('install', function(event) {
  event.waitUntil((async function() {
    const cache = await caches.open(CACHE_NAME);

    // Wait for all core writes to settle before rollback, preventing delete/write races.
    const coreResults = await Promise.allSettled(
      CORE_ASSETS_TO_CACHE.map(function(url) { return cache.add(url); })
    );
    const failedCore = coreResults.find(function(result) { return result.status === 'rejected'; });
    if (failedCore) {
      await caches.delete(CACHE_NAME);
      throw failedCore.reason || new Error('A required TimeTasks offline asset could not be cached.');
    }

    // Icons are optional: continue when an individual icon is unavailable.
    await Promise.all(OPTIONAL_ASSETS_TO_CACHE.map(function(url) {
      return cache.add(url).catch(function(error) {
        console.warn('Optional precache failed for:', url, error);
      });
    }));

    // Never promote a partially installed application shell.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cache) {
          // This app is hosted on a shared origin such as username.github.io.
          // Only delete caches owned by this application.
          if (cache.indexOf('timetasks-cache-') === 0 && cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== location.origin) return;

  /* التنقل → network-first للبقاء محدَّثًا */
  if (req.mode === 'navigate' || req.destination === 'document') {
    event.respondWith(
      fetch(req).then(function(res) {
        if (res && res.ok) {
          var clone = res.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(req, clone).catch(function() {});
          }).catch(function() {});
        }
        return res;
      }).catch(function() {
        return caches.open(CACHE_NAME).then(function(cache) {
          return cache.match(req).then(function(r) {
            return r || cache.match('./index.html');
          });
        });
      })
    );
    return;
  }

  /* الأصول الثابتة → cache-first */
  event.respondWith(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.match(req).then(function(cached) {
        if (cached) return cached;
        return fetch(req).then(function(res) {
          if (res && res.ok && res.type === 'basic') {
            var clone = res.clone();
            cache.put(req, clone).catch(function() {});
          }
          return res;
        });
      });
    })
  );
});
