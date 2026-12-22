/** Действия библиотеки тестов. Все зависимости передаются из composition root. */
export function createLibraryActions({ showFileInput, openCustomBuilder, closeCustomBuilder, saveCustomPreset, runCustomPreset, loadCustomPresetIntoBuilder, deleteCustomPreset, selectTest, getLibrary, showCategoryModal, changeTestCategory, showConfirmModal, deleteTestFromLibrary }) {
    return {
        showFileInput, openCustomBuilder, closeCustomBuilder,
        runCustomPreset, loadCustomPresetIntoBuilder, deleteCustomPreset,
        editTestCategory: (event, testName) => {
            event?.stopPropagation?.();
            const currentCat = getLibrary()[testName]?.category || 'Без категории';
            showCategoryModal(currentCat, newCat => changeTestCategory(testName, newCat));
        },
        selectTestFromLibrary: name => selectTest(name, true),
        deleteTestFromLibrary: name => showConfirmModal('Удалить тест «' + name + '»?', () => deleteTestFromLibrary(name))
    };
}
