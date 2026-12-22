import test from 'node:test';
import assert from 'node:assert/strict';
import { TestLibraryController } from '../../../js/ui/controllers/TestLibraryController.js';
import { QuizController } from '../../../js/ui/controllers/QuizController.js';
import { StatisticsController } from '../../../js/ui/controllers/StatisticsController.js';
import { FavoritesController } from '../../../js/ui/controllers/FavoritesController.js';
import { TestEditorController } from '../../../js/ui/controllers/TestEditorController.js';

test('feature controllers expose only their own action groups', () => {
    const noop = () => {};
    const deps = new Proxy({}, { get: () => noop });
    assert.deepEqual(Object.keys(new TestLibraryController(deps).getActions()).sort(), [
        'showFileInput', 'openCustomBuilder', 'closeCustomBuilder', 'runCustomPreset',
        'loadCustomPresetIntoBuilder', 'deleteCustomPreset', 'editTestCategory',
        'selectTestFromLibrary', 'deleteTestFromLibrary'
    ].sort());
    assert.deepEqual(Object.keys(new QuizController(deps).getActions()).sort(), [
        'start', 'toggleRandom', 'mistakesMode', 'favoritesMode', 'reviewAll', 'next',
        'toggleMultiAnswer', 'checkMultiAnswer', 'ans'
    ].sort());
    assert.deepEqual(Object.keys(new StatisticsController(deps).getActions()).sort(), [
        'reviewMistakeStats', 'showAnalytics', 'reviewDueQuestions', 'showHeatmap',
        'hideAnalytics', 'clearStats', 'clearAllData', 'viewQuestionFromHeatmap',
        'deleteMistake', 'resetHeatmap'
    ].sort());
    assert.deepEqual(Object.keys(new FavoritesController(deps).getActions()).sort(), [
        'toggleFavorite', 'toggleFavoriteFromModal'
    ].sort());
    assert.deepEqual(Object.keys(new TestEditorController(deps).getActions()).sort(), [
        'editTest', 'toggleThemeMenu', 'setTheme', 'exportBackup', 'addNewQuestion',
        'saveEditedTest', 'removeOptionInEditor', 'addOptionInEditor', 'deleteQuestionInEditor'
    ].sort());
});

test('controller action maps are independent copies', () => {
    const controller = new QuizController({ start() {} });
    const first = controller.getActions();
    first.start = null;
    assert.equal(typeof controller.getActions().start, 'function');
});
