import { parseStoredJson, getLocalDateKey } from './js/infrastructure/SafeJson.js';
import { escapeHtml } from './js/infrastructure/HtmlEscape.js';
import { StorageService } from './js/infrastructure/StorageService.js';
import { SessionRepository } from './js/repositories/SessionRepository.js';
import { BackupService } from './js/services/BackupService.js';
import { StorageHealthService } from './js/services/StorageHealthService.js';
import { BackupImportController } from './js/ui/controllers/BackupImportController.js';
import { Question } from './js/domain/Question.js';
import { Test } from './js/domain/Test.js';
import { QuizSession } from './js/domain/QuizSession.js';
import { TestRepository } from './js/repositories/TestRepository.js';
import { ProgressRepository } from './js/repositories/ProgressRepository.js';
import { CustomTestRepository } from './js/repositories/CustomTestRepository.js';
import { AttemptHistoryRepository } from './js/repositories/AttemptHistoryRepository.js';
import { AttemptRewardRepository } from './js/repositories/AttemptRewardRepository.js';
import { MistakeStatisticsRepository } from './js/repositories/MistakeStatisticsRepository.js';
import { SpacedReviewRepository } from './js/repositories/SpacedReviewRepository.js';
import { CustomTestBuilderService } from './js/services/CustomTestBuilderService.js';
import { StatisticsService } from './js/services/StatisticsService.js';
import { QuizPreparationService } from './js/services/QuizPreparationService.js';
import { parseTestText } from './js/parsers/TestParser.js';
import { FileImportService } from './js/services/FileImportService.js';
import { ImportController } from './js/ui/controllers/ImportController.js';
import { ModalController } from './js/ui/ModalController.js';
import { UiActionController } from './js/ui/UiActionController.js';
import { EventDelegationController } from './js/ui/EventDelegationController.js';
import { TestLibraryController } from './js/ui/controllers/TestLibraryController.js';
import { QuizController } from './js/ui/controllers/QuizController.js';
import { StatisticsController } from './js/ui/controllers/StatisticsController.js';
import { FavoritesController } from './js/ui/controllers/FavoritesController.js';
import { TestEditorController } from './js/ui/controllers/TestEditorController.js';
import { QuizAttemptController } from './js/domain/QuizAttemptController.js';
import { QuizRuntimeController } from './js/domain/QuizRuntimeController.js';
import { ErrorReporter } from './js/infrastructure/ErrorReporter.js';
import { AnswerGradingService } from './js/services/AnswerGradingService.js';
import { QuizResultService } from './js/services/QuizResultService.js';
import { ProgressService } from './js/services/ProgressService.js';
import { QuestionProgressReconciliationService } from './js/services/QuestionProgressReconciliationService.js';
import { TestEditorService } from './js/services/TestEditorService.js';
import { SpacedReviewService } from './js/services/SpacedReviewService.js';
import { ProfileProgressService } from './js/services/ProfileProgressService.js';
import { QuizTimerController } from './js/services/QuizTimerController.js';
import { QuizViewController } from './js/ui/controllers/QuizViewController.js';

let file, app, bar, qcount, nextBtn, timer, chart;

const SESSION_KEY = 'testSession';
const LIB_KEY = 'testLibrary';
const CURRENT_TEST_KEY = 'currentTest';
const MISTAKE_STATS_KEY = 'mistakeStats';
const FAVORITES_KEY = 'favorites';
const MISTAKES_LIST_KEY = 'mistakesList';
const DAILY_GOALS_KEY = 'dailyGoals';
const TEST_PROGRESS_KEY = 'testProgress';
const CUSTOM_PRESETS_KEY = 'customTestPresets';
const CUSTOM_HISTORY_KEY = 'customTestHistory';

// Composition root: создаём инфраструктурные компоненты приложения в одном месте.
const storageService = new StorageService();
const testRepository = new TestRepository(storageService, LIB_KEY);
const progressRepository = new ProgressRepository(storageService, TEST_PROGRESS_KEY);
const customTestRepository = new CustomTestRepository(storageService, CUSTOM_PRESETS_KEY, CUSTOM_HISTORY_KEY);
const attemptHistoryRepository = new AttemptHistoryRepository(storageService, 'hist', 200);
const attemptRewardRepository = new AttemptRewardRepository(storageService, 'rewardedAttempts', 1000);
const mistakeStatisticsRepository = new MistakeStatisticsRepository(storageService, MISTAKE_STATS_KEY);
const spacedReviewRepository = new SpacedReviewRepository(storageService, 'spacedReview');
const sessionRepository = new SessionRepository(storageService, SESSION_KEY);
const backupService = new BackupService(storageService);
const storageHealthService = new StorageHealthService(storageService, [LIB_KEY, FAVORITES_KEY, MISTAKES_LIST_KEY, MISTAKE_STATS_KEY, TEST_PROGRESS_KEY, CUSTOM_PRESETS_KEY, CUSTOM_HISTORY_KEY, 'hist', 'spacedReview', DAILY_GOALS_KEY, 'achievements', 'rewardedAttempts']);
const modalController = new ModalController({
    documentRef: document,
    getCategories: () => getCategories(),
    escapeHtml: value => escHtml(value)
});
const quizRuntime = new QuizRuntimeController({ attemptController: new QuizAttemptController() });
const quizTimerController = new QuizTimerController();
let quizViewController = null;
const quizAttemptController = quizRuntime.attempt;
const errorReporter = new ErrorReporter({
    showError: details => modalController.showError(details),
    appVersion: 'Test Pro — OOP Stage 38'
});
if (!storageService.isPersistent) {
    errorReporter.report(new Error('Браузер запретил доступ к localStorage; данные будут храниться только до закрытия страницы.'), {
        context: 'Проверка локального хранилища',
        code: 'TP-3003',
        userMessage: 'Браузер не разрешил постоянное сохранение данных. Приложение запустится, но прогресс и тесты могут не сохраниться после закрытия страницы. Открой приложение через HTTPS или разреши хранение данных для сайта.'
    });
}

const uiActionController = new UiActionController({ errorReporter });
const fileImportService = new FileImportService({ windowRef: window, documentRef: document });
const importController = new ImportController({ fileImportService, parseTestText });
const backupImportController = new BackupImportController({
    backupService,
    confirm: preview => new Promise(resolve => showConfirmModal(
        `Восстановить ${preview.restored} раздел(ов) данных из резервной копии версии ${preview.version}?\nТекущие данные этих разделов будут заменены. Перед продолжением убедитесь, что у вас есть актуальная резервная копия.`,
        () => resolve(true), () => resolve(false)
    )),
    onPreview: preview => console.info('[Test Pro] Проверена резервная копия:', preview),
    onRestored: result => showAlertModal(`Резервная копия восстановлена. Обновлено разделов данных: ${result.restored}. Приложение будет перезагружено.`),
    onError: error => errorReporter.report(error, { context: 'Восстановление резервной копии', code: 'TP-5001', userMessage: 'Не удалось восстановить резервную копию. Текущие данные не должны быть изменены, если проверка файла не пройдена.' })
});

// Глобальная страховка: показывает пользователю код даже для ошибок вне основных сценариев.
window.addEventListener('error', event => {
    errorReporter.report(event.error || event.message, { context: 'Необработанная ошибка интерфейса', code: 'TP-9001' });
});
window.addEventListener('unhandledrejection', event => {
    errorReporter.report(event.reason, { context: 'Необработанная асинхронная операция', code: 'TP-9002' });
});

// Ежедневные задания (шаблон)
const DAILY_GOALS_TEMPLATE = [
    { id: 'complete_test', description: 'Пройти тест', target: 1, reward: 20 },
    { id: 'correct_answers', description: 'Правильных ответов', target: 20, reward: 30 },
    { id: 'review_mistakes', description: 'Просмотреть статистику ошибок', target: 1, reward: 10 },
    { id: 'perfect_test', description: 'Идеальный тест (100%)', target: 1, reward: 50 }
];

window.onload = () => {
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeProfileWindow(); });
    document.getElementById('profileWindowOverlay')?.addEventListener('click', event => { if (event.target.id === 'profileWindowOverlay') closeProfileWindow(); });
    // Service Worker доступен только в безопасном контексте; file:// работает без PWA-кеша.
    if (window.location.protocol !== 'file:' && window.isSecureContext && 'serviceWorker' in navigator) {
        navigator.serviceWorker.register('./service-worker.js').catch(error => {
            errorReporter.report(error, {
                context: 'Регистрация офлайн-режима',
                code: 'TP-4001',
                userMessage: 'Не удалось включить офлайн-режим. Приложение продолжит работать, но для первого запуска и загрузки файлов может понадобиться интернет.'
            });
        });
    }
    file = document.getElementById("file");
    app = document.getElementById("app");
    bar = document.getElementById("bar");
    qcount = document.getElementById("qcount");
    nextBtn = document.getElementById("nextBtn");
    timer = document.getElementById("timer");
    chart = document.getElementById("chart");
    const backupFileInput = document.getElementById('backupFile');
    if (backupFileInput) {
        backupFileInput.addEventListener('change', async event => {
            const selected = event.target.files?.[0];
            event.target.value = '';
            const result = await backupImportController.processFile(selected);
            if (result.status === 'restored') window.setTimeout(() => window.location.reload(), 900);
        });
    }
    const storageHealth = storageHealthService.inspect();
    if (!storageHealth.healthy) {
        const damagedKeys = storageHealth.issues.map(issue => issue.key).join(', ');
        errorReporter.report(new Error(`Обнаружены повреждённые сохранённые данные: ${damagedKeys}`), {
            context: 'Проверка сохранности локальных данных',
            code: 'TP-3002',
            userMessage: 'Некоторые сохранённые данные не удалось проверить. Они не удалены. Рекомендуется экспортировать резервную копию и обратиться к разработчику.'
        });
    }
    quizViewController = new QuizViewController({
        app, progressBar: bar, questionCounter: qcount, nextButton: nextBtn,
        getCorrectIndices, optionLabel, escapeText: esc, escapeAttribute: escHtml,
        isFavorite, getTestByName: name => getLibrary()[name],
        getCurrentTestName: () => storageService.getItem(CURRENT_TEST_KEY),
        onAutoAnswered: () => { answered = true; quizRuntime.markAnswered(); nextBtn.style.display = 'block'; }
    });

    file.onchange = async e => {
        const files = Array.from(e.target.files || []);
        file.value = '';
        file.style.display = 'none';
        const results = await importController.processFiles(files);
        for (const result of results) {
            const f = result.file;
            if (result.status === 'empty') {
                showAlertModal(`Файл «${f.name}» ${result.message}`);
                continue;
            }
            if (result.status === 'error') {
                errorReporter.report(result.error, {
                    context: `Импорт файла «${f.name}»`,
                    code: 'TP-4001',
                    userMessage: `Не удалось импортировать файл «${f.name}». Проверьте формат файла и попробуйте ещё раз.`
                });
                continue;
            }
            const testName = f.name.replace(/\.(txt|docx|pdf)$/i, '');
            await new Promise(resolve => showCategoryModal('', category => {
                addTestToLibrary(testName, result.questions, category, result.sections);
                renderTestList();
                resolve();
            }));
        }
    };

    // Поле поиска вопроса
    const searchInput = document.getElementById('questionSearch');
    searchInput.addEventListener('input', function(e) {
        searchQuery = e.target.value.trim().toLowerCase();
        if (currentViewMode) {
            switch (currentViewMode) {
                case 'review': reviewAll(reviewSectionId); break;
                case 'mistakeStats': reviewMistakeStats(); break;
                case 'heatmap': showHeatmap(); break;
            }
        }
    });

    renderTestList();
    checkSessionAndContinue();
    updateFavoritesButton();
    playerLevel = Math.floor(totalScore / 200) + 1;
    renderProfile();
    loadTheme();
    migrateLibrary();      // гарантируем наличие категории у старых тестов
    initDailyGoals();
    updateConnectionStatus();
    renderDueReminder();
};

let all = [], list = [], mistakes = [];
let attemptAnswers = {}; // Индекс вопроса в текущей попытке -> явно проверенный результат
let currentAttemptId = null;
let isFinishing = false;
let index = 0;
let random = false;
let answered = false;
let exam = false;
let time = 0;
let timerInt = null;
let mistakesReviewMode = false;
const selectedAnswers = quizRuntime.selectedAnswers;
let activeSectionId = null;
const storedTotalScore = Number.parseInt(storageService.getItem('totalScore') || '0', 10);
let totalScore = Number.isFinite(storedTotalScore) && storedTotalScore >= 0 ? storedTotalScore : 0;
let playerLevel = 1;
// Повреждённые достижения не должны останавливать запуск приложения.
// Исходная строка в localStorage остаётся нетронутой для диагностики.
const storedAchievements = parseStoredJson(storageService.getItem('achievements'), []);
let achievements = Array.isArray(storedAchievements) ? storedAchievements : [];

