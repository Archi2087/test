import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { StorageService } from '../js/infrastructure/StorageService.js';
import { TestRepository } from '../js/repositories/TestRepository.js';
import { SpacedReviewRepository } from '../js/repositories/SpacedReviewRepository.js';
import { MemoryStorage } from './helpers.js';

test('TestRepository stores special object-property names as ordinary test names', () => {
    const storage = new StorageService(new MemoryStorage());
    const repository = new TestRepository(storage);
    const payload = { name: '__proto__', questions: [{ number: 1, text: 'Тест', options: ['A'], correct: 0 }] };

    repository.save('__proto__', payload);
    repository.save('constructor', { name: 'constructor', questions: [] });

    const library = repository.getAll();
    assert.equal(Object.getPrototypeOf(library), Object.prototype);
    assert.equal(Object.hasOwn(library, '__proto__'), true);
    assert.equal(repository.get('__proto__').questions[0].text, 'Тест');
    assert.equal(repository.get('constructor').name, 'constructor');
    assert.equal(repository.get('toString'), null);

    repository.delete('__proto__');
    assert.equal(repository.get('__proto__'), null);
    assert.equal(repository.get('constructor').name, 'constructor');
});

test('TestRepository safely reads a legacy JSON library containing an own __proto__ key', () => {
    const memory = new MemoryStorage();
    memory.setItem('testLibrary', '{"__proto__":{"name":"legacy","questions":[]},"Обычный":{"name":"Обычный","questions":[]}}');
    const repository = new TestRepository(new StorageService(memory));

    assert.equal(Object.getPrototypeOf(repository.getAll()), Object.prototype);
    assert.equal(repository.get('__proto__').name, 'legacy');
    repository.save('Новый', { name: 'Новый', questions: [] });
    assert.equal(repository.get('__proto__').name, 'legacy');
});

test('SpacedReviewRepository clears only records belonging to the exact deleted test', () => {
    const storage = new StorageService(new MemoryStorage());
    const repository = new SpacedReviewRepository(storage);
    repository.saveAll({
        'Анатомия::1': { testName: 'Анатомия', questionNumber: 1 },
        'Анатомия::2': { testName: 'Анатомия', questionNumber: 2 },
        'Анатомия сердца::1': { testName: 'Анатомия сердца', questionNumber: 1 },
        'Биохимия::1': { testName: 'Биохимия', questionNumber: 1 }
    });

    assert.equal(repository.clearTest('Анатомия'), 2);
    assert.deepEqual(Object.keys(repository.getAll()).sort(), ['Анатомия сердца::1', 'Биохимия::1']);
    assert.equal(repository.clearTest('Анатомия'), 0);
});

test('deleting a library test also clears its spaced-review records', () => {
    const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
    const deleteStart = app.indexOf('function deleteTestFromLibrary(name)');
    const deleteEnd = app.indexOf('\nfunction getCategories()', deleteStart);
    assert.notEqual(deleteStart, -1);
    assert.notEqual(deleteEnd, -1);
    const body = app.slice(deleteStart, deleteEnd);
    assert.match(body, /clearTestProgress\(name\)/);
    assert.match(body, /spacedReviewRepository\.clearTest\(name\)/);
});
