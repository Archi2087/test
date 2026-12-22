import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeTextFile, parseTestText } from '../js/parsers/TestParser.js';

test('парсер сохраняет старый формат с отдельным блоком ключей', () => {
    const source = `1. Первый вопрос\nа) Первый вариант\nб) Второй вариант\n2. Второй вопрос\nа) Да\nб) Нет\n===== ОТВЕТЫ =====\n1 - б\n2 - а`;
    const questions = parseTestText(source);

    assert.equal(questions.length, 2);
    assert.equal(questions[0].correct, 1);
    assert.equal(questions[1].correct, 0);
});

test('парсер поддерживает множественные ответы, больше четырёх вариантов и пустой ключ', () => {
    const source = `1. Выбери несколько\nа) Один\nб) Два\nв) Три\nг) Четыре\nд) Пять\nе) Шесть\nПравильный ответ:бде\n2. Без ключа\nа) Да\nб) Нет\nПравильный ответ:`;
    const questions = parseTestText(source);

    assert.equal(questions.length, 2);
    assert.deepEqual(questions[0].correct, [1, 4, 5]);
    assert.equal(questions[1].correct, null);
});

test('парсер назначает разделы по номерам и порядковым позициям', () => {
    const source = `1. Первый\nа) Да\nб) Нет\nПравильный ответ:а\n2. Второй\nа) Да\nб) Нет\nПравильный ответ:б\n=== РАЗДЕЛЫ ТЕСТА ===\nРАЗДЕЛ: По номеру\nВОПРОСЫ: 1\nРАЗДЕЛ: По позиции\nПОЗИЦИИ: 2`;
    const questions = parseTestText(source);

    assert.equal(questions.sections.length, 2);
    assert.equal(questions[0].sectionId, 'section_1');
    assert.equal(questions[1].sectionId, 'section_2');
});

test('парсер сохраняет декодирование UTF-8', () => {
    const text = 'Проверка кириллицы';
    const bytes = new TextEncoder().encode(text);
    assert.equal(decodeTextFile(bytes.buffer), text);
});


test('декодирует TXT с BOM в UTF-16LE и UTF-16BE', () => {
    const text = '1. Проверка кириллицы';
    const units = Array.from(text, char => char.charCodeAt(0));
    const le = new Uint8Array(units.length * 2 + 2);
    le.set([0xFF, 0xFE]);
    units.forEach((unit, i) => le.set([unit & 0xFF, unit >> 8], 2 + i * 2));
    assert.equal(decodeTextFile(le.buffer), text);

    const be = new Uint8Array(le.length);
    be.set([0xFE, 0xFF]);
    units.forEach((unit, i) => be.set([unit >> 8, unit & 0xFF], 2 + i * 2));
    assert.equal(decodeTextFile(be.buffer), text);
});

test('декодирует ANSI Windows-1251 и сохраняет табы и CRLF при разборе', () => {
    const bytes = Uint8Array.from([0x31, 0x2E, 0x20, 0xC2, 0xEE, 0xEF, 0xF0, 0xEE, 0xF1, 0x0D, 0x0A, 0xE0, 0x29, 0x20, 0xC4, 0xE0, 0x0D, 0x0A, 0xCF, 0xF0, 0xE0, 0xE2, 0xE8, 0xEB, 0xFC, 0xED, 0xFB, 0xE9, 0x20, 0xEE, 0xF2, 0xE2, 0xE5, 0xF2, 0x3A, 0xE0, 0x09]);
    const decoded = decodeTextFile(bytes.buffer);
    assert.match(decoded, /Вопрос/);
    const questions = parseTestText(decoded);
    assert.equal(questions.length, 1);
    assert.equal(questions[0].options[0], 'Да');
    assert.equal(questions[0].correct, 0);
});

test('не теряет варианты и ключ при табуляции и лишних пробелах', () => {
    const questions = parseTestText('1.   Текст вопроса  \r\nа)   Первый вариант\r\nб) Второй вариант\r\nПравильный ответ:   б   \t');
    assert.equal(questions.length, 1);
    assert.equal(questions[0].text, 'Текст вопроса');
    assert.deepEqual(questions[0].options, ['Первый вариант', 'Второй вариант']);
    assert.equal(questions[0].correct, 1);
});
