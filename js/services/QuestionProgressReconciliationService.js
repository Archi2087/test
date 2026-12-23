/** Сопоставляет вопросы старой и новой версии теста, чтобы не переносить прогресс на изменённое содержание. */
export class QuestionProgressReconciliationService {
    static signature(question) {
        const normalizeText = value => String(value ?? '').replace(/\s+/g, ' ').trim();
        const options = Array.isArray(question?.options) ? question.options.map(normalizeText) : [];
        const correct = Array.isArray(question?.correct)
            ? [...new Set(question.correct.map(Number))].sort((a, b) => a - b)
            : question?.correct;
        return JSON.stringify([normalizeText(question?.text), options, correct ?? null]);
    }

    static reconcile(previousQuestions, nextQuestions, idFactory = index => `import_${Date.now().toString(36)}_${index + 1}`) {
        const previous = Array.isArray(previousQuestions) ? previousQuestions : [];
        const next = Array.isArray(nextQuestions) ? nextQuestions : [];
        const buckets = new Map();
        previous.forEach((question, index) => {
            const signature = this.signature(question);
            if (!buckets.has(signature)) buckets.set(signature, []);
            buckets.get(signature).push({ question, index, id: String(question?.progressId || `q_${index + 1}`) });
        });

        const usedIds = new Set();
        const matched = [];
        const matchedOldIndexes = new Set();
        const added = [];
        const numberMap = new Map();
        const oldNumberCounts = new Map();
        const newNumberCounts = new Map();
        previous.forEach(q => oldNumberCounts.set(String(q?.number ?? ''), (oldNumberCounts.get(String(q?.number ?? '')) || 0) + 1));
        next.forEach(q => newNumberCounts.set(String(q?.number ?? ''), (newNumberCounts.get(String(q?.number ?? '')) || 0) + 1));

        next.forEach((question, index) => {
            const bucket = buckets.get(this.signature(question));
            const match = bucket?.shift();
            let id = match?.id;
            if (!id || usedIds.has(id)) {
                id = String(idFactory(index));
                let suffix = 1;
                const base = id;
                while (!id || usedIds.has(id)) id = `${base}_${suffix++}`;
            }
            question.progressId = id;
            usedIds.add(id);
            if (match) {
                matchedOldIndexes.add(match.index);
                matched.push({ oldIndex: match.index, newIndex: index, oldNumber: match.question?.number, newNumber: question?.number, progressId: id });
                const oldNumber = String(match.question?.number ?? '');
                const newNumber = String(question?.number ?? '');
                if (oldNumberCounts.get(oldNumber) === 1 && newNumberCounts.get(newNumber) === 1) numberMap.set(oldNumber, newNumber);
            } else {
                added.push({ newIndex: index, number: question?.number, progressId: id });
            }
        });

        const removed = previous
            .map((question, oldIndex) => ({ question, oldIndex }))
            .filter(item => !matchedOldIndexes.has(item.oldIndex));
        return { matched, added, removed, numberMap };
    }

    static remapNumberArray(values, numberMap) {
        if (!Array.isArray(values)) return [];
        const mapped = values.map(value => numberMap.has(String(value)) ? numberMap.get(String(value)) : null).filter(value => value !== null);
        return [...new Set(mapped.map(value => /^-?\d+$/.test(value) ? Number(value) : value))];
    }

    static remapNumberRecord(record, numberMap) {
        if (!record || typeof record !== 'object' || Array.isArray(record)) return {};
        const result = {};
        for (const [number, value] of Object.entries(record)) {
            if (numberMap.has(String(number))) result[numberMap.get(String(number))] = value;
        }
        return result;
    }
}
