import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStoredJson, getLocalDateKey } from '../js/infrastructure/SafeJson.js';

test('parseStoredJson returns parsed values and uses fallback for missing or damaged data', () => {
  assert.deepEqual(parseStoredJson('{"ok":true}', {}), { ok: true });
  assert.deepEqual(parseStoredJson(null, []), []);
  assert.deepEqual(parseStoredJson('', []), []);
  assert.deepEqual(parseStoredJson('{broken', ['fallback']), ['fallback']);
});

test('parseStoredJson does not mutate the original serialized value', () => {
  const damaged = '{"unfinished":';
  const fallback = parseStoredJson(damaged, null);
  assert.equal(fallback, null);
  assert.equal(damaged, '{"unfinished":');
});

test('getLocalDateKey uses local calendar fields and zero-pads month and day', () => {
  const date = new Date(2026, 0, 5, 23, 59, 0);
  assert.equal(getLocalDateKey(date), '2026-01-05');
});
