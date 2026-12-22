/**
 * Парсер импортируемых тестов. Не зависит от интерфейса и может тестироваться отдельно.
 * Поддерживает прежний формат, множественные ответы и блоки разделов.
 */
// Декодирование TXT: UTF-8 (с BOM и без), UTF-16 и Windows-1251.
export function decodeTextFile(buffer) {
    const bytes = new Uint8Array(buffer);

    // BOM UTF-16 Little Endian / Big Endian.
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
        return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
        return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }

    // Сначала пробуем строгий UTF-8, чтобы не принимать повреждённый текст за корректный.
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (error) {
        // Если файл сохранён в ANSI/Windows-1251, декодируем кириллицу правильно.
        try {
            return new TextDecoder('windows-1251').decode(bytes);
        } catch (decodeError) {
            return new TextDecoder('utf-8').decode(bytes);
        }
    }
}

// ─── Парсинг ──────
export function parseTestText(text) {
    text = String(text || '').replace(/\r/g, '').replace(/[—–]/g, '-');
    const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
    const questions = [];
    const legacyAnswers = [];
    const sectionSpecs = [];
    let inAnswerBlock = false;
    let inSectionsBlock = false;
    let current = null;
    let currentSectionSpec = null;
    const optionRegex = /^([A-HА-ЯЁ])\s*([)\.:])\s*(.+)$/i;
    const questionRegex = /^(\d+)[.)]?\s+(.+)$/;

    for (const line of lines) {
        if (/^=+\s*РАЗДЕЛЫ(?:\s+ТЕСТА)?\s*=+$/i.test(line) || /^\[\[РАЗДЕЛЫ(?:\s+ТЕСТА)?\]\]$/i.test(line)) {
            inSectionsBlock = true;
            inAnswerBlock = false;
            current = null;
            continue;
        }

        if (inSectionsBlock) {
            const selectorPattern = '(ВОПРОСЫ|НОМЕРА\\s+ВОПРОСОВ|ПОЗИЦИИ|ВОПРОСЫ\\s+ПО\\s+ПОРЯДКУ)';
            const compact = line.match(new RegExp('^(?:РАЗДЕЛ|ПОДТЕМА)\\s*:\\s*(.*?)\\s*\\|\\s*' + selectorPattern + '\\s*:\\s*(.+)$', 'i'));
            if (compact) {
                const mode = /ПОЗИЦИИ|ПО\s+ПОРЯДКУ/i.test(compact[2]) ? 'positions' : 'numbers';
                currentSectionSpec = { name: compact[1].trim(), numbers: [], positions: [] };
                currentSectionSpec[mode] = parseSectionQuestionNumbers(compact[3]);
                if (currentSectionSpec.name) sectionSpecs.push(currentSectionSpec);
                continue;
            }
            const sectionMatch = line.match(/^(?:РАЗДЕЛ|ПОДТЕМА)\s*:\s*(.+)$/i);
            if (sectionMatch) {
                currentSectionSpec = { name: sectionMatch[1].trim(), numbers: [], positions: [] };
                if (currentSectionSpec.name) sectionSpecs.push(currentSectionSpec);
                continue;
            }
            const numbersMatch = line.match(/^(ВОПРОСЫ|НОМЕРА\s+ВОПРОСОВ|ПОЗИЦИИ|ВОПРОСЫ\s+ПО\s+ПОРЯДКУ)\s*:\s*(.*)$/i);
            if (numbersMatch && currentSectionSpec) {
                const mode = /ПОЗИЦИИ|ПО\s+ПОРЯДКУ/i.test(numbersMatch[1]) ? 'positions' : 'numbers';
                currentSectionSpec[mode] = parseSectionQuestionNumbers(numbersMatch[2]);
            }
            continue;
        }

        if (/^=+\s*ОТВЕТЫ\s*=+$/i.test(line)) { inAnswerBlock = true; current = null; continue; }
        if (inAnswerBlock) { const parsed = parseAns(line); if (parsed !== null) legacyAnswers.push(parsed); continue; }

        const answerMatch = line.match(/^Правильный\s+ответ\s*[:\-]\s*(.*)$/i);
        if (answerMatch) {
            if (current) {
                current.correct = parseAnswerLetters(answerMatch[1]);
                current._hasExplicitAnswer = true;
            }
            continue;
        }

        const questionMatch = line.match(questionRegex);
        if (questionMatch) {
            const qNumber = Number(questionMatch[1]);
            const qText = questionMatch[2].trim().replace(new RegExp('^' + qNumber + '[.)]\\s*'), '');
            current = { number: qNumber, text: qText, options: [], correct: null };
            questions.push(current);
            continue;
        }

        const optionMatch = line.match(optionRegex);
        if (optionMatch && current) {
            current.options.push(optionMatch[3].trim());
            continue;
        }
        const legacyOptionMatch = line.match(/^([A-HА-ЯЁ])\s+(.+)$/);
        if (legacyOptionMatch && current && legacyOptionMatch[1] === legacyOptionMatch[1].toUpperCase()) {
            current.options.push(legacyOptionMatch[2].trim());
            continue;
        }
        if (current) current.text += ' ' + line;
    }

    questions.forEach((question, index) => {
        if (legacyAnswers[index] !== undefined && !question._hasExplicitAnswer) question.correct = legacyAnswers[index];
        delete question._hasExplicitAnswer;
        if (Array.isArray(question.correct) && question.correct.length === 1) question.correct = question.correct[0];
        question.progressId = `q_${index + 1}`;
    });

    const assigned = new Set();
    const sections = [];
    sectionSpecs.forEach((spec, specIndex) => {
        const section = { id: `section_${specIndex + 1}`, name: spec.name };
        let assignedCount = 0;
        questions.forEach((question, questionIndex) => {
            const key = String(question.progressId);
            const byPosition = (spec.positions || []).includes(questionIndex + 1);
            const byNumber = (spec.numbers || []).includes(Number(question.number));
            if (!assigned.has(key) && (byPosition || byNumber)) {
                question.sectionId = section.id;
                assigned.add(key);
                assignedCount++;
            }
        });
        if (assignedCount > 0) sections.push(section);
    });
    questions.sections = sections;
    return questions;
}

