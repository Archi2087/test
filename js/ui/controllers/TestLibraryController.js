import { createLibraryActions } from '../actions/LibraryActions.js';

/** Контроллер пользовательских сценариев библиотеки тестов. */
export class TestLibraryController {
    constructor(dependencies = {}) { this.actions = createLibraryActions(dependencies); }
    getActions() { return { ...this.actions }; }
}
