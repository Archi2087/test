import test from 'node:test';
import assert from 'node:assert/strict';
import { QuizTimerController } from '../js/services/QuizTimerController.js';

test('starts a single interval and stops a previous one before restarting', () => {
    const started = [];
    const cleared = [];
    const timer = new QuizTimerController({
        setIntervalFn: (callback, ms) => { const handle = { callback, ms, id: started.length + 1 }; started.push(handle); return handle; },
        clearIntervalFn: handle => cleared.push(handle)
    });
    const first = timer.start(() => {}, 500);
    const second = timer.start(() => {}, 1000);
    assert.equal(started.length, 2);
    assert.deepEqual(cleared, [first]);
    assert.equal(second.ms, 1000);
    assert.equal(timer.isRunning, true);
    timer.stop();
    assert.deepEqual(cleared, [first, second]);
    assert.equal(timer.isRunning, false);
});

test('rejects a missing callback', () => {
    const timer = new QuizTimerController({ setIntervalFn: () => 1, clearIntervalFn: () => {} });
    assert.throws(() => timer.start(null), /callback onTick/);
});


test('uses the global Window-like receiver for native timer functions', () => {
    const originalSetInterval = globalThis.setInterval;
    const originalClearInterval = globalThis.clearInterval;
    const calls = [];
    try {
        globalThis.setInterval = function (callback, ms) {
            assert.equal(this, globalThis, 'setInterval must be called with the global receiver');
            const handle = { callback, ms };
            calls.push(['set', handle]);
            return handle;
        };
        globalThis.clearInterval = function (handle) {
            assert.equal(this, globalThis, 'clearInterval must be called with the global receiver');
            calls.push(['clear', handle]);
        };

        const timer = new QuizTimerController();
        const handle = timer.start(() => {}, 1000);
        assert.equal(timer.isRunning, true);
        timer.stop();
        assert.deepEqual(calls.map(([kind]) => kind), ['set', 'clear']);
        assert.equal(calls[0][1], handle);
        assert.equal(calls[1][1], handle);
        assert.equal(timer.isRunning, false);
    } finally {
        globalThis.setInterval = originalSetInterval;
        globalThis.clearInterval = originalClearInterval;
    }
});

test('does not leave a timer running when the interval callback is invalid', () => {
    const timer = new QuizTimerController({ setIntervalFn: () => { throw new Error('native timer failure'); } });
    assert.throws(() => timer.start(() => {}), /native timer failure/);
    assert.equal(timer.isRunning, false);
});


test('uses an explicitly supplied Window object as receiver for native timer methods', () => {
    const calls = [];
    const fakeWindow = {
        setInterval(callback, ms) {
            assert.equal(this, fakeWindow);
            const handle = { callback, ms };
            calls.push(['set', handle]);
            return handle;
        },
        clearInterval(handle) {
            assert.equal(this, fakeWindow);
            calls.push(['clear', handle]);
        }
    };
    const timer = new QuizTimerController({ windowRef: fakeWindow });
    const handle = timer.start(() => {}, 250);
    timer.stop();
    assert.deepEqual(calls, [['set', handle], ['clear', handle]]);
});

test('can restart repeatedly without leaking a previous interval', () => {
    const started = [];
    const cleared = [];
    const timer = new QuizTimerController({
        setIntervalFn: () => ({ id: started.length + 1 }),
        clearIntervalFn: handle => cleared.push(handle)
    });
    for (let i = 0; i < 10; i++) started.push(timer.start(() => {}, 1000));
    timer.stop();
    assert.equal(cleared.length, 10);
    assert.equal(timer.isRunning, false);
});
