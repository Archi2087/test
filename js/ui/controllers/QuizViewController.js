/** Отвечает только за отображение вопроса текущей попытки. Бизнес-логика остаётся в runtime. */
export class QuizViewController {
    constructor({ app, progressBar, questionCounter, nextButton, getCorrectIndices, optionLabel, escapeText, escapeAttribute, isFavorite, getTestByName, getCurrentTestName, onAutoAnswered = () => {} }) {
        this.app = app;
        this.progressBar = progressBar;
        this.questionCounter = questionCounter;
        this.nextButton = nextButton;
        this.getCorrectIndices = getCorrectIndices;
        this.optionLabel = optionLabel;
        this.escapeText = escapeText;
        this.escapeAttribute = escapeAttribute;
        this.isFavorite = isFavorite;
        this.getTestByName = getTestByName;
        this.getCurrentTestName = getCurrentTestName;
        this.onAutoAnswered = onAutoAnswered;
    }

    renderQuestion({ question, index, total }) {
        if (!question) throw new Error('Невозможно отобразить отсутствующий вопрос.');
        this.nextButton.style.display = 'none';
        this.questionCounter.textContent = `${index + 1} / ${total}`;
        const currentTestName = question._sourceTestName || this.getCurrentTestName();
        const favorite = `<span class="fav-star" data-test="${this.escapeAttribute(currentTestName)}" data-qnumber="${question.number}" data-action="toggleFavorite" data-action-event="click" data-action-event-arg="true">${this.isFavorite(currentTestName, question.number) ? '★' : '☆'}</span>`;
        const sourceTest = question._sourceTestName ? this.getTestByName(question._sourceTestName) : null;
        const sourceSection = sourceTest?.sections?.find(section => section.id === question.sectionId);
        const sourceMeta = question._sourceTestName
            ? `<div class="customQuestionSource">Источник: ${this.escapeText(question._sourceTestName)}${sourceSection ? ` · ${this.escapeText(sourceSection.name)}` : ''}</div>`
            : '';
        const correct = this.getCorrectIndices(question);
        const options = Array.isArray(question.options) ? question.options : [];
        let autoAnswered = false;

        if (options.length) {
            if (!correct) {
                this.app.innerHTML = `<div class="card question-card" style="position:relative;">${favorite}${sourceMeta}<h3>${question.number}. ${this.escapeText(question.text)}</h3>${options.map((option, i) => `<div class="option" style="cursor:default;"><span class="option-label">${this.optionLabel(i)})</span> ${this.escapeText(option)}</div>`).join('')}<p class="answer-missing">ℹ️ Правильный ответ не указан в исходном файле. Вопрос будет пропущен при оценке.</p></div>`;
                autoAnswered = true;
            } else if (correct.length > 1) {
                this.app.innerHTML = `<div class="card question-card" style="position:relative;">${favorite}${sourceMeta}<h3>${question.number}. ${this.escapeText(question.text)}</h3><p class="multi-hint">Выберите все правильные варианты</p>${options.map((option, i) => `<div class="option multi-option" data-action="toggleMultiAnswer" data-action-event="click" data-action-args='[${i}]'><span class="option-label">${this.optionLabel(i)})</span> ${this.escapeText(option)}</div>`).join('')}<button id="checkMultiBtn" data-action="checkMultiAnswer" data-action-event="click" disabled>Проверить ответ</button></div>`;
            } else {
                this.app.innerHTML = `<div class="card question-card" style="position:relative;">${favorite}${sourceMeta}<h3>${question.number}. ${this.escapeText(question.text)}</h3>${options.map((option, i) => `<div class="option" data-action="ans" data-action-event="click" data-action-args='[${i}]'><span class="option-label">${this.optionLabel(i)})</span> ${this.escapeText(option)}</div>`).join('')}</div>`;
            }
        } else {
            this.app.innerHTML = `<div class="card" style="position:relative;">${favorite}${sourceMeta}<h3>${question.number}. ${this.escapeText(question.text)}</h3><p class="answer-missing">Вопрос без вариантов ответа</p></div>`;
            autoAnswered = true;
        }
        this.progressBar.style.width = `${index / total * 100}%`;
        if (autoAnswered) this.onAutoAnswered();
        return { autoAnswered };
    }
}
