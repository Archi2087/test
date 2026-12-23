/** Делегирует действия интерфейса от document, включая элементы, созданные динамически. */
export class EventDelegationController {
    constructor({ root = document, actions = {}, errorReporter } = {}) {
        if (!root || typeof root.addEventListener !== 'function') throw new Error('EventDelegationController: требуется корневой DOM-элемент');
        this.root = root;
        this.actions = actions;
        this.errorReporter = errorReporter;
        this.lastTouchNextAt = 0;
        this.handleClick = this.handleClick.bind(this);
        this.handleChange = this.handleChange.bind(this);
        this.handlePointerUp = this.handlePointerUp.bind(this);
        root.addEventListener('click', this.handleClick);
        // На некоторых планшетах sticky-кнопка получает pointerup, но синтетический
        // click теряется из-за прокрутки/перерисовки после показа кнопки.
        root.addEventListener('pointerup', this.handlePointerUp, { passive: false });
        root.addEventListener('change', this.handleChange);
    }

    register(name, handler) {
        if (typeof handler !== 'function') throw new Error(`EventDelegationController: некорректное действие «${name}»`);
        this.actions[name] = handler;
    }

    dispatch(event, eventType) {
        const target = event.target?.closest?.(`[data-action][data-action-event="${eventType}"]`);
        if (!target || !this.root.contains(target)) return;
        const name = target.dataset.action;
        const action = this.actions[name];
        if (typeof action !== 'function') {
            this.errorReporter?.report(new Error(`Неизвестное действие интерфейса: ${name}`), {
                context: 'Делегирование события интерфейса', code: 'TP-3010',
                userMessage: 'Эта команда интерфейса недоступна. Обновите страницу.'
            });
            return;
        }
        let args = [];
        if (target.dataset.actionArgs) {
            try { args = JSON.parse(target.dataset.actionArgs); }
            catch (error) {
                this.errorReporter?.report(error, { context: `Параметры действия «${name}»`, code: 'TP-3011' });
                return;
            }
        }
        if (!Array.isArray(args)) args = [args];
        if (target.dataset.actionEventArg === 'true') args.unshift(event);
        if (target.dataset.actionElementArg === 'true') args.push(target);
        action(...args);
    }

    handleClick(event) {
        const target = event.target?.closest?.('#nextBtn');
        // Не выполняем действие второй раз, если оно уже обработано на pointerup.
        if (target && Date.now() - this.lastTouchNextAt < 800) {
            event.preventDefault?.();
            return;
        }
        this.dispatch(event, 'click');
    }

    handlePointerUp(event) {
        if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
        const target = event.target?.closest?.('#nextBtn[data-action][data-action-event=\"click\"]');
        if (!target || !this.root.contains(target)) return;
        const action = this.actions[target.dataset.action];
        if (typeof action !== 'function') return;
        event.preventDefault?.();
        this.lastTouchNextAt = Date.now();
        action();
    }

    handleChange(event) { this.dispatch(event, 'change'); }

    destroy() {
        this.root.removeEventListener('click', this.handleClick);
        this.root.removeEventListener('pointerup', this.handlePointerUp);
        this.root.removeEventListener('change', this.handleChange);
    }
}
