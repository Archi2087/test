import test from 'node:test';
import assert from 'node:assert/strict';
import { createLibraryActions } from '../../../js/ui/actions/LibraryActions.js';
import { createStudyActions } from '../../../js/ui/actions/StudyActions.js';
import { createEditorActions } from '../../../js/ui/actions/EditorActions.js';

test('library actions delegate selection and category editing to injected dependencies', () => {
    const calls = [];
    const actions = createLibraryActions({
        selectTest: (...args) => calls.push(['select', ...args]),
        getLibrary: () => ({ Demo: { category: 'Учёба' } }),
        showCategoryModal: (...args) => { calls.push(['modal', args[0]]); args[1]('Новое'); },
        changeTestCategory: (...args) => calls.push(['category', ...args])
    });
    actions.selectTestFromLibrary('Demo');
    actions.editTestCategory({ stopPropagation() { calls.push(['stop']); } }, 'Demo');
    assert.deepEqual(calls, [['select', 'Demo', true], ['stop'], ['modal', 'Учёба'], ['category', 'Demo', 'Новое']]);
});

test('study actions preserve mistake deletion and reset behavior', () => {
    const calls = [];
    const actions = createStudyActions({
        removeMistakeStat: (...args) => calls.push(['remove', ...args]),
        reviewMistakeStatsAgain: () => calls.push(['refresh']),
        getCurrentTestName: () => 'Demo',
        clearMistakeStatsForTest: name => calls.push(['clear', name]),
        showHeatmapAgain: () => calls.push(['heatmap']),
        showConfirmModal: (_message, confirm) => confirm()
    });
    actions.deleteMistake({ stopPropagation() { calls.push(['stop']); } }, 'Demo', '12');
    actions.resetHeatmap();
    assert.deepEqual(calls, [['stop'], ['remove', 'Demo', 12], ['refresh'], ['clear', 'Demo'], ['heatmap']]);
});

test('editor actions normalize numeric indexes before invoking editor operations', () => {
    const calls = [];
    const actions = createEditorActions({
        removeOptionInEditor: (...args) => calls.push(['remove', ...args]),
        addOptionInEditor: (...args) => calls.push(['add', ...args]),
        deleteQuestionInEditor: (...args) => calls.push(['delete', ...args])
    });
    actions.removeOptionInEditor('2', '3');
    actions.addOptionInEditor('4', '5');
    actions.deleteQuestionInEditor('6');
    assert.deepEqual(calls, [['remove', 2, 3], ['add', 4, 5], ['delete', 6]]);
});
