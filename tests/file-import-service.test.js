import test from 'node:test';
import assert from 'node:assert/strict';
import { FileImportService } from '../js/services/FileImportService.js';

function makeFile(name, text) {
    return { name, async arrayBuffer() { return new TextEncoder().encode(text).buffer; } };
}

test('imports UTF-8 TXT using the shared text decoder', async () => {
    const service = new FileImportService({ windowRef: {}, documentRef: {} });
    assert.equal(await service.extractTextFromFile(makeFile('sample.txt', '1. Вопрос\nа) Ответ\nПравильный ответ:а')), '1. Вопрос\nа) Ответ\nПравильный ответ:а');
});

test('rejects unsupported extensions before reading file bytes', async () => {
    let read = false;
    const service = new FileImportService({ windowRef: {}, documentRef: {} });
    await assert.rejects(() => service.extractTextFromFile({ name: 'sample.rtf', async arrayBuffer() { read = true; return new ArrayBuffer(0); } }), /TXT, DOCX и PDF/);
    assert.equal(read, false);
});

test('rejects missing file input with a readable error', async () => {
    const service = new FileImportService({ windowRef: {}, documentRef: {} });
    await assert.rejects(() => service.extractTextFromFile(null), /прочитать выбранный файл/);
});

test('rejects oversized files before reading their contents', async () => {
    let read = false;
    const service = new FileImportService({ windowRef: {}, documentRef: {}, maxFileBytes: 8 });
    await assert.rejects(
        () => service.extractTextFromFile({ name: 'large.txt', size: 9, async arrayBuffer() { read = true; return new ArrayBuffer(9); } }),
        /Файл слишком большой.*максимальный размер — 8 Б/i
    );
    assert.equal(read, false);
});

test('checks actual byte length when a File-like object has no size metadata', async () => {
    const service = new FileImportService({ windowRef: {}, documentRef: {}, maxFileBytes: 4 });
    await assert.rejects(
        () => service.extractTextFromFile({ name: 'large.txt', async arrayBuffer() { return new ArrayBuffer(5); } }),
        /Файл слишком большой/i
    );
});

test('accepts files at the configured size limit', async () => {
    const service = new FileImportService({ windowRef: {}, documentRef: {}, maxFileBytes: 4 });
    assert.equal(await service.extractTextFromFile({ name: 'small.txt', size: 4, async arrayBuffer() { return new TextEncoder().encode('test').buffer; } }), 'test');
});

test('rejects a DOCX whose declared uncompressed document exceeds the safe limit', async () => {
    const name = new TextEncoder().encode('word/document.xml');
    const centralSize = 46 + name.length;
    const bytes = new Uint8Array(centralSize + 22);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, 0x02014b50, true);
    view.setUint16(10, 0, true); // stored entry
    view.setUint32(20, 1, true); // compressed size
    view.setUint32(24, 100, true); // uncompressed size
    view.setUint16(28, name.length, true);
    bytes.set(name, 46);
    const eocd = centralSize;
    view.setUint32(eocd, 0x06054b50, true);
    view.setUint16(eocd + 8, 1, true);
    view.setUint16(eocd + 10, 1, true);
    view.setUint32(eocd + 16, 0, true);
    const service = new FileImportService({ windowRef: {}, documentRef: {}, maxDocxUncompressedBytes: 10 });
    await assert.rejects(() => service.extractDocxText(bytes.buffer), /DOCX слишком большой/i);
});
