/** Состояние одной попытки сборного теста. Все поля сериализуются в JSON. */
export class QuizSession {
    constructor({ presetId, name, count, sources = [], results = {}, startedAt = new Date().toISOString() } = {}) {
        this.presetId = presetId || null;
        this.name = name || 'Сборный тест';
        this.count = Number(count) || 0;
        this.sources = Array.isArray(sources) ? [...sources] : [];
        this.results = results && typeof results === 'object' && !Array.isArray(results) ? { ...results } : {};
        this.startedAt = startedAt;
    }

    recordAnswer(questionId, isCorrect) {
        if (questionId === null || questionId === undefined || questionId === '') return;
        Object.defineProperty(this.results, String(questionId), { value: Boolean(isCorrect), enumerable: true, configurable: true, writable: true });
    }

    getResult(questions, getCorrectIndices) {
        const gradeable = (questions || []).filter(question => getCorrectIndices(question) !== null);
        let correct = 0;
        let unanswered = 0;

        for (const question of gradeable) {
            const key = question._customQuestionId;
            if (key === null || key === undefined || key === '' || !Object.prototype.hasOwnProperty.call(this.results, String(key))) {
                unanswered++;
            } else if (this.results[String(key)] === true) {
                correct++;
            }
        }

        return {
            correct,
            total: gradeable.length,
            skipped: (questions || []).length - gradeable.length,
            unanswered
        };
    }

    static from(value) {
        return value ? new QuizSession(value) : null;
    }
}
