/** Экспорт и безопасное восстановление резервной копии Test Pro. */
export class BackupService {
    static ALLOWED_KEYS = Object.freeze([
        'testLibrary', 'currentTest', 'favorites', 'mistakesList', 'mistakeStats',
        'testProgress', 'customTestPresets', 'customTestHistory', 'hist',
        'spacedReview', 'totalScore', 'achievements', 'dailyGoals', 'rewardedAttempts'
    ]);
    constructor(storage, { appName = 'Test Pro', version = 6 } = {}) {
        this.storage = storage; this.appName = appName; this.version = version;
    }
    createBackup(date = new Date()) {
        const data = {};
        for (const key of BackupService.ALLOWED_KEYS) {
            const value = this.storage.getItem(key);
            if (value !== null) data[key] = value;
        }
        return { app: this.appName, version: this.version, exportedAt: date.toISOString(), data };
    }
    validateBackup(backup) {
        if (!backup || typeof backup !== 'object' || Array.isArray(backup)) throw new TypeError('Файл резервной копии имеет неверную структуру.');
        if (backup.app !== this.appName || !backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) throw new TypeError('Это не резервная копия Test Pro.');
        const entries = Object.entries(backup.data);
        if (!entries.length) throw new TypeError('В резервной копии нет данных.');
        const unknown = entries.map(([key]) => key).filter(key => !BackupService.ALLOWED_KEYS.includes(key));
        if (unknown.length) throw new TypeError(`В резервной копии обнаружены неизвестные поля: ${unknown.join(', ')}.`);
        for (const [key, value] of entries) {
            if (typeof value !== 'string') throw new TypeError(`Некорректное значение поля «${key}».`);
            if (key !== 'currentTest' && key !== 'totalScore') {
                try { JSON.parse(value); } catch { throw new TypeError(`Повреждены данные поля «${key}».`); }
            }
        }
        return true;
    }
    restoreBackup(backup) {
        this.validateBackup(backup);
        const before = new Map(BackupService.ALLOWED_KEYS.map(key => [key, this.storage.getItem(key)]));
        try {
            for (const [key, value] of Object.entries(backup.data)) this.storage.setItem(key, value);
        } catch (error) {
            for (const [key, value] of before) {
                try { value === null ? this.storage.removeItem(key) : this.storage.setItem(key, value); } catch { /* best-effort rollback */ }
            }
            throw new Error(`Не удалось восстановить резервную копию. Предыдущие данные восстановлены, если хранилище это позволило. Причина: ${error.message}`);
        }
        return { restored: Object.keys(backup.data).length, keys: Object.keys(backup.data) };
    }
    parseBackupText(text) {
        if (typeof text !== 'string' || !text.trim()) throw new TypeError('Файл резервной копии пуст.');
        let backup;
        try { backup = JSON.parse(text); } catch { throw new SyntaxError('Файл резервной копии не является корректным JSON.'); }
        this.validateBackup(backup);
        return backup;
    }
}
