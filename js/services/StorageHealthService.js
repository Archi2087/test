/** Недиагностирующая и недеструктивная проверка сохранённых JSON-данных. */
export class StorageHealthService {
    constructor(storage, keys = []) { this.storage = storage; this.keys = [...new Set(keys)]; }
    inspect() {
        const issues = [];
        for (const key of this.keys) {
            const raw = this.storage.getItem(key);
            if (raw === null) continue;
            try { JSON.parse(raw); }
            catch { issues.push({ key, type: 'invalid-json', message: `Данные «${key}» повреждены или имеют неподдерживаемый формат.` }); }
        }
        return { checked: this.keys.length, issues, healthy: issues.length === 0 };
    }
}
