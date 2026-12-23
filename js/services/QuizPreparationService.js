/** Подготовка набора вопросов для обычной попытки тестирования. */
export class QuizPreparationService {
    static buildQuestionPool(questions, {
        sectionId = null,
        range = null,
        random = false,
        count = 0,
        shuffle = items => items,
        shuffleAnswers = () => {}
    } = {}) {
        // Work on detached question objects: random answer shuffling must never mutate
        // the canonical questions stored in the user's test library.
        let pool = (Array.isArray(questions) ? questions : [])
            .filter(question => question && Array.isArray(question.options) && question.options.length > 0)
            .map(question => ({
                ...question,
                options: [...question.options],
                ...(Array.isArray(question.correct) ? { correct: [...question.correct] } : {})
            }));

        if (sectionId !== null && sectionId !== undefined) {
            const selectedId = String(sectionId);
            if (selectedId === '__unassigned__') {
                pool = pool.filter(question => question.sectionId === null || question.sectionId === undefined || question.sectionId === '');
            } else {
                pool = pool.filter(question => question.sectionId !== null
                    && question.sectionId !== undefined
                    && String(question.sectionId) === selectedId);
            }
        }
        if (range) pool = pool.filter(question => question.number >= range.min && question.number <= range.max);

        if (random) {
            pool = shuffle(pool);
            pool.forEach(question => shuffleAnswers(question));
        }

        if (Number.isInteger(count) && count > 0 && count < pool.length) pool = pool.slice(0, count);
        return pool;
    }
}
