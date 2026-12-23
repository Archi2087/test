/** Хранение активной сессии с проверкой структуры и совместимостью со старым форматом. */
export class SessionRepository {
    constructor(storage, key = 'testSession') { this.storage = storage; this.key = key; }
    getValidationErrors(value) {
        const errors = [];
        if (!value || typeof value !== 'object' || Array.isArray(value)) return ['session: ожидается объект'];
        if (!Array.isArray(value.all)) errors.push(`all: ожидался массив, получено ${value.all === null ? 'null' : typeof value.all}`);
        if (!Array.isArray(value.list)) errors.push(`list: ожидался массив, получено ${value.list === null ? 'null' : typeof value.list}`);
        if (Array.isArray(value.list)) {
            if (!Number.isInteger(value.index)) errors.push(`index: ожидалось целое число, получено ${String(value.index)}`);
            else if (value.index < 0 || value.index >= value.list.length) errors.push(`index: ${value.index} вне диапазона 0..${Math.max(-1, value.list.length - 1)}`);
            if (!value.list.length) errors.push('list: список вопросов пуст');
            value.list.forEach((question, index) => {
                if (!question || typeof question !== 'object' || Array.isArray(question)) errors.push(`list[${index}]: ожидался объект вопроса`);
                else if (typeof question.text !== 'string') errors.push(`list[${index}].text: ожидалась строка, получено ${question.text === null ? 'null' : typeof question.text}`);
            });
        }
        if (value.attemptId !== undefined && (typeof value.attemptId !== 'string' || !value.attemptId.trim())) errors.push('attemptId: ожидалась непустая строка');
        return errors;
    }
    validate(value) { return this.getValidationErrors(value).length === 0; }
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
        const errors = this.getValidationErrors(session);
        if (errors.length) throw new TypeError(`Некорректная структура активной сессии: ${errors.join('; ')}.`);
        this.storage.setJSON(this.key, session);
        return session;
    }
    clear() { this.storage.removeItem(this.key); }
}
