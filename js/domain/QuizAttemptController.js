/** Управляет жизненным циклом текущей попытки: набором вопросов и позицией. */
export class QuizAttemptController {
    constructor() {
        this.questions = [];
        this.index = 0;
        this.startedAt = null;
    }

    start(questions) {
        if (!Array.isArray(questions) || questions.length === 0) {
            throw new Error('Нельзя начать попытку без вопросов.');
        }
        this.questions = [...questions];
        this.index = 0;
        this.startedAt = new Date().toISOString();
        return this.getCurrent();
    }

    restore(questions, index = 0) {
        if (!Array.isArray(questions)) throw new Error('Повреждён список вопросов сохранённой попытки.');
        this.questions = [...questions];
        this.index = Math.max(0, Math.min(Number(index) || 0, this.questions.length));
        if (this.questions.length) this.startedAt = this.startedAt || new Date().toISOString();
        return this.getCurrent();
    }

    getCurrent() {
        return this.questions[this.index] || null;
    }

    advance() {
        if (this.index < this.questions.length) this.index++;
        return this.getCurrent();
    }

    isComplete() {
        return this.index >= this.questions.length;
    }

    reset() {
        this.questions = [];
        this.index = 0;
        this.startedAt = null;
    }
}
