/** Единая точка регистрации ошибок с понятным кодом для пользователя и разработчика. */
export class ErrorReporter {
    constructor({ showError, logger = console, appVersion = 'OOP Stage 4' } = {}) {
        this.showError = showError || (() => {});
        this.logger = logger;
        this.appVersion = appVersion;
        this.sequence = 0;
        this.lastSignature = '';
        this.lastAt = 0;
    }

    report(error, { context = 'Неизвестная операция', code = null, userMessage = 'Произошла непредвиденная ошибка.' } = {}) {
        const err = error instanceof Error ? error : new Error(String(error ?? 'Неизвестная ошибка'));
        const signature = `${context}:${err.message}`;
        const now = Date.now();
        if (signature === this.lastSignature && now - this.lastAt < 1200) return null;
        this.lastSignature = signature;
        this.lastAt = now;
        this.sequence++;
        const errorCode = code || `TP-${String(this.sequence).padStart(4, '0')}`;
        const details = [
            `Код ошибки: ${errorCode}`,
            `Контекст: ${context}`,
            `Сообщение: ${err.message}`,
            `Версия приложения: ${this.appVersion}`,
            `Время: ${new Date().toISOString()}`,
            `Страница: ${typeof location !== 'undefined' ? location.href : 'недоступно'}`,
            `Стек: ${err.stack || 'не предоставлен'}`
        ].join('\n');
        this.logger.error(`[${errorCode}] ${context}`, err);
        this.showError({ code: errorCode, message: userMessage, details });
        return errorCode;
    }
}
