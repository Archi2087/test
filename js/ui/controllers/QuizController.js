import { createQuizActions } from '../actions/StudyActions.js';

/** Контроллер сценариев прохождения и повторения тестов. */
export class QuizController {
    constructor(dependencies = {}) { this.actions = createQuizActions(dependencies); }
    getActions() { return { ...this.actions }; }
}
