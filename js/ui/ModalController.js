/**
 * Управляет общим модальным окном приложения.
 * Не содержит бизнес-логики: получает зависимости извне и работает только с DOM.
 */
export class ModalController {
    constructor({ documentRef, getCategories = () => [], escapeHtml = value => String(value ?? '') }) {
        if (!documentRef) throw new Error('ModalController: требуется documentRef');
        this.document = documentRef;
        this.getCategories = getCategories;
        this.escapeHtml = escapeHtml;
    }

    showAlert(message) {
        const { messageEl, extraEl, okBtn, cancelBtn, overlay } = this.getElements();
        messageEl.textContent = message;
        extraEl.innerHTML = '';
        okBtn.style.display = 'block';
        okBtn.textContent = 'OK';
        cancelBtn.style.display = 'none';
        overlay.style.display = 'flex';
        okBtn.onclick = () => { overlay.style.display = 'none'; };
    }

    showConfirm(message, onConfirm, onCancel) {
        const { messageEl, extraEl, okBtn, cancelBtn, overlay } = this.getElements();
        messageEl.textContent = message;
        extraEl.innerHTML = '';
        okBtn.style.display = 'block';
        okBtn.textContent = 'OK';
        cancelBtn.style.display = 'block';
        overlay.style.display = 'flex';
        okBtn.onclick = () => {
            overlay.style.display = 'none';
            if (onConfirm) onConfirm();
        };
        cancelBtn.onclick = () => {
            overlay.style.display = 'none';
            if (onCancel) onCancel();
        };
    }

    showError({ code, message, details }) {
        const { messageEl, extraEl, okBtn, cancelBtn, overlay } = this.getElements();
        messageEl.textContent = `⚠️ ${message}\nКод: ${code}`;
        extraEl.innerHTML = '';
        const hint = this.document.createElement('p');
        hint.textContent = 'Попробуйте повторить действие. Если ошибка повторится, отправьте разработчику код и технические сведения.';
        const detailsEl = this.document.createElement('details');
        detailsEl.style.textAlign = 'left';
        detailsEl.style.margin = '12px 0';
        const summary = this.document.createElement('summary');
        summary.textContent = 'Технические сведения';
        summary.style.cursor = 'pointer';
        const pre = this.document.createElement('pre');
        pre.textContent = details || '';
        pre.style.whiteSpace = 'pre-wrap';
        pre.style.overflowWrap = 'anywhere';
        pre.style.maxHeight = '180px';
        pre.style.overflow = 'auto';
        pre.style.fontSize = '11px';
        detailsEl.append(summary, pre);
        const copyBtn = this.document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.textContent = 'Скопировать для разработчика';
        copyBtn.style.marginBottom = '12px';
        copyBtn.onclick = async () => {
            try {
                await this.document.defaultView.navigator.clipboard.writeText(details || `Код ошибки: ${code}`);
                copyBtn.textContent = 'Скопировано';
            } catch (_) {
                pre.style.display = 'block';
                detailsEl.open = true;
                copyBtn.textContent = 'Выделите технический текст вручную';
            }
        };
        extraEl.append(hint, detailsEl, copyBtn);
        okBtn.style.display = 'block';
        okBtn.textContent = 'Закрыть';
        cancelBtn.style.display = 'none';
        overlay.style.display = 'flex';
        okBtn.onclick = () => { overlay.style.display = 'none'; okBtn.textContent = 'OK'; };
    }

    showCategory(currentCategory, callback) {
        const { messageEl, extraEl, okBtn, cancelBtn, overlay } = this.getElements();
        const categories = this.getCategories();
        messageEl.textContent = 'Введите или выберите категорию:';
        extraEl.innerHTML = `
            <input type="text" id="categoryInput" value="${this.escapeHtml(currentCategory)}" list="categoryList" placeholder="Название категории">
            <datalist id="categoryList">
                ${categories.map(category => `<option value="${this.escapeHtml(category)}">`).join('')}
            </datalist>
        `;
        okBtn.style.display = 'block';
        cancelBtn.style.display = 'block';
        overlay.style.display = 'flex';
        okBtn.onclick = () => {
            const input = this.document.getElementById('categoryInput');
            const category = input?.value.trim() || 'Без категории';
            overlay.style.display = 'none';
            callback(category);
        };
        cancelBtn.onclick = () => { overlay.style.display = 'none'; };
    }

    getElements() {
        const get = id => this.document.getElementById(id);
        const elements = {
            messageEl: get('modal-message'),
            extraEl: get('modal-extra'),
            okBtn: get('modal-ok'),
            cancelBtn: get('modal-cancel'),
            overlay: get('modal-overlay')
        };
        for (const [name, element] of Object.entries(elements)) {
            if (!element) throw new Error(`ModalController: не найден элемент ${name}`);
        }
        return elements;
    }
}
