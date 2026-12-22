import { decodeTextFile } from '../parsers/TestParser.js';

function formatSizeLimit(bytes) {
    return bytes >= 1024 * 1024
        ? `${Math.ceil(bytes / (1024 * 1024))} МБ`
        : `${bytes} Б`;
}

/** Извлекает текст из поддерживаемых файлов, не управляя интерфейсом приложения. */
export class FileImportService {
    constructor({ windowRef = globalThis.window, documentRef = globalThis.document, cachesRef = globalThis.caches, fetchRef = globalThis.fetch, urlRef = globalThis.URL, maxFileBytes = 50 * 1024 * 1024, maxDocxUncompressedBytes = 40 * 1024 * 1024 } = {}) {
        this.window = windowRef;
        this.document = documentRef;
        this.caches = cachesRef;
        this.fetch = fetchRef;
        this.URL = urlRef;
        this.maxFileBytes = maxFileBytes;
        this.maxDocxUncompressedBytes = maxDocxUncompressedBytes;
        this.pdfLibraryPromise = null;
    }

    async extractTextFromFile(file) {
        if (!file || typeof file.arrayBuffer !== 'function') throw new Error('Не удалось прочитать выбранный файл');
        const ext = String(file.name || '').split('.').pop().toLowerCase();
        if (!['txt', 'docx', 'pdf'].includes(ext)) throw new Error('Поддерживаются только файлы TXT, DOCX и PDF');
        if (Number.isFinite(file.size) && file.size > this.maxFileBytes) {
            throw new RangeError(`Файл слишком большой. Максимальный размер — ${formatSizeLimit(this.maxFileBytes)}.`);
        }
        const buffer = await file.arrayBuffer();
        if (!buffer || !Number.isFinite(buffer.byteLength)) throw new Error('Не удалось прочитать содержимое файла');
        if (buffer.byteLength > this.maxFileBytes) {
            throw new RangeError(`Файл слишком большой. Максимальный размер — ${formatSizeLimit(this.maxFileBytes)}.`);
        }
        if (ext === 'txt') return decodeTextFile(buffer);
        if (ext === 'docx') return this.extractDocxText(buffer);
        return this.extractPdfText(buffer);
    }

