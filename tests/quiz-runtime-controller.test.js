import test from 'node:test';
import assert from 'node:assert/strict';
import { QuizRuntimeController } from '../js/domain/QuizRuntimeController.js';

const questions = [{ number: 1 }, { number: 2 }, { number: 3 }];

test('starts a quiz and calculates initial timer from question count', () => {
    const runtime = new QuizRuntimeController();
    assert.equal(runtime.start(questions, { examMode: true, randomMode: true, secondsPerQuestion: 10 }), questions[0]);
    assert.equal(runtime.index, 0);
    assert.equal(runtime.remainingSeconds, 30);
    assert.equal(runtime.examMode, true);
    assert.equal(runtime.randomMode, true);
});

test('prevents selection after answer and toggles selected options', () => {
    const runtime = new QuizRuntimeController();
    runtime.start(questions);
    assert.equal(runtime.selectAnswer(1), true);
    assert.equal(runtime.selectAnswer(1), true);
    assert.deepEqual([...runtime.selectedAnswers], []);
    runtime.selectAnswer(2);
    runtime.markAnswered();
    assert.equal(runtime.selectAnswer(3), false);
    assert.deepEqual([...runtime.selectedAnswers], [2]);
});

test('advance clears answer state and moves to next question', () => {
    const runtime = new QuizRuntimeController();
    runtime.start(questions);
    runtime.selectAnswer(0);
    runtime.markAnswered();
    assert.equal(runtime.advance(), questions[1]);
    assert.equal(runtime.index, 1);
    assert.equal(runtime.answered, false);
    assert.deepEqual([...runtime.selectedAnswers], []);
});

test('snapshot can restore an in-progress exam', () => {
    const runtime = new QuizRuntimeController();
    runtime.start(questions, { examMode: true, randomMode: true });
    runtime.advance();
    runtime.selectAnswer(2);
    runtime.markAnswered();
    runtime.setRemainingSeconds(17);
    const restored = new QuizRuntimeController();
    restored.restore(runtime.snapshot());
    assert.equal(restored.index, 1);
    assert.equal(restored.currentQuestion, questions[1]);
    assert.equal(restored.examMode, true);
    assert.equal(restored.randomMode, true);
    assert.equal(restored.answered, true);
    assert.equal(restored.remainingSeconds, 17);
    assert.deepEqual([...restored.selectedAnswers], [2]);
});

test('timer never goes below zero and reset clears runtime state', () => {
    const runtime = new QuizRuntimeController();
    runtime.start(questions);
    runtime.setRemainingSeconds(1);
    assert.equal(runtime.tick(), 0);
    assert.equal(runtime.tick(), 0);
    runtime.reset();
    assert.equal(runtime.currentQuestion, null);
    assert.equal(runtime.remainingSeconds, 0);
    assert.equal(runtime.examMode, false);
});


test('rejects null, non-finite and out-of-range answer selections', () => {
    const runtime = new QuizRuntimeController();
    runtime.start([{ number: 1, options: ['A', 'B'] }]);
    assert.equal(runtime.selectAnswer(null), false);
    assert.equal(runtime.selectAnswer(undefined), false);
    assert.equal(runtime.selectAnswer(''), false);
    assert.equal(runtime.selectAnswer(2), false);
    assert.equal(runtime.selectAnswer(-1), false);
    assert.equal(runtime.selectAnswer(1), true);
    assert.deepEqual([...runtime.selectedAnswers], [1]);
});

test('normalizes infinite and invalid timer values to zero', () => {
    const runtime = new QuizRuntimeController();
    runtime.start(questions, { secondsPerQuestion: Infinity });
    assert.equal(runtime.remainingSeconds, 0);
    runtime.setRemainingSeconds(Infinity);
    assert.equal(runtime.remainingSeconds, 0);
    runtime.setRemainingSeconds(-10);
    assert.equal(runtime.remainingSeconds, 0);
    runtime.restore({ questions: [{ number: 1, options: ['A', 'B'] }], remainingSeconds: NaN, selectedAnswers: [0, -1, Infinity] });
    assert.equal(runtime.remainingSeconds, 0);
    assert.deepEqual([...runtime.selectedAnswers], [0]);
});

test('restores only selected answer indexes that exist in the current question', () => {
    const runtime = new QuizRuntimeController();
    runtime.restore({
        questions: [{ number: 1, options: ['A', 'B'] }],
        selectedAnswers: [0, 1, 2, -1, 'bad']
    });
    assert.deepEqual([...runtime.selectedAnswers], [0, 1]);
});
