import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageService } from '../js/infrastructure/StorageService.js';
import { SessionRepository } from '../js/repositories/SessionRepository.js';
import { BackupService } from '../js/services/BackupService.js';
import { StorageHealthService } from '../js/services/StorageHealthService.js';
import { MemoryStorage } from './helpers.js';

test('SessionRepository saves and restores legacy-compatible session shape', () => {
  const storage = new StorageService(new MemoryStorage());
  const repo = new SessionRepository(storage);
  const session = { all: [{ text: 'Q' }], list: [{ text: 'Q', options: ['A'], correct: 0 }], index: 0, mistakes: [], exam: false, random: false, time: 0, activeSectionId: null, customSession: null };
  repo.save(session);
  assert.deepEqual(repo.load(), session);
  repo.clear();
  assert.equal(repo.load(), null);
});

test('SessionRepository rejects malformed and out-of-range session snapshots', () => {
  const storage = new StorageService(new MemoryStorage());
  const repo = new SessionRepository(storage);
  storage.setItem('testSession', JSON.stringify({ all: [], list: [{ text: 'Q' }], index: 2 }));
  assert.equal(repo.load(), null);
  storage.setItem('testSession', '{bad');
  assert.equal(repo.load(), null);
});

test('SessionRepository explains the exact invalid active-session field', () => {
  const storage = new StorageService(new MemoryStorage());
  const repo = new SessionRepository(storage);
  assert.throws(() => repo.save({ all: [], list: [{ options: ['A'] }], index: 0 }), /list\[0\]\.text: ожидалась строка/);
  assert.throws(() => repo.save({ all: [], list: [{ text: 'Q' }], index: 1 }), /index: 1 вне диапазона/);
});

test('BackupService exports and restores only known app data keys', () => {
  const storage = new StorageService(new MemoryStorage());
  storage.setItem('testLibrary', JSON.stringify({ T: { questions: [] } }));
  storage.setItem('currentTest', 'T');
  const service = new BackupService(storage);
  const backup = service.createBackup(new Date('2026-12-23T00:00:00.000Z'));
  storage.setItem('currentTest', 'Other');
  const result = service.restoreBackup(backup);
  assert.equal(storage.getItem('currentTest'), 'T');
  assert.equal(result.restored, 2);
});

test('BackupService rejects corrupt JSON values and unknown keys before writing', () => {
  const storage = new StorageService(new MemoryStorage());
  storage.setItem('currentTest', 'Original');
  const service = new BackupService(storage);
  assert.throws(() => service.restoreBackup({ app: 'Test Pro', data: { testLibrary: '{bad' } }), /повреждены/i);
  assert.throws(() => service.restoreBackup({ app: 'Test Pro', data: { arbitrary: 'x' } }), /неизвестные поля/i);
  assert.equal(storage.getItem('currentTest'), 'Original');
});

test('StorageHealthService reports damaged JSON without deleting or modifying it', () => {
  const memory = new MemoryStorage();
  memory.setItem('testLibrary', '{broken');
  const storage = new StorageService(memory);
  const report = new StorageHealthService(storage, ['testLibrary', 'favorites']).inspect();
  assert.equal(report.healthy, false);
  assert.equal(report.issues[0].key, 'testLibrary');
  assert.equal(storage.getItem('testLibrary'), '{broken');
});

test('BackupService accepts legacy v5 backups without changing their stored values', () => {
  const storage = new StorageService(new MemoryStorage());
  const service = new BackupService(storage);
  const legacy = { app: 'Test Pro', version: 5, data: { testLibrary: JSON.stringify({ Legacy: { questions: [] } }), currentTest: 'Legacy' } };
  assert.deepEqual(service.parseBackupText(JSON.stringify(legacy)), legacy);
  assert.equal(service.restoreBackup(legacy).restored, 2);
  assert.equal(storage.getItem('currentTest'), 'Legacy');
});

test('BackupService rejects empty and malformed backup payloads', () => {
  const service = new BackupService(new StorageService(new MemoryStorage()));
  assert.throws(() => service.parseBackupText(''), /пуст/i);
  assert.throws(() => service.parseBackupText('{'), /корректным JSON/i);
  assert.throws(() => service.parseBackupText(JSON.stringify({ app: 'Other', data: { testLibrary: '{}' } })), /не резервная копия/i);
});

test('BackupService restores the previous snapshot when storage fails mid-write', () => {
  let writes = 0;
  const memory = new MemoryStorage();
  memory.setItem('currentTest', 'Before');
  const failingStorage = {
    getItem: key => memory.getItem(key),
    setItem: (key, value) => {
      writes++;
      if (key === 'favorites' && value === '[]') throw new Error('quota exceeded');
      memory.setItem(key, value);
    },
    removeItem: key => memory.removeItem(key)
  };
  const service = new BackupService(new StorageService(failingStorage));
  const backup = { app: 'Test Pro', data: { currentTest: 'After', favorites: '[]' } };
  assert.throws(() => service.restoreBackup(backup), /Не удалось восстановить/i);
  assert.equal(memory.getItem('currentTest'), 'Before');
  assert.equal(writes >= 3, true);
});

test('BackupService rejects non-string values, unknown app metadata and empty payloads', () => {
  const service = new BackupService(new StorageService(new MemoryStorage()));
  assert.throws(() => service.validateBackup({ app: 'Test Pro', data: { currentTest: 123 } }), /Некорректное значение/i);
  assert.throws(() => service.validateBackup({ app: 'Test Pro', data: {} }), /нет данных/i);
  assert.throws(() => service.validateBackup({ app: 'Test Pro', data: [], version: 6 }), /неверную структуру|не резервная копия/i);
});

test('BackupService round-trips every allowlisted key and excludes the active session', () => {
  const memory = new MemoryStorage();
  const storage = new StorageService(memory);
  for (const key of BackupService.ALLOWED_KEYS) storage.setItem(key, key === 'currentTest' ? 'Anatomy' : key === 'totalScore' ? '125' : JSON.stringify({ key }));
  storage.setItem('testSession', JSON.stringify({ privateRuntimeState: true }));
  const service = new BackupService(storage);
  const backup = service.createBackup(new Date('2026-12-23T12:00:00.000Z'));
  assert.deepEqual(Object.keys(backup.data).sort(), [...BackupService.ALLOWED_KEYS].sort());
  storage.clear();
  const result = service.restoreBackup(service.parseBackupText(JSON.stringify(backup)));
  assert.equal(result.restored, BackupService.ALLOWED_KEYS.length);
  for (const key of BackupService.ALLOWED_KEYS) assert.notEqual(storage.getItem(key), null, `${key} must be restored`);
  assert.equal(storage.getItem('testSession'), null);
});

test('SessionRepository preserves the optional per-question answer map and remains compatible with old sessions', () => {
  const storage = new StorageService(new MemoryStorage());
  const repo = new SessionRepository(storage);
  const current = { all: [{ text: 'Q' }], list: [{ text: 'Q', options: ['A', 'B'], correct: 0 }], index: 0, mistakes: [], exam: false, random: false, time: 10, activeSectionId: null, customSession: null, attemptAnswers: { '0': true } };
  repo.save(current);
  assert.deepEqual(repo.load().attemptAnswers, { '0': true });
  const legacy = { ...current };
  delete legacy.attemptAnswers;
  repo.save(legacy);
  assert.equal(Object.prototype.hasOwnProperty.call(repo.load(), 'attemptAnswers'), false);
});