    async extractDocxText(buffer) {
        if (typeof DecompressionStream === 'undefined') throw new Error('Браузер не поддерживает распаковку DOCX. Обнови браузер.');
        const bytes = new Uint8Array(buffer);
        const view = new DataView(buffer);
        let eocd = -1;
        for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
            if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
        }
        if (eocd < 0) throw new Error('Файл DOCX повреждён или имеет неверный формат');
        const entries = view.getUint16(eocd + 10, true);
        let cursor = view.getUint32(eocd + 16, true);
        for (let n = 0; n < entries; n++) {
            if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== 0x02014b50) break;
            const method = view.getUint16(cursor + 10, true);
            const uncompressedSize = view.getUint32(cursor + 24, true);
            const compressedSize = view.getUint32(cursor + 20, true);
            const nameLen = view.getUint16(cursor + 28, true);
            const extraLen = view.getUint16(cursor + 30, true);
            const commentLen = view.getUint16(cursor + 32, true);
            const localOffset = view.getUint32(cursor + 42, true);
            const nameEnd = cursor + 46 + nameLen;
            if (nameEnd > bytes.length) throw new Error('Структура DOCX повреждена');
            const name = new TextDecoder().decode(bytes.slice(cursor + 46, nameEnd));
            if (name === 'word/document.xml') {
                if (uncompressedSize > this.maxDocxUncompressedBytes) {
                    throw new RangeError(`Текст DOCX слишком большой. Максимальный размер после распаковки — ${formatSizeLimit(this.maxDocxUncompressedBytes)}.`);
                }
                if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) throw new Error('Структура DOCX повреждена');
                const localNameLen = view.getUint16(localOffset + 26, true);
                const localExtraLen = view.getUint16(localOffset + 28, true);
                const dataStart = localOffset + 30 + localNameLen + localExtraLen;
                const dataEnd = dataStart + compressedSize;
                if (dataEnd > bytes.length) throw new Error('Данные DOCX обрезаны');
                const compressed = bytes.slice(dataStart, dataEnd);
                let xmlBytes;
                if (method === 0) xmlBytes = compressed;
                else if (method === 8) {
                    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
                    const reader = stream.getReader();
                    const chunks = [];
                    let total = 0;
                    try {
                        while (true) {
                            const { done, value } = await reader.read();
                            if (done) break;
                            total += value.byteLength;
                            if (total > this.maxDocxUncompressedBytes) {
                                await reader.cancel();
                                throw new RangeError(`Текст DOCX слишком большой. Максимальный размер после распаковки — ${formatSizeLimit(this.maxDocxUncompressedBytes)}.`);
                            }
                            chunks.push(value);
                        }
                    } finally { reader.releaseLock(); }
                    xmlBytes = new Uint8Array(total);
                    let offset = 0;
                    for (const chunk of chunks) { xmlBytes.set(chunk, offset); offset += chunk.byteLength; }
                } else throw new Error('Неизвестный алгоритм сжатия DOCX');
                if (xmlBytes.byteLength > this.maxDocxUncompressedBytes) {
                    throw new RangeError(`Текст DOCX слишком большой. Максимальный размер после распаковки — ${formatSizeLimit(this.maxDocxUncompressedBytes)}.`);
                }
                const xml = new TextDecoder('utf-8').decode(xmlBytes);
                const parser = new this.window.DOMParser();
                const doc = parser.parseFromString(xml, 'application/xml');
                if (doc.querySelector('parsererror')) throw new Error('Не удалось прочитать текст DOCX');
                return Array.from(doc.getElementsByTagName('w:p')).map(paragraph =>
                    Array.from(paragraph.getElementsByTagName('w:t')).map(t => t.textContent || '').join('')
                ).join('\n');
            }
            cursor += 46 + nameLen + extraLen + commentLen;
        }
        throw new Error('В DOCX не найден основной текст документа');
    }

    async loadPdfJs() {
        if (this.window.pdfjsLib) return this.window.pdfjsLib;
        if (this.pdfLibraryPromise) return this.pdfLibraryPromise;
        this.pdfLibraryPromise = this._loadPdfJs();
        try { return await this.pdfLibraryPromise; }
        catch (error) { this.pdfLibraryPromise = null; throw error; }
    }

    async _loadPdfJs() {
        const version = '3.11.174';
        const src = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${version}/pdf.min.js`;
        const workerUrl = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${version}/pdf.worker.min.js`;
        const cacheName = 'testpro-pdfjs-v3';
        let scriptText = '';
        try {
            const cache = await this.caches.open(cacheName);
            let response = await cache.match(src);
            if (!response) {
                response = await this.fetch(src);
                if (!response.ok) throw new Error('Не удалось загрузить модуль чтения PDF');
                await cache.put(src, response.clone());
            }
            scriptText = await response.text();
        } catch (error) {
            throw new Error('Для первого импорта PDF требуется интернет. После первой загрузки модуль будет доступен офлайн.');
        }
        const blobUrl = this.URL.createObjectURL(new Blob([scriptText], { type: 'text/javascript' }));
        try {
            await new Promise((resolve, reject) => {
                const script = this.document.createElement('script');
                script.src = blobUrl;
                script.onload = resolve;
                script.onerror = () => reject(new Error('Ошибка запуска PDF-модуля'));
                this.document.head.appendChild(script);
            });
        } finally { this.URL.revokeObjectURL(blobUrl); }
        if (!this.window.pdfjsLib) throw new Error('Модуль PDF не инициализировался');
        try {
            const cache = await this.caches.open(cacheName);
            let workerResponse = await cache.match(workerUrl);
            if (!workerResponse) {
                workerResponse = await this.fetch(workerUrl);
                if (!workerResponse.ok) throw new Error('Не удалось загрузить PDF worker');
                await cache.put(workerUrl, workerResponse.clone());
            }
            const workerBlob = await workerResponse.blob();
            this.window.pdfjsLib.GlobalWorkerOptions.workerSrc = this.URL.createObjectURL(workerBlob);
        } catch (error) {
            throw new Error('Не удалось подготовить модуль PDF. Проверь подключение и попробуй снова.');
        }
        return this.window.pdfjsLib;
    }

    async extractPdfText(buffer) {
        const pdfjs = await this.loadPdfJs();
        const pdf = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
        const pages = [];
        for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
            const page = await pdf.getPage(pageNo);
            const content = await page.getTextContent();
            let line = '', previousY = null;
            const pageLines = [];
            for (const item of content.items) {
                if (!item.str) continue;
                const y = item.transform ? item.transform[5] : null;
                if (previousY !== null && y !== null && Math.abs(y - previousY) > 3) {
                    if (line.trim()) pageLines.push(line.trim());
                    line = '';
                }
                line += item.str + (item.hasEOL ? '\n' : ' ');
                previousY = y;
            }
            if (line.trim()) pageLines.push(line.trim());
            pages.push(pageLines.join('\n'));
        }
        const text = pages.join('\n');
        if (!text.trim()) throw new Error('В PDF нет текстового слоя. Сканированные PDF пока не распознаются (нужен OCR).');
        return text;
    }
}
