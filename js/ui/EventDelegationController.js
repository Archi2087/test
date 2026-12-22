/** Делегирует действия интерфейса от document, включая элементы, созданные динамически. */
export class EventDelegationController {
    constructor({ root = document, actions = {}, errorReporter } = {}) {
        if (!root || typeof root.addEventListener !== 'function') throw new Error('EventDelegationController: требуется корневой DOM-элемент');
        this.root = root;
        this.actions = actions;
        this.errorReporter = errorReporter;
        this.handleClick = this.handleClick.bind(this);
        this.handleChange = this.handleChange.bind(this);
        root.addEventListener('click', this.handleClick);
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

    handleClick(event) { this.dispatch(event, 'click'); }
    handleChange(event) { this.dispatch(event, 'change'); }

    destroy() {
        this.root.removeEventListener('click', this.handleClick);
        this.root.removeEventListener('change', this.handleChange);
    }
}
