'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

function makeWorker({ failAdds = [] } = {}) {
  const listeners = new Map();
  const stores = new Map();
  const failed = new Set(failAdds);
  const state = { skipWaiting: 0, claim: 0 };
  const cachePrefix = 'timetasks-cache-' + encodeURIComponent('/app/') + '-';
  const cacheName = cachePrefix + 'v2.9.1-r3';
  const stagingCacheName = cacheName + '-install';

  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name);
      return {
        async add(url) {
          if (failed.has(url)) throw new Error('simulated cache.add failure: ' + url);
          entries.set(String(url), { url: String(url), cached: true });
        },
        async match(request) {
          const key = typeof request === 'string'
            ? request
            : request && (request.url || String(request));
          return entries.get(String(key)) || null;
        },
        async keys() {
          return Array.from(entries.keys()).map(url => ({ url }));
        },
        async put(request, response) {
          const key = typeof request === 'string'
            ? request
            : request && (request.url || String(request));
          entries.set(String(key), response);
        }
      };
    },
    async keys() { return Array.from(stores.keys()); },
    async delete(name) { return stores.delete(name); }
  };

  const self = {
    registration: { scope: 'https://app.example.test/app/' },
    addEventListener(type, callback) { listeners.set(type, callback); },
    async skipWaiting() { state.skipWaiting++; },
    clients: { async claim() { state.claim++; } }
  };
  const context = {
    self, caches, console, URL,
    location: { origin: 'https://app.example.test' },
    async fetch() { throw new Error('simulated offline network'); }
  };
  vm.runInNewContext(source, context);

  async function dispatch(type, payload = {}) {
    const callback = listeners.get(type);
    assert.ok(callback, 'service worker listener exists: ' + type);
    const pending = [];
    const event = Object.assign({}, payload, {
      waitUntil(promise) { pending.push(Promise.resolve(promise)); },
      respondWith(promise) { this.responsePromise = Promise.resolve(promise); }
    });
    callback(event);
    if (pending.length) await Promise.all(pending);
    return event;
  }

  return { caches, stores, state, dispatch, cacheName, cachePrefix, stagingCacheName,
    failAdd(url) { failed.add(url); } };
}

test('failed reinstall with the same cache version preserves the previous active offline shell', async () => {
  const worker = makeWorker();
  const previous = await worker.caches.open(worker.cacheName);
  await previous.add('./');
  await previous.add('./index.html');
  const shellBefore = await previous.match('./index.html');
  worker.failAdd('./index.html');

  await assert.rejects(worker.dispatch('install'), /simulated cache\.add failure/);
  assert.equal((await previous.match('./index.html')).cached, shellBefore.cached);
  assert.deepEqual(await worker.caches.keys(), [worker.cacheName]);
  assert.equal(worker.state.skipWaiting, 0);
});

test('PWA install preserves the previous offline shell when a required core asset fails', async () => {
  const worker = makeWorker({ failAdds: ['./index.html'] });
  await worker.caches.open('timetasks-cache-v2.9.0');
  await worker.caches.open('another-app-cache');

  await assert.rejects(worker.dispatch('install'), /simulated cache\.add failure/);
  assert.equal(worker.state.skipWaiting, 0, 'failed candidate must not replace the active worker');
  assert.deepEqual(await worker.caches.keys(), ['timetasks-cache-v2.9.0', 'another-app-cache']);
});

test('PWA install can proceed when only an optional icon is unavailable', async () => {
  const worker = makeWorker({ failAdds: ['./icon-512.png'] });
  await worker.caches.open('timetasks-cache-v2.9.0');

  await worker.dispatch('install');
  assert.equal(worker.state.skipWaiting, 1);
  assert.ok((await worker.caches.keys()).includes(worker.stagingCacheName));
  const current = worker.stores.get(worker.stagingCacheName);
  assert.ok(current.has('./'));
  assert.ok(current.has('./index.html'));
  assert.ok(current.has('./manifest.json'));
  assert.equal(current.has('./icon-512.png'), false);
  assert.ok(current.has('./icon-192.png'));
  await worker.dispatch('activate');
  assert.equal((await worker.caches.keys()).includes(worker.cacheName), true);
  assert.equal((await worker.caches.keys()).includes('timetasks-cache-v2.9.0'), true,
    'a legacy cache without verifiable scope ownership must be preserved');
  assert.equal((await worker.caches.keys()).includes(worker.stagingCacheName), false);
});

test('activation removes only older caches owned by this scope, preserving sibling and legacy caches', async () => {
  const worker = makeWorker();
  const ownOldCache = worker.cachePrefix + 'v2.9.0';
  const siblingCache = 'timetasks-cache-' + encodeURIComponent('/sibling/') + '-v2.9.0';
  const legacyCache = 'timetasks-cache-v2.9.0';
  await worker.caches.open(ownOldCache);
  await worker.caches.open(siblingCache);
  await worker.caches.open(legacyCache);
  await worker.caches.open('unrelated-origin-app-cache');
  await worker.dispatch('install');
  assert.ok((await worker.caches.keys()).includes(worker.stagingCacheName));
  await worker.dispatch('activate');

  assert.deepEqual(
    (await worker.caches.keys()).sort(),
    [worker.cacheName, siblingCache, legacyCache, 'unrelated-origin-app-cache'].sort()
  );
  assert.equal((await worker.caches.keys()).includes(ownOldCache), false,
    'the previous version owned by this exact registration must be removed after activation');
  assert.equal(worker.state.claim, 1);
});

test('offline PWA navigation falls back to the cached application shell', async () => {
  const worker = makeWorker();
  await worker.dispatch('install');
  await worker.dispatch('activate');
  const event = await worker.dispatch('fetch', {
    request: {
      method: 'GET',
      url: 'https://app.example.test/app/',
      mode: 'navigate',
      destination: 'document'
    }
  });
  const response = await event.responsePromise;
  assert.equal(response.url, './index.html');
  assert.equal(response.cached, true);
});
