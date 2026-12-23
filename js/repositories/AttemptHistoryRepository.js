/** История обычных попыток. Сохраняет совместимость со старыми числовыми записями hist. */
export class AttemptHistoryRepository {
    constructor(storage, key = 'hist', limit = 200) {
        this.storage = storage;
        this.key = key;
        this.limit = limit;
    }

    getAll() {
        const value = this.storage.getJSON(this.key, []);
        return Array.isArray(value) ? value : [];
    }

    saveAll(items) {
        this.storage.setJSON(this.key, (Array.isArray(items) ? items : []).slice(-this.limit));
    }

    add(percent, details = {}, date = new Date().toISOString()) {
        const items = this.getAll();
        const numericPercent = Number(percent);
        const safePercent = Number.isFinite(numericPercent) ? Math.min(100, Math.max(0, numericPercent)) : 0;
        const safeDetails = details && typeof details === 'object' && !Array.isArray(details) ? details : {};
        // Поля результата задаются последними: метаданные не могут подменить процент или дату.
        const record = { ...safeDetails, percent: safePercent, date: typeof date === 'string' ? date : new Date().toISOString() };
        items.push(record);
        this.saveAll(items);
        return record;
    }

    /** Добавляет попытку ровно один раз. Старые записи без attemptId не затрагиваются. */
    addOnce(attemptId, percent, details = {}, date = new Date().toISOString()) {
        if (typeof attemptId !== 'string' || !attemptId.trim()) {
            return { added: false, record: null, reason: 'invalid-id' };
        }
        const items = this.getAll();
        const existing = items.find(item => item && typeof item === 'object' && item.attemptId === attemptId);
        if (existing) return { added: false, record: existing, reason: 'duplicate' };
        const numericPercent = Number(percent);
        const safePercent = Number.isFinite(numericPercent) ? Math.min(100, Math.max(0, numericPercent)) : 0;
        const safeDetails = details && typeof details === 'object' && !Array.isArray(details) ? details : {};
        const record = { ...safeDetails, attemptId, percent: safePercent, date: typeof date === 'string' ? date : new Date().toISOString() };
        items.push(record);
        this.saveAll(items);
        return { added: true, record, reason: 'created' };
    }

    hasAttempt(attemptId) {
        if (typeof attemptId !== 'string' || !attemptId) return false;
        return this.getAll().some(item => item && typeof item === 'object' && item.attemptId === attemptId);
    }

    clear() {
        this.storage.removeItem(this.key);
    }
}
