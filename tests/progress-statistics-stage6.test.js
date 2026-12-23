import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageService } from '../js/infrastructure/StorageService.js';
import { AttemptHistoryRepository } from '../js/repositories/AttemptHistoryRepository.js';
import { MistakeStatisticsRepository } from '../js/repositories/MistakeStatisticsRepository.js';
import { SpacedReviewRepository } from '../js/repositories/SpacedReviewRepository.js';
import { ProgressRepository } from '../js/repositories/ProgressRepository.js';
import { ProgressService } from '../js/services/ProgressService.js';
import { SpacedReviewService } from '../js/services/SpacedReviewService.js';
import { MemoryStorage } from './helpers.js';

test('attempt history preserves legacy numeric entries and caps at 200', () => {
    const memory = new MemoryStorage();
    memory.setItem('hist', JSON.stringify([75, { percent: 80 }]));
    const repo = new AttemptHistoryRepository(new StorageService(memory));
    repo.add(90, { testName: 'Анатомия' }, '2026-01-01T00:00:00.000Z');
    assert.deepEqual(repo.getAll().slice(0, 2), [75, { percent: 80 }]);
    assert.equal(repo.getAll()[2].percent, 90);
    for (let i = 0; i < 205; i++) repo.add(i % 101);
    assert.equal(repo.getAll().length, 200);
});

test('mistake statistics retain legacy object shape and support increment/remove', () => {
    const memory = new MemoryStorage();
    memory.setItem('mistakeStats', JSON.stringify({ T: { '4': 2 } }));
    const repo = new MistakeStatisticsRepository(new StorageService(memory));
    assert.equal(repo.increment('T', 4), 3);
    assert.equal(repo.increment('T', 7), 1);
    repo.removeQuestion('T', 4);
    assert.deepEqual(repo.getAll(), { T: { '7': 1 } });
    repo.clearTest('T');
    assert.deepEqual(repo.getAll(), {});
});

test('progress service records a question once without changing storage shape', () => {
    const storage = new StorageService(new MemoryStorage());
    const repo = new ProgressRepository(storage);
    assert.equal(ProgressService.markCorrect(repo, 'T', 'q_1', '2026-01-01T00:00:00.000Z'), true);
    assert.equal(ProgressService.markCorrect(repo, 'T', 'q_1', '2026-01-02T00:00:00.000Z'), false);
    assert.deepEqual(repo.getAll().T, { correctQuestionIds: ['q_1'], updatedAt: '2026-01-01T00:00:00.000Z' });
});

test('spaced review service preserves the established intervals and due filtering', () => {
    const start = Date.parse('2026-01-01T00:00:00.000Z');
    let item = SpacedReviewService.update(undefined, true, start);
    assert.equal(item.interval, 1);
    item = SpacedReviewService.update(item, true, start + 86400000);
    assert.equal(item.interval, 3);
    item = SpacedReviewService.update(item, false, start + 2 * 86400000);
    assert.equal(item.interval, 1);
    assert.equal(item.repetitions, 0);
    assert.equal(SpacedReviewService.getDue({ a: item }, null, start + 4 * 86400000).length, 1);
    assert.equal(SpacedReviewService.getDue({ a: item }, 'Other test', start + 4 * 86400000).length, 0);
});

test('spaced review repository retains the existing composite key and item format', () => {
    const memory = new MemoryStorage();
    const repo = new SpacedReviewRepository(new StorageService(memory));
    const item = { interval: 1, repetitions: 1, ease: 2.55, testName: 'T', questionNumber: 2, due: '2026-01-02T00:00:00.000Z' };
    repo.save('T', 2, item);
    assert.deepEqual(repo.getAll()['T::2'], item);
});


test('progress accepts a numeric zero question ID and special test names safely', () => {
    const storage = new StorageService(new MemoryStorage());
    const repo = new ProgressRepository(storage);
    assert.equal(ProgressService.markCorrect(repo, '__proto__', 0, '2026-01-01T00:00:00.000Z'), true);
    assert.equal(ProgressService.markCorrect(repo, '__proto__', 0, '2026-01-02T00:00:00.000Z'), false);
    assert.deepEqual(repo.getAll()['__proto__'].correctQuestionIds, [0]);
});

test('spaced review normalizes malformed schedule values and ignores invalid due dates', () => {
    const item = SpacedReviewService.update({ interval: 'bad', repetitions: '4', ease: Infinity }, true, NaN);
    assert.equal(item.repetitions, 5);
    assert.equal(item.interval, 4);
    assert.equal(Number.isFinite(Date.parse(item.due)), true);
    assert.equal(SpacedReviewService.getDue({ bad: { due: 'not-a-date' }, good: { due: '2026-01-01T00:00:00.000Z' } }, null, Date.parse('2026-01-02T00:00:00.000Z')).length, 1);
});

test('attempt history clamps percentages and does not allow details to override result fields', () => {
    const repo = new AttemptHistoryRepository(new StorageService(new MemoryStorage()));
    const record = repo.add(140, { testName: 'T', percent: -50, date: 'forged' }, '2026-01-01T00:00:00.000Z');
    assert.equal(record.percent, 100);
    assert.equal(record.date, '2026-01-01T00:00:00.000Z');
});

test('mistake statistics safely support special test and question names', () => {
    const repo = new MistakeStatisticsRepository(new StorageService(new MemoryStorage()));
    assert.equal(repo.increment('__proto__', '__proto__'), 1);
    assert.equal(repo.increment('__proto__', '__proto__'), 2);
    assert.equal(repo.getAll()['__proto__']['__proto__'], 2);
    repo.removeQuestion('__proto__', '__proto__');
    assert.equal(Object.prototype.hasOwnProperty.call(repo.getAll(), '__proto__'), false);
});
