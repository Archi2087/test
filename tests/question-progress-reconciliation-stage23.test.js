import test from 'node:test';
import assert from 'node:assert/strict';
import { QuestionProgressReconciliationService as Reconcile } from '../js/services/QuestionProgressReconciliationService.js';

const q = (number, text, options = ['Да', 'Нет'], correct = 0, progressId) => ({ number, text, options, correct, ...(progressId ? { progressId } : {}) });

test('reorder preserves question identities and maps their number-based data', () => {
    const oldQuestions = [q(1, 'Первый', undefined, 0, 'stable-a'), q(2, 'Второй', undefined, 1, 'stable-b')];
    const nextQuestions = [q(2, 'Второй', undefined, 1), q(1, 'Первый')];
    const result = Reconcile.reconcile(oldQuestions, nextQuestions, i => `new-${i}`);
    assert.deepEqual(nextQuestions.map(item => item.progressId), ['stable-b', 'stable-a']);
    assert.equal(result.matched.length, 2);
    assert.equal(result.added.length, 0);
    assert.equal(result.removed.length, 0);
    assert.equal(result.numberMap.get('1'), '1');
    assert.equal(result.numberMap.get('2'), '2');
});

test('changed question content does not inherit progress or number-based references', () => {
    const oldQuestions = [q(1, 'Старый вопрос', ['А', 'Б'], 0, 'old-id')];
    const nextQuestions = [q(1, 'Изменённый вопрос', ['А', 'Б'], 0)];
    const result = Reconcile.reconcile(oldQuestions, nextQuestions, i => `fresh-${i}`);
    assert.equal(nextQuestions[0].progressId, 'fresh-0');
    assert.equal(result.matched.length, 0);
    assert.equal(result.added.length, 1);
    assert.equal(result.removed.length, 1);
    assert.equal(result.numberMap.has('1'), false);
});

test('changed correct answer resets identity even when question text is unchanged', () => {
    const oldQuestions = [q(1, 'Вопрос', ['А', 'Б'], 0, 'old-id')];
    const nextQuestions = [q(1, 'Вопрос', ['А', 'Б'], 1)];
    Reconcile.reconcile(oldQuestions, nextQuestions, i => `fresh-${i}`);
    assert.equal(nextQuestions[0].progressId, 'fresh-0');
});

test('option order changes reset identity because answer indexes have changed', () => {
    const oldQuestions = [q(1, 'Вопрос', ['А', 'Б'], 0, 'old-id')];
    const nextQuestions = [q(1, 'Вопрос', ['Б', 'А'], 1)];
    Reconcile.reconcile(oldQuestions, nextQuestions, i => `fresh-${i}`);
    assert.equal(nextQuestions[0].progressId, 'fresh-0');
});

test('question number changes preserve identity and remap legacy references', () => {
    const oldQuestions = [q(7, 'Тот же вопрос', ['А', 'Б'], 0, 'stable-id')];
    const nextQuestions = [q(3, 'Тот же вопрос', ['А', 'Б'], 0)];
    const result = Reconcile.reconcile(oldQuestions, nextQuestions, i => `fresh-${i}`);
    assert.equal(nextQuestions[0].progressId, 'stable-id');
    assert.equal(result.numberMap.get('7'), '3');
    assert.deepEqual(Reconcile.remapNumberArray([7, 99], result.numberMap), [3]);
    assert.deepEqual(Reconcile.remapNumberRecord({ 7: 4, 99: 8 }, result.numberMap), { 3: 4 });
});

test('duplicate identical questions are matched one-to-one without duplicate ids', () => {
    const oldQuestions = [q(1, 'Повтор', ['А', 'Б'], 0, 'dup-id'), q(2, 'Повтор', ['А', 'Б'], 0, 'dup-id')];
    const nextQuestions = [q(1, 'Повтор', ['А', 'Б'], 0), q(2, 'Повтор', ['А', 'Б'], 0)];
    Reconcile.reconcile(oldQuestions, nextQuestions, i => `new-${i}`);
    assert.equal(new Set(nextQuestions.map(item => item.progressId)).size, 2);
    assert.deepEqual(nextQuestions.map(item => item.progressId), ['dup-id', 'new-1']);
});

test('whitespace-only text changes do not reset question identity', () => {
    const oldQuestions = [q(1, 'Текст   вопроса', ['А', 'Б'], 0, 'stable')];
    const nextQuestions = [q(1, 'Текст вопроса', ['А', 'Б'], 0)];
    Reconcile.reconcile(oldQuestions, nextQuestions, i => `fresh-${i}`);
    assert.equal(nextQuestions[0].progressId, 'stable');
});

test('number mapping ignores ambiguous duplicate question numbers', () => {
    const oldQuestions = [q(1, 'Первый', ['А', 'Б'], 0, 'a'), q(1, 'Второй', ['А', 'Б'], 0, 'b')];
    const nextQuestions = [q(2, 'Первый'), q(3, 'Второй')];
    const result = Reconcile.reconcile(oldQuestions, nextQuestions, i => `fresh-${i}`);
    assert.equal(result.numberMap.size, 0);
});

test('application migrates all legacy question-number stores only for unchanged questions', async () => {
    const fs = await import('node:fs');
    const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
    const start = app.indexOf('function migrateQuestionScopedData(testName, numberMap)');
    const end = app.indexOf('\n// Стабильный идентификатор', start);
    assert.notEqual(start, -1);
    assert.notEqual(end, -1);
    const body = app.slice(start, end);
    assert.match(body, /getFavorites\(\)/);
    assert.match(body, /getMistakesList\(\)/);
    assert.match(body, /getMistakeStats\(\)/);
    assert.match(body, /getReviewSchedule\(\)/);
    assert.match(body, /spacedReviewRepository\.saveAll\(schedule\)/);
    assert.match(body, /remapNumberArray/);
    assert.match(body, /remapNumberRecord/);
});