// Поиск и режим просмотра
let searchQuery = '';
let currentViewMode = null;   // 'review', 'mistakeStats', 'heatmap'
let reviewSectionId = null;   // null = весь тест, иначе просмотр выбранного раздела
let customBuilderSelection = {};
let customEditingPresetId = null;
let customSession = null;

// ─── Библиотека тестов ──────
function getLibrary() {
    return testRepository.getAll();
}
function saveLibrary(lib) {
    testRepository.saveAll(lib);
}

function addTestToLibrary(name, questions, category = 'Без категории', sections = []) {
    const lib = getLibrary();
    const previousQuestions = Array.isArray(lib[name]?.questions) ? lib[name].questions : [];
    if (previousQuestions.length) {
        const reconciliation = QuestionProgressReconciliationService.reconcile(previousQuestions, questions);
        migrateQuestionScopedData(name, reconciliation.numberMap);
    } else {
        ensureQuestionProgressIds(questions);
    }
    testRepository.save(name, { name, questions, category, sections: Array.isArray(sections) ? sections : [] });
}

// Старые форматы избранного, списка ошибок и расписания используют номера вопросов.
// Переносим только записи вопросов, содержание которых совпало полностью.
function migrateQuestionScopedData(testName, numberMap) {
    if (!(numberMap instanceof Map)) return;

    const favorites = getFavorites();
    if (Array.isArray(favorites[testName])) {
        favorites[testName] = QuestionProgressReconciliationService.remapNumberArray(favorites[testName], numberMap);
        if (!favorites[testName].length) delete favorites[testName];
        saveFavorites(favorites);
    }

    const mistakes = getMistakesList();
    if (Array.isArray(mistakes[testName])) {
        mistakes[testName] = QuestionProgressReconciliationService.remapNumberArray(mistakes[testName], numberMap);
        if (!mistakes[testName].length) delete mistakes[testName];
        saveMistakesList(mistakes);
    }

    const mistakeStats = getMistakeStats();
    if (mistakeStats[testName] && typeof mistakeStats[testName] === 'object') {
        mistakeStats[testName] = QuestionProgressReconciliationService.remapNumberRecord(mistakeStats[testName], numberMap);
        if (!Object.keys(mistakeStats[testName]).length) delete mistakeStats[testName];
        saveMistakeStats(mistakeStats);
    }

    const schedule = getReviewSchedule();
    const prefix = `${testName}::`;
    const migrated = {};
    for (const [key, value] of Object.entries(schedule)) {
        if (!key.startsWith(prefix)) continue;
        const oldNumber = key.slice(prefix.length);
        if (!numberMap.has(oldNumber)) { delete schedule[key]; continue; }
        const newNumber = numberMap.get(oldNumber);
        const item = { ...value, testName, questionNumber: /^-?\d+$/.test(newNumber) ? Number(newNumber) : newNumber };
        migrated[`${testName}::${newNumber}`] = item;
        delete schedule[key];
    }
    Object.assign(schedule, migrated);
    spacedReviewRepository.saveAll(schedule);
}

// Стабильный идентификатор позволяет считать каждый вопрос только один раз.
function ensureQuestionProgressIds(questions) {
    let changed = false;
    const used = new Set();
    (questions || []).forEach((q, index) => {
        let id = q.progressId ? String(q.progressId) : `q_${index + 1}`;
        if (used.has(id)) id = `${id}_${index + 1}`;
        if (q.progressId !== id) { q.progressId = id; changed = true; }
        used.add(id);
    });
    return changed;
}

function getQuestionProgressId(question, index) {
    return question?.progressId ? String(question.progressId) : `q_${index + 1}`;
}

function getTestProgressStore() {
    return progressRepository.getAll();
}

function formatProgressPercent(value) {
    return Number(value || 0).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + '%';
}

function getProgressStats(testName, test, sectionId = null) {
    return progressRepository.getStats(testName, test, sectionId, getCorrectIndices, getQuestionProgressId);
}

function markQuestionCorrect(testName, question) {
    if (!testName || !question) return;
    const lib = getLibrary();
    const test = lib[testName];
    if (!test) return;
    ensureQuestionProgressIds(test.questions);
    let questionIndex = test.questions.findIndex(q => q === question);
    if (questionIndex < 0 && question.progressId) questionIndex = test.questions.findIndex(q => q.progressId === question.progressId);
    if (questionIndex < 0) questionIndex = test.questions.findIndex(q => q.number === question.number && q.text === question.text);
    if (questionIndex < 0) return;
    const id = getQuestionProgressId(test.questions[questionIndex], questionIndex);
    const changed = ProgressService.markCorrect(progressRepository, testName, id);
    if (changed) {
        renderTestList();
        if (storageService.getItem(CURRENT_TEST_KEY) === testName) renderSectionSelector(test);
    }
}

function clearTestProgress(testName) {
    const progress = getTestProgressStore();
    if (progress[testName]) progressRepository.clearTest(testName);
}

function deleteTestFromLibrary(name) {
    const lib = getLibrary();
    delete lib[name];
    saveLibrary(lib);
    clearMistakeStatsForTest(name);
    clearMistakesListForTest(name);
    clearFavoritesForTest(name);
    clearTestProgress(name);
    spacedReviewRepository.clearTest(name);
    if (storageService.getItem(CURRENT_TEST_KEY) === name) {
        storageService.removeItem(CURRENT_TEST_KEY);
        all = [];
        document.getElementById("settingsPanel").style.display = "none";
        document.getElementById("currentTestLabel").textContent = '';
        document.getElementById("currentTestLabel").style.display = 'none';
        resetViewMode();
    }
    renderTestList();
    updateFavoritesButton();
}

function getCategories() {
    const lib = getLibrary();
    const cats = new Set();
    for (let name in lib) {
        cats.add(lib[name].category || 'Без категории');
    }
    return Array.from(cats).sort();
}

function changeTestCategory(testName, newCategory) {
    const lib = getLibrary();
    if (lib[testName]) {
        lib[testName].category = newCategory;
        saveLibrary(lib);
        renderTestList();
    }
}

// ─── Конструктор сборных тестов ──────
function getCustomPresets() {
    return customTestRepository.getPresets();
}
function saveCustomPresets(items) {
    customTestRepository.savePresets(items);
}
function getCustomHistory() {
    return customTestRepository.getHistory();
}
function saveCustomHistory(items) {
    customTestRepository.saveHistory(items);
}

