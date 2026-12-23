import test from 'node:test';
import assert from 'node:assert/strict';
import { QuizViewController } from '../js/ui/controllers/QuizViewController.js';

function createView({ correct = [0], options = ['A', 'B'] } = {}) {
    const app = { innerHTML: '' };
    const progressBar = { style: {} };
    const questionCounter = { textContent: '' };
    const nextButton = { style: {} };
    let autoAnswered = 0;
    const view = new QuizViewController({
        app, progressBar, questionCounter, nextButton,
        getCorrectIndices: () => correct,
        optionLabel: i => String.fromCharCode(97 + i),
        escapeText: value => String(value).replaceAll('<', '&lt;'),
        escapeAttribute: value => String(value),
        isFavorite: () => false,
        getTestByName: () => null,
        getCurrentTestName: () => 'Demo',
        onAutoAnswered: () => autoAnswered++
    });
    return { view, app, progressBar, questionCounter, nextButton, getAutoAnswered: () => autoAnswered, options };
}

test('renders a single-answer question with delegated action attributes', () => {
    const ctx = createView();
    const result = ctx.view.renderQuestion({ question: { number: 4, text: 'Question', options: ctx.options }, index: 1, total: 5 });
    assert.deepEqual(result, { autoAnswered: false });
    assert.match(ctx.app.innerHTML, /data-action="ans"/);
    assert.equal(ctx.questionCounter.textContent, '2 / 5');
    assert.equal(ctx.progressBar.style.width, '20%');
    assert.equal(ctx.getAutoAnswered(), 0);
});

test('renders multiple-answer questions and skips questions without answer keys', () => {
    const multi = createView({ correct: [0, 1] });
    multi.view.renderQuestion({ question: { number: 1, text: 'Multi', options: ['A', 'B'] }, index: 0, total: 2 });
    assert.match(multi.app.innerHTML, /toggleMultiAnswer/);
    assert.match(multi.app.innerHTML, /checkMultiBtn/);

    const missing = createView({ correct: null });
    const result = missing.view.renderQuestion({ question: { number: 2, text: 'Missing', options: ['A'] }, index: 0, total: 1 });
    assert.deepEqual(result, { autoAnswered: true });
    assert.equal(missing.getAutoAnswered(), 1);
    assert.match(missing.app.innerHTML, /Правильный ответ не указан/);
});

test('renders questions without options as auto-answered', () => {
    const ctx = createView();
    const result = ctx.view.renderQuestion({ question: { number: 3, text: 'No options' }, index: 0, total: 1 });
    assert.equal(result.autoAnswered, true);
    assert.equal(ctx.getAutoAnswered(), 1);
    assert.match(ctx.app.innerHTML, /Вопрос без вариантов ответа/);
});
