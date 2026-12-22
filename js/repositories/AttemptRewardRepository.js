/** Персистентный реестр начислений: не сбрасывается при очистке графика попыток. */
export class AttemptRewardRepository {
    constructor(storage, key = 'rewardedAttempts', limit = 1000) {
        this.storage = storage;
        this.key = key;
        this.limit = limit;
    }

    getAll() {
        const value = this.storage.getJSON(this.key, []);
        return Array.isArray(value) ? value.filter(id => typeof id === 'string' && id.length > 0).slice(-this.limit) : [];
    }

    has(attemptId) {
        return typeof attemptId === 'string' && this.getAll().includes(attemptId);
    }

    /** Возвращает true только тому вызову, который впервые зарегистрировал начисление. */
    claim(attemptId) {
        if (typeof attemptId !== 'string' || !attemptId.trim()) return false;
        const ids = this.getAll();
        if (ids.includes(attemptId)) return false;
        ids.push(attemptId);
        this.storage.setJSON(this.key, ids.slice(-this.limit));
        return true;
    }

    release(attemptId) {
        if (typeof attemptId !== 'string' || !attemptId) return false;
        const ids = this.getAll();
        const next = ids.filter(id => id !== attemptId);
        if (next.length === ids.length) return false;
        this.storage.setJSON(this.key, next);
        return true;
    }

    clear() { this.storage.removeItem(this.key); }
}
