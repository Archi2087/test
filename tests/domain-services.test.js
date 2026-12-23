import test from 'node:test';
import assert from 'node:assert/strict';
import { Question } from '../js/domain/Question.js';
import { Test as TestModel } from '../js/domain/Test.js';
import { QuizSession } from '../js/domain/QuizSession.js';
import { CustomTestBuilderService } from '../js/services/CustomTestBuilderService.js';
import { StatisticsService } from '../js/services/StatisticsService.js';

const shuffleReverse = items => items.reverse();

test('Question correctly grades single and multiple answers', () => {
    const single = { options: ['A', 'B'], correct: 1 };
    const multiple = { options: ['A', 'B', 'C'], correct: [0, 2] };

    assert.deepEqual(Question.getCorrectIndices(single), [1]);
    assert.equal(Question.isCorrect(single, [1]), true);
    assert.equal(Question.isCorrect(single, [0]), false);
    assert.equal(Question.isCorrect(multiple, [2, 0]), true);
    assert.equal(Question.isCorrect(multiple, [0]), false);
    assert.equal(Question.getCorrectIndices({ options: ['A'], correct: null }), null);
});

test('Test model exposes sections and unassigned questions', () => {
    const model = new TestModel({
        questions: [
            { text: 'one', sectionId: 's1' },
            { text: 'two', sectionId: 's1' },
            { text: 'three' }
        ],
        sections: [{ id: 's1', name: 'Раздел 1' }]
    });

    assert.deepEqual(model.getSectionChoices(), [
        { id: 's1', name: 'Раздел 1', count: 2 },
        { id: '__unassigned__', name: 'Без раздела', count: 1 }
    ]);
    assert.equal(model.getQuestionsForSection('s1').length, 2);
    assert.equal(model.getQuestionsForSection('__unassigned__').length, 1);
});

test('custom test builder selects from requested tests and sections only', () => {
    const library = {
        A: {
            questions: [
                { number: 1, text: 'A1', options: ['1', '2'], correct: 0, sectionId: 's1' },
                { number: 2, text: 'A2', options: ['1', '2'], correct: 1, sectionId: 's2' }
            ],
            sections: [{ id: 's1', name: 'Первый' }, { id: 's2', name: 'Второй' }]
        },
        B: { questions: [{ number: 1, text: 'B1', options: ['1', '2'], correct: 0 }], sections: [] }
    };
    const pool = CustomTestBuilderService.buildPool(library, {
        A: { all: false, sectionIds: ['s2'] },
        B: { all: true, sectionIds: [] }
    }, (question, index) => question.progressId || `q${index + 1}`);

    assert.deepEqual(pool.map(question => question.text).sort(), ['A2', 'B1']);
    assert.equal(new Set(pool.map(question => question._customQuestionId)).size, pool.length);
    assert.deepEqual(CustomTestBuilderService.selectRandom(pool, 1, shuffleReverse).map(q => q.text), ['B1']);
    assert.throws(() => CustomTestBuilderService.selectRandom(pool, 3, shuffleReverse), /доступно 2/);
});