function openCustomBuilder() {
    const panel = document.getElementById('customBuilderCard');
    if (!panel) return;
    panel.style.display = 'block';
    customBuilderSelection = {};
    customEditingPresetId = null;
    const nameInput = document.getElementById('customPresetName');
    const countInput = document.getElementById('customQuestionCount');
    const heatmapFilterInput = document.getElementById('customHeatmapFilter');
    if (heatmapFilterInput) heatmapFilterInput.value = 'all';
    if (nameInput) nameInput.value = '';
    if (countInput) countInput.value = '20';
    renderCustomSources();
    renderCustomPresets();
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function closeCustomBuilder() {
    const panel = document.getElementById('customBuilderCard');
    if (panel) panel.style.display = 'none';
}
function getCustomSectionChoices(test) {
    return new Test(test).getSectionChoices();
}

function renderCustomSources() {
    const container = document.getElementById('customSourceTests');
    if (!container) return;
    const lib = getLibrary();
    const names = Object.keys(lib).sort((a, b) => a.localeCompare(b, 'ru'));
    if (!names.length) {
        container.innerHTML = '<p class="custom-empty">Сначала добавь тесты в библиотеку.</p>';
        renderCustomPoolInfo();
        return;
    }
    container.innerHTML = names.map(name => {
        const test = lib[name];
        const choices = getCustomSectionChoices(test);
        const state = customBuilderSelection[name] || { all: false, sectionIds: [] };
        const selected = new Set(state.all ? choices.map(x => x.id) : (state.sectionIds || []));
        const allChecked = !!state.all || (choices.length > 0 && choices.every(x => selected.has(x.id)));
        const partial = !allChecked && choices.some(x => selected.has(x.id));
        const children = choices.length ? `<div class="customSectionChoices">${choices.map(section => `
            <label class="customChoice customSectionChoice"><input type="checkbox" class="custom-section-check" data-test="${escHtml(name)}" data-section="${escHtml(section.id)}" ${selected.has(section.id) ? 'checked' : ''}>
            <span>${escHtml(section.name)}</span><small>${section.count} вопр.</small></label>`).join('')}
        </div>` : '<div class="customNoSections">Разделов нет — можно выбрать весь тест целиком.</div>';
        return `<div class="customSourceTest">
            <label class="customChoice customTestChoice"><input type="checkbox" class="custom-test-check" data-test="${escHtml(name)}" ${allChecked ? 'checked' : ''} ${partial ? 'data-partial="true"' : ''}>
            <span><strong>${escHtml(name)}</strong><small>${(test.questions || []).length} вопросов</small></span></label>
            ${children}
        </div>`;
    }).join('');
    container.querySelectorAll('.custom-test-check').forEach(input => {
        input.indeterminate = input.dataset.partial === 'true';
        input.addEventListener('change', () => {
            const name = input.dataset.test;
            if (input.checked) customBuilderSelection[name] = { all: true, sectionIds: [] };
            else delete customBuilderSelection[name];
            renderCustomSources();
        });
    });
    container.querySelectorAll('.custom-section-check').forEach(input => {
        input.addEventListener('change', () => {
            const name = input.dataset.test;
            const choices = getCustomSectionChoices(getLibrary()[name]);
            const allIds = choices.map(x => x.id);
            const previous = customBuilderSelection[name] || { all: false, sectionIds: [] };
            const selected = new Set(previous.all ? allIds : (previous.sectionIds || []));
            if (input.checked) selected.add(input.dataset.section); else selected.delete(input.dataset.section);
            if (!selected.size) delete customBuilderSelection[name];
            else if (selected.size === allIds.length && allIds.every(id => selected.has(id))) customBuilderSelection[name] = { all: true, sectionIds: [] };
            else customBuilderSelection[name] = { all: false, sectionIds: [...selected] };
            renderCustomSources();
        });
    });
    renderCustomPoolInfo();
}
function getCustomSelectedPool(selection = customBuilderSelection, heatmapFilter = null) {
    const filter = heatmapFilter || document.getElementById('customHeatmapFilter')?.value || 'all';
    return CustomTestBuilderService.buildPool(getLibrary(), selection, getQuestionProgressId, {
        mistakeStats: getMistakeStats(), heatmapFilter: filter
    });
}

function renderCustomPoolInfo() {
    const info = document.getElementById('customPoolInfo');
    if (!info) return;
    const pool = getCustomSelectedPool();
    const gradeable = pool.filter(q => getCorrectIndices(q) !== null).length;
    const categoryCounts = pool.reduce((counts, question) => { counts[question._heatmapCategory || 'green']++; return counts; }, { green: 0, yellow: 0, red: 0 });
    const selectedTests = Object.keys(customBuilderSelection).filter(name => getLibrary()[name]);
    const filter = document.getElementById('customHeatmapFilter')?.value || 'all';
    const filterLabels = { all: 'все вопросы', nonGreen: 'не зелёные', yellow: 'жёлтые', red: 'красные', green: 'зелёные' };
    info.textContent = selectedTests.length
        ? `Выбрано тестов: ${selectedTests.length} · режим: ${filterLabels[filter] || filterLabels.all} · доступно: ${pool.length} (🟢 ${categoryCounts.green} · 🟡 ${categoryCounts.yellow} · 🔴 ${categoryCounts.red}) · с ключами: ${gradeable}`
        : 'Выбери один или несколько тестов и нужные разделы.';
}
function saveCustomPreset(startImmediately = false) {
    const nameInput = document.getElementById('customPresetName');
    const countInputEl = document.getElementById('customQuestionCount');
    const name = (nameInput?.value || '').trim() || 'Сборный тест';
    const count = Number.parseInt(countInputEl?.value || '0', 10);
    const heatmapFilter = document.getElementById('customHeatmapFilter')?.value || 'all';
    const pool = getCustomSelectedPool(customBuilderSelection, heatmapFilter);
    if (!pool.length) return showAlertModal(heatmapFilter === 'all'
        ? 'Выбери хотя бы один тест или раздел, содержащий вопросы с вариантами ответа.'
        : 'По выбранному цвету тепловой карты вопросов не найдено. Проверь статистику ошибок или выбери другой режим.');
    if (!Number.isInteger(count) || count < 1) return showAlertModal('Укажи положительное количество вопросов.');
    if (count > pool.length) return showAlertModal(`В выбранных источниках доступно только ${pool.length} вопросов. Уменьши количество или выбери больше разделов.`);
    const now = new Date().toISOString();
    const presets = getCustomPresets();
    let preset = customEditingPresetId ? presets.find(item => item.id === customEditingPresetId) : null;
    if (preset) {
        preset.name = name;
        preset.selection = JSON.parse(JSON.stringify(customBuilderSelection));
        preset.heatmapFilter = heatmapFilter;
        preset.count = count;
        preset.updatedAt = now;
    } else {
        preset = {
            id: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
            name, selection: JSON.parse(JSON.stringify(customBuilderSelection)), heatmapFilter, count, createdAt: now, updatedAt: now
        };
        presets.push(preset);
        customEditingPresetId = preset.id;
    }
    saveCustomPresets(presets);
    renderCustomPresets();
    if (startImmediately) runCustomPreset(preset.id);
    else showAlertModal(`Набор «${name}» сохранён. Его можно запускать повторно из списка ниже.`);
}
function loadCustomPresetIntoBuilder(id) {
    const preset = getCustomPresets().find(item => item.id === id);
    if (!preset) return;
    customEditingPresetId = preset.id;
    customBuilderSelection = JSON.parse(JSON.stringify(preset.selection || {}));
    document.getElementById('customPresetName').value = preset.name || '';
    document.getElementById('customQuestionCount').value = preset.count || 20;
    const filterInput = document.getElementById('customHeatmapFilter');
    if (filterInput) filterInput.value = preset.heatmapFilter || 'all';
    renderCustomSources();
}
function deleteCustomPreset(id) {
    const preset = getCustomPresets().find(item => item.id === id);
    showConfirmModal(`Удалить сборный набор «${preset?.name || 'Без названия'}» и его историю результатов?`, () => {
        saveCustomPresets(getCustomPresets().filter(item => item.id !== id));
        saveCustomHistory(getCustomHistory().filter(item => item.presetId !== id));
        if (customEditingPresetId === id) customEditingPresetId = null;
        renderCustomPresets();
    }, () => {});
}
function describeCustomPresetSelection(selection) {
    const lib = getLibrary();
    return Object.entries(selection || {}).map(([testName, state]) => {
        const test = lib[testName];
        if (!test) return `${testName} (тест не найден)`;
        if (state?.all) return `${testName}: весь тест`;
        const choices = getCustomSectionChoices(test);
        const names = choices.filter(section => (state?.sectionIds || []).includes(section.id)).map(section => section.name);
        return names.length ? `${testName}: ${names.join(', ')}` : testName;
    }).join(' · ');
}
function renderCustomPresets() {
    const container = document.getElementById('customPresetList');
    if (!container) return;
    const presets = getCustomPresets();
    const history = getCustomHistory();
    if (!presets.length) {
        container.innerHTML = '<p class="custom-empty">Сохранённых сборных тестов пока нет.</p>';
        return;
    }
    container.innerHTML = presets.map(preset => {
        const attempts = history.filter(item => item.presetId === preset.id);
        const attemptStats = StatisticsService.summarizeAttempts(attempts);
        const avg = attemptStats.average;
        const best = attemptStats.best;
        const last = attemptStats.last;
        const sourceCount = Object.keys(preset.selection || {}).length;
        const scopeLabel = describeCustomPresetSelection(preset.selection);
        const filterLabels = { all: 'Все вопросы', nonGreen: 'Все не зелёные', yellow: 'Только жёлтые', red: 'Только красные', green: 'Только зелёные' };
        const heatmapLabel = filterLabels[preset.heatmapFilter || 'all'] || filterLabels.all;
        return `<div class="customPresetItem">
            <div class="customPresetInfo"><strong>${escHtml(preset.name)}</strong><span>${preset.count} вопросов · ${sourceCount} тестов</span>
            <small class="customPresetScope">${escHtml(scopeLabel)}</small>
            <small class="customPresetScope">🌡 ${escHtml(heatmapLabel)}</small>
            <small>Попыток: ${attempts.length} · средний результат: ${avg}% · лучший: ${best}%${last ? ` · последний: ${last.percent}%` : ''}</small></div>
            <div class="customPresetActions"><button type="button" class="customRunBtn" data-action="runCustomPreset" data-action-event="click" data-action-args='["${escHtml(preset.id)}"]' >▶ Запустить</button>
            <button type="button" class="customEditBtn" data-action="loadCustomPresetIntoBuilder" data-action-event="click" data-action-args='["${escHtml(preset.id)}"]' >✏️</button>
            <button type="button" class="customDeleteBtn" data-action="deleteCustomPreset" data-action-event="click" data-action-args='["${escHtml(preset.id)}"]' >🗑</button></div>
        </div>`;
    }).join('');
}
function runCustomPreset(presetId) {
    const preset = getCustomPresets().find(item => item.id === presetId);
    if (!preset) return showAlertModal('Сохранённый набор не найден.');
    const pool = getCustomSelectedPool(preset.selection || {}, preset.heatmapFilter || 'all');
    const count = Number(preset.count || 0);
    if (!pool.length) return showAlertModal('В сохранённом наборе не осталось вопросов по выбранному цвету тепловой карты. Открой набор, измени фильтр или проверь статистику ошибок.');
    if (!Number.isInteger(count) || count < 1 || count > pool.length) return showAlertModal(`В сохранённом наборе запрошено ${count} вопросов, но сейчас доступно ${pool.length}. Измени набор и сохрани его заново.`);
    startCustomSession(preset, pool);
}
function startCustomSession(preset, pool) {
    currentAttemptId = createAttemptId();
    isFinishing = false;
    const selected = CustomTestBuilderService.selectRandom(pool, Number(preset.count), shuffle);
    if (random) selected.forEach(q => shuffleAnswers(q));
    customSession = new QuizSession({
        presetId: preset.id,
        name: preset.name,
        count: selected.length,
        sources: Object.keys(preset.selection || {})
    });
    all = [...selected];
    list = selected;
    attemptAnswers = {};
    index = 0;
    exam = false;
    quizRuntime.start(list, { examMode: false, randomMode: random });
    mistakes = [];
    activeSectionId = null;
    answered = false;
    mistakesReviewMode = false;
    resetViewMode();
    closeCustomBuilder();
    const mainControls = document.getElementById('mainControls');
    if (mainControls) mainControls.style.display = 'none';
    const label = document.getElementById('currentTestLabel');
    label.textContent = `🧩 Сборный тест: ${preset.name}`;
    label.style.display = 'block';
    document.getElementById('settingsPanel').style.display = 'block';
    document.getElementById('sectionSelector').style.display = 'none';
    time = list.length * 15;
    quizRuntime.setRemainingSeconds(time);
    quizTimerController.stop();
    startTimer();
    drawChart();
    show();
    saveSession();
    document.getElementById('settingsPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function recordCustomTestResult(session, result) {
    if (!session) return;
    const history = getCustomHistory();
    history.push({
        presetId: session.presetId, name: session.name, date: new Date().toISOString(),
        percent: result.percent, correct: result.correct, total: result.total, skipped: result.skipped,
        unanswered: result.unanswered, sources: session.sources || []
    });
    saveCustomHistory(history);
    renderCustomPresets();
}

function renderTestList() {
    const lib = getLibrary();
    const container = document.getElementById("testList");
    const names = Object.keys(lib);
    const currentName = storageService.getItem(CURRENT_TEST_KEY);

    if (names.length === 0) {
        container.innerHTML = '<p style="color: rgba(255,255,255,0.5);">У вас пока нет тестов. Загрузите хотя бы один.</p>';
        return;
    }

    // Группировка по категориям
    // Категории задаются пользователем; null-прототип исключает конфликты
    // с именами свойств Object.prototype (например, __proto__ и constructor).
    const grouped = Object.create(null);
    names.forEach(name => {
        const cat = lib[name].category || 'Без категории';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(name);
    });

    // Сортировка категорий, внутри — по имени теста
    const sortedCategories = Object.keys(grouped).sort((a,b) => a.localeCompare(b, 'ru'));
    let html = '';
    sortedCategories.forEach(cat => {
        html += `<div class="category-header">📁 ${escHtml(cat)}</div>`;
        const sortedNames = grouped[cat].sort((a,b) => a.localeCompare(b, 'ru'));
        sortedNames.forEach(name => {
            const activeClass = (name === currentName) ? ' active' : '';
            const progress = getProgressStats(name, lib[name]);
            html += `<div class="testItem${activeClass}">
                <div class="testItemInfo">
                    <span class="testItemName">${escHtml(name)} <small>(${lib[name].questions.length} вопр.)</small></span>
                    <span class="testProgressBadge" title="Правильно решено уникальных вопросов: ${progress.solved} из ${progress.total}">
                        <b>${formatProgressPercent(progress.percent)}</b>
                        <span class="testProgressTrack"><i style="width:${progress.percent}%"></i></span>
                    </span>
                </div>
                <div class="testItemButtons">
                    <button class="editCategoryBtn" data-name="${escHtml(name)}" data-action="editTestCategory" data-action-event="click" data-action-args='["${escHtml(name)}"]' data-action-event-arg="true" title="Сменить категорию">✏️</button>
                    <button class="selectTest" data-name="${escHtml(name)}" data-action="selectTestFromLibrary" data-action-event="click" data-action-args='["${escHtml(name)}"]'>▶</button>
                    <button class="deleteTest" data-name="${escHtml(name)}" data-action="deleteTestFromLibrary" data-action-event="click" data-action-args='["${escHtml(name)}"]'>🗑</button>
                </div>
            </div>`;
        });
    });

    container.innerHTML = html;


}

function selectTest(name, showAlert = true) {
    const lib = getLibrary();
    const test = lib[name];
    if (!test) return;
    all = test.questions;
    customSession = null;
    const mainControls = document.getElementById('mainControls');
    if (mainControls) mainControls.style.display = 'flex';
    ensureQuestionProgressIds(test.questions);
    activeSectionId = null;
    clearSession();
    storageService.setItem(CURRENT_TEST_KEY, name);
    const label = document.getElementById("currentTestLabel");
    label.textContent = '📖 ' + name;
    label.style.display = 'block';
    document.getElementById("settingsPanel").style.display = "block";
    renderSectionSelector(test);
    resetViewMode();
    if (showAlert) {
        showAlertModal('Выбран тест: ' + name + ' (' + all.length + ' вопросов)');
        document.getElementById("settingsPanel").scrollIntoView({ behavior: 'smooth' });
    }
    loadMistakesFromStorage();
    renderTestList();
    updateFavoritesButton();
}

function renderSectionSelector(test = null) {
    const container = document.getElementById('sectionSelector');
    if (!container) return;
    const testName = storageService.getItem(CURRENT_TEST_KEY);
    test = test || (testName ? getLibrary()[testName] : null);
    const sections = Array.isArray(test?.sections) ? test.sections : [];
    if (!testName || !sections.length) {
        container.style.display = 'none';
        container.innerHTML = '';
        return;
    }
    const cards = sections.map(section => {
        const stats = getProgressStats(testName, test, section.id);
        const count = (test.questions || []).filter(q => q.sectionId !== null && q.sectionId !== undefined && String(q.sectionId) === String(section.id)).length;
        return `<div class="sectionProgressCard">
            <div class="sectionProgressTop"><strong>${escHtml(section.name)}</strong><b>${formatProgressPercent(stats.percent)}</b></div>
            <div class="sectionProgressTrack"><i style="width:${stats.percent}%"></i></div>
            <div class="sectionProgressMeta">Правильно решено: ${stats.solved} из ${stats.total} · вопросов в разделе: ${count}</div>
            <div class="sectionCardActions">
                <button type="button" class="sectionStartBtn" data-action="start" data-action-event="click" data-action-args='["${escHtml(section.id)}"]' >Начать раздел</button>
                <button type="button" class="sectionReviewBtn" data-action="reviewAll" data-action-event="click" data-action-args='["${escHtml(section.id)}"]' >Просмотр раздела</button>
            </div>
        </div>`;
    }).join('');
    container.innerHTML = `<div class="sectionSelectorTitle">📚 Разделы теста</div><div class="sectionProgressGrid">${cards}</div>`;
    container.style.display = 'block';
}

function showFileInput() {
    file.style.display = 'block';
    file.click();
}

// ─── Сброс режима просмотра и поиска ──────
function resetViewMode() {
    currentViewMode = null;
    reviewSectionId = null;
    document.getElementById('questionSearch').style.display = 'none';
    searchQuery = '';
}

function setViewMode(mode) {
    currentViewMode = mode;
    if (mode === 'heatmap') {
        document.getElementById('questionSearch').style.display = 'none';
    } else {
        document.getElementById('questionSearch').style.display = 'block';
    }
}

// ─── Логика теста ──────
function start(sectionId = null) {
    customSession = null;
    if (!all.length) return showAlertModal("Сначала выберите тест");
    activeSectionId = sectionId === null || sectionId === undefined ? null : sectionId;
    const currentTest = getLibrary()[storageService.getItem(CURRENT_TEST_KEY)];
    const section = currentTest?.sections?.find(item => String(item.id) === String(activeSectionId));
    resetViewMode();
    showConfirmModal(section ? `Начать раздел «${section.name}»? Включить режим экзамена?` : "Включить режим экзамена?", () => {
        exam = true;
        continueStartSafely();
    }, () => {
        exam = false;
        continueStartSafely();
    });
}

function continueStartSafely() {
    try {
        continueStart();
    } catch (error) {
        quizTimerController.stop();
        timerInt = null;
        errorReporter.report(error, {
            context: 'Запуск теста',
            code: 'TP-1001',
            userMessage: 'Не удалось запустить тест. Сохранённые тесты и прогресс не затронуты.'
        });
    }
}

function continueStart() {
    currentAttemptId = createAttemptId();
    isFinishing = false;
    const count = parseInt(countInput());
    const range = parseRange();
    const pool = QuizPreparationService.buildQuestionPool(all, {
        sectionId: activeSectionId,
        range,
        random,
        count,
        shuffle,
        shuffleAnswers
    });
    list = pool;
    attemptAnswers = {};
    index = 0;
    if (list.length) quizRuntime.start(list, { examMode: exam, randomMode: random });
    else quizRuntime.reset();
    mistakes = [];
    drawChart();
    mistakesReviewMode = false;
    if (!list.length) {
        showAlertModal("Нет вопросов в выбранном диапазоне");
        return;
    }
    time = list.length * (exam ? 10 : 15);
    quizRuntime.setRemainingSeconds(time);
    quizTimerController.stop();
    startTimer();
    show();
    saveSession();
}

function countInput() { return document.getElementById("count").value; }

function parseRange() {
    let val = document.getElementById("range").value;
    if (!val.includes("-")) return null;
    let [a, b] = val.split("-").map(Number);
    if (isNaN(a) || isNaN(b)) return null;
    if (a > b) [a, b] = [b, a];
    return { min: a, max: b };
}

function getCorrectIndices(q) {
    return Question.getCorrectIndices(q);
}

function optionLabel(index) {
    const labels = ['а','б','в','г','д','е','ж','з','и','й','к','л','м','н','о','п','р','с','т','у','ф','х','ц','ч','ш','щ','э','ю','я'];
    return labels[index] || String(index + 1);
}

function renderOptions(q, mode = 'review') {
    const correct = getCorrectIndices(q);
    return (q.options || []).map((option, i) => {
        const cls = correct && correct.includes(i) && mode === 'review' ? 'correct' : '';
        return `<div class="option ${cls}" ${mode === 'review' ? 'style="cursor:default;"' : ''}><span class="option-label">${optionLabel(i)})</span> ${esc(option)}</div>`;
    }).join('');
}

function finishAnswer(isCorrect, selected = []) {
    const q = list[index];
    const currentTestName = q._sourceTestName || storageService.getItem(CURRENT_TEST_KEY);
    if (customSession && q._customQuestionId !== null && q._customQuestionId !== undefined && q._customQuestionId !== '') customSession.recordAnswer(q._customQuestionId, isCorrect);
    if (!attemptAnswers || typeof attemptAnswers !== 'object' || Array.isArray(attemptAnswers)) {
        // Для старой сохранённой сессии восстанавливаем известную историю по списку ошибок.
        attemptAnswers = {};
        for (let previousIndex = 0; previousIndex < index; previousIndex++) {
            const previous = list[previousIndex];
            const key = item => `${item._sourceTestName || storageService.getItem(CURRENT_TEST_KEY) || ''}::${item._sourceQuestionKey || item.progressId || item.number}::${item.text || ''}`;
            attemptAnswers[String(previousIndex)] = !mistakes.some(item => key(item) === key(previous));
        }
    }
    attemptAnswers[String(index)] = Boolean(isCorrect);
    const nodes = document.querySelectorAll('#app .option');
    const correctIndices = getCorrectIndices(q) || [];
    correctIndices.forEach(i => nodes[i]?.classList.add('correct'));
    selected.forEach(i => { if (!correctIndices.includes(i)) nodes[i]?.classList.add('wrong'); });

    if (!isCorrect) {
        if (currentTestName) {
            addMistake(currentTestName, q.number);
            addMistakeToList(currentTestName, q.number);
        }
        const mistakeKey = item => `${item._sourceTestName || storageService.getItem(CURRENT_TEST_KEY) || ''}::${item._sourceQuestionKey || item.progressId || item.number}::${item.text || ''}`;
        if (!mistakes.some(m => mistakeKey(m) === mistakeKey(q))) mistakes.push(q);
    } else {
        if (currentTestName) markQuestionCorrect(currentTestName, q);
        if (mistakesReviewMode && currentTestName) {
            removeMistakeFromList(currentTestName, q.number);
            const resolvedKey = `${q._sourceTestName || currentTestName}::${q._sourceQuestionKey || q.progressId || q.number}::${q.text || ''}`;
            mistakes = mistakes.filter(m => `${m._sourceTestName || currentTestName}::${m._sourceQuestionKey || m.progressId || m.number}::${m.text || ''}` !== resolvedKey);
        }
        updateGoalProgress('correct_answers', 1);
    }
    recordSpacedReview(currentTestName, q.number, isCorrect);
    saveSession();
    if (!exam) nextBtn.style.display = 'block';
    else window.setTimeout(() => { quizRuntime.advance(); index = quizRuntime.index; saveSession(); show(); }, 700);
}

function toggleMultiAnswer(i) {
    if (answered) return;
    quizRuntime.selectAnswer(i);
    document.querySelectorAll('#app .option').forEach((el, idx) => el.classList.toggle('selected', selectedAnswers.has(idx)));
    const check = document.getElementById('checkMultiBtn');
    if (check) check.disabled = selectedAnswers.size === 0;
}

function checkMultiAnswer() {
    try {
        if (answered || selectedAnswers.size === 0) return;
        const q = list[index];
        if (!q) throw new Error('Текущий вопрос не найден.');
        const selected = [...selectedAnswers].sort((a,b) => a-b);
        const grade = AnswerGradingService.grade(q, selected);
        const isCorrect = grade.isCorrect;
        answered = true;
        quizRuntime.markAnswered();
        const check = document.getElementById('checkMultiBtn');
        if (check) check.disabled = true;
        finishAnswer(isCorrect, selected);
        selectedAnswers.clear();
    } catch (error) {
        errorReporter.report(error, { context: 'Проверка нескольких вариантов ответа', code: 'TP-2003' });
    }
}

function show() {
    if (index >= list.length) return finish();
    answered = false;
    quizRuntime.answered = false;
    selectedAnswers.clear();
    const question = quizAttemptController.getCurrent() || list[index];
    if (!quizViewController) throw new Error('Контроллер отображения теста ещё не инициализирован.');
    quizViewController.renderQuestion({ question, index, total: list.length });
}

function ans(i) {
    try {
        if (answered) return;
        const q = list[index];
        if (!q) throw new Error('Текущий вопрос не найден.');
        const grade = AnswerGradingService.grade(q, [i]);
        if (!grade.hasAnswerKey) { answered = true; quizRuntime.markAnswered(); nextBtn.style.display = 'block'; return; }
        answered = true;
        quizRuntime.markAnswered();
        finishAnswer(grade.isCorrect, [i]);
    } catch (error) {
        errorReporter.report(error, { context: 'Проверка ответа', code: 'TP-2002' });
    }
}

function next() {
    try {
        quizRuntime.advance();
        index = quizRuntime.index;
        saveSession();
        show();
    } catch (error) {
        errorReporter.report(error, { context: 'Переход к следующему вопросу', code: 'TP-2001' });
    }
}

function finish() {
    if (!list.length || isFinishing) return;
    isFinishing = true;
    nextBtn.style.display = "none";
    quizTimerController.stop();
    timerInt = null;
    const finishedCustomSession = customSession;
    const attemptResult = QuizResultService.calculate({
        questions: list,
        mistakes,
        answers: attemptAnswers,
        customSession: finishedCustomSession,
        currentTestName: storageService.getItem(CURRENT_TEST_KEY) || '',
        getCorrectIndices
    });
    const { percent, correct, total: gradedTotal, skipped, unanswered } = attemptResult;
    const currentName = storageService.getItem(CURRENT_TEST_KEY);
    const finishedTestName = finishedCustomSession ? `Сборный тест: ${finishedCustomSession.name}` : (currentName || "Тест");
    const finishedTest = currentName ? getLibrary()[currentName] : null;
    const finishedSection = activeSectionId === null || activeSectionId === undefined
        ? null
        : finishedTest?.sections?.find(section => String(section.id) === String(activeSectionId));
    const result = { percent, correct, total: gradedTotal, skipped, unanswered };
    let historyWrite = { added: false, record: null, reason: 'storage-error' };
    try {
        historyWrite = saveResult(percent, { attemptId: currentAttemptId, testName: finishedTestName, customPresetId: finishedCustomSession?.presetId || null, sectionName: finishedSection?.name || null, correct, total: gradedTotal, skipped, unanswered, mistakes: mistakes.map(q => q.number) });
    } catch (error) {
        errorReporter.report(error, { context: 'Сохранение истории попыток', code: 'TP-2700', userMessage: 'Не удалось сохранить историю результата. Текущие тесты и библиотека не затронуты.' });
    }
    // Повторный вызов завершения одной и той же восстановленной сессии не должен
    // повторно начислять очки, достижения или ежедневные задания.
    let rewardClaimed = false;
    if (historyWrite.added) {
        try { rewardClaimed = attemptRewardRepository.claim(currentAttemptId); }
        catch (error) { errorReporter.report(error, { context: 'Регистрация начисления награды', code: 'TP-2704' }); }
    }
    if (rewardClaimed) {
        let profileSaved = false;
        try {
            updateScoreAndAchievements(correct, gradedTotal, percent);
            profileSaved = true;
        } catch (error) {
            attemptRewardRepository.release(currentAttemptId);
            errorReporter.report(error, { context: 'Начисление очков за попытку', code: 'TP-2701', userMessage: 'Результат сохранён, но очки профиля не удалось записать. Проверьте свободное место и экспортируйте резервную копию.' });
        }
        if (profileSaved) {
            try { if (finishedCustomSession) recordCustomTestResult(finishedCustomSession, result); }
            catch (error) { errorReporter.report(error, { context: 'Сохранение статистики сборного теста', code: 'TP-2702' }); }
            try {
                updateGoalProgress('complete_test', 1);
                if (percent === 100) updateGoalProgress('perfect_test', 1);
            } catch (error) { errorReporter.report(error, { context: 'Обновление ежедневных заданий', code: 'TP-2703' }); }
        }
    }
    drawChart();
    mistakesReviewMode = false;
    customSession = null;
    attemptAnswers = {};
    quizRuntime.reset();
    clearSession();
    activeSectionId = null;
    renderTestList();
    renderSectionSelector(finishedTest);
    const mainControls = document.getElementById('mainControls');
    if (mainControls) mainControls.style.display = 'flex';
    const label = document.getElementById('currentTestLabel');
    if (currentName && getLibrary()[currentName]) {
        label.textContent = '📖 ' + currentName;
        label.style.display = 'block';
    } else {
        label.textContent = '';
        label.style.display = 'none';
    }
    resetViewMode();
    const details = `Результат${finishedCustomSession ? ` сборного теста «${finishedCustomSession.name}»` : ' теста'}\nПравильных: ${correct}/${gradedTotal}\nПроцент: ${percent}%${skipped ? `\nБез ключа ответа: ${skipped}` : ''}${unanswered ? `\nНе отвечено: ${unanswered}` : ''}`;
    if (mistakes.length > 0) showConfirmModal(`${details}\n\nХотите решить ошибки?`, () => mistakesMode(), () => {});
    else showAlertModal(details);
}

function reviewAll(sectionId = null) {
    if (!all.length) return showAlertModal("Сначала выберите тест");
    reviewSectionId = sectionId === null || sectionId === undefined ? null : sectionId;
    setViewMode('review');
    nextBtn.style.display = "none";

    const currentTestName = storageService.getItem(CURRENT_TEST_KEY);
    const test = getLibrary()[currentTestName];
    const sections = Array.isArray(test?.sections) ? test.sections : [];
    const selectedSection = reviewSectionId !== null && reviewSectionId !== undefined
        ? sections.find(section => String(section.id) === String(reviewSectionId))
        : null;
    if (reviewSectionId !== null && reviewSectionId !== undefined && !selectedSection) {
        reviewSectionId = null;
        return showAlertModal("Раздел не найден");
    }

    let filtered = reviewSectionId !== null && reviewSectionId !== undefined
        ? all.filter(q => q.sectionId !== null && q.sectionId !== undefined && String(q.sectionId) === String(reviewSectionId))
        : [...all];
    if (searchQuery) filtered = filtered.filter(q => (q.text || '').toLowerCase().includes(searchQuery));

    const renderQuestionCard = q => {
        const favStar = `<span class="fav-star" data-test="${escHtml(currentTestName)}" data-qnumber="${q.number}" data-action="toggleFavorite" data-action-event="click" data-action-event-arg="true" >${isFavorite(currentTestName, q.number) ? '★' : '☆'}</span>`;
        const correct = getCorrectIndices(q) || [];
        const optionsHtml = (q.options || []).map((o, i) => `<div class="option ${correct.includes(i) ? 'correct' : ''}"><span class="option-label">${optionLabel(i)})</span> ${esc(o)}</div>`).join('');
        const note = correct.length ? '' : '<p class="answer-missing">Правильный ответ не указан в исходном файле</p>';
        return `<div class="card" style="position:relative;">${favStar}<h3>${escHtml(q.number)}. ${esc(q.text)}</h3>${optionsHtml}${note}</div>`;
    };

    let heading = '';
    let content = '';
    if (selectedSection) {
        heading = `<div class="reviewSectionToolbar">
            <div><strong>📖 ${esc(selectedSection.name)}</strong><small>Вопросов: ${filtered.length}${searchQuery ? ' · с учётом поиска' : ''}</small></div>
            <button type="button" class="small-action" data-action="reviewAll" data-action-event="click" >← Весь тест</button>
        </div>`;
        content = filtered.map(renderQuestionCard).join('');
    } else if (sections.length) {
        heading = '<div class="reviewModeHeading">📚 Просмотр теста по разделам</div>';
        const groups = sections.map(section => {
            const groupQuestions = filtered.filter(q => q.sectionId !== null && q.sectionId !== undefined && String(q.sectionId) === String(section.id));
            if (!groupQuestions.length) return '';
            return `<div class="reviewGroupHeading">${esc(section.name)} <span>(${groupQuestions.length})</span></div>${groupQuestions.map(renderQuestionCard).join('')}`;
        }).join('');
        const sectionIds = new Set(sections.map(section => String(section.id)));
        const unassigned = filtered.filter(q => q.sectionId === null || q.sectionId === undefined || q.sectionId === '' || !sectionIds.has(String(q.sectionId)));
        const unassignedHtml = unassigned.length
            ? `<div class="reviewGroupHeading">Без раздела <span>(${unassigned.length})</span></div>${unassigned.map(renderQuestionCard).join('')}`
            : '';
        content = groups + unassignedHtml;
    } else {
        content = filtered.map(renderQuestionCard).join('');
    }

    app.innerHTML = heading + (content || '<div class="card muted">В этом разделе нет вопросов, подходящих под поиск.</div>');
    bar.style.width = "100%";
    qcount.textContent = selectedSection ? `Просмотр раздела: ${selectedSection.name}` : "Режим просмотра";
}

function toggleRandom() {
    if (exam) return showAlertModal("В экзамене нельзя менять режим");
    random = !random;
    quizRuntime.setRandomMode(random);
    let btn = document.getElementById("randomBtn");
    btn.style.background = random ? "#22c55e" : "#3b82f6";
    btn.textContent = random ? "Random ON" : "Random";
    saveSession();
}

// ══════ Режим «Ошибки» ══════
function mistakesMode() {
    if (exam) return showAlertModal("В экзамене недоступно");
    resetViewMode();
    currentAttemptId = createAttemptId();
    isFinishing = false;
    if (!mistakes.length) return showAlertModal("Ошибок нет");
    mistakesReviewMode = true;
    list = [...mistakes].filter(q => q.options && q.options.length > 0);
    attemptAnswers = {};
    if (!list.length) return showAlertModal("Нет вопросов с вариантами в ошибках");
    index = 0;
    quizRuntime.start(list, { examMode: exam, randomMode: random });
    quizTimerController.stop();
    timerInt = null;
    time = 0;
    quizRuntime.setRemainingSeconds(0);
    timer.textContent = '';
    saveSession();
    show();
}

// ══════ Избранное ══════
function getFavorites() {
    try { return JSON.parse(storageService.getItem(FAVORITES_KEY)) || {}; }
    catch (e) { return {}; }
}
function saveFavorites(favs) { storageService.setItem(FAVORITES_KEY, JSON.stringify(favs)); }
function addFavorite(testName, qNumber) {
    const favs = getFavorites();
    if (!favs[testName]) favs[testName] = [];
    if (!favs[testName].includes(qNumber)) {
        favs[testName].push(qNumber);
        saveFavorites(favs);
    }
}
function removeFavorite(testName, qNumber) {
    const favs = getFavorites();
    if (favs[testName]) {
        favs[testName] = favs[testName].filter(n => n !== qNumber);
        if (favs[testName].length === 0) delete favs[testName];
        saveFavorites(favs);
    }
}
function isFavorite(testName, qNumber) {
    const favs = getFavorites();
    return favs[testName] && favs[testName].includes(qNumber);
}
function clearFavoritesForTest(testName) {
    const favs = getFavorites();
    delete favs[testName];
    saveFavorites(favs);
}
function favoritesMode() {
    if (exam) return showAlertModal("В экзамене недоступно");
    resetViewMode();
    // Режим избранного — отдельная попытка; не переиспользуем ID предыдущего теста.
    currentAttemptId = createAttemptId();
    isFinishing = false;
    const currentTestName = storageService.getItem(CURRENT_TEST_KEY);
    if (!currentTestName) return showAlertModal("Сначала выберите тест");
    const lib = getLibrary();
    const test = lib[currentTestName];
    if (!test) return showAlertModal("Тест не найден");
    const favNums = getFavorites()[currentTestName] || [];
    if (!favNums.length) return showAlertModal("Нет избранных вопросов");
    const favQuestions = test.questions
        .filter(q => favNums.includes(q.number) && q.options && q.options.length > 0)
        .sort((a, b) => a.number - b.number);
    if (!favQuestions.length) return showAlertModal("Нет избранных вопросов (вопросы не найдены)");
    list = favQuestions;
    attemptAnswers = {};
    index = 0;
    if (list.length) quizRuntime.start(list, { examMode: exam, randomMode: random });
    mistakes = [];
    mistakesReviewMode = false;
    quizTimerController.stop();
    timerInt = null;
    time = 0;
    quizRuntime.setRemainingSeconds(0);
    timer.textContent = '';
    saveSession();
    show();
    updateFavoritesButton();
}
function toggleFavorite(event) {
    event?.stopPropagation?.();
    // Действие вызывается через делегирование на document: currentTarget здесь
    // указывает на корень делегирования, а не на звёздочку избранного.
    const star = event?.target?.closest?.('.fav-star');
    if (!star?.dataset) return;
    const testName = star.dataset.test;
    const qNumber = Number.parseInt(star.dataset.qnumber, 10);
    if (!testName || !Number.isInteger(qNumber)) return;
    if (isFavorite(testName, qNumber)) {
        removeFavorite(testName, qNumber);
        star.textContent = '☆';
    } else {
        addFavorite(testName, qNumber);
        star.textContent = '★';
    }
    updateFavoritesButton();
}
function updateFavoritesButton() {
    const btn = document.getElementById('favoritesBtn');
    if (!btn) return;
    const currentTestName = storageService.getItem(CURRENT_TEST_KEY);
    if (!currentTestName) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.textContent = '⭐ Избранное';
        return;
    }
    const favs = getFavorites();
    const favCount = favs[currentTestName] ? favs[currentTestName].length : 0;
    btn.textContent = `⭐ Избранное (${favCount})`;
    btn.disabled = favCount === 0;
    btn.style.opacity = favCount === 0 ? '0.5' : '1';
}

// ══════ Список ошибок (persistent) ══════
function getMistakesList() {
    try { return JSON.parse(storageService.getItem(MISTAKES_LIST_KEY)) || {}; }
    catch (e) { return {}; }
}
function saveMistakesList(data) { storageService.setItem(MISTAKES_LIST_KEY, JSON.stringify(data)); }
function addMistakeToList(testName, qNumber) {
    const list = getMistakesList();
    if (!list[testName]) list[testName] = [];
    if (!list[testName].includes(qNumber)) {
        list[testName].push(qNumber);
        saveMistakesList(list);
    }
}
function removeMistakeFromList(testName, qNumber) {
    const list = getMistakesList();
    if (list[testName]) {
        list[testName] = list[testName].filter(n => n !== qNumber);
        if (list[testName].length === 0) delete list[testName];
        saveMistakesList(list);
    }
}
function clearMistakesListForTest(testName) {
    const list = getMistakesList();
    delete list[testName];
    saveMistakesList(list);
}
function loadMistakesFromStorage() {
    const currentTestName = storageService.getItem(CURRENT_TEST_KEY);
    if (!currentTestName) {
        mistakes = [];
        return;
    }
    const lib = getLibrary();
    const test = lib[currentTestName];
    if (!test) {
        mistakes = [];
        return;
    }
    const list = getMistakesList();
    const nums = list[currentTestName] || [];
    mistakes = test.questions.filter(q => nums.includes(q.number) && q.options && q.options.length > 0);
}

// ══════ Накопительная статистика ошибок ══════
function getMistakeStats() { return mistakeStatisticsRepository.getAll(); }
function saveMistakeStats(stats) { mistakeStatisticsRepository.saveAll(stats); }
function addMistake(testName, questionNumber) { mistakeStatisticsRepository.increment(testName, questionNumber); }
function removeMistakeStat(testName, questionNumber) { mistakeStatisticsRepository.removeQuestion(testName, questionNumber); }
function clearMistakeStatsForTest(testName) { mistakeStatisticsRepository.clearTest(testName); }

function reviewMistakeStats() {
    const currentTestName = storageService.getItem(CURRENT_TEST_KEY);
    if (!currentTestName) return showAlertModal("Сначала выберите тест");
    const lib = getLibrary();
    const test = lib[currentTestName];
    if (!test) return showAlertModal("Тест не найден");
    const stats = getMistakeStats();
    const testStats = stats[currentTestName] || {};

    let mistakeQuestions = test.questions.filter(q => testStats[q.number] > 0);
    if (!mistakeQuestions.length) {
        return showAlertModal("У вас нет сохранённых ошибок по этому тесту");
    }

    // сортировка по убыванию ошибок
    mistakeQuestions.sort((a, b) => {
        const errA = testStats[a.number] || 0;
        const errB = testStats[b.number] || 0;
        if (errB !== errA) return errB - errA;
        return a.number - b.number;
    });

    // учёт поиска
    if (searchQuery) {
        mistakeQuestions = mistakeQuestions.filter(q => q.text.toLowerCase().includes(searchQuery));
    }

    setViewMode('mistakeStats');
    updateGoalProgress('review_mistakes', 1);

    nextBtn.style.display = "none";
    bar.style.width = "0%";
    qcount.textContent = "📊 Статистика ошибок";

    app.innerHTML = mistakeQuestions.map(q => {
        const errCount = testStats[q.number];
        const favStar = `<span style="cursor:pointer; font-size:24px; color:#ffd700; text-shadow:0 0 10px rgba(255,215,0,0.6);"
              data-test="${escHtml(currentTestName)}"
              data-qnumber="${q.number}"
              data-action="toggleFavorite" data-action-event="click" data-action-event-arg="true" >${isFavorite(currentTestName, q.number) ? '★' : '☆'}</span>`;
        if (q.options && q.options.length > 0) {
            return `<div class="card" style="position: relative;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <h3>${escHtml(q.number)}. ${esc(q.text)}</h3>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        ${favStar}
                        <span style="font-size: 14px; color: #ff8a80; margin-left: 10px;">Ошибок: ${escHtml(errCount)}</span>
                    </div>
                </div>
                ${(q.options || []).map((o, i) => {
                    const cls = (getCorrectIndices(q) || []).includes(i) ? "correct" : "";
                    return `<div class="option ${cls}"><span class="option-label">${optionLabel(i)})</span> ${esc(o)}</div>`;
                }).join("")}
                ${getCorrectIndices(q) ? '' : '<p class="answer-missing">Правильный ответ не указан</p>'}
                <button class="deleteMistakeBtn"
                    data-test="${escHtml(currentTestName)}"
                    data-qnumber="${q.number}"
                    data-action="deleteMistake" data-action-event="click" data-action-args='["${escHtml(currentTestName)}",${q.number}]' data-action-event-arg="true"
                    style="position: absolute; top: 10px; right: 10px; width: 32px; height: 32px; padding: 0; border-radius: 50%; background: rgba(255,82,82,0.8); font-size: 16px; line-height: 30px;"
                >🗑</button>
            </div>`;
        } else {
            return `<div class="card" style="position: relative;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <h3>${escHtml(q.number)}. ${esc(q.text)}</h3>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        ${favStar}
                        <span style="font-size: 14px; color: #ff8a80; margin-left: 10px;">Ошибок: ${escHtml(errCount)}</span>
                    </div>
                </div>
                <p style="color: #aaa; font-style: italic;">Вопрос без вариантов ответа</p>
            </div>`;
        }
    }).join("");


}

