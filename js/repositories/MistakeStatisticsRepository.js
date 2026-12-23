/** Накопительная статистика ошибок с прежней формой { testName: { questionNumber: count } }. */
export class MistakeStatisticsRepository {
    constructor(storage, key = 'mistakeStats') { this.storage = storage; this.key = key; }

    getAll() {
        const value = this.storage.getJSON(this.key, {});
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    }

    saveAll(value) {
        this.storage.setJSON(this.key, value && typeof value === 'object' && !Array.isArray(value) ? value : {});
    }

    increment(testName, questionNumber) {
        if (testName === null || testName === undefined || testName === '' || questionNumber === null || questionNumber === undefined || questionNumber === '') return 0;
        const stats = this.getAll();
        const existing = Object.prototype.hasOwnProperty.call(stats, testName) && stats[testName] && typeof stats[testName] === 'object' && !Array.isArray(stats[testName])
            ? stats[testName] : {};
        const key = String(questionNumber);
        const current = Object.prototype.hasOwnProperty.call(existing, key) ? Number(existing[key]) : 0;
        const nextCount = (Number.isFinite(current) && current > 0 ? Math.floor(current) : 0) + 1;
        const record = { ...existing };
        Object.defineProperty(record, key, { value: nextCount, enumerable: true, configurable: true, writable: true });
        Object.defineProperty(stats, testName, { value: record, enumerable: true, configurable: true, writable: true });
        this.saveAll(stats);
        return nextCount;
    }

    removeQuestion(testName, questionNumber) {
        const stats = this.getAll();
        if (!Object.prototype.hasOwnProperty.call(stats, testName) || !stats[testName] || typeof stats[testName] !== 'object') return;
        delete stats[testName][String(questionNumber)];
        if (Object.keys(stats[testName]).length === 0) delete stats[testName];
        this.saveAll(stats);
    }

    clearTest(testName) {
        const stats = this.getAll();
        if (Object.prototype.hasOwnProperty.call(stats, testName)) delete stats[testName];
        this.saveAll(stats);
    }
}
