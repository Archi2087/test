/** Доменная модель теста с разделами. В хранилище по-прежнему лежит обычный JSON. */
export class Test {
    constructor(data = {}) {
        this.data = data;
    }

    get name() { return this.data.name || ''; }
    get questions() { return Array.isArray(this.data.questions) ? this.data.questions : []; }
    get sections() { return Array.isArray(this.data.sections) ? this.data.sections : []; }

    getSectionChoices() {
        const questions = this.questions;
        const seenIds = new Set();
        const choices = this.sections
            .filter(section => section && section.id !== null && section.id !== undefined
                && String(section.id) !== '' && String(section.id) !== '__unassigned__')
            .filter(section => {
                const id = String(section.id);
                if (seenIds.has(id)) return false;
                seenIds.add(id);
                return true;
            })
            .map(section => ({
                id: String(section.id),
                name: typeof section.name === 'string' && section.name.trim() ? section.name : `Раздел ${section.id}`,
                count: questions.filter(question => question && typeof question === 'object'
                    && question.sectionId !== null
                    && question.sectionId !== undefined
                    && String(question.sectionId) === String(section.id)).length
            })).filter(section => section.count > 0);

        const knownIds = new Set(choices.map(section => section.id));
        const unassignedCount = questions.filter(question => !question || typeof question !== 'object'
            || question.sectionId === null || question.sectionId === undefined || question.sectionId === ''
            || !knownIds.has(String(question.sectionId))).length;

        if (unassignedCount > 0) {
            choices.push({ id: '__unassigned__', name: 'Без раздела', count: unassignedCount });
        }

        return choices;
    }

    getQuestionsForSection(sectionId) {
        if (sectionId === null || sectionId === undefined) return [...this.questions];
        const validSectionIds = new Set(this.sections
            .filter(section => section && section.id !== null && section.id !== undefined
                && String(section.id) !== '' && String(section.id) !== '__unassigned__')
            .map(section => String(section.id)));
        if (String(sectionId) === '__unassigned__') {
            return this.questions.filter(question => !question || typeof question !== 'object'
                || question.sectionId === null || question.sectionId === undefined || question.sectionId === ''
                || !validSectionIds.has(String(question.sectionId)));
        }
        return this.questions.filter(question => question && typeof question === 'object'
            && question.sectionId !== null
            && question.sectionId !== undefined
            && String(question.sectionId) === String(sectionId));
    }
}
