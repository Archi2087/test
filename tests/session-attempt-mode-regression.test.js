import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

function getFunctionBody(name) {
    const start = source.indexOf(`function ${name}(`);
    assert.notEqual(start, -1, `Функция ${name} должна существовать`);
    const next = source.indexOf('\nfunction ', start + 1);
    return source.slice(start, next === -1 ? source.length : next);
}

for (const name of ['favoritesMode', 'mistakesMode', 'reviewDueQuestions']) {
    test(`${name} creates a fresh attempt ID before saving its session`, () => {
        const body = getFunctionBody(name);
        const idPosition = body.indexOf('currentAttemptId = createAttemptId()');
        const savePosition = body.indexOf('saveSession()');
        assert.notEqual(idPosition, -1, 'Новый режим должен создавать attemptId');
        assert.notEqual(savePosition, -1, 'Режим должен сохранять состояние сессии');
        assert.ok(idPosition < savePosition, 'attemptId должен быть создан до saveSession');
        assert.ok(body.indexOf('isFinishing = false') > idPosition, 'Новая попытка должна сбрасывать флаг завершения');
    });
}
