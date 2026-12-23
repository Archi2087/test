import { Test } from '../domain/Test.js';

/** Чистая бизнес-логика формирования пула и случайной выборки сборного теста. */
export class CustomTestBuilderService {
    static getSectionChoices(testData) {
        return new Test(testData).getSectionChoices();
    }

    static getHeatmapCategory(errorCount, maxErrors) {
        const count = Number.isFinite(Number(errorCount)) && Number(errorCount) > 0 ? Number(errorCount) : 0;
        const maximum = Number.isFinite(Number(maxErrors)) && Number(maxErrors) > 0 ? Number(maxErrors) : 0;
        if (maximum === 0 || count === 0) return 'green';
        const ratio = count / maximum;
        if (ratio <= 1 / 3) return 'green';
        if (ratio <= 2 / 3) return 'yellow';
        return 'red';
    }

    static matchesHeatmapFilter(category, filter = 'all') {
        if (filter === 'nonGreen') return category !== 'green';
        if (filter === 'yellow' || filter === 'red' || filter === 'green') return category === filter;
        return true;
    }

    static buildPool(library, selection, getQuestionProgressId, options = {}) {
        const pool = [];
        const mistakeStats = options.mistakeStats && typeof options.mistakeStats === 'object' ? options.mistakeStats : {};
        const heatmapFilter = options.heatmapFilter || 'all';

        Object.entries(selection || {}).forEach(([testName, state]) => {
            const testData = library?.[testName];
            if (!testData || !Array.isArray(testData.questions)) return;

            const test = new Test(testData);
            const testMistakes = mistakeStats[testName] && typeof mistakeStats[testName] === 'object' ? mistakeStats[testName] : {};
            const maxErrors = test.questions.reduce((maximum, item) => {
                const value = Number(testMistakes[String(item?.number)] || 0);
                return Number.isFinite(value) && value > maximum ? value : maximum;
            }, 0);
            const choices = test.getSectionChoices();
            const knownIds = new Set(choices
                .filter(choice => choice.id !== '__unassigned__')
                .map(choice => choice.id));
            const selectedIds = new Set(state?.all
                ? choices.map(choice => choice.id)
                : (Array.isArray(state?.sectionIds) ? state.sectionIds : []).map(String));

            test.questions.forEach((question, questionIndex) => {
                if (!question || typeof question !== 'object' || Array.isArray(question) || typeof question.text !== 'string') return;
                if (!state?.all) {
                    const sectionId = question.sectionId === null || question.sectionId === undefined || question.sectionId === ''
                        ? null
                        : String(question.sectionId);
                    const belongsToSelectedSection = sectionId !== null
                        ? selectedIds.has(sectionId)
                        : selectedIds.has('__unassigned__');
                    const belongsToUnknownSection = sectionId && !knownIds.has(sectionId)
                        && selectedIds.has('__unassigned__');
                    if (!belongsToSelectedSection && !belongsToUnknownSection) return;
                }

                if (!Array.isArray(question.options) || question.options.length === 0) return;
                const errorCount = testMistakes[String(question.number)] || 0;
                const heatmapCategory = CustomTestBuilderService.getHeatmapCategory(errorCount, maxErrors);
                if (!CustomTestBuilderService.matchesHeatmapFilter(heatmapCategory, heatmapFilter)) return;

                const copy = { ...question, options: [...question.options] };
                if (Array.isArray(question.correct)) copy.correct = [...question.correct];
                copy._heatmapCategory = heatmapCategory;
                copy._mistakeCount = Number(errorCount) || 0;
                copy._sourceTestName = testName;
                copy._sourceQuestionKey = getQuestionProgressId(question, questionIndex);
                copy._customQuestionId = `${encodeURIComponent(testName)}::${copy._sourceQuestionKey}`;
                pool.push(copy);
            });
        });

        return pool;
    }

    static selectRandom(pool, count, shuffle) {
        if (!Array.isArray(pool)) throw new TypeError('Ожидался массив вопросов.');
        if (!Number.isInteger(count) || count < 1) throw new RangeError('Количество вопросов должно быть положительным целым числом.');
        if (count > pool.length) throw new RangeError(`Запрошено ${count} вопросов, доступно ${pool.length}.`);
        if (typeof shuffle !== 'function') throw new TypeError('Не передана функция перемешивания.');
        return shuffle([...pool]).slice(0, count);
    }
}
