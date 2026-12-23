import test from 'node:test';
import assert from 'node:assert/strict';
import { AnswerGradingService } from '../js/services/AnswerGradingService.js';

test('grades a single correct answer', () => {
    const result = AnswerGradingService.grade({ options: ['a', 'b'], correct: 1 }, [1]);
    assert.equal(result.hasAnswerKey, true);
    assert.equal(result.isCorrect, true);
    assert.deepEqual(result.correctIndices, [1]);
});

test('requires every correct option in a multiple-answer question', () => {
    const question = { options: ['a', 'b', 'c'], correct: [0, 2] };
    assert.equal(AnswerGradingService.grade(question, [2, 0, 0]).isCorrect, true);
    assert.equal(AnswerGradingService.grade(question, [0]).isCorrect, false);
});

test('identifies a question without an answer key', () => {
    const result = AnswerGradingService.grade({ options: ['a', 'b'], correct: null }, [0]);
    assert.equal(result.hasAnswerKey, false);
    assert.equal(result.isCorrect, false);
});

test('rejects a malformed question', () => {
    assert.throws(() => AnswerGradingService.grade(null, [0]), /структура вопроса повреждена/);
});
