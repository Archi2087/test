import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

async function loadWorker({ cachedResponse = null, fetchImpl = async () => { throw new Error('offline'); } } = {}) {
    const source = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');
    const listeners = {};
    const cache = { addAll: async () => {}, put: async () => {} };
    const caches = {
        open: async () => cache,
        keys: async () => ['testpro-old', 'testpro-pdfjs-v3'],
        delete: async () => true,
        match: async request => request === './index.html' ? { fallback: true } : cachedResponse
    };
    const self = {
        location: { origin: 'https://example.test' },
        clients: { claim: async () => {} },
        addEventListener(type, handler) { listeners[type] = handler; },
        skipWaiting: async () => {}
    };
    vm.runInNewContext(source, { self, caches, fetch: fetchImpl, URL });
    return { listeners };
}

 test('offline navigation receives the cached app shell', async () => {
    const { listeners } = await loadWorker();
    let responsePromise;
    listeners.fetch({
        request: { method: 'GET', url: 'https://example.test/quiz/', mode: 'navigate' },
        respondWith(promise) { responsePromise = promise; }
    });
    assert.deepEqual(await responsePromise, { fallback: true });
});

test('offline script or stylesheet request is not replaced with index.html', async () => {
    const { listeners } = await loadWorker();
    let responsePromise;
    listeners.fetch({
        request: { method: 'GET', url: 'https://example.test/app.bundle.js', mode: 'no-cors' },
        respondWith(promise) { responsePromise = promise; }
    });
    await assert.rejects(responsePromise, /offline/);
});

test('non-GET requests are left untouched', async () => {
    const { listeners } = await loadWorker();
    let responded = false;
    listeners.fetch({ request: { method: 'POST', url: 'https://example.test/api', mode: 'cors' }, respondWith() { responded = true; } });
    assert.equal(responded, false);
});
