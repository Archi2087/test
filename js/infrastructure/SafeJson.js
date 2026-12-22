/** Безопасно читает JSON из хранилища, не изменяя исходное значение при ошибке. */
export function parseStoredJson(raw, fallback = null) {
    if (raw === null || raw === undefined || raw === '') return fallback;
    try { return JSON.parse(raw); }
    catch { return fallback; }
}

/** Возвращает локальную календарную дату в формате YYYY-MM-DD. */
export function getLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
