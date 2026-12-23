/** Операции над накопленным прогрессом без зависимости от интерфейса. */
export class ProgressService {
    static markCorrect(repository, testName, questionId, updatedAt = new Date().toISOString()) {
        if (!repository || testName === null || testName === undefined || testName === ''
            || questionId === null || questionId === undefined || questionId === '') return false;
        const progress = repository.getAll();
        const hasTest = Object.prototype.hasOwnProperty.call(progress, testName);
        const existing = hasTest && progress[testName] && typeof progress[testName] === 'object'
            ? progress[testName] : {};
        const solved = new Set(Array.isArray(existing.correctQuestionIds) ? existing.correctQuestionIds : []);
        if (solved.has(questionId)) return false;
        solved.add(questionId);
        const record = { ...existing, correctQuestionIds: [...solved], updatedAt };
        Object.defineProperty(progress, testName, { value: record, enumerable: true, configurable: true, writable: true });
        repository.saveAll(progress);
        return true;
    }
}