test('custom test builder filters questions by the same three heatmap categories', () => {
    const library = {
        Biology: { questions: [
            { number: 1, text: 'green-zero', options: ['a', 'b'], correct: 0 },
            { number: 2, text: 'green-low', options: ['a', 'b'], correct: 0 },
            { number: 3, text: 'yellow-mid', options: ['a', 'b'], correct: 0 },
            { number: 4, text: 'yellow-high', options: ['a', 'b'], correct: 0 },
            { number: 5, text: 'red', options: ['a', 'b'], correct: 0 }
        ] }
    };
    const mistakeStats = { Biology: { 1: 0, 2: 3, 3: 4, 4: 6, 5: 9 } };
    const selection = { Biology: { all: true, sectionIds: [] } };
    const getId = (_question, index) => `q${index + 1}`;
    const build = heatmapFilter => CustomTestBuilderService.buildPool(library, selection, getId, { mistakeStats, heatmapFilter });

    assert.equal(CustomTestBuilderService.getHeatmapCategory(0, 9), 'green');
    assert.equal(CustomTestBuilderService.getHeatmapCategory(3, 9), 'green');
    assert.equal(CustomTestBuilderService.getHeatmapCategory(4, 9), 'yellow');
    assert.equal(CustomTestBuilderService.getHeatmapCategory(6, 9), 'yellow');
    assert.equal(CustomTestBuilderService.getHeatmapCategory(7, 9), 'red');
    assert.deepEqual(build('nonGreen').map(q => q.text), ['yellow-mid', 'yellow-high', 'red']);
    assert.deepEqual(build('yellow').map(q => q.text), ['yellow-mid', 'yellow-high']);
    assert.deepEqual(build('red').map(q => q.text), ['red']);
    assert.deepEqual(build('green').map(q => q.text), ['green-zero', 'green-low']);
    assert.equal(build('all').length, 5);
});

test('custom test builder excludes questions without the text field required by saved sessions', () => {
    const pool = CustomTestBuilderService.buildPool({
        Mixed: { questions: [
            { number: 1, text: 'Valid', options: ['a', 'b'], correct: 0 },
            { number: 2, question: 'Legacy shape', options: ['a', 'b'], correct: 0 },
            { number: 3, text: 42, options: ['a', 'b'], correct: 0 }
        ] }
    }, { Mixed: { all: true } }, (_question, index) => `q${index + 1}`);

    assert.deepEqual(pool.map(question => question.text), ['Valid']);
});

test('heatmap categories are calculated independently for each source test', () => {
    const library = {
        A: { questions: [{ number: 1, text: 'A-low', options: ['a', 'b'] }, { number: 2, text: 'A-high', options: ['a', 'b'] }] },
        B: { questions: [{ number: 1, text: 'B-low', options: ['a', 'b'] }, { number: 2, text: 'B-high', options: ['a', 'b'] }] }
    };
    const pool = CustomTestBuilderService.buildPool(library, {
        A: { all: true }, B: { all: true }
    }, (_question, index) => `q${index + 1}`, {
        mistakeStats: { A: { 1: 1, 2: 3 }, B: { 1: 2, 2: 6 } }, heatmapFilter: 'red'
    });
    assert.deepEqual(pool.map(q => q.text), ['A-high', 'B-high']);
});

test('QuizSession records answers and restores from JSON data', () => {
    const session = new QuizSession({ presetId: 'p1', name: 'Повторение', count: 2 });
    session.recordAnswer('question-1', true);
    session.recordAnswer('question-2', false);
    const restored = QuizSession.from(JSON.parse(JSON.stringify(session)));
    const result = restored.getResult([
        { _customQuestionId: 'question-1', correct: 0, options: ['a', 'b'] },
        { _customQuestionId: 'question-2', correct: 0, options: ['a', 'b'] },
        { _customQuestionId: 'question-3', correct: null, options: ['a', 'b'] }
    ], Question.getCorrectIndices);

    assert.deepEqual(result, { correct: 1, total: 2, skipped: 1, unanswered: 0 });
});

test('StatisticsService calculates summary without accessing storage or DOM', () => {
    const summary = StatisticsService.summarizeAttempts([{ percent: 40 }, { percent: 80 }, { percent: 60 }]);
    assert.deepEqual(summary, { count: 3, average: 60, best: 80, last: { percent: 60 } });
    assert.deepEqual(StatisticsService.summarizeAttempts([]), { count: 0, average: 0, best: 0, last: null });
    assert.deepEqual(StatisticsService.summarizeAttempts([25, { percent: 150 }, { percent: 'bad' }, { percent: -5 }]), {
        count: 3, average: 42, best: 100, last: { percent: -5 }
    });
});

