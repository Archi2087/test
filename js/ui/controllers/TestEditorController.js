import { createEditorActions } from '../actions/EditorActions.js';

/** Контроллер редактирования тестов и пользовательских настроек. */
export class TestEditorController {
    constructor(dependencies = {}) { this.actions = createEditorActions(dependencies); }
    getActions() { return { ...this.actions }; }
}
