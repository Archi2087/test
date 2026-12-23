import test from 'node:test';
import assert from 'node:assert/strict';
import { BackupImportController } from '../js/ui/controllers/BackupImportController.js';
import { BackupService } from '../js/services/BackupService.js';
import { StorageService } from '../js/infrastructure/StorageService.js';
import { MemoryStorage } from './helpers.js';

function setup(options = {}) {
  const storage = new StorageService(new MemoryStorage());
  const backupService = new BackupService(storage);
  const events = { previews: [], restored: [], errors: [] };
  const controller = new BackupImportController({
    backupService,
    confirm: options.confirm || (async () => true),
    onPreview: value => events.previews.push(value),
    onRestored: value => events.restored.push(value),
    onError: value => events.errors.push(value),
    maxBytes: options.maxBytes
  });
  const backup = { app: 'Test Pro', version: 5, data: { currentTest: 'Biology', testLibrary: JSON.stringify({ Biology: { questions: [] } }) } };
  const file = (value = JSON.stringify(backup), name = 'backup.json', size = Buffer.byteLength(value)) => ({ name, size, text: async () => value });
  return { storage, backupService, controller, events, backup, file };
}

test('imports a valid backup only after confirmation and reports a preview', async () => {
  const { storage, controller, events, backup, file } = setup();
  let confirmation;
  controller.confirm = async preview => { confirmation = preview; return true; };
  const result = await controller.processFile(file());
  assert.equal(result.status, 'restored');
  assert.equal(storage.getItem('currentTest'), 'Biology');
  assert.equal(confirmation.restored, 2);
  assert.equal(events.previews.length, 1);
  assert.deepEqual(events.restored[0].keys, Object.keys(backup.data));
  assert.equal(events.errors.length, 0);
});

test('cancelled confirmation leaves all existing data untouched', async () => {
  const { storage, controller, events, file } = setup({ confirm: async () => false });
  storage.setItem('currentTest', 'Existing');
  const result = await controller.processFile(file());
  assert.equal(result.status, 'cancelled');
  assert.equal(storage.getItem('currentTest'), 'Existing');
  assert.equal(events.restored.length, 0);
});

test('rejects wrong extension, oversized, empty and unsupported files', async () => {
  const { controller, events, file } = setup({ maxBytes: 10 });
  assert.equal((await controller.processFile(file('{}', 'backup.txt', 2))).status, 'error');
  assert.equal((await controller.processFile(file('{}', 'backup.json', 11))).status, 'error');
  assert.equal((await controller.processFile(null)).status, 'empty');
  assert.equal((await controller.processFile({ name: 'backup.json', size: 2 })).status, 'error');
  assert.equal(events.errors.length, 3);
});

test('invalid JSON and foreign backup are rejected before confirmation', async () => {
  const { controller, events, file } = setup();
  let confirmations = 0;
  controller.confirm = async () => { confirmations++; return true; };
  assert.equal((await controller.processFile(file('{'))).status, 'error');
  assert.equal((await controller.processFile(file(JSON.stringify({ app: 'Other', data: { currentTest: 'X' } })))).status, 'error');
  assert.equal(confirmations, 0);
  assert.equal(events.previews.length, 0);
});

test('read failures are reported and controller becomes available again', async () => {
  const { controller, events } = setup();
  const result = await controller.processFile({ name: 'backup.json', size: 1, text: async () => { throw new Error('read failed'); } });
  assert.equal(result.status, 'error');
  assert.match(events.errors[0].message, /read failed/);
  assert.equal(controller.busy, false);
});

test('prevents concurrent imports while the first file is being read', async () => {
  const { controller, file } = setup();
  let release;
  const slowFile = { name: 'backup.json', size: 1, text: () => new Promise(resolve => { release = () => resolve(JSON.stringify({ app: 'Test Pro', data: { currentTest: 'X' } })); }) };
  const first = controller.processFile(slowFile);
  assert.equal((await controller.processFile(file())).status, 'busy');
  release();
  assert.equal((await first).status, 'restored');
});

test('accepts a legacy backup without version and exposes safe preview metadata', async () => {
  const { controller, events } = setup();
  const legacy = { app: 'Test Pro', data: { currentTest: 'Old' } };
  const result = await controller.processFile({ name: 'legacy.JSON', size: 20, text: async () => JSON.stringify(legacy) });
  assert.equal(result.status, 'restored');
  assert.equal(events.previews[0].version, 'старая версия');
});