test('Test model normalizes numeric section IDs and ignores duplicate or malformed section definitions', () => {
    const model = new TestModel({
        questions: [
            { text: 'zero', sectionId: 0 },
            { text: 'one', sectionId: '1' },
            { text: 'unknown', sectionId: 'missing' },
            { text: 'none' }
        ],
        sections: [
            { id: 0, name: 'Нулевой' },
            { id: '1', name: 'Первый' },
            { id: 1, name: 'Дубликат' },
            { id: '', name: 'Пустой' },
            null
        ]
    });
    assert.deepEqual(model.getSectionChoices(), [
        { id: '0', name: 'Нулевой', count: 1 },
        { id: '1', name: 'Первый', count: 1 },
        { id: '__unassigned__', name: 'Без раздела', count: 2 }
    ]);
    assert.deepEqual(model.getQuestionsForSection('0').map(q => q.text), ['zero']);
    assert.deepEqual(model.getQuestionsForSection('__unassigned__').map(q => q.text), ['unknown', 'none']);
});

test('custom builder treats numeric zero as a real section and includes unknown IDs only in unassigned selection', () => {
    const library = {
        Numeric: {
            questions: [
                { text: 'zero', sectionId: 0, options: ['a', 'b'] },
                { text: 'unknown', sectionId: 'old-section', options: ['a', 'b'] },
                { text: 'none', options: ['a', 'b'] }
            ],
            sections: [{ id: 0, name: 'Нулевой' }]
        }
    };
    const getId = (question, index) => `q${index + 1}`;
    const zero = CustomTestBuilderService.buildPool(library, { Numeric: { sectionIds: ['0'] } }, getId);
    const unassigned = CustomTestBuilderService.buildPool(library, { Numeric: { sectionIds: ['__unassigned__'] } }, getId);
    assert.deepEqual(zero.map(q => q.text), ['zero']);
    assert.deepEqual(unassigned.map(q => q.text), ['unknown', 'none']);
});

test('reserved unassigned section ID cannot collide with a real section', () => {
    const model = new TestModel({
        questions: [{ text: 'reserved', sectionId: '__unassigned__' }, { text: 'no section' }],
        sections: [{ id: '__unassigned__', name: 'Недопустимый ID' }]
    });
    assert.deepEqual(model.getSectionChoices(), [
        { id: '__unassigned__', name: 'Без раздела', count: 2 }
    ]);
    assert.equal(model.getQuestionsForSection('__unassigned__').length, 2);
});

test('section model and custom builder tolerate malformed question entries and saved section selections', () => {
    const model = new TestModel({
        questions: [null, 'bad', { text: 'valid', sectionId: 's1' }],
        sections: [{ id: 's1', name: 'Раздел' }]
    });
    assert.deepEqual(model.getSectionChoices(), [
        { id: 's1', name: 'Раздел', count: 1 },
        { id: '__unassigned__', name: 'Без раздела', count: 2 }
    ]);
    const pool = CustomTestBuilderService.buildPool({
        A: { questions: [null, 'bad', { text: 'valid', sectionId: 's1', options: ['a', 'b'] }], sections: [{ id: 's1', name: 'Раздел' }] }
    }, { A: { all: false, sectionIds: 'damaged' } }, (_question, index) => `q${index}`);
    assert.deepEqual(pool.map(question => question.text), []);
});


test('QuizSession accepts numeric zero IDs and ignores prototype-like answer keys safely', () => {
    const session = new QuizSession({ name: 'Zero ID' });
    session.recordAnswer(0, true);
    session.recordAnswer('__proto__', false);
    const result = session.getResult([
        { _customQuestionId: 0, correct: 0, options: ['a', 'b'] },
        { _customQuestionId: '__proto__', correct: 0, options: ['a', 'b'] }
    ], Question.getCorrectIndices);
    assert.deepEqual(result, { correct: 1, total: 2, skipped: 0, unanswered: 0 });
});
