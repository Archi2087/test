/** Адаптер браузерного интервала. Само время и правила завершения принадлежат переданным callbacks. */
export class QuizTimerController {
    constructor({
        // Явно используем Window, а не сохраняем Web API как голые ссылки.
        // Это важно для браузеров, где нативные методы проверяют receiver.
        windowRef = globalThis.window ?? globalThis,
        setIntervalFn = (...args) => windowRef.setInterval(...args),
        clearIntervalFn = (...args) => windowRef.clearInterval(...args)
    } = {}) {
        this.setIntervalFn = setIntervalFn;
        this.clearIntervalFn = clearIntervalFn;
        this.handle = null;
    }

    start(onTick, intervalMs = 1000) {
        this.stop();
        if (typeof onTick !== 'function') throw new TypeError('Для таймера необходим callback onTick.');
        this.handle = this.setIntervalFn(onTick, intervalMs);
        return this.handle;
    }

    stop() {
        if (this.handle !== null) this.clearIntervalFn(this.handle);
        this.handle = null;
    }

    get isRunning() { return this.handle !== null; }
}
