/** Репозиторий библиотеки тестов. Сохраняет прежний формат ключа testLibrary. */
export class TestRepository {
    constructor(storage, key = 'testLibrary') {
        this.storage = storage;
        this.key = key;
    }

    getAll() {
        const value = this.storage.getJSON(this.key, {});
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    }

    get(name) {
        const library = this.getAll();
        return Object.hasOwn(library, name) ? library[name] : null;
    }

    saveAll(library) {
        this.storage.setJSON(this.key, library && typeof library === 'object' ? library : {});
    }

    save(name, test) {
        const library = this.getAll();
        // Имена файлов могут совпадать со специальными свойствами Object.prototype.
        // defineProperty создаёт обычное собственное поле даже для имени __proto__.
        Object.defineProperty(library, String(name), {
            value: test, enumerable: true, configurable: true, writable: true
        });
        this.saveAll(library);
        return test;
    }

    delete(name) {
        const library = this.getAll();
        delete library[name];
        this.saveAll(library);
        return library;
    }
}
