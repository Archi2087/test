/** Действия редактора тестов и оформления. */
export function createEditorActions({ editTest, toggleThemeMenu, setTheme, exportBackup, addNewQuestion, saveEditedTest, removeOptionInEditor, addOptionInEditor, deleteQuestionInEditor }) {
    return {
        editTest, toggleThemeMenu, setTheme, exportBackup, addNewQuestion, saveEditedTest,
        removeOptionInEditor: (qIdx, oIdx) => removeOptionInEditor(Number(qIdx), Number(oIdx)),
        addOptionInEditor: (qIdx, oIdx) => addOptionInEditor(Number(qIdx), Number(oIdx)),
        deleteQuestionInEditor: qIdx => deleteQuestionInEditor(Number(qIdx))
    };
}
