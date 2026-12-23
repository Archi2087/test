/** Хранение пользовательских сборных наборов и истории их попыток. */
export class CustomTestRepository {
    constructor(storage, presetsKey = 'customTestPresets', historyKey = 'customTestHistory') {
        this.storage = storage;
        this.presetsKey = presetsKey;
        this.historyKey = historyKey;
    }

    getPresets() {
        const value = this.storage.getJSON(this.presetsKey, []);
        return Array.isArray(value) ? value : [];
    }

    savePresets(items) {
        this.storage.setJSON(this.presetsKey, Array.isArray(items) ? items : []);
    }

    getHistory() {
        const value = this.storage.getJSON(this.historyKey, []);
        return Array.isArray(value) ? value : [];
    }

    saveHistory(items) {
        this.storage.setJSON(this.historyKey, (Array.isArray(items) ? items : []).slice(-300));
    }
}
