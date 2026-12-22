/** Хранение активной сессии с проверкой структуры и совместимостью со старым форматом. */
export class SessionRepository {
    constructor(storage, key = 'testSession') { this.storage = storage; this.key = key; }
    validate(value) {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
        if (!Array.isArray(value.all) || !Array.isArray(value.list)) return false;
        if (!Number.isInteger(value.index) || value.index < 0 || value.index >= value.list.length) return false;
        if (value.attemptId !== undefined && (typeof value.attemptId !== 'string' || !value.attemptId.trim())) return false;
        if (!value.list.every(q => q && typeof q === 'object' && typeof q.text === 'string')) return false;
        return true;
    }
    load() {
        const raw = this.storage.getItem(this.key);
        if (!raw) return null;
        try {
            const value = JSON.parse(raw);
            if (this.validate(value)) return value;
            return null;
        } catch { return null; }
    }
    save(session) {
        if (!this.validate(session)) throw new TypeError('Некорректная структура активной сессии.');
        this.storage.setJSON(this.key, session);
        return session;
    }
    clear() { this.storage.removeItem(this.key); }
}