// ══════ Тепловая карта ══════
function showHeatmap() {
    const currentTestName = storageService.getItem(CURRENT_TEST_KEY);
    if (!currentTestName) return showAlertModal("Сначала выберите тест");
    const lib = getLibrary();
    const test = lib[currentTestName];
    if (!test) return showAlertModal("Тест не найден");

    const stats = getMistakeStats();
    const testStats = stats[currentTestName] || {};
    const questions = test.questions;

    // Вычисляем максимальное число ошибок для масштаба цвета
    let maxErrors = 0;
    questions.forEach(q => {
        const cnt = testStats[q.number] || 0;
        if (cnt > maxErrors) maxErrors = cnt;
    });

    setViewMode('heatmap');
    nextBtn.style.display = "none";
    qcount.textContent = "🌡 Тепловая карта ошибок";
    bar.style.width = "0%";

    let html = '<div class="heatmap-container">';
    questions.forEach(q => {
        const cnt = testStats[q.number] || 0;
        const category = CustomTestBuilderService.getHeatmapCategory(cnt, maxErrors);
        const color = category === 'red' ? '#ef4444' : category === 'yellow' ? '#eab308' : '#22c55e';
        html += `<div class="heatmap-item" 
                      style="background-color: ${color};" 
                      title="Вопрос ${q.number}: ${cnt} ошиб." 
                      data-action="viewQuestionFromHeatmap" data-action-event="click" data-action-args='[${q.number}]' >${q.number}</div>`;
    });
    html += '</div>';
    html += '<button id="resetHeatmapBtn" data-action="resetHeatmap" data-action-event="click" style="background:#ff4757; margin-top:12px;">🗑 Сбросить тепловую карту</button>';
    app.innerHTML = html;

}

