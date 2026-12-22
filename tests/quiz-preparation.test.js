import test from 'node:test';
import assert from 'node:assert/strict';
import { QuizPreparationService } from '../js/services/QuizPreparationService.js';

const questions = [
    { number: 1, sectionId: 'a', options: ['x', 'y'] },
    { number: 2, sectionId: 'a', options: ['x', 'y'] },
    { number: 3, sectionId: 'b', options: ['x', 'y'] },
    { number: 4, sectionId: 'b', options: [] },
    { number: 5, options: ['x', 'y'] }
];

test('prepares all questions with options when no filters are selected', () => {
    const result = QuizPreparationService.buildQuestionPool(questions);
    assert.deepEqual(result.map(q => q.number), [1, 2, 3, 5]);
});

test('filters questions by section and number range', () => {
    const result = QuizPreparationService.buildQuestionPool(questions, {
        sectionId: 'a', range: { min: 2, max: 2 }
    });
    assert.deepEqual(result.map(q => q.number), [2]);
});

test('applies random order and shuffles answers only when random mode is enabled', () => {
    const shuffledAnswers = [];
    const result = QuizPreparationService.buildQuestionPool(questions, {
        random: true,
        shuffle: items => [...items].reverse(),
        shuffleAnswers: question => shuffledAnswers.push(question.number)
    });
    assert.deepEqual(result.map(q => q.number), [5, 3, 2, 1]);
    assert.deepEqual(shuffledAnswers, [5, 3, 2, 1]);
});

test('limits the prepared pool to the requested question count', () => {
    const result = QuizPreparationService.buildQuestionPool(questions, { count: 2 });
    assert.deepEqual(result.map(q => q.number), [1, 2]);
});

test('preserves the existing behavior for a non-positive count', () => {
    const result = QuizPreparationService.buildQuestionPool(questions, { count: 0 });
    assert.deepEqual(result.map(q => q.number), [1, 2, 3, 5]);
});

test('filters numeric and string section IDs consistently, including zero', () => {
    const mixed = [
        { number: 1, sectionId: 0, options: ['a', 'b'] },
        { number: 2, sectionId: '0', options: ['a', 'b'] },
        { number: 3, sectionId: 1, options: ['a', 'b'] },
        { number: 4, options: ['a', 'b'] }
    ];
    assert.deepEqual(QuizPreparationService.buildQuestionPool(mixed, { sectionId: '0' }).map(q => q.number), [1, 2]);
    assert.deepEqual(QuizPreparationService.buildQuestionPool(mixed, { sectionId: 0 }).map(q => q.number), [1, 2]);
});

test('does not confuse an explicitly selected section with unassigned questions', () => {
    const mixed = [
        { number: 1, sectionId: '0', options: ['a', 'b'] },
        { number: 2, sectionId: null, options: ['a', 'b'] },
        { number: 3, options: ['a', 'b'] }
    ];
    assert.deepEqual(QuizPreparationService.buildQuestionPool(mixed, { sectionId: '0' }).map(q => q.number), [1]);
    assert.deepEqual(QuizPreparationService.buildQuestionPool(mixed, { sectionId: '__unassigned__' }).map(q => q.number), [2, 3]);
});

test('random answer shuffling works on detached questions and never mutates the library data', () => {
    const source = [{ number: 1, text: 'Q', options: ['correct', 'wrong'], correct: [0], sectionId: 'a' }];
    const result = QuizPreparationService.buildQuestionPool(source, {
        random: true,
        shuffle: items => items,
        shuffleAnswers: question => {
            question.options.reverse();
            question.correct = [1];
        }
    });
    assert.deepEqual(source[0].options, ['correct', 'wrong']);
    assert.deepEqual(source[0].correct, [0]);
    assert.deepEqual(result[0].options, ['wrong', 'correct']);
    assert.deepEqual(result[0].correct, [1]);
    assert.notEqual(result[0], source[0]);
});

test('ignores invalid and negative question counts instead of slicing from the end', () => {
    assert.deepEqual(QuizPreparationService.buildQuestionPool(questions, { count: -1 }).map(q => q.number), [1, 2, 3, 5]);
    assert.deepEqual(QuizPreparationService.buildQuestionPool(questions, { count: 2.5 }).map(q => q.number), [1, 2, 3, 5]);
});
