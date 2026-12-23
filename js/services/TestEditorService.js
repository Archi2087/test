/** Проверки и подготовка вопросов перед сохранением ручных изменений теста. */
export class TestEditorService {
    static validate(questions) {
        const errors = [];
        if (!Array.isArray(questions) || questions.length === 0) {
            return ['Тест должен содержать хотя бы один вопрос.'];
        }

        questions.forEach((question, index) => {
            const label = `Вопрос №${question?.number ?? index + 1}`;
            if (!question || typeof question !== 'object' || Array.isArray(question)) {
                errors.push(`${label}: некорректная структура вопроса.`);
                return;
            }
            if (typeof question.text !== 'string' || !question.text.trim()) {
                errors.push(`${label}: заполните текст вопроса.`);
            }
            if (!Array.isArray(question.options) || question.options.length < 2) {
                errors.push(`${label}: должно быть минимум два варианта ответа.`);
            } else {
                question.options.forEach((option, optionIndex) => {
                    if (typeof option !== 'string' || !option.trim()) {
                        errors.push(`${label}: заполните вариант ответа №${optionIndex + 1}.`);
                    }
                });
            }

            if (question.correct !== null && question.correct !== undefined && question.correct !== '') {
                const raw = Array.isArray(question.correct) ? question.correct : [question.correct];
                const optionsCount = Array.isArray(question.options) ? question.options.length : 0;
                const valid = raw.length > 0 && raw.every(value => {
                    const isIntegerValue = (typeof value === 'number' && Number.isInteger(value))
                        || (typeof value === 'string' && /^\d+$/.test(value));
                    return isIntegerValue && Number(value) >= 0 && Number(value) < optionsCount;
                });
                if (!valid) errors.push(`${label}: правильный ответ ссылается на несуществующий вариант.`);
            }
        });
        return errors;
    }

    static cloneQuestions(questions) {
        if (!Array.isArray(questions)) throw new TypeError('Список вопросов должен быть массивом.');
        if (!questions.every(question => question && typeof question === 'object' && !Array.isArray(question) && Array.isArray(question.options))) {
            throw new TypeError('Структура одного или нескольких вопросов повреждена.');
        }
        return JSON.parse(JSON.stringify(questions));
    }
}
