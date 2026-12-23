/** Хранилище расписания интервального повторения; ключи и формат записей не меняются. */
export class SpacedReviewRepository {
    constructor(storage, key = 'spacedReview') {
        this.storage = storage;
        this.key = key;
    }

    getAll() {
        const value = this.storage.getJSON(this.key, {});
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    }

    saveAll(schedule) {
        this.storage.setJSON(this.key, schedule && typeof schedule === 'object' && !Array.isArray(schedule) ? schedule : {});
    }

    clearTest(testName) {
        if (!testName) return 0;
        const schedule = this.getAll();
        const prefix = `${testName}::`;
        let removed = 0;
        for (const key of Object.keys(schedule)) {
            // Удаляем только точное имя теста, а не тесты с похожим префиксом.
            if (key.startsWith(prefix)) {
                delete schedule[key];
                removed++;
            }
        }
        if (removed) this.saveAll(schedule);
        return removed;
    }

    save(testName, questionNumber, item) {
        if (!testName) return;
        const schedule = this.getAll();
        schedule[`${testName}::${questionNumber}`] = item;
        this.saveAll(schedule);
        return item;
    }
}
