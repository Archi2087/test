import { Question } from '../domain/Question.js';

/** Проверяет ответ на вопрос без зависимости от интерфейса. */
export class AnswerGradingService {
    static grade(question, selectedIndices) {
        const correctIndices = Question.getCorrectIndices(question);
        const selected = [...new Set((selectedIndices || []).map(Number))]
            .filter(Number.isInteger)
            .sort((a, b) => a - b);

        if (!question || !Array.isArray(question.options)) {
            throw new Error('Невозможно проверить ответ: структура вопроса повреждена.');
        }

        return {
            hasAnswerKey: correctIndices !== null,
            correctIndices: correctIndices || [],
            selectedIndices: selected,
            isCorrect: correctIndices !== null && Question.isCorrect(question, selected)
        };
    }
}
