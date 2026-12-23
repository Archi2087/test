import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageService } from '../js/infrastructure/StorageService.js';
import { AttemptHistoryRepository } from '../js/repositories/AttemptHistoryRepository.js';
import { AttemptRewardRepository } from '../js/repositories/AttemptRewardRepository.js';
import { ProfileProgressService } from '../js/services/ProfileProgressService.js';
import { BackupService } from '../js/services/BackupService.js';
import { MemoryStorage } from './helpers.js';

test('attempt history adds the same attempt ID only once', () => {
    const storage = new StorageService(new MemoryStorage());
    const history = new AttemptHistoryRepository(storage);
    const first = history.addOnce('attempt-a', 80, { testName: 'Biology' });
    const second = history.addOnce('attempt-a', 20, { testName: 'Tampered retry' });
    assert.equal(first.added, true);
    assert.equal(second.added, false);
    assert.equal(second.reason, 'duplicate');
    assert.equal(history.getAll().length, 1);
    assert.equal(history.getAll()[0].percent, 80);
});

test('reward claims survive clearing visible attempt history', () => {
    const storage = new StorageService(new MemoryStorage());
    const history = new AttemptHistoryRepository(storage);
    const rewards = new AttemptRewardRepository(storage);
    history.addOnce('attempt-b', 100, { testName: 'Chemistry' });
    assert.equal(rewards.claim('attempt-b'), true);
    history.clear();
    assert.equal(history.getAll().length, 0);
    assert.equal(rewards.claim('attempt-b'), false);
    assert.equal(rewards.has('attempt-b'), true);
});

test('reward repository rejects invalid IDs and can release a failed claim', () => {
    const storage = new StorageService(new MemoryStorage());
    const rewards = new AttemptRewardRepository(storage);
    assert.equal(rewards.claim(''), false);
    assert.equal(rewards.claim(null), false);
    assert.equal(rewards.claim('attempt-c'), true);
    assert.equal(rewards.release('attempt-c'), true);
    assert.equal(rewards.claim('attempt-c'), true);
});

test('profile progress derives perfect status from graded counts, not caller percentage', () => {
    const perfect = ProfileProgressService.calculate({ correct: 3, total: 3, percent: 1, totalScore: 0 });
    assert.equal(perfect.points, 90);
    assert.ok(perfect.achievements.includes('perfect_test'));
    const notPerfect = ProfileProgressService.calculate({ correct: 2, total: 3, percent: 100, totalScore: 0 });
    assert.equal(notPerfect.achievements.includes('perfect_test'), false);
    assert.equal(notPerfect.achievements.includes('all_correct'), false);
});

test('profile progress removes duplicate or malformed achievement IDs', () => {
    const result = ProfileProgressService.calculate({ correct: 0, total: 1, totalScore: 0, achievements: ['score_100', 'score_100', null, 7, '__proto__'] });
    assert.deepEqual(result.achievements, ['score_100']);
});

test('backup includes the reward ledger so restoring a profile cannot re-award old attempts', () => {
    const storage = new StorageService(new MemoryStorage());
    const rewards = new AttemptRewardRepository(storage);
    rewards.claim('attempt-d');
    const backup = new BackupService(storage).createBackup();
    assert.equal(JSON.parse(backup.data.rewardedAttempts).includes('attempt-d'), true);
});

test('backup restore carries the reward ledger into a fresh profile storage', () => {
    const sourceStorage = new StorageService(new MemoryStorage());
    new AttemptRewardRepository(sourceStorage).claim('attempt-e');
    const backup = new BackupService(sourceStorage).createBackup();
    const targetStorage = new StorageService(new MemoryStorage());
    new BackupService(targetStorage).restoreBackup(backup);
    assert.equal(new AttemptRewardRepository(targetStorage).has('attempt-e'), true);
});
