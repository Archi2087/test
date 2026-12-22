import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { FileImportService } from '../js/services/FileImportService.js';
import { parseTestText } from '../js/parsers/TestParser.js';
import { QuizPreparationService } from '../js/services/QuizPreparationService.js';
import { QuizRuntimeController } from '../js/domain/QuizRuntimeController.js';
import { AnswerGradingService } from '../js/services/AnswerGradingService.js';
import { QuizResultService } from '../js/services/QuizResultService.js';
import { Question } from '../js/domain/Question.js';
import { SessionRepository } from '../js/repositories/SessionRepository.js';
import { MemoryStorage } from './helpers.js';

function zipSingleFile(name, source, method = 8) {
    const nameBytes = Buffer.from(name);
    const sourceBytes = Buffer.from(source);
    const compressed = method === 8 ? deflateRawSync(sourceBytes) : sourceBytes;
    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(sourceBytes.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    nameBytes.copy(local, 30);

    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(sourceBytes.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    nameBytes.copy(central, 46);

    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(1, 8);
    eocd.writeUInt16LE(1, 10);
    eocd.writeUInt32LE(central.length, 12);
    eocd.writeUInt32LE(local.length + compressed.length, 16);
    return Buffer.concat([local, compressed, central, eocd]);
}

class TinyXmlParser {
    parseFromString(xml) {
        const paragraphs = [...xml.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)].map(([, body]) => ({
            getElementsByTagName(tag) {
                if (tag !== 'w:t') return [];
                return [...body.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(([, text]) => ({ textContent: text.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>') }));
            }
        }));
        return {
            querySelector: () => null,
            getElementsByTagName: tag => tag === 'w:p' ? paragraphs : []
        };
    }
}

function toArrayBuffer(bytes) {
    const buffer = Buffer.from(bytes);
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

function fakeFile(name, bytes) {
    return { name, async arrayBuffer() { return toArrayBuffer(bytes); } };
}

test('DOCX extraction reads compressed document.xml and joins split text runs', async () => {
    const xml = '<w:document><w:body><w:p><w:r><w:t>1. Воп</w:t></w:r><w:r><w:t>рос</w:t></w:r></w:p><w:p><w:r><w:t>а) Ответ</w:t></w:r></w:p></w:body></w:document>';
    const service = new FileImportService({ windowRef: { DOMParser: TinyXmlParser }, documentRef: {} });
    const result = await service.extractTextFromFile(fakeFile('questions.docx', zipSingleFile('word/document.xml', xml, 8)));
    assert.equal(result, '1. Вопрос\nа) Ответ');
});

test('DOCX extraction also supports uncompressed ZIP entries', async () => {
    const xml = '<w:document><w:body><w:p><w:r><w:t>Текст</w:t></w:r></w:p></w:body></w:document>';
    const service = new FileImportService({ windowRef: { DOMParser: TinyXmlParser }, documentRef: {} });
    assert.equal(await service.extractDocxText(toArrayBuffer(zipSingleFile('word/document.xml', xml, 0))), 'Текст');
});

test('DOCX extraction rejects truncated and unrelated archives with readable errors', async () => {
    const service = new FileImportService({ windowRef: { DOMParser: TinyXmlParser }, documentRef: {} });
    await assert.rejects(() => service.extractDocxText(new Uint8Array([1, 2, 3]).buffer), /повреждён|неверный формат/);
    await assert.rejects(() => service.extractDocxText(toArrayBuffer(zipSingleFile('other.xml', '<x/>'))), /не найден основной текст/);
});

test('PDF extraction preserves line and page boundaries', async () => {
    const pages = [
        { getTextContent: async () => ({ items: [
            { str: '1. Вопрос', transform: [1, 0, 0, 1, 0, 100], hasEOL: true },
            { str: 'а) Ответ', transform: [1, 0, 0, 1, 0, 80], hasEOL: false }
        ] }) },
        { getTextContent: async () => ({ items: [{ str: 'Правильный ответ:а', transform: [1, 0, 0, 1, 0, 100], hasEOL: false }] }) }
    ];
    const pdfjsLib = { getDocument: () => ({ promise: Promise.resolve({ numPages: 2, getPage: async n => pages[n - 1] }) }) };
    const service = new FileImportService({ windowRef: { pdfjsLib }, documentRef: {} });
    assert.equal(await service.extractPdfText(new ArrayBuffer(0)), '1. Вопрос\nа) Ответ\nПравильный ответ:а');
});

test('PDF extraction reports scanned PDFs without a text layer', async () => {
    const pdfjsLib = { getDocument: () => ({ promise: Promise.resolve({ numPages: 1, getPage: async () => ({ getTextContent: async () => ({ items: [] }) }) }) }) };
    const service = new FileImportService({ windowRef: { pdfjsLib }, documentRef: {} });
    await assert.rejects(() => service.extractPdfText(new ArrayBuffer(0)), /нет текстового слоя/);
});

test('full teacher TXT lifecycle preserves keys, multiple answers, sections and progress snapshot', () => {
    const source = [
        '1. Первый вопрос?', 'а) Один', 'б) Два', 'в) Три', 'Правильный ответ:б',
        '2. Второй вопрос?', 'а) Один', 'б) Два', 'в) Три', 'Правильный ответ:ав',
        '3. Вопрос без ключа?', 'а) Да', 'б) Нет', 'Правильный ответ:',
        '=== РАЗДЕЛЫ ===', 'РАЗДЕЛ: Первый раздел | ВОПРОСЫ: 1-2'
    ].join('\r\n');
    const questions = parseTestText(source);
    assert.equal(questions.length, 3);
    assert.equal(questions[0].correct, 1);
    assert.deepEqual(questions[1].correct, [0, 2]);
    assert.equal(questions[2].correct, null);
    assert.equal(questions[0].sectionId, 'section_1');
    assert.equal(questions[2].sectionId, undefined);

    const pool = QuizPreparationService.buildQuestionPool(questions, { sectionId: 'section_1' });
    assert.equal(pool.length, 2);
    const runtime = new QuizRuntimeController();
    runtime.start(pool, { examMode: true, randomMode: false, secondsPerQuestion: 10 });
    runtime.selectAnswer(1);
    const firstGrade = AnswerGradingService.grade(runtime.currentQuestion, [...runtime.selectedAnswers]);
    assert.equal(firstGrade.isCorrect, true);
    runtime.markAnswered();
    runtime.advance();
    runtime.selectAnswer(0);
    const secondGrade = AnswerGradingService.grade(runtime.currentQuestion, [...runtime.selectedAnswers]);
    assert.equal(secondGrade.isCorrect, false); // multi-answer requires both correct options

    const storage = new MemoryStorage();
    const repository = new SessionRepository({
        getItem: key => storage.getItem(key),
        setJSON: (key, value) => storage.setItem(key, JSON.stringify(value)),
        removeItem: key => storage.removeItem(key)
    });
    const saved = { all: questions, list: pool, index: runtime.index, answered: runtime.answered, selectedAnswers: [...runtime.selectedAnswers] };
    repository.save(saved);
    const restored = repository.load();
    assert.equal(restored.index, 1);
    assert.deepEqual(restored.selectedAnswers, [0]);
    assert.equal(restored.list[1].text, 'Второй вопрос?');

    const result = QuizResultService.calculate({
        questions: pool,
        mistakes: [pool[1]],
        currentTestName: 'Demo',
        getCorrectIndices: Question.getCorrectIndices
    });
    assert.deepEqual(result, { percent: 50, correct: 1, total: 2, skipped: 0, unanswered: 0 });
});

test('runtime snapshot round-trip retains exam timer, answer state and position', () => {
    const source = [
        { text: 'A', options: ['x', 'y'], correct: 0 },
        { text: 'B', options: ['x', 'y'], correct: 1 }
    ];
    const runtime = new QuizRuntimeController();
    runtime.start(source, { examMode: true, randomMode: true, secondsPerQuestion: 15 });
    runtime.advance();
    runtime.selectAnswer(1);
    runtime.markAnswered();
    runtime.tick();
    const restored = new QuizRuntimeController();
    restored.restore(JSON.parse(JSON.stringify(runtime.snapshot())));
    assert.equal(restored.index, 1);
    assert.equal(restored.remainingSeconds, 29);
    assert.equal(restored.examMode, true);
    assert.equal(restored.randomMode, true);
    assert.equal(restored.answered, true);
    assert.deepEqual([...restored.selectedAnswers], [1]);
});

test('DOCX extraction rejects unsupported compression and malformed XML', async () => {
    const service = new FileImportService({ windowRef: { DOMParser: TinyXmlParser }, documentRef: {} });
    const unsupported = zipSingleFile('word/document.xml', '<w:document/>', 99);
    await assert.rejects(() => service.extractDocxText(toArrayBuffer(unsupported)), /Неизвестный алгоритм сжатия/);

    class BrokenXmlParser {
        parseFromString() { return { querySelector: () => ({ textContent: 'bad XML' }), getElementsByTagName: () => [] }; }
    }
    const brokenXmlService = new FileImportService({ windowRef: { DOMParser: BrokenXmlParser }, documentRef: {} });
    const malformed = zipSingleFile('word/document.xml', '<w:document>', 0);
    await assert.rejects(() => brokenXmlService.extractDocxText(toArrayBuffer(malformed)), /Не удалось прочитать текст DOCX/);
});

test('DOCX extraction reports when browser decompression support is unavailable', async () => {
    const service = new FileImportService({ windowRef: { DOMParser: TinyXmlParser }, documentRef: {} });
    const compressed = toArrayBuffer(zipSingleFile('word/document.xml', '<w:document/>', 8));
    const original = globalThis.DecompressionStream;
    try {
        globalThis.DecompressionStream = undefined;
        await assert.rejects(() => service.extractDocxText(compressed), /не поддерживает распаковку DOCX/);
    } finally {
        globalThis.DecompressionStream = original;
    }
});
