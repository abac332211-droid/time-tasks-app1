/* ============================================================
   Service Worker — إدارة الوقت والمهام
   - بادئة الكاش ثابتة لكل build لتبقى هويته مستقرة بعد إعادة تشغيل العامل.
   - تثبيت الملفات الأساسية مرحلياً، وفشل install لا يمس الكاش النشط.
   - الأيقونات اختيارية؛ وفشل أيقونة لا يمنع التحديث.
   - لا تُحذف ذاكرة الإصدار السابق إلا بعد نجاح التفعيل والتحقق من shell الجديد.
   - fetch: network-first للتنقل، cache-first للأصول.
   ============================================================ */

// Increment the suffix for every published service-worker build, even when
// APP_VERSION stays the same. This identifier must remain stable across
// worker restarts; install writes only to the separate staging cache.
// Cache Storage is shared by every service worker on the same origin. Encode this
// registration's exact path so sibling apps cannot delete one another's caches.
const CACHE_SCOPE_KEY = encodeURIComponent(new URL(self.registration.scope).pathname);
const CACHE_NAMESPACE = 'timetasks-cache-' + CACHE_SCOPE_KEY + '-';
const CACHE_VERSION_PREFIX = CACHE_NAMESPACE + 'v2.9.1-r3';
const CACHE_NAME = CACHE_VERSION_PREFIX;
const STAGING_CACHE_NAME = CACHE_NAME + '-install';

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
    // A retry may discard only an abandoned candidate cache. Never touch the
    // versioned active cache while the browser is still installing the worker.
    await caches.delete(STAGING_CACHE_NAME);
    const stagingCache = await caches.open(STAGING_CACHE_NAME);

    // Wait for every core write to settle before rollback, avoiding delete/write races.
    const coreResults = await Promise.allSettled(
      CORE_ASSETS_TO_CACHE.map(function(url) { return stagingCache.add(url); })
    );
    const failedCore = coreResults.find(function(result) { return result.status === 'rejected'; });
    if (failedCore) {
      await caches.delete(STAGING_CACHE_NAME);
      throw failedCore.reason || new Error('A required TimeTasks offline asset could not be cached.');
    }

    // Icons are optional: continue when an individual icon is unavailable.
    await Promise.all(OPTIONAL_ASSETS_TO_CACHE.map(function(url) {
      return stagingCache.add(url).catch(function(error) {
        console.warn('Optional precache failed for:', url, error);
      });
    }));

    // The candidate is eligible for activation only after the complete shell is staged.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', function(event) {
  event.waitUntil((async function() {
    const namesBefore = await caches.keys();
    const hasStage = namesBefore.indexOf(STAGING_CACHE_NAME) !== -1;
    const activeCache = await caches.open(CACHE_NAME);

    if (hasStage) {
      const stagingCache = await caches.open(STAGING_CACHE_NAME);
      for (const url of CORE_ASSETS_TO_CACHE) {
        if (!await stagingCache.match(url))
          throw new Error('A required TimeTasks offline asset is missing from the staging cache: ' + url);
      }

      // The target cache is versioned per source build. If activation is
      // interrupted, the staging cache remains and promotion can be retried.
      const stagedRequests = await stagingCache.keys();
      for (const request of stagedRequests) {
        const response = await stagingCache.match(request);
        if (response) await activeCache.put(request, response);
      }
      for (const url of CORE_ASSETS_TO_CACHE) {
        if (!await activeCache.match(url))
          throw new Error('A required TimeTasks offline asset was not promoted: ' + url);
      }
      await caches.delete(STAGING_CACHE_NAME);
    } else {
      // Handles activation restart after promotion but before clients.claim().
      for (const url of CORE_ASSETS_TO_CACHE) {
        if (!await activeCache.match(url))
          throw new Error('The activated TimeTasks cache is incomplete: ' + url);
      }
    }

    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.map(function(name) {
      // Delete only caches owned by this exact registration scope. Legacy caches
      // without the scope namespace are intentionally left untouched: ownership
      // cannot be proven safely on a shared origin.
      if (name.indexOf(CACHE_NAMESPACE) === 0
          && name !== CACHE_NAME && name !== STAGING_CACHE_NAME) {
        return caches.delete(name);
      }
    }));
    await self.clients.claim();
  })());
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
