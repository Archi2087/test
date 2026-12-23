import test from 'node:test';
import assert from 'node:assert/strict';
import { UiActionController } from '../js/ui/UiActionController.js';

function setup() {
    const reports = [];
    const controller = new UiActionController({ errorReporter: { report: (...args) => reports.push(args) } });
    return { controller, reports };
}

test('wrapped action preserves return value and arguments', () => {
    const { controller, reports } = setup();
    const action = controller.wrap('sample', (a, b) => a + b);
    assert.equal(action(2, 3), 5);
    assert.equal(reports.length, 0);
});

test('synchronous action errors are reported and do not escape', () => {
    const { controller, reports } = setup();
    const action = controller.wrap('save', () => { throw new Error('storage failed'); }, { code: 'TP-3333' });
    assert.equal(action(), undefined);
    assert.equal(reports.length, 1);
    assert.equal(reports[0][1].context, 'Действие интерфейса: save');
    assert.equal(reports[0][1].code, 'TP-3333');
});

test('asynchronous action errors are reported and handled', async () => {
    const { controller, reports } = setup();
    const action = controller.wrap('import', async () => { throw new Error('parse failed'); });
    assert.equal(await action(), undefined);
    assert.equal(reports.length, 1);
});

test('public actions are wrapped with stable individual codes', () => {
    const { controller, reports } = setup();
    const actions = controller.createPublicActions({ first: () => { throw Error('a'); }, second: () => { throw Error('b'); } });
    actions.first(); actions.second();
    assert.equal(reports[0][1].code, 'TP-3001');
    assert.equal(reports[1][1].code, 'TP-3002');
});
