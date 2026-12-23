import test from 'node:test';
import assert from 'node:assert/strict';
import { EventDelegationController } from '../js/ui/EventDelegationController.js';

class FakeRoot {
    constructor() { this.listeners = {}; }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    removeEventListener(type) { delete this.listeners[type]; }
    contains() { return true; }
}
function target(dataset) {
    const element = { dataset }; element.closest = () => element; return element;
}

test('delegated action receives parsed arguments', () => {
    const root = new FakeRoot(); let received;
    const controller = new EventDelegationController({ root, actions: { choose: value => { received = value; } } });
    root.listeners.click({ target: target({ action: 'choose', actionEvent: 'click', actionArgs: '["section-a"]' }) });
    assert.equal(received, 'section-a');
    controller.destroy();
    assert.equal(root.listeners.click, undefined);
});

test('delegated action can receive the original event and element', () => {
    const root = new FakeRoot(); let received;
    const element = target({ action: 'favorite', actionEvent: 'click', actionEventArg: 'true', actionElementArg: 'true' });
    const event = { target: element };
    const controller = new EventDelegationController({ root, actions: { favorite: (...args) => { received = args; } } });
    root.listeners.click(event);
    assert.equal(received[0], event);
    assert.equal(received[1], element);
    controller.destroy();
});

test('unknown delegated action is reported', () => {
    const root = new FakeRoot(); const reports = [];
    const controller = new EventDelegationController({ root, errorReporter: { report: (...args) => reports.push(args) } });
    root.listeners.click({ target: target({ action: 'missing', actionEvent: 'click' }) });
    assert.equal(reports.length, 1);
    assert.equal(reports[0][1].code, 'TP-3010');
    controller.destroy();
});

test('tablet touch pointerup activates the Next button and suppresses the duplicate synthetic click', () => {
    const root = new FakeRoot(); let calls = 0; let prevented = 0;
    const element = target({ id: 'nextBtn', action: 'next', actionEvent: 'click' });
    const controller = new EventDelegationController({ root, actions: { next: () => { calls += 1; } } });
    root.listeners.pointerup({
        target: element, pointerType: 'touch',
        preventDefault: () => { prevented += 1; }
    });
    root.listeners.click({ target: element, preventDefault: () => { prevented += 1; } });
    assert.equal(calls, 1);
    assert.equal(prevented, 2);
    controller.destroy();
    assert.equal(root.listeners.pointerup, undefined);
});
