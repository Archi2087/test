import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('static HTML has no duplicate IDs and retains required application controls', () => {
    const html = read('index.html');
    const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    assert.deepEqual([...new Set(duplicates)], []);
    for (const id of ['file', 'backupFile', 'app', 'nextBtn', 'modal-overlay', 'testList']) {
        assert.ok(ids.includes(id), `В index.html отсутствует обязательный элемент #${id}`);
    }
});

test('all statically declared UI actions are known and included in the action composition', () => {
    const markup = read('index.html') + read('app.js');
    const actions = [...new Set([...markup.matchAll(/data-action=["']([^"']+)["']/g)].map(match => match[1]))];
    const composition = [
        read('app.js'), read('js/ui/actions/LibraryActions.js'),
        read('js/ui/actions/StudyActions.js'), read('js/ui/actions/EditorActions.js')
    ].join('\n');
    const known = new Set([
        'addNewQuestion', 'addOptionInEditor', 'clearAllData', 'clearStats', 'closeCustomBuilder',
        'deleteCustomPreset', 'deleteMistake', 'deleteQuestionInEditor', 'deleteTestFromLibrary', 'closeProfileWindow', 'clearAppCache',
        'editTest', 'editTestCategory', 'exportBackup', 'favoritesMode', 'hideAnalytics',
        'importBackup', 'loadCustomPresetIntoBuilder', 'mistakesMode', 'next', 'openCustomBuilder', 'openProfileWindow',
        'removeOptionInEditor', 'resetHeatmap', 'reviewAll', 'reviewDueQuestions',
        'reviewMistakeStats', 'runCustomPreset', 'saveCustomPreset', 'saveEditedTest',
        'selectTestFromLibrary', 'setTheme', 'showAnalytics', 'showFileInput', 'showHeatmap',
        'start', 'toggleFavorite', 'toggleFavoriteFromModal', 'toggleRandom', 'toggleThemeMenu',
        'viewQuestionFromHeatmap'
    ]);
    assert.deepEqual(actions.filter(action => !known.has(action)), []);
    for (const action of actions) assert.ok(composition.includes(action), `Действие «${action}» отсутствует в composition root/action factories`);
});

test('every source module is included in the browser bundle build list', () => {
    const build = read('scripts/build-bundle.js');
    const bundled = new Set([...build.matchAll(/'(js\/[A-Za-z0-9_./-]+\.js)'/g)].map(match => match[1]));
    const modules = [];
    const walk = dir => {
        for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
            const relative = path.posix.join(dir, entry.name);
            if (entry.isDirectory()) walk(relative);
            else if (entry.isFile() && relative.endsWith('.js')) modules.push(relative);
        }
    };
    walk('js');
    assert.deepEqual(modules.filter(file => !bundled.has(file)), []);
    assert.deepEqual([...bundled].filter(file => !fs.existsSync(path.join(root, file))), []);
});


test('tablet Next button stays in document flow and profile opens in a dedicated modal window', () => {
    const html = read('index.html');
    const css = read('style.css');
    const worker = read('service-worker.js');
    assert.match(html, /family=Inter:wght@/);
    assert.match(css, /@media \(max-width: 900px\)/);
    assert.match(css, /#nextBtn\s*\{[^}]*position: relative !important/s);
    assert.match(html, /id="profileWindowOverlay" class="profile-window-overlay"/);
    assert.match(html, /data-action="openProfileWindow"/);
    assert.match(html, /data-action="closeProfileWindow"/);
    assert.match(css, /\.profile-window-overlay\s*\{[^}]*position: fixed/s);
    assert.match(worker, /testpro-v44/);
    assert.match(html, /id="dailyGoalsCard"/);
    assert.match(html, /data-action="exportBackup"/);
    assert.match(html, /data-action="importBackup"/);
    assert.match(html, /data-action="clearAppCache"/);
    assert.match(html, /id="dailyGoalsSection"[\s\S]*?id="dailyGoalsCard"[\s\S]*?id="dailyGoalsList"/);
    const profileMarkup = html.slice(html.indexOf('id="profileWindowOverlay"'), html.indexOf('</section>\n        </div>', html.indexOf('id="profileWindowOverlay"')));
    assert.match(profileMarkup, /data-action="exportBackup"/);
    assert.match(profileMarkup, /data-action="importBackup"/);
    assert.match(profileMarkup, /data-action="clearAppCache"/);
});