function viewQuestionFromHeatmap(number) {
    const currentTestName = storageService.getItem(CURRENT_TEST_KEY);
    const lib = getLibrary();
    const test = lib[currentTestName];
    if (!test) return;

    const question = test.questions.find(q => q.number === number);
    if (question) {
        showQuestionModal(question, currentTestName);
    }
}

function showQuestionModal(question, testName) {
    const overlay = document.getElementById('modal-overlay');
    const messageEl = document.getElementById('modal-message');
    const extraEl = document.getElementById('modal-extra');
    const okBtn = document.getElementById('modal-ok');
    const cancelBtn = document.getElementById('modal-cancel');

    // Очищаем заголовок и кнопки
    messageEl.textContent = '';
    okBtn.style.display = 'block';
    cancelBtn.style.display = 'none';

    // Формируем содержимое вопроса
    const favStar = isFavorite(testName, question.number) ? '★' : '☆';
    let html = `<div style="text-align: left;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <h3 style="margin:0;">${question.number}. ${esc(question.text)}</h3>
            <span style="cursor:pointer; font-size:24px; color:#ffd700;"
                  data-action="toggleFavoriteFromModal" data-action-event="click" data-action-args='["${escHtml(testName)}",${question.number}]' data-action-element-arg="true" >${favStar}</span>
        </div>`;

    if (question.options && question.options.length > 0) {
        html += question.options.map((opt, i) => {
            const cls = (getCorrectIndices(question) || []).includes(i) ? 'correct' : '';
            return `<div class="option ${cls}" style="pointer-events: none;"><span class="option-label">${optionLabel(i)})</span> ${esc(opt)}</div>`;
        }).join('');
        if (!getCorrectIndices(question)) html += '<p class="answer-missing">Правильный ответ не указан в исходном файле</p>';
    } else {
        html += `<p class="answer-missing">Вопрос без вариантов ответа</p>`;
    }
    html += '</div>';

    extraEl.innerHTML = html;
    overlay.style.display = 'flex';

    okBtn.onclick = () => {
        overlay.style.display = 'none';
    };
}

