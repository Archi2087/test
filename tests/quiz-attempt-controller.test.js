import test from 'node:test';
import assert from 'node:assert/strict';
import { QuizAttemptController } from '../js/domain/QuizAttemptController.js';

const questions = [{ number: 1 }, { number: 2 }];

test('starts an attempt and returns the first question', () => {
    const controller = new QuizAttemptController();
    assert.equal(controller.start(questions).number, 1);
    assert.equal(controller.index, 0);
    assert.equal(controller.isComplete(), false);
});

test('advances through questions and detects completion', () => {
    const controller = new QuizAttemptController();
    controller.start(questions);
    assert.equal(controller.advance().number, 2);
    assert.equal(controller.advance(), null);
    assert.equal(controller.isComplete(), true);
});

test('restores a saved attempt position', () => {
    const controller = new QuizAttemptController();
    assert.equal(controller.restore(questions, 1).number, 2);
    assert.equal(controller.index, 1);
});

test('rejects an empty attempt', () => {
    const controller = new QuizAttemptController();
    assert.throws(() => controller.start([]), /без вопросов/);
});

test('reset clears attempt state', () => {
    const controller = new QuizAttemptController();
    controller.start(questions);
    controller.reset();
    assert.equal(controller.getCurrent(), null);
    assert.equal(controller.isComplete(), true);
});
