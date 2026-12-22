import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageService } from '../js/infrastructure/StorageService.js';
import { TestRepository } from '../js/repositories/TestRepository.js';
import { ProgressRepository } from '../js/repositories/ProgressRepository.js';
import { CustomTestRepository } from '../js/repositories/CustomTestRepository.js';
import { MemoryStorage } from './helpers.js';

test('repositories preserve legacy localStorage keys and JSON shapes', () => {
    const storage = new StorageService(new MemoryStorage());
    const tests = new TestRepository(storage);
    const progress = new ProgressRepository(storage);
    const custom = new CustomTestRepository(storage);

    tests.save('Биохимия', { name: 'Биохимия', questions: [], sections: [] });
    progress.saveAll({ 'Биохимия': { correctQuestionIds: ['q_1'] } });
    custom.savePresets([{ id: 'preset_1' }]);
    custom.saveHistory(Array.from({ length: 305 }, (_, index) => ({ index })));

    assert.equal(tests.get('Биохимия').name, 'Биохимия');
    assert.deepEqual(progress.getAll()['Биохимия'].correctQuestionIds, ['q_1']);
    assert.equal(custom.getPresets().length, 1);
    assert.equal(custom.getHistory().length, 300);
});

test('StorageService returns fallback for corrupted JSON', () => {
    const memory = new MemoryStorage();
    memory.setItem('broken', '{not json');
    const storage = new StorageService(memory);
    const originalWarn = console.warn;
    console.warn = () => {};
    try { assert.deepEqual(storage.getJSON('broken', []), []); }
    finally { console.warn = originalWarn; }
});


test('ProgressRepository calculates whole-test and section progress', async () => {
    const { Question } = await import('../js/domain/Question.js');
    const storage = new StorageService(new MemoryStorage());
    const progress = new ProgressRepository(storage);
    progress.saveAll({ T: { correctQuestionIds: ['q_1'] } });
    const testData = {
        questions: [
            { progressId: 'q_1', correct: 0, options: ['A', 'B'], sectionId: 's1' },
            { progressId: 'q_2', correct: 1, options: ['A', 'B'], sectionId: 's1' },
            { progressId: 'q_3', correct: null, options: ['A', 'B'], sectionId: 's2' }
        ]
    };
    const getId = (question, index) => question.progressId || `q_${index + 1}`;

    assert.deepEqual(progress.getStats('T', testData, null, Question.getCorrectIndices, getId), {
        solved: 1, total: 2, percent: 50
    });
    assert.deepEqual(progress.getStats('T', testData, 's1', Question.getCorrectIndices, getId), {
        solved: 1, total: 2, percent: 50
    });
});

test('ProgressRepository filters section statistics with normalized IDs and supports section zero', async () => {
    const storage = new StorageService(new MemoryStorage());
    const repository = new ProgressRepository(storage);
    repository.saveAll({ Biology: { correctQuestionIds: ['q0', 'q1'] } });
    const testData = { questions: [
        { progressId: 'q0', sectionId: 0, correct: 0, options: ['a', 'b'] },
        { progressId: 'q1', sectionId: '1', correct: 0, options: ['a', 'b'] },
        { progressId: 'q2', sectionId: null, correct: 0, options: ['a', 'b'] }
    ] };
    const getCorrect = question => question.correct === null ? null : [question.correct];
    const getId = question => question.progressId;
    assert.deepEqual(repository.getStats('Biology', testData, '0', getCorrect, getId), { solved: 1, total: 1, percent: 100 });
    assert.deepEqual(repository.getStats('Biology', testData, 0, getCorrect, getId), { solved: 1, total: 1, percent: 100 });
});
