import { createFavoritesActions } from '../actions/StudyActions.js';

/** Контроллер избранных вопросов. */
export class FavoritesController {
    constructor(dependencies = {}) { this.actions = createFavoritesActions(dependencies); }
    getActions() { return { ...this.actions }; }
}
