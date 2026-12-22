import { QuizAttemptController } from './QuizAttemptController.js';

/** Центральный координатор жизненного цикла прохождения теста.
 * Хранит состояние попытки и предоставляет безопасные операции для UI.
 * Не зависит от DOM, таймеров браузера или localStorage.
 */
export class QuizRuntimeController {
    constructor({ attemptController = new QuizAttemptController() } = {}) {
        this.attempt = attemptController;
        this.examMode = false;
        this.randomMode = false;
        this.answered = false;
        this.remainingSeconds = 0;
        this.selectedAnswers = new Set();
    }

    start(questions, { examMode = false, randomMode = false, secondsPerQuestion = 0 } = {}) {
        const current = this.attempt.start(questions);
        this.examMode = Boolean(examMode);
        this.randomMode = Boolean(randomMode);
        this.answered = false;
        this.selectedAnswers.clear();
        const seconds = Number(secondsPerQuestion);
        const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
        this.remainingSeconds = this.attempt.questions.length * safeSeconds;
        return current;
    }

    restore({ questions, index = 0, examMode = false, randomMode = false, answered = false, remainingSeconds = 0, selectedAnswers = [] } = {}) {
        const current = this.attempt.restore(questions, index);
        this.examMode = Boolean(examMode);
        this.randomMode = Boolean(randomMode);
        this.answered = Boolean(answered);
        const restoredSeconds = Number(remainingSeconds);
        this.remainingSeconds = Number.isFinite(restoredSeconds) ? Math.max(0, restoredSeconds) : 0;
        const optionCount = Array.isArray(this.currentQuestion?.options) ? this.currentQuestion.options.length : Infinity;
        this.selectedAnswers = new Set(Array.isArray(selectedAnswers)
            ? selectedAnswers.map(Number).filter(value => Number.isInteger(value) && value >= 0 && value < optionCount)
            : []);
        return current;
    }

    get questions() { return this.attempt.questions; }
    get index() { return this.attempt.index; }
    get currentQuestion() { return this.attempt.getCurrent(); }
    get isComplete() { return this.attempt.isComplete(); }

    selectAnswer(optionIndex) {
        if (this.answered || optionIndex === null || optionIndex === undefined || optionIndex === '' || !Number.isInteger(Number(optionIndex)) || Number(optionIndex) < 0) return false;
        const index = Number(optionIndex);
        const options = this.currentQuestion?.options;
        if (Array.isArray(options) && index >= options.length) return false;
        if (this.selectedAnswers.has(index)) this.selectedAnswers.delete(index);
        else this.selectedAnswers.add(index);
        return true;
    }

    clearSelectedAnswers() { this.selectedAnswers.clear(); }
    markAnswered() { this.answered = true; }

    advance() {
        this.answered = false;
        this.selectedAnswers.clear();
        return this.attempt.advance();
    }

    tick() {
        if (this.remainingSeconds <= 0) return 0;
        this.remainingSeconds -= 1;
        return this.remainingSeconds;
    }

    setRemainingSeconds(value) { const seconds = Number(value); this.remainingSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0; }
    setExamMode(value) { this.examMode = Boolean(value); }
    setRandomMode(value) { this.randomMode = Boolean(value); }

    snapshot() {
        return {
            questions: [...this.questions], index: this.index,
            examMode: this.examMode, randomMode: this.randomMode,
            answered: this.answered, remainingSeconds: this.remainingSeconds,
            selectedAnswers: [...this.selectedAnswers]
        };
    }

    reset() {
        this.attempt.reset();
        this.examMode = false;
        this.randomMode = false;
        this.answered = false;
        this.remainingSeconds = 0;
        this.selectedAnswers.clear();
    }
}
