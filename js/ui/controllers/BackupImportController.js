/** Управляет безопасным импортом резервной копии без привязки к конкретному DOM. */
export class BackupImportController {
    constructor({ backupService, confirm, onPreview = () => {}, onRestored = () => {}, onError = () => {}, maxBytes = 20 * 1024 * 1024 } = {}) {
        if (!backupService || typeof backupService.parseBackupText !== 'function' || typeof backupService.restoreBackup !== 'function') {
            throw new Error('BackupImportController: требуется backupService');
        }
        if (typeof confirm !== 'function') throw new Error('BackupImportController: требуется функция подтверждения');
        this.backupService = backupService;
        this.confirm = confirm;
        this.onPreview = onPreview;
        this.onRestored = onRestored;
        this.onError = onError;
        this.maxBytes = maxBytes;
        this.busy = false;
    }

    async processFile(file) {
        if (this.busy) return { status: 'busy' };
        if (!file) return { status: 'empty' };
        if (file.name && !/\.json$/i.test(file.name)) return this.fail(new TypeError('Для восстановления выберите JSON-файл резервной копии.'));
        if (Number.isFinite(file.size) && file.size > this.maxBytes) return this.fail(new RangeError(`Файл слишком большой. Максимальный размер — ${Math.round(this.maxBytes / 1024 / 1024)} МБ.`));
        if (typeof file.text !== 'function') return this.fail(new TypeError('Браузер не поддерживает чтение выбранного файла.'));

        this.busy = true;
        try {
            const text = await file.text();
            const backup = this.backupService.parseBackupText(text);
            const keys = Object.keys(backup.data);
            const preview = Object.freeze({
                app: backup.app,
                version: backup.version ?? 'старая версия',
                exportedAt: backup.exportedAt || null,
                restored: keys.length,
                keys: [...keys]
            });
            this.onPreview(preview);
            const accepted = await this.confirm(preview);
            if (!accepted) return { status: 'cancelled', preview };
            const result = this.backupService.restoreBackup(backup);
            const completed = { ...result, preview };
            this.onRestored(completed);
            return { status: 'restored', ...completed };
        } catch (error) {
            this.onError(error);
            return { status: 'error', error };
        } finally {
            this.busy = false;
        }
    }

    fail(error) {
        this.onError(error);
        return { status: 'error', error };
    }
}
