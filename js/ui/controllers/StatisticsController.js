import { createStatisticsActions } from '../actions/StudyActions.js';

/** Контроллер статистики, аналитики и работы над ошибками. */
export class StatisticsController {
    constructor(dependencies = {}) { this.actions = createStatisticsActions(dependencies); }
    getActions() { return { ...this.actions }; }
}
