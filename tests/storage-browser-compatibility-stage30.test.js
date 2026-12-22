import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageService, createMemoryStorage } from '../js/infrastructure/StorageService.js';

 test('uses browser storage when explicitly supplied', () => {
    const backing = createMemoryStorage();
    const service = new StorageService(backing);
    service.setJSON('sample', { ok: true });
    assert.deepEqual(service.getJSON('sample', null), { ok: true });
    assert.equal(service.isPersistent, true);
});

test('creates an isolated temporary store when localStorage access is blocked', () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        get() { throw new DOMException('Access denied', 'SecurityError'); }
    });
    try {
        const service = new StorageService();
        assert.equal(service.isPersistent, false);
        service.setItem('test', 'value');
        assert.equal(service.getItem('test'), 'value');
    } finally {
        if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
        else delete globalThis.localStorage;
    }
});

test('falls back to temporary storage when localStorage is absent', () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    try {
        delete globalThis.localStorage;
        const service = new StorageService();
        assert.equal(service.isPersistent, false);
        assert.equal(service.getItem('missing'), null);
    } finally {
        if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    }
});

test('temporary stores are independent', () => {
    const first = createMemoryStorage();
    const second = createMemoryStorage();
    first.setItem('key', 'first');
    assert.equal(second.getItem('key'), null);
});
