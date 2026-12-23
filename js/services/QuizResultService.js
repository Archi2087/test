/** Расчёт итогов попытки без обращения к DOM и хранилищу. */
export class QuizResultService {
    static calculate({ questions = [], mistakes = [], customSession = null, answers = null, currentTestName = '', getCorrectIndices }) {
        if (typeof getCorrectIndices !== 'function') {
            throw new Error('Не передана функция определения правильных ответов.');
        }

        const items = Array.isArray(questions) ? questions : [];
        const mistakeItems = Array.isArray(mistakes) ? mistakes : [];
        const gradedQuestions = items.filter(question => getCorrectIndices(question) !== null);
        const total = gradedQuestions.length;
        let correct = 0;
        let unanswered = 0;

        if (customSession) {
            const customResult = customSession.getResult(items, getCorrectIndices);
            correct = customResult.correct;
            unanswered = customResult.unanswered;
        } else if (answers && typeof answers === 'object' && !Array.isArray(answers)) {
            // Для новых попыток учитываем только явно проверенные ответы.
            // Пропущенные вопросы больше не засчитываются как правильные.
            for (let index = 0; index < items.length; index++) {
                const question = items[index];
                if (getCorrectIndices(question) === null) continue;
                if (!Object.prototype.hasOwnProperty.call(answers, String(index))) {
                    unanswered++;
                } else if (answers[String(index)] === true) {
                    correct++;
                }
            }
        } else {
            // Совместимость со старыми вызовами без карты ответов.
            const wrongKeys = new Set(mistakeItems.map(question =>
                `${question._sourceTestName || currentTestName || ''}::${question.progressId || question.number}::${question.text || ''}`));
            correct = Math.max(0, total - gradedQuestions.filter(question =>
                wrongKeys.has(`${question._sourceTestName || currentTestName || ''}::${question.progressId || question.number}::${question.text || ''}`)).length);
        }

        const skipped = items.length - total;
        const percent = total ? Math.round(correct / total * 100) : 0;
        return { percent, correct, total, skipped, unanswered };
    }
}
