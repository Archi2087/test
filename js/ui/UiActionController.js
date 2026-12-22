/** Центральная точка вызова действий интерфейса с единообразной диагностикой. */
export class UiActionController {
    constructor({ errorReporter, logger = console } = {}) {
        if (!errorReporter) throw new Error('UiActionController: требуется errorReporter');
        this.errorReporter = errorReporter;
        this.logger = logger;
    }

    wrap(actionName, handler, { code = 'TP-3001', userMessage = 'Не удалось выполнить это действие. Попробуйте ещё раз.' } = {}) {
        if (typeof handler !== 'function') throw new Error(`UiActionController: действие «${actionName}» не является функцией`);
        return (...args) => {
            try {
                const result = handler(...args);
                if (result && typeof result.then === 'function') {
                    return result.catch(error => {
                        this.errorReporter.report(error, { context: `Действие интерфейса: ${actionName}`, code, userMessage });
                        return undefined;
                    });
                }
                return result;
            } catch (error) {
                this.errorReporter.report(error, { context: `Действие интерфейса: ${actionName}`, code, userMessage });
                return undefined;
            }
        };
    }

    createPublicActions(actions) {
        return Object.fromEntries(Object.entries(actions).map(([name, handler], index) => [
            name,
            this.wrap(name, handler, { code: `TP-${String(3001 + index).padStart(4, '0')}` })
        ]));
    }
}
