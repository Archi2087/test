import test from 'node:test';
import assert from 'node:assert/strict';
import { QuizResultService } from '../js/services/QuizResultService.js';
import { Question } from '../js/domain/Question.js';
import { QuizSession } from '../js/domain/QuizSession.js';

const questions = [
    { number: 1, text: 'one', options: ['a', 'b'], correct: 0 },
    { number: 2, text: 'two', options: ['a', 'b'], correct: 1 },
    { number: 3, text: 'three', options: ['a', 'b'], correct: null }
];

test('calculates the ordinary attempt result and excludes questions without keys', () => {
    const result = QuizResultService.calculate({
        questions, mistakes: [{ ...questions[1] }], currentTestName: 'Demo',
        getCorrectIndices: Question.getCorrectIndices
    });
    assert.deepEqual(result, { percent: 50, correct: 1, total: 2, skipped: 1, unanswered: 0 });
});

test('calculates custom attempt result from recorded answers', () => {
    const session = new QuizSession({ name: 'Custom' });
    session.recordAnswer('q1', true);
    session.recordAnswer('q2', false);
    const customQuestions = [
        { ...questions[0], _customQuestionId: 'q1' },
        { ...questions[1], _customQuestionId: 'q2' },
        { ...questions[2], _customQuestionId: 'q3' }
    ];
    const result = QuizResultService.calculate({
        questions: customQuestions, customSession: session,
        getCorrectIndices: Question.getCorrectIndices
    });
    assert.deepEqual(result, { percent: 50, correct: 1, total: 2, skipped: 1, unanswered: 0 });
});

test('reports missing custom answers as unanswered', () => {
    const session = new QuizSession({ name: 'Custom' });
    const result = QuizResultService.calculate({
        questions: [questions[0]], customSession: session,
        getCorrectIndices: Question.getCorrectIndices
    });
    assert.equal(result.unanswered, 1);
    assert.equal(result.correct, 0);
    assert.equal(result.percent, 0);
});


test('counts unanswered graded questions as unanswered rather than correct', () => {
    const result = QuizResultService.calculate({
        questions: [questions[0], questions[1], questions[2]],
        answers: { '0': true },
        getCorrectIndices: Question.getCorrectIndices
    });
    assert.deepEqual(result, { percent: 50, correct: 1, total: 2, skipped: 1, unanswered: 1 });
});

test('counts explicitly wrong and correct answers without relying on mistake-list identity', () => {
    const result = QuizResultService.calculate({
        questions: [questions[0], questions[1]],
        answers: { '0': false, '1': true },
        mistakes: [],
        getCorrectIndices: Question.getCorrectIndices
    });
    assert.deepEqual(result, { percent: 50, correct: 1, total: 2, skipped: 0, unanswered: 0 });
});

test('returns zero correct and all unanswered when no graded answer was submitted', () => {
    const result = QuizResultService.calculate({
        questions: [questions[0], questions[1], questions[2]],
        answers: {},
        getCorrectIndices: Question.getCorrectIndices
    });
    assert.deepEqual(result, { percent: 0, correct: 0, total: 2, skipped: 1, unanswered: 2 });
});
