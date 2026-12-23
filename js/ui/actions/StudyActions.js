/** Действия прохождения тестов. */
export function createQuizActions({ start, toggleRandom, mistakesMode, favoritesMode, reviewAll, next, toggleMultiAnswer, checkMultiAnswer, ans }) {
    return { start, toggleRandom, mistakesMode, favoritesMode, reviewAll, next, toggleMultiAnswer, checkMultiAnswer, ans };
}

/** Действия статистики, истории ошибок и повторения. */
export function createStatisticsActions({ reviewMistakeStats, showAnalytics, reviewDueQuestions, showHeatmap, hideAnalytics, clearStats, clearAllData, viewQuestionFromHeatmap, removeMistakeStat, reviewMistakeStatsAgain, getCurrentTestName, clearMistakeStatsForTest, showHeatmapAgain, showConfirmModal }) {
    return {
        reviewMistakeStats, showAnalytics, reviewDueQuestions, showHeatmap, hideAnalytics,
        clearStats, clearAllData, viewQuestionFromHeatmap,
        deleteMistake: (event, testName, qNumber) => {
            event?.stopPropagation?.();
            removeMistakeStat(testName, Number(qNumber));
            reviewMistakeStatsAgain();
        },
        resetHeatmap: () => showConfirmModal('Сбросить всю статистику ошибок для этого теста?', () => {
            clearMistakeStatsForTest(getCurrentTestName());
            showHeatmapAgain();
        })
    };
}

/** Действия избранного. */
export function createFavoritesActions({ toggleFavorite, toggleFavoriteFromModal }) {
    return {
        toggleFavorite,
        toggleFavoriteFromModal: (event, testName, qNumber, starElement) => toggleFavoriteFromModal(testName, qNumber, starElement)
    };
}

/** Совместимый агрегатор: сохраняет прежний публичный набор действий. */
export function createStudyActions(dependencies) {
    return {
        ...createQuizActions(dependencies),
        ...createStatisticsActions(dependencies),
        ...createFavoritesActions(dependencies)
    };
}