function parseSectionQuestionNumbers(source) {
    const numbers = new Set();
    String(source || '').split(/[;,]+/).forEach(part => {
        const token = part.trim();
        if (!token) return;
        const range = token.match(/^(\d+)\s*-\s*(\d+)$/);
        if (range) {
            let from = Number(range[1]);
            let to = Number(range[2]);
            if (from > to) [from, to] = [to, from];
            if (to - from <= 10000) for (let n = from; n <= to; n++) numbers.add(n);
            return;
        }
        const single = token.match(/^(\d+)$/);
        if (single) numbers.add(Number(single[1]));
    });
    return [...numbers];
}

function parseAnswerLetters(value) {
    const raw = String(value || '').trim();
    if (!raw) return null;
    const tokens = raw.match(/[A-HА-ЯЁ1-9]/gi) || [];
    const indices = [...new Set(tokens.map(conv).filter(n => n >= 0))];
    return indices.length > 1 ? indices : (indices.length === 1 ? indices[0] : null);
}

function parseAns(line) {
    const source = String(line || '').trim();
    // Старый блок ответов может выглядеть как "1 - в", "1. в" или содержать только "в".
    const numbered = source.match(/^\d+\s*[.):\-]\s*(.*)$/);
    if (numbered) return parseAnswerLetters(numbered[1]);
    const separated = source.match(/[:\-]\s*(.*)$/);
    if (separated) return parseAnswerLetters(separated[1]);
    return parseAnswerLetters(source);
}

function conv(value) {
    const upper = String(value || '').toUpperCase();
    const map = { 'A':0,'А':0,'1':0, 'B':1,'Б':1,'2':1, 'C':2,'В':2,'3':2, 'D':3,'Г':3,'4':3, 'E':4,'Д':4,'5':4, 'F':5,'Е':5,'6':5, 'G':6,'Ж':6,'7':6, 'H':7,'З':7,'8':7 };
    if (map[upper] !== undefined) return map[upper];
    const alphabet = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ';
    const index = alphabet.indexOf(upper);
    return index >= 0 ? index : -1;
}

