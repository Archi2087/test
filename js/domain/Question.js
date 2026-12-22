/** Доменная модель вопроса и правила проверки ответа. */
export class Question {
    constructor(data = {}) {
        this.data = data;
    }

    getCorrectIndices() {
        return Question.getCorrectIndices(this.data);
    }

    isCorrect(selectedIndices) {
        return Question.isCorrect(this.data, selectedIndices);
    }

    static getCorrectIndices(question) {
        if (!question || question.correct === null || question.correct === undefined || question.correct === '') {
            return null;
        }

        const raw = Array.isArray(question.correct) ? question.correct : [question.correct];
        const optionsCount = Array.isArray(question.options) ? question.options.length : 0;
        const values = [...new Set(raw
            .map(Number)
            .filter(value => Number.isInteger(value) && value >= 0 && value < optionsCount))];

        return values.length ? values.sort((a, b) => a - b) : null;
    }

    static isCorrect(question, selectedIndices) {
        const correct = Question.getCorrectIndices(question);
        if (!correct) return false;

        const selected = [...new Set((selectedIndices || []).map(Number))]
            .filter(Number.isInteger)
            .sort((a, b) => a - b);

        return correct.length === selected.length && correct.every((value, index) => value === selected[index]);
    }
}