function toggleFavoriteFromModal(testName, qNumber, starElement) {
    if (isFavorite(testName, qNumber)) {
        removeFavorite(testName, qNumber);
        starElement.textContent = '☆';
    } else {
        addFavorite(testName, qNumber);
        starElement.textContent = '★';
    }
    updateFavoritesButton();
}
// ─── Вспомогательные функции ──────
function shuffle(a) {
    return a.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
function shuffleAnswers(q) {
    if (!q.options || q.options.length === 0) return;
    const correct = getCorrectIndices(q) || [];
    let arr = q.options.map((text, i) => ({ text, correct: correct.includes(i) }));
    for (let i = arr.length - 1; i > 0; i--) {
        let j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    q.options = arr.map(x => x.text);
    const newCorrect = arr.map((x, i) => x.correct ? i : -1).filter(i => i >= 0);
    q.correct = newCorrect.length > 1 ? newCorrect : (newCorrect.length === 1 ? newCorrect[0] : null);
}
function drawChart() {
    if (!chart) return;
    chart.width = chart.clientWidth || 300;
    chart.height = 120;
    let ctx = chart.getContext("2d");
    ctx.clearRect(0, 0, chart.width, chart.height);
    let h = attemptHistoryRepository.getAll();
    if (!h.length) return;
    let w = chart.width / h.length;
    h.forEach((entry, i) => {
        const p = typeof entry === 'number' ? entry : Number(entry.percent || 0);
        if (p < 50) ctx.fillStyle = "#ef4444";
        else if (p < 75) ctx.fillStyle = "#f59e0b";
        else ctx.fillStyle = "#22c55e";
        ctx.fillRect(i * w, chart.height, Math.max(1, w - 4), -(p / 100) * chart.height);
    });
}
function clearStats() {
    showConfirmModal("Удалить историю результатов?", () => {
        attemptHistoryRepository.clear();
        customTestRepository.saveHistory([]);
        renderCustomPresets();
        drawChart();
    });
}
function clearAllData() {
    showConfirmModal("Вы уверены? Это удалит ВСЕ тесты, прогресс, настройки без возможности восстановления.", () => {
        storageService.clear();
        location.reload();
    });
}
function esc(s) { return escapeHtml(s); }
function escHtml(s) { return escapeHtml(s); }
function saveResult(p, details = {}) {
    const attemptId = details?.attemptId;
    if (typeof attemptId === 'string' && attemptId) return attemptHistoryRepository.addOnce(attemptId, p, details);
    return { added: false, record: attemptHistoryRepository.add(p, details), reason: 'legacy' };
}

function createAttemptId() {
    try {
        if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    } catch { /* используем совместимый резервный генератор */ }
    return `attempt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

// Импорт TXT / DOCX / PDF вынесен в FileImportService и ImportController.

// ══════ Интервальное повторение ══════
const REVIEW_KEY = 'spacedReview';
function getReviewSchedule() { return spacedReviewRepository.getAll(); }
function recordSpacedReview(testName, questionNumber, correct) {
    if (!testName) return;
    const data = getReviewSchedule();
    const key = `${testName}::${questionNumber}`;
    const item = SpacedReviewService.update(data[key], correct);
    item.testName = testName;
    item.questionNumber = questionNumber;
    data[key] = item;
    spacedReviewRepository.saveAll(data);
    renderDueReminder();
}
function getDueQuestions(testName = storageService.getItem(CURRENT_TEST_KEY)) {
    const lib = getLibrary(), schedule = getReviewSchedule(), now = Date.now();
    return SpacedReviewService.getDue(schedule, testName, now)
        .map(item => ({ item, question: lib[item.testName]?.questions?.find(q => q.number === item.questionNumber) }))
        .filter(x => x.question && x.question.options?.length);
}
function renderDueReminder() {
    const status = document.getElementById('connectionStatus');
    if (!status) return;
    const due = getDueQuestions(null).length;
    const reminder = document.getElementById('dueReminder');
    if (reminder) reminder.textContent = due ? ` · ${due} вопросов пора повторить` : ' · Повторений на сегодня нет';
}
function reviewDueQuestions() {
    if (exam) return showAlertModal('Сначала завершите экзамен');
    const due = getDueQuestions();
    if (!due.length) return showAlertModal('Для выбранного теста пока нет вопросов к повторению. Ответь на вопросы — приложение составит расписание.');
    currentAttemptId = createAttemptId();
    isFinishing = false;
    list = due.map(x => x.question);
    attemptAnswers = {};
    index = 0;
    quizRuntime.start(list, { examMode: exam, randomMode: random });
    mistakes = []; mistakesReviewMode = false;
    quizTimerController.stop(); timerInt = null; time = 0; quizRuntime.setRemainingSeconds(0); timer.textContent = '';
    saveSession(); show();
    qcount.textContent = `Повторение · ${list.length} вопросов`;
}

// ══════ Аналитика ══════
function showAnalytics() {
    const card = document.getElementById('analyticsCard');
    const content = document.getElementById('analyticsContent');
    const history = attemptHistoryRepository.getAll();
    const attempts = history.filter(x => typeof x === 'object');
    const avg = attempts.length ? Math.round(attempts.reduce((s, x) => s + Number(x.percent || 0), 0) / attempts.length) : 0;
    const best = attempts.length ? Math.max(...attempts.map(x => Number(x.percent || 0))) : 0;
    const totalAnswered = attempts.reduce((s, x) => s + Number(x.total || 0), 0);
    const due = getDueQuestions(null).length;
    const mistakesByTest = getMistakeStats();
    const weak = Object.entries(mistakesByTest).flatMap(([test, questions]) => Object.entries(questions).map(([number, count]) => ({ test, number, count })))
        .sort((a, b) => b.count - a.count).slice(0, 5);
    const recent = attempts.slice(-7).reverse();
    content.innerHTML = `
      <div class="analytics-grid">
        <div class="metric"><strong>${attempts.length}</strong><span>Попыток</span></div>
        <div class="metric"><strong>${avg}%</strong><span>Средний результат</span></div>
        <div class="metric"><strong>${best}%</strong><span>Лучший результат</span></div>
        <div class="metric"><strong>${totalAnswered}</strong><span>Вопросов в попытках</span></div>
        <div class="metric"><strong>${due}</strong><span>К повторению сегодня</span></div>
      </div>
      <h4>Последние попытки</h4>
      ${recent.length ? recent.map(x => `<div class="analytics-row"><span>${escHtml(x.testName || 'Тест')} · ${x.date ? new Date(x.date).toLocaleDateString('ru-RU') : 'дата не сохранена'}</span><b>${Number(x.percent || 0)}%</b></div>`).join('') : '<p class="muted">Пока нет завершённых попыток с подробной статистикой.</p>'}
      <h4>Вопросы, в которых чаще ошибаешься</h4>
      ${weak.length ? weak.map(x => `<div class="analytics-row"><span>${escHtml(x.test)} · вопрос ${x.number}</span><b>${x.count} ошибок</b></div>`).join('') : '<p class="muted">Ошибок пока нет — продолжай тренироваться.</p>'}
      <p class="muted">Подробные данные новых попыток сохраняются с этого обновления. Старые результаты сохранены и учитываются в графике.</p>`;
    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function hideAnalytics() { document.getElementById('analyticsCard').style.display = 'none'; }
function updateConnectionStatus() {
    const el = document.getElementById('connectionStatus');
    if (!el) return;
    const update = () => {
        el.textContent = navigator.onLine ? '● Онлайн — приложение готово к работе' : '● Офлайн — сохранённые тесты доступны';
        el.classList.toggle('offline', !navigator.onLine);
    };
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
}
function exportBackup() {
    const backup = backupService.createBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `testpro-backup-${new Date().toISOString().slice(0,10)}.json`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ─── Сессия ──────
function saveSession() {
    if (!list.length || index >= list.length) return;
    const session = { all, list, index, mistakes, exam, random, time, activeSectionId, customSession, attemptAnswers, attemptId: currentAttemptId };
    try { sessionRepository.save(session); }
    catch (error) { errorReporter.report(error, { context: 'Сохранение текущей попытки', code: 'TP-3001', userMessage: 'Не удалось сохранить прогресс текущего теста. Проверьте свободное место в браузере.' }); }
}
function loadSession() { return sessionRepository.load(); }
function clearSession() { sessionRepository.clear(); }

function restoreSession(session) {
    currentAttemptId = typeof session.attemptId === 'string' && session.attemptId ? session.attemptId : createAttemptId();
    isFinishing = false;
    all = session.all;
    list = session.list;
    index = session.index;
    quizRuntime.restore({ questions: list, index, examMode: session.exam, randomMode: session.random, remainingSeconds: session.time });
    mistakes = session.mistakes || [];
    attemptAnswers = session.attemptAnswers && typeof session.attemptAnswers === 'object' && !Array.isArray(session.attemptAnswers)
        ? Object.fromEntries(Object.entries(session.attemptAnswers).filter(([key, value]) => /^\d+$/.test(key) && typeof value === 'boolean' && Number(key) < list.length))
        : null;
    exam = session.exam;
    random = session.random;
    time = session.time;
    quizRuntime.setRemainingSeconds(time);
    activeSectionId = session.activeSectionId === null || session.activeSectionId === undefined ? null : session.activeSectionId;
    customSession = QuizSession.from(session.customSession);
    mistakesReviewMode = false;
    resetViewMode();
    let randBtn = document.getElementById("randomBtn");
    if (random) {
        randBtn.style.background = "#22c55e";
        randBtn.textContent = "Random ON";
    } else {
        randBtn.style.background = "#3b82f6";
        randBtn.textContent = "Random";
    }
    quizTimerController.stop();
    startTimer();
    show();
    document.getElementById("settingsPanel").style.display = "block";
    const currentName = storageService.getItem(CURRENT_TEST_KEY);
    const mainControls = document.getElementById('mainControls');
    if (mainControls) mainControls.style.display = customSession ? 'none' : 'flex';
    renderSectionSelector(customSession ? null : (currentName ? getLibrary()[currentName] : null));
    if (customSession) {
        const label = document.getElementById('currentTestLabel');
        label.textContent = `🧩 Сборный тест: ${customSession.name}`;
        label.style.display = 'block';
        document.getElementById('sectionSelector').style.display = 'none';
    }
}

function startTimer() {
    timerInt = quizTimerController.start(() => {
        try {
            time = quizRuntime.tick();
            if (time <= 0) {
                time = 0;
                timer.textContent = "⏱ 0s";
                quizTimerController.stop();
                timerInt = null;
                if (exam) {
                    finish();
                } else if (!answered) {
                    nextBtn.style.display = "block";
                }
            } else {
                timer.textContent = "⏱ " + time + "s";
            }
        } catch (error) {
            quizTimerController.stop();
            timerInt = null;
            errorReporter.report(error, { context: 'Работа таймера', code: 'TP-3001' });
        }
    });
}

// Парсер и декодирование TXT вынесены в js/parsers/TestParser.js.

function updateScoreAndAchievements(correct, total, percent) {
    const result = ProfileProgressService.calculate({
        correct, total, percent, totalScore, achievements
    });
    const previous = { totalScore, playerLevel, achievements: [...achievements] };
    try {
        storageService.setItem('totalScore', result.totalScore);
        storageService.setItem('achievements', JSON.stringify(result.achievements));
    } catch (error) {
        try { storageService.setItem('totalScore', previous.totalScore); } catch { /* best-effort rollback */ }
        try { storageService.setItem('achievements', JSON.stringify(previous.achievements)); } catch { /* best-effort rollback */ }
        throw error;
    }
    totalScore = result.totalScore;
    playerLevel = result.playerLevel;
    achievements = result.achievements;

    const achievementNames = {
        perfect_test: 'Идеальный тест (100%)',
        all_correct: 'Все ответы верны',
        score_100: 'Набрано 100 очков',
        score_500: 'Набрано 500 очков'
    };
    if (result.newAchievements.length) {
        showAlertModal('🏆 Новые достижения:\n' + result.newAchievements.map(id => achievementNames[id] || id).join('\n'));
    }
    renderProfile();
}

function openProfileWindow() {
    const overlay = document.getElementById('profileWindowOverlay');
    if (!overlay) return;
    renderProfile();
    overlay.style.display = 'flex';
    document.body.classList.add('profile-window-open');
    document.getElementById('profileCloseBtn')?.focus();
}

function closeProfileWindow() {
    const overlay = document.getElementById('profileWindowOverlay');
    if (!overlay) return;
    overlay.style.display = 'none';
    document.body.classList.remove('profile-window-open');
}

function clearAppCache() {
    showConfirmModal(
        'Очистить кэш приложения? Сохранённые тесты, ответы, достижения и статистика останутся нетронутыми. После очистки страница перезагрузится.',
        async () => {
            try {
                if ('caches' in window) {
                    const cacheNames = await window.caches.keys();
                    await Promise.all(cacheNames
                        .filter(name => name.startsWith('testpro-') && name !== 'testpro-pdfjs-v3')
                        .map(name => window.caches.delete(name)));
                }
                if ('serviceWorker' in navigator) {
                    const appScope = new URL('./', window.location.href).href;
                    const registrations = await navigator.serviceWorker.getRegistrations();
                    await Promise.all(registrations
                        .filter(registration => registration.scope === appScope)
                        .map(registration => registration.unregister()));
                }
                window.location.reload();
            } catch (error) {
                errorReporter.report(error, {
                    context: 'Очистка кэша приложения',
                    code: 'TP-4002',
                    userMessage: 'Не удалось полностью очистить кэш приложения. Ваши тесты и прогресс не затронуты.'
                });
            }
        },
        () => {}
    );
}

function renderProfile() {
    const info = document.getElementById('profileInfo');
    const listEl = document.getElementById('achievementsList');
    if (!info || !listEl) return;

    info.innerHTML = `⭐ Очки: ${totalScore} | Уровень: ${playerLevel}`;
    const achievementNames = {
        perfect_test: 'Идеальный тест',
        all_correct: 'Все ответы верны',
        score_100: '100 очков',
        score_500: '500 очков'
    };
    listEl.innerHTML = achievements.length
        ? achievements.map(a => `<span class="achievement">${escapeHtml(achievementNames[a] || a)}</span>`).join('')
        : 'Пока нет достижений';
}

// ══════ Редактор теста ══════
let allQuestionsForEdit = [];
let originalQuestionsForEdit = [];

function editTest() {
    const currentName = storageService.getItem(CURRENT_TEST_KEY);
    if (!currentName) return showAlertModal('Сначала выберите тест');
    const lib = getLibrary();
    const test = lib[currentName];
    if (!test) return showAlertModal('Тест не найден');

    try {
        allQuestionsForEdit = TestEditorService.cloneQuestions(test.questions);
        originalQuestionsForEdit = TestEditorService.cloneQuestions(test.questions);
    } catch (error) {
        showAlertModal("Не удалось открыть редактор: данные теста повреждены.");
        errorReporter.report(error, { context: 'Открытие редактора теста', code: 'TP-2401' });
        return;
    }
    resetViewMode();
    nextBtn.style.display = 'none';
    quizTimerController.stop();
    timerInt = null;
    qcount.textContent = '✏️ Редактирование: ' + currentName;
    bar.style.width = '0%';
    renderEditForm();
}

function renderEditForm() {
    let html = '<div style="max-height:70vh; overflow-y:auto;">';
    allQuestionsForEdit.forEach((q, idx) => {
        html += `
        <div class="editQuestionBlock" data-qindex="${idx}">
            <label>Вопрос №${q.number}</label>
            <textarea id="eq_text_${idx}" rows="2">${escHtml(q.text)}</textarea>
            <label>Варианты ответов:</label>
            <div id="eq_options_${idx}" class="options-container">
                ${q.options.map((opt, oi) => `
                    <div class="optionRow" data-oidx="${oi}">
                        <input type="text" value="${escHtml(opt)}" data-oidx="${oi}">
                        <button class="remove-option-btn" data-qidx="${idx}" data-oidx="${oi}" data-action="removeOptionInEditor" data-action-event="click" data-action-args="[${idx},${oi}]">✕</button>
                    </div>
                `).join('')}
            </div>
            <button class="add-option-btn" data-qidx="${idx}" data-action="addOptionInEditor" data-action-event="click" data-action-args="[${idx},0]" style="width:auto; margin-top:8px;">+ Добавить вариант</button>
            <label class="correctSelect">Правильный ответ:</label>
            <select id="eq_correct_${idx}" multiple size="${Math.min(Math.max(q.options.length, 2), 8)}" title="Можно выбрать несколько правильных вариантов">
                ${q.options.map((_, oi) => `<option value="${oi}" ${(getCorrectIndices(q) || []).includes(oi) ? 'selected' : ''}>${optionLabel(oi)}) ${oi+1}</option>`).join('')}
            </select>
            <small>Для нескольких правильных ответов удерживайте Ctrl (Windows) или Command (Mac). Если ключ неизвестен — оставьте всё невыбранным.</small>
            <button class="delete-question-btn" data-qidx="${idx}" data-action="deleteQuestionInEditor" data-action-event="click" data-action-args="[${idx}]" style="background: #ff4757; margin-top:12px;">🗑 Удалить вопрос</button>
        </div>
        `;
    });
    html += '</div>';
    html += '<button id="addNewQuestionBtn" data-action="addNewQuestion" data-action-event="click"  style="margin-bottom:8px;">➕ Добавить вопрос</button>';
    html += '<button id="saveEditBtn" data-action="saveEditedTest" data-action-event="click"  style="background: #22c55e;">💾 Сохранить тест</button>';
    html += '<button id="cancelEditBtn" data-action="reviewAll" data-action-event="click"  style="background: #666;">Отмена</button>';

    app.innerHTML = html;

;

    app.querySelectorAll('textarea, input[type="text"], select').forEach(el => {
        el.addEventListener('input', syncEditData);
        el.addEventListener('change', syncEditData);
    });
}

function syncEditData() {
    const blocks = document.querySelectorAll('.editQuestionBlock');
    blocks.forEach(block => {
        const idx = parseInt(block.dataset.qindex);
        const textEl = document.getElementById(`eq_text_${idx}`);
        if (textEl) allQuestionsForEdit[idx].text = textEl.value;
        const optionRows = block.querySelectorAll('.optionRow');
        const options = [];
        optionRows.forEach(row => {
            const input = row.querySelector('input');
            if (input) options.push(input.value);
        });
        allQuestionsForEdit[idx].options = options;
        const selectEl = document.getElementById(`eq_correct_${idx}`);
        if (selectEl) {
            const selected = [...selectEl.selectedOptions].map(option => Number(option.value));
            allQuestionsForEdit[idx].correct = selected.length > 1 ? selected : (selected.length === 1 ? selected[0] : null);
        }
    });
}

function removeOptionInEditor(qIdx, oIdx) {
    syncEditData();
    const q = allQuestionsForEdit[qIdx];
    if (!q || q.options.length <= 2) {
        showAlertModal('Должно быть минимум два варианта');
        return;
    }
    const oldCorrect = getCorrectIndices(q) || [];
    q.options.splice(oIdx, 1);
    const shifted = oldCorrect.filter(i => i !== oIdx).map(i => i > oIdx ? i - 1 : i);
    q.correct = shifted.length > 1 ? shifted : (shifted.length === 1 ? shifted[0] : null);
    updateQuestionBlock(qIdx);
}

function addOptionInEditor(qIdx) {
    syncEditData();
    const q = allQuestionsForEdit[qIdx];
    if (!q) return;
    q.options.push('');
    updateQuestionBlock(qIdx);
}

function updateQuestionBlock(qIdx) {
    const q = allQuestionsForEdit[qIdx];
    const block = document.querySelector(`.editQuestionBlock[data-qindex="${qIdx}"]`);
    if (!block) return;
    block.querySelector('label').textContent = `Вопрос №${q.number}`;
    const textarea = document.getElementById(`eq_text_${qIdx}`);
    if (textarea) textarea.value = q.text;
    const optionsContainer = document.getElementById(`eq_options_${qIdx}`);
    if (optionsContainer) {
        optionsContainer.innerHTML = q.options.map((opt, oi) => `
            <div class="optionRow" data-oidx="${oi}">
                <input type="text" value="${escHtml(opt)}" data-oidx="${oi}">
                <button class="remove-option-btn" data-qidx="${qIdx}" data-oidx="${oi}" data-action="removeOptionInEditor" data-action-event="click" data-action-args="[${qIdx},${oi}]">✕</button>
            </div>
        `).join('');
    }
    const selectEl = document.getElementById(`eq_correct_${qIdx}`);
    if (selectEl) {
        selectEl.multiple = true;
        selectEl.size = Math.min(Math.max(q.options.length, 2), 8);
        selectEl.innerHTML = q.options.map((_, oi) => `<option value="${oi}" ${(getCorrectIndices(q) || []).includes(oi) ? 'selected' : ''}>${optionLabel(oi)}) ${oi+1}</option>`).join('');
    }
    app.querySelectorAll('textarea, input[type="text"], select').forEach(el => {
        el.removeEventListener('input', syncEditData);
        el.addEventListener('input', syncEditData);
        el.removeEventListener('change', syncEditData);
        el.addEventListener('change', syncEditData);
    });
}

function addNewQuestion() {
    syncEditData();
    const maxNumber = allQuestionsForEdit.length > 0 
        ? Math.max(...allQuestionsForEdit.map(q => q.number)) 
        : 0;
    const newNumber = maxNumber + 1;
    allQuestionsForEdit.push({ number: newNumber, text: '', options: ['', ''], correct: 0, progressId: `new_${Date.now().toString(36)}_${allQuestionsForEdit.length}` });
    renderEditForm();
}

function saveEditedTest() {
    syncEditData();
    const currentName = storageService.getItem(CURRENT_TEST_KEY);
    if (!currentName) return showAlertModal('Не удалось определить редактируемый тест.');

    const errors = TestEditorService.validate(allQuestionsForEdit);
    if (errors.length) {
        showAlertModal('Не удалось сохранить тест:\n' + errors.slice(0, 8).join('\n') + (errors.length > 8 ? `\nИ ещё ошибок: ${errors.length - 8}` : ''));
        return;
    }

    const lib = getLibrary();
    if (!Object.hasOwn(lib, currentName) || !lib[currentName] || !Array.isArray(lib[currentName].questions)) {
        showAlertModal('Редактируемый тест больше не найден в библиотеке. Изменения не сохранены.');
        return;
    }
    if (JSON.stringify(lib[currentName].questions) !== JSON.stringify(originalQuestionsForEdit)) {
        showAlertModal('Этот тест изменился после открытия редактора. Закройте редактор и откройте тест заново, чтобы не перезаписать более новые изменения.');
        return;
    }

    let updatedQuestions;
    const transactionKeys = [LIB_KEY, FAVORITES_KEY, MISTAKES_LIST_KEY, MISTAKE_STATS_KEY, 'spacedReview'];
    const storageSnapshot = new Map(transactionKeys.map(key => [key, storageService.getItem(key)]));
    try {
        updatedQuestions = TestEditorService.cloneQuestions(allQuestionsForEdit);
        const reconciliation = QuestionProgressReconciliationService.reconcile(
            originalQuestionsForEdit, updatedQuestions
        );
        const updatedTest = { ...lib[currentName], questions: updatedQuestions };
        testRepository.save(currentName, updatedTest);
        migrateQuestionScopedData(currentName, reconciliation.numberMap);
        originalQuestionsForEdit = TestEditorService.cloneQuestions(updatedQuestions);
        allQuestionsForEdit = TestEditorService.cloneQuestions(updatedQuestions);
    } catch (error) {
        for (const [key, previousValue] of storageSnapshot) {
            try {
                if (previousValue === null) storageService.removeItem(key);
                else storageService.setItem(key, previousValue);
            } catch (rollbackError) {
                errorReporter.report(rollbackError, { context: `Откат сохранения редактора (${key})`, code: 'TP-2403' });
            }
        }
        errorReporter.report(error, { context: 'Сохранение теста в редакторе', code: 'TP-2402' });
        showAlertModal('Не удалось сохранить изменения. Предыдущие данные восстановлены, если хранилище осталось доступно.');
        return;
    }

    const savedTest = testRepository.get(currentName);
    if (storageService.getItem(CURRENT_TEST_KEY) === currentName && savedTest) {
        all = savedTest.questions;
        renderSectionSelector(savedTest);
    }
    renderTestList();
    showAlertModal('Тест сохранён!');
    reviewAll();
}

// ══════ Темы оформления ══════
function setTheme(theme) {
    storageService.setItem('appTheme', theme);
    if (theme === 'adaptive') applyAdaptiveTheme();
    else document.body.className = theme === 'purple' ? '' : 'theme-' + theme;
    updateThemeMetaColor(theme);
    document.getElementById('themeSelector').style.display = 'none';
    updateThemeButton();
}

function toggleThemeMenu() {
    const sel = document.getElementById('themeSelector');
    sel.style.display = sel.style.display === 'none' ? 'block' : 'none';
}

let adaptiveThemeListenerAdded = false;
function applyAdaptiveTheme() {
    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
    const light = media && media.matches;
    document.body.classList.remove('theme-night-study', 'theme-dachshund', 'theme-forest', 'theme-space', 'theme-retro', 'theme-light');
    document.body.classList.toggle('theme-light', !!light);
    updateThemeMetaColor('adaptive', !!light);
    if (media && !adaptiveThemeListenerAdded) {
        const onChange = () => applyAdaptiveTheme();
        if (media.addEventListener) media.addEventListener('change', onChange);
        else media.addListener?.(onChange);
        adaptiveThemeListenerAdded = true;
    }
}
function updateThemeMetaColor(theme, adaptiveIsLight = null) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const colors = {
        'night-study': '#171d1b', purple: '#111127', light: '#f3f6fb',
        dachshund: '#5c4033', forest: '#1b3a1b', space: '#0a0a2e', retro: '#2b2b2b'
    };
    const color = theme === 'adaptive'
        ? (adaptiveIsLight === null ? (window.matchMedia?.('(prefers-color-scheme: light)').matches ? '#f3f6fb' : '#111827') : (adaptiveIsLight ? '#f3f6fb' : '#111827'))
        : (colors[theme] || '#111827');
    meta.setAttribute('content', color);
}
function updateThemeButton() {
    const btn = document.getElementById('themeBtn');
    if (!btn) return;
    const current = storageService.getItem('appTheme') || 'adaptive';
    const emojis = { purple: '🟣', 'night-study': '🌙', light: '☀️', adaptive: '🌓', dachshund: '🌭', forest: '🌲', space: '🚀', retro: '📟' };
    btn.textContent = `${emojis[current] || '🎨'} Тема`;
}
function loadTheme() {
    const saved = storageService.getItem('appTheme') || 'adaptive';
    if (saved === 'adaptive') {
        applyAdaptiveTheme();
    } else document.body.className = saved === 'purple' ? '' : 'theme-' + saved;
    updateThemeMetaColor(saved);
    updateThemeButton();
}

// ─── Модальные окна (UI-компонент) ───
function showAlertModal(message) {
    modalController.showAlert(message);
}

function showConfirmModal(message, onConfirm, onCancel) {
    modalController.showConfirm(message, onConfirm, onCancel);
}

function showCategoryModal(currentCategory, callback) {
    modalController.showCategory(currentCategory, callback);
}

// ─── Проверка сессии при загрузке ───
function checkSessionAndContinue() {
    const saved = loadSession();
    if (saved) {
        showConfirmModal('У вас есть незавершённый тест. Продолжить?', () => {
            restoreSession(saved);
        }, () => {
            clearSession();
            loadCurrentTestIfAny();
        });
    } else {
        loadCurrentTestIfAny();
    }
}

function loadCurrentTestIfAny() {
    const currentName = storageService.getItem(CURRENT_TEST_KEY);
    if (currentName && getLibrary()[currentName]) {
        selectTest(currentName, false);
        loadMistakesFromStorage();
    }
}

// ══════ Ежедневные задания ══════
function readDailyGoals() {
    const raw = storageService.getItem(DAILY_GOALS_KEY);
    if (raw === null) return null;
    const value = parseStoredJson(raw, null);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
}

function initDailyGoals() {
    const today = getLocalDateKey();
    const raw = storageService.getItem(DAILY_GOALS_KEY);
    let goalsData = readDailyGoals();
    // Не перезаписываем повреждённое сохранение: пользовательские данные остаются доступными для диагностики.
    if (raw !== null && goalsData === null) {
        renderDailyGoals(null);
        return;
    }
    if (!goalsData || goalsData.date !== today) {
        goalsData = {
            date: today,
            goals: DAILY_GOALS_TEMPLATE.map(g => ({ ...g, progress: 0, completed: false }))
        };
        storageService.setItem(DAILY_GOALS_KEY, JSON.stringify(goalsData));
    }
    renderDailyGoals(goalsData);
}

function updateGoalProgress(goalId, increment = 1) {
    let goalsData = readDailyGoals();
    if (!goalsData) {
        if (storageService.getItem(DAILY_GOALS_KEY) !== null) return;
        initDailyGoals();
        goalsData = readDailyGoals();
    }
    if (!goalsData || !Array.isArray(goalsData.goals) || goalsData.date !== getLocalDateKey()) {
        initDailyGoals();
        goalsData = readDailyGoals();
    }
    if (!goalsData || !Array.isArray(goalsData.goals)) return;
    const goal = goalsData.goals.find(g => g.id === goalId);
    if (goal && !goal.completed) {
        goal.progress = Math.min(goal.progress + increment, goal.target);
        if (goal.progress >= goal.target) {
            goal.completed = true;
            totalScore += goal.reward;
            storageService.setItem('totalScore', totalScore);
            playerLevel = Math.floor(totalScore / 200) + 1;
            renderProfile();
            showAlertModal(`🎯 Задание выполнено: ${goal.description}\n+${goal.reward} очков`);
        }
        storageService.setItem(DAILY_GOALS_KEY, JSON.stringify(goalsData));
        renderDailyGoals(goalsData);
    }
}

function renderDailyGoals(goalsData) {
    const container = document.getElementById('dailyGoalsList');
    const card = document.getElementById('dailyGoalsCard');
    const section = document.getElementById('dailyGoalsSection');
    if (!container || !card || !section) return;
    if (!goalsData || !Array.isArray(goalsData.goals) || goalsData.date !== getLocalDateKey()) {
        section.style.display = 'none';
        card.style.display = 'none';
        return;
    }
    section.style.display = 'block';
    card.style.display = 'block';
    container.innerHTML = goalsData.goals.filter(goal => goal && typeof goal === 'object').map(goal => {
        const target = Number.isFinite(Number(goal.target)) && Number(goal.target) > 0 ? Number(goal.target) : 1;
        const progress = Number.isFinite(Number(goal.progress)) ? Math.max(0, Number(goal.progress)) : 0;
        const reward = Number.isFinite(Number(goal.reward)) ? Math.max(0, Number(goal.reward)) : 0;
        const progressPercent = Math.min(100, (progress / target) * 100);
        const completedClass = goal.completed === true ? 'completed' : '';
        return `<div class="daily-goal ${completedClass}">
            <div class="goal-info">
                <div class="goal-title">${escapeHtml(goal.description)} (${progress}/${target})</div>
                <div class="goal-progress-bar">
                    <div class="goal-progress-fill" style="width:${progressPercent}%"></div>
                </div>
            </div>
            <div class="goal-reward">+${reward}</div>
        </div>`;
    }).join('');
}

// ─── Миграция старых тестов без категории ───
function migrateLibrary() {
    const lib = getLibrary();
    let changed = false;
    for (let name in lib) {
        if (!lib[name].category) {
            lib[name].category = 'Без категории';
            changed = true;
        }
        if (!Array.isArray(lib[name].sections)) {
            lib[name].sections = [];
            changed = true;
        }
        if (ensureQuestionProgressIds(lib[name].questions || [])) changed = true;
    }
    if (changed) saveLibrary(lib);
}

// Composition root: feature-specific action maps are assembled here and wrapped once.
document.getElementById('customHeatmapFilter')?.addEventListener('change', renderCustomPoolInfo);

const actionDependencies = {
    showFileInput, openCustomBuilder, closeCustomBuilder, saveCustomPreset,
    runCustomPreset, loadCustomPresetIntoBuilder, deleteCustomPreset,
    start, toggleRandom, mistakesMode, favoritesMode, reviewAll, reviewMistakeStats,
    showAnalytics, reviewDueQuestions, showHeatmap, editTest, toggleThemeMenu, setTheme,
    next, exportBackup, importBackup: () => document.getElementById('backupFile')?.click(), hideAnalytics, clearStats, clearAllData, toggleFavorite,
    toggleMultiAnswer, checkMultiAnswer, ans, viewQuestionFromHeatmap,
    toggleFavoriteFromModal, addNewQuestion, saveEditedTest,
    getLibrary, showCategoryModal, changeTestCategory, showConfirmModal, deleteTestFromLibrary, selectTest,
    removeMistakeStat, reviewMistakeStatsAgain: reviewMistakeStats,
    getCurrentTestName: () => storageService.getItem(CURRENT_TEST_KEY), clearMistakeStatsForTest, showHeatmapAgain: showHeatmap,
    removeOptionInEditor, addOptionInEditor,
    deleteQuestionInEditor: qIdx => showConfirmModal('Удалить этот вопрос?', () => {
        syncEditData();
        allQuestionsForEdit.splice(Number(qIdx), 1);
        renderEditForm();
    })
};
const featureControllers = {
    library: new TestLibraryController(actionDependencies),
    quiz: new QuizController(actionDependencies),
    statistics: new StatisticsController(actionDependencies),
    favorites: new FavoritesController(actionDependencies),
    editor: new TestEditorController(actionDependencies)
};
const publicUiActions = {
    ...featureControllers.library.getActions(),
    ...featureControllers.quiz.getActions(),
    ...featureControllers.statistics.getActions(),
    ...featureControllers.favorites.getActions(),
    ...featureControllers.editor.getActions(),
    importBackup: actionDependencies.importBackup,
    clearAppCache,
    saveCustomPreset,
    openProfileWindow,
    closeProfileWindow
};
const wrappedPublicUiActions = uiActionController.createPublicActions(publicUiActions);
// Публичный API приложения остаётся доступен через window.TestPro.
const eventDelegationController = new EventDelegationController({
    root: document,
    actions: wrappedPublicUiActions,
    errorReporter
});
window.TestPro = Object.freeze({
    architectureVersion: '3.0',
    repositories: Object.freeze({ tests: testRepository, progress: progressRepository, customTests: customTestRepository, attempts: attemptHistoryRepository, attemptRewards: attemptRewardRepository, mistakeStats: mistakeStatisticsRepository, spacedReview: spacedReviewRepository, session: sessionRepository }),
    services: Object.freeze({ testEditor: TestEditorService, questionProgressReconciliation: QuestionProgressReconciliationService, customTestBuilder: CustomTestBuilderService, statistics: StatisticsService, progress: ProgressService, spacedReview: SpacedReviewService, profileProgress: ProfileProgressService, fileImport: fileImportService, backup: backupService, backupImport: backupImportController, restoreBackup: backup => backupService.restoreBackup(backup), parseBackup: text => backupService.parseBackupText(text), storageHealth: storageHealthService }),
    ui: Object.freeze({ actions: uiActionController, events: eventDelegationController, controllers: Object.freeze({ ...featureControllers, importer: importController, get quizView() { return quizViewController; } }) }),
    models: Object.freeze({ Question, Test, QuizSession }),
    runtime: Object.freeze({ quiz: quizRuntime, timer: quizTimerController })
});

