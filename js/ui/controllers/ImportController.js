/** Координирует пакетный импорт файлов и изолирует ошибку одного файла от остальных. */
export class ImportController {
    constructor({ fileImportService, parseTestText } = {}) {
        if (!fileImportService || typeof fileImportService.extractTextFromFile !== 'function') {
            throw new TypeError('ImportController: требуется FileImportService');
        }
        if (typeof parseTestText !== 'function') throw new TypeError('ImportController: требуется функция parseTestText');
        this.fileImportService = fileImportService;
        this.parseTestText = parseTestText;
    }

    async processFiles(files) {
        const results = [];
        for (const file of Array.from(files || [])) {
            try {
                const text = await this.fileImportService.extractTextFromFile(file);
                const questions = this.parseTestText(text);
                if (!questions || !questions.length) {
                    results.push({ status: 'empty', file, questions: [], message: 'Файл не содержит распознанных вопросов. Проверь формат и наличие текстового слоя.' });
                    continue;
                }
                results.push({ status: 'success', file, questions, sections: questions.sections || [] });
            } catch (error) {
                results.push({ status: 'error', file, error });
            }
        }
        return results;
    }
}
