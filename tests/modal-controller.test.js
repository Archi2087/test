import test from 'node:test';
import assert from 'node:assert/strict';
import { ModalController } from '../js/ui/ModalController.js';

function createElement() {
    return { textContent: '', innerHTML: '', value: '', style: {}, onclick: null };
}

function createDocument() {
    const elements = new Map([
        ['modal-message', createElement()],
        ['modal-extra', createElement()],
        ['modal-ok', createElement()],
        ['modal-cancel', createElement()],
        ['modal-overlay', createElement()],
        ['categoryInput', createElement()]
    ]);
    return { getElementById: id => elements.get(id) || null, elements };
}

test('ModalController confirms and cancels exactly once and closes the modal', () => {
    const doc = createDocument();
    const controller = new ModalController({ documentRef: doc });
    let confirmed = 0;
    let cancelled = 0;

    controller.showConfirm('Продолжить?', () => confirmed++, () => cancelled++);
    assert.equal(doc.elements.get('modal-overlay').style.display, 'flex');
    doc.elements.get('modal-ok').onclick();
    assert.equal(confirmed, 1);
    assert.equal(cancelled, 0);
    assert.equal(doc.elements.get('modal-overlay').style.display, 'none');

    controller.showConfirm('Продолжить?', () => confirmed++, () => cancelled++);
    doc.elements.get('modal-cancel').onclick();
    assert.equal(confirmed, 1);
    assert.equal(cancelled, 1);
});

test('ModalController escapes category names and returns entered category', () => {
    const doc = createDocument();
    doc.elements.get('categoryInput').value = 'Новая категория';
    const controller = new ModalController({
        documentRef: doc,
        getCategories: () => ['A&B'],
        escapeHtml: value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    });
    let result = null;
    controller.showCategory('Тест "1"', value => { result = value; });
    assert.match(doc.elements.get('modal-extra').innerHTML, /A&amp;B/);
    assert.match(doc.elements.get('modal-extra').innerHTML, /Тест &quot;1&quot;/);
    doc.elements.get('modal-ok').onclick();
    assert.equal(result, 'Новая категория');
});
