import test from 'node:test';
import assert from 'node:assert/strict';
import { ErrorReporter } from '../js/infrastructure/ErrorReporter.js';

test('reports a stable developer code and technical details', () => {
    let shown;
    const logged = [];
    const reporter = new ErrorReporter({ showError: value => shown = value, logger: { error: (...args) => logged.push(args) } });
    const code = reporter.report(new Error('Broken'), { context: 'Test context', code: 'TP-1234', userMessage: 'Try again' });
    assert.equal(code, 'TP-1234');
    assert.equal(shown.code, 'TP-1234');
    assert.match(shown.details, /Test context/);
    assert.match(shown.details, /Broken/);
    assert.equal(logged.length, 1);
});

test('generates a code when caller did not provide one', () => {
    let shown;
    const reporter = new ErrorReporter({ showError: value => shown = value, logger: { error() {} } });
    assert.equal(reporter.report('Oops'), 'TP-0001');
    assert.equal(shown.code, 'TP-0001');
});
