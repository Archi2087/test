/** Репозиторий прогресса. Формат ключа testProgress не меняется. */
export class ProgressRepository {
    constructor(storage, key = 'testProgress') {
        this.storage = storage;
        this.key = key;
    }

    getAll() {
        const value = this.storage.getJSON(this.key, {});
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    }

    saveAll(progress) {
        this.storage.setJSON(this.key, progress && typeof progress === 'object' ? progress : {});
    }

    getStats(testName, test, sectionId = null, getCorrectIndices, getQuestionProgressId) {
        const sourceQuestions = Array.isArray(test?.questions) ? test.questions : [];
        const questions = sourceQuestions
            .map((question, index) => question && typeof question === 'object' && !Array.isArray(question)
                ? ({ question, id: getQuestionProgressId(question, index) })
                : null)
            .filter(Boolean)
            .filter(item => sectionId === null || sectionId === undefined
                || (item.question.sectionId !== null && item.question.sectionId !== undefined
                    && String(item.question.sectionId) === String(sectionId)));
        const gradeable = questions.filter(item => getCorrectIndices(item.question) !== null);
        const allProgress = this.getAll();
        const record = Object.prototype.hasOwnProperty.call(allProgress, testName) ? allProgress[testName] : null;
        const solvedIds = new Set(Array.isArray(record?.correctQuestionIds) ? record.correctQuestionIds : []);
        const solved = gradeable.filter(item => solvedIds.has(item.id)).length;
        const total = gradeable.length;
        return { solved, total, percent: total ? Math.round(solved / total * 1000) / 10 : 0 };
    }

    clearTest(testName) {
        const progress = this.getAll();
        delete progress[testName];
        this.saveAll(progress);
    }
}
