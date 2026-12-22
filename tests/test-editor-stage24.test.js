import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TestEditorService as Editor } from '../js/services/TestEditorService.js';
import { QuestionProgressReconciliationService as Reconcile } from '../js/services/QuestionProgressReconciliationService.js';

const valid = (overrides = {}) => ({ number: 1, text: 'Вопрос?', options: ['Да', 'Нет'], correct: 0, progressId: 'stable-1', ...overrides });

test('editor accepts a valid question with a single correct answer', () => {
    assert.deepEqual(Editor.validate([valid()]), []);
});

test('editor accepts multiple correct answers', () => {
    assert.deepEqual(Editor.validate([valid({ correct: [0, 1] })]), []);
});

test('editor accepts an unknown answer key', () => {
    assert.deepEqual(Editor.validate([valid({ correct: null })]), []);
});

test('editor rejects an empty test', () => {
    assert.match(Editor.validate([])[0], /хотя бы один вопрос/);
});

test('editor rejects empty question text', () => {
    assert.match(Editor.validate([valid({ text: '  ' })])[0], /текст вопроса/);
});

test('editor rejects fewer than two answer options', () => {
    assert.match(Editor.validate([valid({ options: ['Да'] })])[0], /минимум два варианта/);
});

test('editor rejects blank options instead of silently shifting answer indexes', () => {
    assert.match(Editor.validate([valid({ options: ['Да', '', 'Нет'], correct: 2 })])[0], /заполните вариант/);
});

test('editor rejects out-of-range correct answer indexes', () => {
    assert.match(Editor.validate([valid({ correct: 4 })])[0], /несуществующий вариант/);
});

test('editor rejects malformed question entries', () => {
    assert.match(Editor.validate([null])[0], /некорректная структура/);
});

test('editor clone is detached from source objects', () => {
    const source = [valid()];
    const clone = Editor.cloneQuestions(source);
    clone[0].options[0] = 'Изменено';
    assert.equal(source[0].options[0], 'Да');
});

test('manual editing keeps progress identity only for unchanged questions', () => {
    const original = [valid(), valid({ number: 2, text: 'Другой вопрос?', progressId: 'stable-2' })];
    const edited = Editor.cloneQuestions(original);
    edited[0].text = 'Изменённый вопрос?';
    edited[1].text = 'Другой вопрос?';
    const result = Reconcile.reconcile(original, edited, index => `new-${index}`);
    assert.equal(edited[0].progressId, 'new-0');
    assert.equal(edited[1].progressId, 'stable-2');
    assert.equal(result.matched.length, 1);
    assert.equal(result.added.length, 1);
});

test('manual editor sync retains blank option rows so validation can report them', () => {
    const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
    assert.match(app, /allQuestionsForEdit\[idx\]\.options = options;/);
    assert.doesNotMatch(app, /allQuestionsForEdit\[idx\]\.options = options\.filter/);
});

test('editor mutations synchronize visible fields before rerendering', () => {
    const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
    assert.match(app, /function removeOptionInEditor\(qIdx, oIdx\) \{\s*syncEditData\(\);/);
    assert.match(app, /function addOptionInEditor\(qIdx\) \{\s*syncEditData\(\);/);
    assert.match(app, /function addNewQuestion\(\) \{\s*syncEditData\(\);/);
    assert.match(app, /deleteQuestionInEditor: qIdx => showConfirmModal\([^]*?syncEditData\(\);/);
});

test('manual edits reconcile question progress before persisting updated test', () => {
    const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
    const save = app.slice(app.indexOf('function saveEditedTest()'), app.indexOf('// ══════ Темы оформления'));
    assert.match(save, /QuestionProgressReconciliationService\.reconcile\(/);
    assert.match(save, /testRepository\.save\(currentName, updatedTest\)/);
    assert.ok(save.indexOf('testRepository.save') < save.indexOf('migrateQuestionScopedData'));
});

test('question-scoped legacy stores are cleared when no unchanged question remains', () => {
    const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
    const start = app.indexOf('function migrateQuestionScopedData(testName, numberMap)');
    const end = app.indexOf('\n// Стабильный идентификатор', start);
    const fn = app.slice(start, end);
    assert.match(fn, /if \(!\(numberMap instanceof Map\)\) return;/);
    assert.doesNotMatch(fn, /!numberMap\.size/);
});

test('editor rejects null and boolean values inside the correct-answer array', () => {
    assert.match(Editor.validate([valid({ correct: [null] })])[0], /несуществующий вариант/);
    assert.match(Editor.validate([valid({ correct: [true] })])[0], /несуществующий вариант/);
});

test('manual editor detects concurrent changes instead of overwriting a newer test', () => {
    const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
    const save = app.slice(app.indexOf('function saveEditedTest()'), app.indexOf('// ══════ Темы оформления'));
    assert.match(save, /JSON\.stringify\(lib\[currentName\]\.questions\) !== JSON\.stringify\(originalQuestionsForEdit\)/);
    assert.match(save, /изменился после открытия редактора/);
});

test('manual editor snapshots all question-scoped stores and attempts rollback on failure', () => {
    const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
    const save = app.slice(app.indexOf('function saveEditedTest()'), app.indexOf('// ══════ Темы оформления'));
    assert.match(save, /const transactionKeys = \[LIB_KEY, FAVORITES_KEY, MISTAKES_LIST_KEY, MISTAKE_STATS_KEY, 'spacedReview'\]/);
    assert.match(save, /storageSnapshot/);
    assert.match(save, /rollbackError/);
});

test('editor refuses to render malformed stored questions with missing options arrays', () => {
    assert.throws(() => Editor.cloneQuestions([{ number: 1, text: 'Вопрос?' }]), /Структура.*повреждена/);
    assert.throws(() => Editor.cloneQuestions([null]), /Структура.*повреждена/);
});
